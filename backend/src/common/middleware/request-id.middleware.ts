import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';

/**
 * Middleware to add a unique request ID to each request
 * Useful for request tracing and debugging
 */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    // Use existing request ID or generate a new one
    const requestId = (req.headers['x-request-id'] as string) || randomUUID();
    
    // Set request ID on request object for use in logging
    req.headers['x-request-id'] = requestId;
    
    // Add to response headers for client reference
    res.setHeader('X-Request-Id', requestId);
    
    next();
  }
}
