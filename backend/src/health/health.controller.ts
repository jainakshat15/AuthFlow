import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { SkipThrottle } from '@nestjs/throttler';

/**
 * Health check controller for load balancers and monitoring
 */
@Controller('api')
@Public()
@SkipThrottle()
export class HealthController {
  /**
   * Basic health check endpoint
   * Returns 200 if the server is running
   */
  @Get('health')
  healthCheck(): { status: string; timestamp: string } {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Readiness check endpoint
   * Returns 200 if the server is ready to accept requests
   */
  @Get('ready')
  readinessCheck(): { status: string; timestamp: string } {
    return {
      status: 'ready',
      timestamp: new Date().toISOString(),
    };
  }
}
