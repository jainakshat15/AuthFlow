import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Request } from 'express';
import { Project } from '../../entities/project.entity';
import { User } from '../../entities/user.entity';
import { ProjectUser } from '../../entities/project-user.entity';
import { ActivityLogService } from '../../activity-log/activity-log.service';
import { LoggerService } from '../../common/logger/logger.service';
import { ERROR_MESSAGES, REGEX_PATTERNS } from '../../common/constants';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

/**
 * API Key Guard for external API authentication
 * - Validates API key from X-API-Key header
 * - Creates user in project_user if not exists
 * - Logs all authentication events
 */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    @InjectRepository(Project)
    private readonly projectRepository: Repository<Project>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(ProjectUser)
    private readonly projectUserRepository: Repository<ProjectUser>,
    private readonly activityLogService: ActivityLogService,
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext('ApiKeyGuard');
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Check for @Public() decorator
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const apiKey = this.extractApiKey(request);
    const clientInfo = this.getClientInfo(request);

    if (!apiKey) {
      this.logger.warn('API key authentication failed - no key provided', {
        ip: clientInfo.ipAddress,
      });
      throw new UnauthorizedException(ERROR_MESSAGES.UNAUTHORIZED);
    }

    // Validate API key format
    if (!REGEX_PATTERNS.API_KEY.test(apiKey)) {
      this.logger.warn('API key authentication failed - invalid format', {
        ip: clientInfo.ipAddress,
      });
      await this.logAuthFailure('api_key.invalid_format', clientInfo);
      throw new UnauthorizedException(ERROR_MESSAGES.INVALID_TOKEN);
    }

    // Find project by API key
    const project = await this.projectRepository.findOne({
      where: { apiKey, isActive: true },
    });

    if (!project) {
      this.logger.warn('API key authentication failed - project not found', {
        ip: clientInfo.ipAddress,
      });
      await this.logAuthFailure('api_key.project_not_found', clientInfo);
      throw new UnauthorizedException(ERROR_MESSAGES.INVALID_TOKEN);
    }

    // Check if request has user email for user association
    const userEmail = this.extractUserEmail(request);
    let user: User | null = null;

    if (userEmail) {
      user = await this.getOrCreateProjectUser(project.id, userEmail, clientInfo);
    }

    // Attach project and user to request
    (request as RequestWithProject).project = project;
    (request as RequestWithProject).apiKeyUser = user;

    // Log successful authentication
    await this.activityLogService.log({
      projectId: project.id,
      userId: user?.id,
      event: 'api_key.authenticated',
      data: {
        projectName: project.name,
        userEmail: userEmail || undefined,
      },
      ipAddress: clientInfo.ipAddress,
      userAgent: clientInfo.userAgent,
    });

    this.logger.debug('API key authentication successful', {
      projectId: project.id,
      userId: user?.id,
    });

    return true;
  }

  /**
   * Extract API key from request headers
   */
  private extractApiKey(request: Request): string | undefined {
    const apiKey = request.headers['x-api-key'];
    if (Array.isArray(apiKey)) {
      return apiKey[0];
    }
    return apiKey;
  }

  /**
   * Extract user email from request (body or header)
   */
  private extractUserEmail(request: Request): string | undefined {
    // Try from body
    const body = request.body as Record<string, unknown> | undefined;
    if (body?.email && typeof body.email === 'string') {
      return body.email.toLowerCase().trim();
    }

    // Try from header
    const emailHeader = request.headers['x-user-email'];
    if (emailHeader && typeof emailHeader === 'string') {
      return emailHeader.toLowerCase().trim();
    }

    return undefined;
  }

  /**
   * Get or create user and add to project_user
   */
  private async getOrCreateProjectUser(
    projectId: string,
    email: string,
    clientInfo: ClientInfoLocal,
  ): Promise<User> {
    // Find or create user
    let user = await this.userRepository.findOne({
      where: { email: email.toLowerCase() },
    });

    const isNewUser = !user;

    if (!user) {
      // Create new user (without password - API key authenticated)
      user = this.userRepository.create({
        email: email.toLowerCase(),
        name: email.split('@')[0],
        emailVerified: false, // Not verified via API key
      });
      user = await this.userRepository.save(user);

      this.logger.log('Created new user via API key', {
        userId: user.id,
        email: user.email,
        projectId,
      });

      // Log user creation
      await this.activityLogService.log({
        projectId,
        userId: user.id,
        event: 'user.created_via_api_key',
        data: { email: user.email },
        ipAddress: clientInfo.ipAddress,
        userAgent: clientInfo.userAgent,
      });
    }

    // Check if user is already in project
    const existingProjectUser = await this.projectUserRepository.findOne({
      where: { projectId, userId: user.id },
    });

    if (!existingProjectUser) {
      // Add user to project as member
      const projectUser = this.projectUserRepository.create({
        projectId,
        userId: user.id,
        role: 'member', // Default role for API key created users
      });
      await this.projectUserRepository.save(projectUser);

      this.logger.log('Added user to project via API key', {
        userId: user.id,
        projectId,
        role: 'member',
      });

      // Log project membership creation
      await this.activityLogService.log({
        projectId,
        userId: user.id,
        event: 'project_user.created_via_api_key',
        data: {
          email: user.email,
          role: 'member',
          isNewUser,
        },
        ipAddress: clientInfo.ipAddress,
        userAgent: clientInfo.userAgent,
      });
    }

    return user;
  }

  /**
   * Log authentication failure
   */
  private async logAuthFailure(
    reason: string,
    clientInfo: ClientInfoLocal,
  ): Promise<void> {
    await this.activityLogService.log({
      event: 'api_key.auth_failed',
      data: { reason },
      ipAddress: clientInfo.ipAddress,
      userAgent: clientInfo.userAgent,
    });
  }

  /**
   * Extract client info from request
   */
  private getClientInfo(request: Request): ClientInfoLocal {
    const forwardedFor = request.headers['x-forwarded-for'];
    let ipAddress: string | undefined;

    if (forwardedFor) {
      const firstIp = Array.isArray(forwardedFor)
        ? forwardedFor[0]
        : forwardedFor.split(',')[0];
      ipAddress = firstIp?.trim();
    } else {
      ipAddress = request.ip || request.socket?.remoteAddress;
    }

    return {
      ipAddress,
      userAgent: request.headers['user-agent'],
    };
  }
}

/**
 * Extended request type with project and user
 */
export interface RequestWithProject extends Request {
  project: Project;
  apiKeyUser: User | null;
}

interface ClientInfoLocal {
  ipAddress?: string;
  userAgent?: string;
}
