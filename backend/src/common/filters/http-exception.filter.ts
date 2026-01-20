import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ApiErrorResponse } from '../types';

/**
 * HTTP Exception filter for handling HttpExceptions specifically
 * Provides detailed error information for validation errors
 */
@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    const errorResponse = this.buildErrorResponse(
      status,
      exceptionResponse,
      request,
    );

    response.status(status).json(errorResponse);
  }

  private buildErrorResponse(
    statusCode: number,
    exceptionResponse: string | object,
    request: Request,
  ): ApiErrorResponse {
    const timestamp = new Date().toISOString();
    const path = request.url;
    const requestId = (request.headers['x-request-id'] as string) || undefined;

    if (typeof exceptionResponse === 'string') {
      return {
        success: false,
        statusCode,
        message: exceptionResponse,
        path,
        timestamp,
        requestId,
      };
    }

    const resp = exceptionResponse as Record<string, unknown>;
    const message = this.extractMessage(resp);
    const error = resp.error as string | undefined;

    const response: ApiErrorResponse = {
      success: false,
      statusCode,
      message,
      error,
      path,
      timestamp,
      requestId,
    };

    // Add validation details if present
    if (Array.isArray(resp.message) && resp.message.length > 0) {
      response.message = 'Validation failed';
      response.details = {
        validationErrors: this.formatValidationErrors(resp.message),
      };
    }

    return response;
  }

  private extractMessage(resp: Record<string, unknown>): string {
    if (typeof resp.message === 'string') {
      return resp.message;
    }
    if (Array.isArray(resp.message) && resp.message.length > 0) {
      return 'Validation failed';
    }
    return 'An error occurred';
  }

  private formatValidationErrors(errors: unknown[]): string[] {
    return errors.map((error) => {
      if (typeof error === 'string') {
        return error;
      }
      return String(error);
    });
  }
}
