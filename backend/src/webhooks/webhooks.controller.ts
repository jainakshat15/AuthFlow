import {
  Controller,
  Post,
  Body,
  Headers,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { LoggerService } from '../common/logger/logger.service';
import { SkipThrottle } from '@nestjs/throttler';

/**
 * Webhooks controller for testing webhook delivery
 * This endpoint can be used to verify webhook configuration
 */
@Controller('api/webhooks')
@Public()
export class WebhooksController {
  constructor(private readonly logger: LoggerService) {
    this.logger.setContext('WebhooksController');
  }

  /**
   * Test webhook endpoint
   * Echoes back the received payload for testing purposes
   */
  @Post('test')
  @HttpCode(HttpStatus.OK)
  @SkipThrottle()
  async testWebhook(
    @Body() body: Record<string, unknown>,
    @Headers() _headers: Record<string, string>,
  ): Promise<{
    received: boolean;
    event: string | undefined;
    timestamp: string;
  }> {
    this.logger.debug('Test webhook received', {
      event: body?.event,
      hasPayload: !!body,
    });

    return {
      received: true,
      event: body?.event as string | undefined,
      timestamp: new Date().toISOString(),
    };
  }
}
