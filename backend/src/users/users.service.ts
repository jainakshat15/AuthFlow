import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../entities/user.entity';
import { ProjectUser } from '../entities/project-user.entity';
import { ActivityLogService } from '../activity-log/activity-log.service';
import { LoggerService } from '../common/logger/logger.service';
import { ERROR_MESSAGES } from '../common/constants';
import { SafeUser, ClientInfo } from '../common/types';

/**
 * Users service for user profile and project membership operations
 */
@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(ProjectUser)
    private readonly projectUserRepository: Repository<ProjectUser>,
    private readonly activityLogService: ActivityLogService,
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext('UsersService');
  }

  /**
   * Find a user by ID
   * Returns user with project memberships
   */
  async findOne(userId: string): Promise<User> {
    this.logger.debug('Finding user', { userId });

    try {
      const user = await this.userRepository.findOne({
        where: { id: userId },
        relations: ['projectUsers', 'projectUsers.project'],
      });

      if (!user) {
        this.logger.warn('User not found', { userId });
        throw new NotFoundException(ERROR_MESSAGES.USER_NOT_FOUND);
      }

      return user;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }

      this.logger.error('Failed to find user', error);
      throw new InternalServerErrorException(ERROR_MESSAGES.INTERNAL_ERROR);
    }
  }

  /**
   * Get a user by ID with sensitive data removed
   * For public profile viewing
   */
  async findOneSafe(userId: string): Promise<SafeUser> {
    const user = await this.findOne(userId);
    
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  /**
   * Get all users in a project
   * Requires the requesting user to be a member of the project
   */
  async getProjectUsers(
    projectId: string,
    requestingUserId: string,
    clientInfo?: ClientInfo,
  ): Promise<SafeUser[]> {
    this.logger.debug('Getting project users', { projectId, requestingUserId });

    try {
      // Verify requesting user has access to project
      const requestingUserMembership = await this.projectUserRepository.findOne({
        where: { projectId, userId: requestingUserId },
      });

      if (!requestingUserMembership) {
        this.logger.warn('Project users access denied - not a member', {
          projectId,
          requestingUserId,
        });
        
        // Log access denied
        await this.activityLogService.log({
          projectId,
          userId: requestingUserId,
          event: 'user.access_denied',
          data: { resource: 'project_users', reason: 'not_member' },
          ipAddress: clientInfo?.ipAddress,
          userAgent: clientInfo?.userAgent,
        });
        
        throw new ForbiddenException(ERROR_MESSAGES.PROJECT_ACCESS_DENIED);
      }

      // Get all project members
      const projectUsers = await this.projectUserRepository.find({
        where: { projectId },
        relations: ['user'],
        order: { createdAt: 'ASC' },
      });

      // Log project users access
      await this.activityLogService.log({
        projectId,
        userId: requestingUserId,
        event: 'user.viewed_project_users',
        data: { userCount: projectUsers.length },
        ipAddress: clientInfo?.ipAddress,
        userAgent: clientInfo?.userAgent,
      });

      // Return safe user data only
      return projectUsers
        .filter((pu) => pu.user !== null)
        .map((pu) => ({
          id: pu.user.id,
          email: pu.user.email,
          name: pu.user.name,
          emailVerified: pu.user.emailVerified,
          createdAt: pu.user.createdAt,
          updatedAt: pu.user.updatedAt,
          role: pu.role, // Include role in project
        }));
    } catch (error) {
      if (error instanceof ForbiddenException) {
        throw error;
      }

      this.logger.error('Failed to get project users', error);
      throw new InternalServerErrorException(ERROR_MESSAGES.INTERNAL_ERROR);
    }
  }

  /**
   * Check if user exists
   */
  async exists(userId: string): Promise<boolean> {
    try {
      const count = await this.userRepository.count({
        where: { id: userId },
      });
      return count > 0;
    } catch (error) {
      this.logger.error('Failed to check user existence', error);
      return false;
    }
  }

  /**
   * Find user by email
   */
  async findByEmail(email: string): Promise<User | null> {
    try {
      return await this.userRepository.findOne({
        where: { email: email.toLowerCase() },
      });
    } catch (error) {
      this.logger.error('Failed to find user by email', error);
      return null;
    }
  }
}
