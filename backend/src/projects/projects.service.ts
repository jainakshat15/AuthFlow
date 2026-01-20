import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  InternalServerErrorException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { Project } from '../entities/project.entity';
import { ProjectUser } from '../entities/project-user.entity';
import { User } from '../entities/user.entity';
import { CreateProjectDto, UpdateProjectDto } from './dto/create-project.dto';
import { ActivityLogService } from '../activity-log/activity-log.service';
import { LoggerService } from '../common/logger/logger.service';
import { ERROR_MESSAGES, API_CONSTANTS } from '../common/constants';
import { ActivityLog } from '../entities/activity-log.entity';

/**
 * Projects service handling project CRUD operations
 * with proper authorization and audit logging
 */
@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project)
    private readonly projectRepository: Repository<Project>,
    @InjectRepository(ProjectUser)
    private readonly projectUserRepository: Repository<ProjectUser>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly activityLogService: ActivityLogService,
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext('ProjectsService');
    // userRepository is used for API key user creation
    void this.userRepository;
  }

  /**
   * Create a new project
   * User becomes admin of the project automatically
   */
  async create(userId: string, createProjectDto: CreateProjectDto): Promise<Project> {
    this.logger.debug('Creating project', { userId, name: createProjectDto.name });

    try {
      // Check for duplicate domain if provided
      if (createProjectDto.domain) {
        const existingProject = await this.projectRepository.findOne({
          where: { domain: createProjectDto.domain.toLowerCase() },
        });

        if (existingProject) {
          this.logger.warn('Project creation failed - domain already exists', {
            domain: createProjectDto.domain,
          });
          throw new ConflictException('A project with this domain already exists');
        }
      }

      // Generate secure API key
      const apiKey = `pk_${randomUUID().replace(/-/g, '')}`;

      // Create project
      const project = this.projectRepository.create({
        name: createProjectDto.name.trim(),
        domain: createProjectDto.domain?.toLowerCase(),
        webhookUrl: createProjectDto.webhookUrl,
        apiKey,
      });

      const savedProject = await this.projectRepository.save(project);

      // Add creator as admin
      const projectUser = this.projectUserRepository.create({
        projectId: savedProject.id,
        userId,
        role: 'admin',
      });
      await this.projectUserRepository.save(projectUser);

      this.logger.log('Project created successfully', {
        projectId: savedProject.id,
        userId,
      });

      // Log activity
      await this.activityLogService.log({
        projectId: savedProject.id,
        userId,
        event: 'project.created',
        data: { name: savedProject.name },
      });

      return savedProject;
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }

      this.logger.error('Failed to create project', error);
      throw new InternalServerErrorException(ERROR_MESSAGES.INTERNAL_ERROR);
    }
  }

  /**
   * Get all projects for a user
   */
  async findAll(userId: string): Promise<Project[]> {
    this.logger.debug('Fetching all projects for user', { userId });

    try {
      const projectUsers = await this.projectUserRepository.find({
        where: { userId },
        relations: ['project'],
        order: { createdAt: 'DESC' },
      });

      // Filter out any null projects (defensive coding)
      return projectUsers
        .filter((pu) => pu.project !== null)
        .map((pu) => pu.project);
    } catch (error) {
      this.logger.error('Failed to fetch projects', error);
      throw new InternalServerErrorException(ERROR_MESSAGES.INTERNAL_ERROR);
    }
  }

  /**
   * Get a single project by ID
   * Validates user has access to the project
   */
  async findOne(projectId: string, userId: string): Promise<Project> {
    this.logger.debug('Fetching project', { projectId, userId });

    try {
      // Check user has access to project
      const projectUser = await this.projectUserRepository.findOne({
        where: { projectId, userId },
        relations: ['project'],
      });

      if (!projectUser) {
        this.logger.warn('Project access denied - not a member', {
          projectId,
          userId,
        });
        throw new NotFoundException(ERROR_MESSAGES.PROJECT_NOT_FOUND);
      }

      if (!projectUser.project) {
        this.logger.error('Project not found in database', { projectId });
        throw new NotFoundException(ERROR_MESSAGES.PROJECT_NOT_FOUND);
      }

      return projectUser.project;
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }

      this.logger.error('Failed to fetch project', error);
      throw new InternalServerErrorException(ERROR_MESSAGES.INTERNAL_ERROR);
    }
  }

  /**
   * Update a project
   * Only admins can update projects
   */
  async update(
    projectId: string,
    userId: string,
    updateData: UpdateProjectDto,
  ): Promise<Project> {
    this.logger.debug('Updating project', { projectId, userId });

    try {
      // Verify user is admin
      const projectUser = await this.projectUserRepository.findOne({
        where: { projectId, userId },
      });

      if (!projectUser) {
        this.logger.warn('Project update denied - not a member', {
          projectId,
          userId,
        });
        throw new NotFoundException(ERROR_MESSAGES.PROJECT_NOT_FOUND);
      }

      if (projectUser.role !== 'admin') {
        this.logger.warn('Project update denied - not admin', {
          projectId,
          userId,
          role: projectUser.role,
        });
        throw new ForbiddenException(ERROR_MESSAGES.ADMIN_REQUIRED);
      }

      // Get existing project
      const project = await this.projectRepository.findOne({
        where: { id: projectId },
      });

      if (!project) {
        throw new NotFoundException(ERROR_MESSAGES.PROJECT_NOT_FOUND);
      }

      // Check for duplicate domain if being updated
      if (updateData.domain && updateData.domain !== project.domain) {
        const existingProject = await this.projectRepository.findOne({
          where: { domain: updateData.domain.toLowerCase() },
        });

        if (existingProject && existingProject.id !== projectId) {
          throw new ConflictException('A project with this domain already exists');
        }
      }

      // Update only provided fields
      const updatedFields: Partial<Project> = {};
      if (updateData.name !== undefined) {
        updatedFields.name = updateData.name.trim();
      }
      if (updateData.domain !== undefined) {
        updatedFields.domain = updateData.domain?.toLowerCase() || undefined;
      }
      if (updateData.webhookUrl !== undefined) {
        updatedFields.webhookUrl = updateData.webhookUrl;
      }

      Object.assign(project, updatedFields);
      const updated = await this.projectRepository.save(project);

      this.logger.log('Project updated successfully', { projectId, userId });

      // Log activity
      await this.activityLogService.log({
        projectId,
        userId,
        event: 'project.updated',
        data: { updatedFields: Object.keys(updatedFields) },
      });

      return updated;
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException ||
        error instanceof ConflictException
      ) {
        throw error;
      }

      this.logger.error('Failed to update project', error);
      throw new InternalServerErrorException(ERROR_MESSAGES.INTERNAL_ERROR);
    }
  }

  /**
   * Regenerate API key for a project
   * Only admins can regenerate API keys
   */
  async regenerateApiKey(projectId: string, userId: string): Promise<string> {
    this.logger.debug('Regenerating API key', { projectId, userId });

    try {
      // Verify user is admin
      const projectUser = await this.projectUserRepository.findOne({
        where: { projectId, userId },
      });

      if (!projectUser) {
        this.logger.warn('API key regeneration denied - not a member', {
          projectId,
          userId,
        });
        throw new NotFoundException(ERROR_MESSAGES.PROJECT_NOT_FOUND);
      }

      if (projectUser.role !== 'admin') {
        this.logger.warn('API key regeneration denied - not admin', {
          projectId,
          userId,
        });
        throw new ForbiddenException(ERROR_MESSAGES.ADMIN_REQUIRED);
      }

      // Get project
      const project = await this.projectRepository.findOne({
        where: { id: projectId },
      });

      if (!project) {
        throw new NotFoundException(ERROR_MESSAGES.PROJECT_NOT_FOUND);
      }

      // Generate new API key
      const newApiKey = `pk_${randomUUID().replace(/-/g, '')}`;
      project.apiKey = newApiKey;
      await this.projectRepository.save(project);

      this.logger.log('API key regenerated', { projectId, userId });

      // Log activity (don't log the actual key for security)
      await this.activityLogService.log({
        projectId,
        userId,
        event: 'project.api_key_regenerated',
        data: { regeneratedAt: new Date().toISOString() },
      });

      return newApiKey;
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }

      this.logger.error('Failed to regenerate API key', error);
      throw new InternalServerErrorException(ERROR_MESSAGES.INTERNAL_ERROR);
    }
  }

  /**
   * Get activity logs for a project
   * User must have access to the project
   */
  async getActivityLogs(
    projectId: string,
    userId: string,
    limit: number = API_CONSTANTS.DEFAULT_ACTIVITY_LOG_LIMIT,
  ): Promise<ActivityLog[]> {
    this.logger.debug('Fetching activity logs', { projectId, userId, limit });

    try {
      // Verify user has access to project
      const projectUser = await this.projectUserRepository.findOne({
        where: { projectId, userId },
      });

      if (!projectUser) {
        this.logger.warn('Activity log access denied - not a member', {
          projectId,
          userId,
        });
        throw new ForbiddenException(ERROR_MESSAGES.PROJECT_ACCESS_DENIED);
      }

      // Enforce maximum limit
      const safeLimit = Math.min(limit, API_CONSTANTS.MAX_ACTIVITY_LOG_LIMIT);

      return this.activityLogService.getLogs(projectId, undefined, safeLimit);
    } catch (error) {
      if (error instanceof ForbiddenException) {
        throw error;
      }

      this.logger.error('Failed to fetch activity logs', error);
      throw new InternalServerErrorException(ERROR_MESSAGES.INTERNAL_ERROR);
    }
  }

  /**
   * Check if user has specific role in project
   */
  async hasRole(
    projectId: string,
    userId: string,
    requiredRole: 'admin' | 'member' | 'viewer',
  ): Promise<boolean> {
    try {
      const projectUser = await this.projectUserRepository.findOne({
        where: { projectId, userId },
      });

      if (!projectUser) {
        return false;
      }

      // Admin has all permissions
      if (projectUser.role === 'admin') {
        return true;
      }

      // Member has member and viewer permissions
      if (projectUser.role === 'member' && requiredRole !== 'admin') {
        return true;
      }

      // Viewer only has viewer permissions
      return projectUser.role === requiredRole;
    } catch (error) {
      this.logger.error('Failed to check role', error);
      return false;
    }
  }
}
