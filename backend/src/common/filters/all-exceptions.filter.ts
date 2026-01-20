import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { QueryFailedError, EntityNotFoundError } from 'typeorm';
import { LoggerService } from '../logger/logger.service';
import { ERROR_MESSAGES } from '../constants';
import { ApiErrorResponse } from '../types';

/**
 * Global exception filter that catches all exceptions
 * and returns a consistent error response format
 */
@Catch()
@Injectable()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly logger: LoggerService) {
    this.logger.setContext('ExceptionFilter');
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const errorResponse = this.buildErrorResponse(exception, request);

    // Log the error
    this.logException(exception, request, errorResponse);

    // Send response
    response.status(errorResponse.statusCode).json(errorResponse);
  }

  /**
   * Build standardized error response
   */
  private buildErrorResponse(exception: unknown, request: Request): ApiErrorResponse {
    const timestamp = new Date().toISOString();
    const path = request.url;
    const requestId = (request.headers['x-request-id'] as string) || undefined;

    // Handle HTTP exceptions (NestJS built-in)
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      let message: string;
      let error: string | undefined;
      let details: Record<string, unknown> | undefined;

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object') {
        const resp = exceptionResponse as Record<string, unknown>;
        message = (resp.message as string) || exception.message;
        error = resp.error as string;
        
        // Handle validation errors from class-validator
        if (Array.isArray(resp.message)) {
          message = ERROR_MESSAGES.VALIDATION_FAILED;
          details = { validationErrors: resp.message };
        }
      } else {
        message = exception.message;
      }

      return {
        success: false,
        statusCode: status,
        message,
        error,
        path,
        timestamp,
        requestId,
        details,
      };
    }

    // Handle TypeORM QueryFailedError (database errors)
    if (exception instanceof QueryFailedError) {
      const dbError = exception as QueryFailedError & { code?: string; detail?: string };
      
      // Check for unique constraint violation
      if (dbError.code === '23505') {
        return {
          success: false,
          statusCode: HttpStatus.CONFLICT,
          message: 'A record with this value already exists',
          error: 'Conflict',
          path,
          timestamp,
          requestId,
        };
      }

      // Check for foreign key violation
      if (dbError.code === '23503') {
        return {
          success: false,
          statusCode: HttpStatus.BAD_REQUEST,
          message: 'Referenced record does not exist',
          error: 'Bad Request',
          path,
          timestamp,
          requestId,
        };
      }

      // Check for not null violation
      if (dbError.code === '23502') {
        return {
          success: false,
          statusCode: HttpStatus.BAD_REQUEST,
          message: 'Required field is missing',
          error: 'Bad Request',
          path,
          timestamp,
          requestId,
        };
      }

      // Generic database error
      return {
        success: false,
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        message: ERROR_MESSAGES.DATABASE_ERROR,
        error: 'Internal Server Error',
        path,
        timestamp,
        requestId,
      };
    }

    // Handle TypeORM EntityNotFoundError
    if (exception instanceof EntityNotFoundError) {
      return {
        success: false,
        statusCode: HttpStatus.NOT_FOUND,
        message: ERROR_MESSAGES.RESOURCE_NOT_FOUND,
        error: 'Not Found',
        path,
        timestamp,
        requestId,
      };
    }

    // Handle standard Error
    if (exception instanceof Error) {
      // Check for specific error types
      if (exception.name === 'JsonWebTokenError') {
        return {
          success: false,
          statusCode: HttpStatus.UNAUTHORIZED,
          message: ERROR_MESSAGES.INVALID_TOKEN,
          error: 'Unauthorized',
          path,
          timestamp,
          requestId,
        };
      }

      if (exception.name === 'TokenExpiredError') {
        return {
          success: false,
          statusCode: HttpStatus.UNAUTHORIZED,
          message: ERROR_MESSAGES.TOKEN_EXPIRED,
          error: 'Unauthorized',
          path,
          timestamp,
          requestId,
        };
      }

      // Check for syntax errors (malformed JSON)
      if (exception instanceof SyntaxError && exception.message.includes('JSON')) {
        return {
          success: false,
          statusCode: HttpStatus.BAD_REQUEST,
          message: 'Invalid JSON in request body',
          error: 'Bad Request',
          path,
          timestamp,
          requestId,
        };
      }
    }

    // Unknown/unhandled error
    return {
      success: false,
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: ERROR_MESSAGES.INTERNAL_ERROR,
      error: 'Internal Server Error',
      path,
      timestamp,
      requestId,
    };
  }

  /**
   * Log the exception with appropriate level
   */
  private logException(
    exception: unknown,
    request: Request,
    errorResponse: ApiErrorResponse,
  ): void {
    const { statusCode, message } = errorResponse;
    const requestId = (request.headers['x-request-id'] as string) || undefined;
    const userId = (request.user as { id?: string })?.id;

    const logMeta = {
      requestId,
      userId,
      method: request.method,
      path: request.url,
      statusCode,
      ip: request.ip || request.headers['x-forwarded-for'],
      userAgent: request.headers['user-agent'],
    };

    // Log based on status code severity
    if (statusCode >= 500) {
      // Server errors - full stack trace
      this.logger.error(
        `${request.method} ${request.url} - ${message}`,
        exception instanceof Error ? exception : new Error(String(exception)),
        'ExceptionFilter',
      );
      this.logger.debug('Error context', logMeta, 'ExceptionFilter');
    } else if (statusCode >= 400) {
      // Client errors - warn level
      this.logger.warn(
        `${request.method} ${request.url} - ${message}`,
        logMeta,
        'ExceptionFilter',
      );
    }
  }
}
