import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Req } from '@nestjs/common';
import { ParseUUIDPipe } from '../common/pipes/parse-uuid.pipe';
import { LoggerService } from '../common/logger/logger.service';
import { AuthenticatedRequest, SafeUser, ClientInfo } from '../common/types';
import { User } from '../entities/user.entity';
import { Request as ExpressRequest } from 'express';

/**
 * Users controller for user profile operations
 * All routes require authentication
 */
@Controller('api/users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext('UsersController');
  }

  /**
   * Get current authenticated user's profile
   */
  @Get('me')
  async getMe(@Req() req: AuthenticatedRequest): Promise<User> {
    this.logger.debug('Get current user request', { userId: req.user.id });
    return this.usersService.findOne(req.user.id);
  }

  /**
   * Get a user by ID
   * Returns sanitized user data
   */
  @Get(':id')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<SafeUser> {
    this.logger.debug('Get user by ID request', { userId: id, requestingUser: req.user.id });
    return this.usersService.findOneSafe(id);
  }

  /**
   * Get all users in a project
   * Requesting user must be a member of the project
   */
  @Get('project/:projectId')
  async getProjectUsers(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<SafeUser[]> {
    const userId = req.user.id;
    const clientInfo = this.getClientInfo(req);
    this.logger.debug('Get project users request', { projectId, userId });
    return this.usersService.getProjectUsers(projectId, userId, clientInfo);
  }

  /**
   * Extract client information from request for logging
   */
  private getClientInfo(req: ExpressRequest): ClientInfo {
    const forwardedFor = req.headers['x-forwarded-for'];
    let ipAddress: string | undefined;

    if (forwardedFor) {
      const firstIp = Array.isArray(forwardedFor)
        ? forwardedFor[0]
        : forwardedFor.split(',')[0];
      ipAddress = firstIp?.trim();
    } else {
      ipAddress = req.ip || req.socket?.remoteAddress;
    }

    return {
      ipAddress,
      userAgent: req.headers['user-agent'],
    };
  }
}
