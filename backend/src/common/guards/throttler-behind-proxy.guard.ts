import { ThrottlerGuard } from '@nestjs/throttler';
import { Injectable, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';

/**
 * Custom throttler guard that handles proxied requests
 * Extracts real client IP from X-Forwarded-For header
 */
@Injectable()
export class ThrottlerBehindProxyGuard extends ThrottlerGuard {
  protected override async getTracker(req: Request): Promise<string> {
    // Get real IP from X-Forwarded-For header if behind proxy
    const forwardedFor = req.headers['x-forwarded-for'];
    
    if (forwardedFor) {
      // X-Forwarded-For can contain multiple IPs, first one is the client
      const ips = Array.isArray(forwardedFor) 
        ? forwardedFor[0] 
        : forwardedFor.split(',')[0];
      return ips?.trim() || 'unknown';
    }

    // Fallback to req.ip
    return req.ip || req.socket.remoteAddress || 'unknown';
  }

  /**
   * Override to add custom skip logic
   */
  protected override async shouldSkip(context: ExecutionContext): Promise<boolean> {
    // Skip rate limiting for health check endpoints
    const request = context.switchToHttp().getRequest<Request>();
    const skipPaths = ['/health', '/api/health', '/ready', '/api/ready'];
    
    return skipPaths.includes(request.path);
  }
}
