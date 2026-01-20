import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import axios, { AxiosError } from 'axios';
import { ActivityLog } from '../entities/activity-log.entity';
import { Project } from '../entities/project.entity';
import { LoggerService } from '../common/logger/logger.service';
import { WEBHOOK_CONSTANTS, API_CONSTANTS } from '../common/constants';
import { LogActivityDto, WebhookPayload } from '../common/types';

/**
 * Activity logging service for audit trails and webhook notifications
 * Handles all activity logging with proper error handling and retry logic
 */
@Injectable()
export class ActivityLogService {
  constructor(
    @InjectRepository(ActivityLog)
    private readonly activityLogRepository: Repository<ActivityLog>,
    @InjectRepository(Project)
    private readonly projectRepository: Repository<Project>,
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext('ActivityLogService');
  }

  /**
   * Log an activity event
   * Optionally triggers webhook notification if project has webhook configured
   */
  async log(dto: LogActivityDto): Promise<ActivityLog> {
    try {
      // Create activity log entry
      const log = this.activityLogRepository.create({
        projectId: dto.projectId || undefined,
        userId: dto.userId || undefined,
        event: dto.event,
        data: dto.data || {},
        ipAddress: this.sanitizeIpAddress(dto.ipAddress),
        userAgent: this.sanitizeUserAgent(dto.userAgent),
      });

      const savedLog = await this.activityLogRepository.save(log);

      this.logger.debug('Activity logged', {
        logId: savedLog.id,
        event: savedLog.event,
        projectId: savedLog.projectId,
        userId: savedLog.userId,
      });

      // Send webhook asynchronously (don't block the response)
      if (dto.projectId) {
        this.sendWebhookAsync(dto.projectId, savedLog);
      }

      return savedLog;
    } catch (error) {
      // Log error but don't fail the operation
      this.logger.error('Failed to log activity', error, 'ActivityLogService');
      
      // Return a minimal log object to prevent upstream failures
      return {
        id: 'error',
        event: dto.event,
        data: dto.data || {},
        createdAt: new Date(),
      } as ActivityLog;
    }
  }

  /**
   * Get activity logs with optional filters
   */
  async getLogs(
    projectId?: string,
    userId?: string,
    limit: number = API_CONSTANTS.DEFAULT_ACTIVITY_LOG_LIMIT,
  ): Promise<ActivityLog[]> {
    try {
      const query = this.activityLogRepository.createQueryBuilder('log');

      if (projectId) {
        query.where('log.projectId = :projectId', { projectId });
      }

      if (userId) {
        if (projectId) {
          query.andWhere('log.userId = :userId', { userId });
        } else {
          query.where('log.userId = :userId', { userId });
        }
      }

      // Enforce maximum limit
      const safeLimit = Math.min(
        Math.max(1, limit),
        API_CONSTANTS.MAX_ACTIVITY_LOG_LIMIT,
      );

      query.orderBy('log.createdAt', 'DESC').limit(safeLimit);

      return await query.getMany();
    } catch (error) {
      this.logger.error('Failed to get activity logs', error);
      return [];
    }
  }

  /**
   * Get logs for a specific event type
   */
  async getLogsByEvent(
    event: string,
    limit = API_CONSTANTS.DEFAULT_ACTIVITY_LOG_LIMIT,
  ): Promise<ActivityLog[]> {
    try {
      return await this.activityLogRepository.find({
        where: { event },
        order: { createdAt: 'DESC' },
        take: Math.min(limit, API_CONSTANTS.MAX_ACTIVITY_LOG_LIMIT),
      });
    } catch (error) {
      this.logger.error('Failed to get logs by event', error);
      return [];
    }
  }

  /**
   * Send webhook notification asynchronously
   */
  private sendWebhookAsync(projectId: string, log: ActivityLog): void {
    // Fire and forget - don't await
    this.sendWebhook(projectId, log).catch((error) => {
      this.logger.warn('Webhook delivery failed (async)', {
        projectId,
        logId: log.id,
        error: error instanceof Error ? error.message : String(error),
      });
    });
  }

  /**
   * Send webhook notification to project's webhook URL
   */
  private async sendWebhook(projectId: string, log: ActivityLog): Promise<void> {
    try {
      const project = await this.projectRepository.findOne({
        where: { id: projectId },
      });

      if (!project?.webhookUrl) {
        return;
      }

      // Validate webhook URL
      if (!this.isValidWebhookUrl(project.webhookUrl)) {
        this.logger.warn('Invalid webhook URL', {
          projectId,
          url: project.webhookUrl.substring(0, 50) + '...',
        });
        return;
      }

      // Prepare webhook payload
      const payload: WebhookPayload = {
        id: log.id,
        projectId: log.projectId,
        userId: log.userId,
        event: log.event,
        data: log.data,
        createdAt: log.createdAt,
      };

      // Send with retry logic
      await this.retryWebhook(project.webhookUrl, payload);

      this.logger.debug('Webhook delivered successfully', {
        projectId,
        event: log.event,
      });
    } catch (error) {
      this.logger.error('Webhook delivery failed', error);
      // Don't throw - webhook failures shouldn't affect the main operation
    }
  }

  /**
   * Retry webhook delivery with exponential backoff
   */
  private async retryWebhook(
    url: string,
    payload: WebhookPayload,
    maxRetries = WEBHOOK_CONSTANTS.MAX_RETRIES,
    initialDelay = WEBHOOK_CONSTANTS.INITIAL_DELAY,
  ): Promise<void> {
    let lastError: Error | undefined;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        await axios.post(url, payload, {
          timeout: WEBHOOK_CONSTANTS.TIMEOUT,
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'AuthFlow-Webhook/1.0',
            'X-Webhook-Event': payload.event,
            'X-Webhook-Timestamp': new Date().toISOString(),
          },
          // Don't follow redirects for security
          maxRedirects: 0,
          // Validate status
          validateStatus: (status) => status >= 200 && status < 300,
        });

        return; // Success
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        // Don't retry on client errors (4xx)
        if (error instanceof AxiosError && error.response?.status) {
          const status = error.response.status;
          if (status >= 400 && status < 500) {
            this.logger.warn('Webhook rejected by server', {
              url: url.substring(0, 50),
              status,
            });
            return;
          }
        }

        // Wait before retrying with exponential backoff
        if (attempt < maxRetries - 1) {
          const delay = initialDelay * Math.pow(2, attempt);
          await this.sleep(delay);
        }
      }
    }

    // All retries failed
    throw lastError || new Error('Webhook delivery failed after retries');
  }

  /**
   * Validate webhook URL
   */
  private isValidWebhookUrl(url: string): boolean {
    try {
      const parsed = new URL(url);
      
      // Only allow http and https
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        return false;
      }

      // Block internal/private IP ranges
      const hostname = parsed.hostname.toLowerCase();
      
      // Block localhost and loopback
      if (
        hostname === 'localhost' ||
        hostname === '127.0.0.1' ||
        hostname === '::1' ||
        hostname.endsWith('.local')
      ) {
        // Allow in development
        if (process.env.NODE_ENV === 'production') {
          return false;
        }
      }

      // Block private IP ranges in production
      if (process.env.NODE_ENV === 'production') {
        if (
          hostname.startsWith('10.') ||
          hostname.startsWith('192.168.') ||
          hostname.match(/^172\.(1[6-9]|2[0-9]|3[0-1])\./)
        ) {
          return false;
        }
      }

      // Check URL length
      if (url.length > WEBHOOK_CONSTANTS.MAX_URL_LENGTH) {
        return false;
      }

      return true;
    } catch {
      return false;
    }
  }

  /**
   * Sanitize IP address for logging
   */
  private sanitizeIpAddress(ip?: string): string | undefined {
    if (!ip) return undefined;
    
    // Remove any port numbers and trim
    const firstIp = ip.split(',')[0];
    if (!firstIp) return undefined;
    
    const sanitized = firstIp.trim().split(':')[0];
    if (!sanitized) return undefined;
    
    // Basic IP validation
    if (sanitized.match(/^[\d.]+$/) || sanitized.match(/^[\da-f:]+$/i)) {
      return sanitized;
    }
    
    return undefined;
  }

  /**
   * Sanitize user agent for logging
   */
  private sanitizeUserAgent(userAgent?: string): string | undefined {
    if (!userAgent) return undefined;
    
    // Truncate very long user agents
    const maxLength = 500;
    if (userAgent.length > maxLength) {
      return userAgent.substring(0, maxLength) + '...';
    }
    
    return userAgent;
  }

  /**
   * Sleep helper
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
