import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  UseGuards,
  Patch,
  Query,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { CreateProjectDto, UpdateProjectDto } from './dto/create-project.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Req } from '@nestjs/common';
import { ParseUUIDPipe } from '../common/pipes/parse-uuid.pipe';
import { LoggerService } from '../common/logger/logger.service';
import { API_CONSTANTS } from '../common/constants';
import { AuthenticatedRequest } from '../common/types';
import { Project } from '../entities/project.entity';
import { ActivityLog } from '../entities/activity-log.entity';

/**
 * Projects controller for managing user projects
 * All routes require authentication
 */
@Controller('api/projects')
@UseGuards(JwtAuthGuard)
export class ProjectsController {
  constructor(
    private readonly projectsService: ProjectsService,
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext('ProjectsController');
  }

  /**
   * Create a new project
   * User becomes admin of the created project
   */
  @Post()
  async create(
    @Body() createProjectDto: CreateProjectDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<Project> {
    const userId = req.user.id;
    this.logger.debug('Create project request', { userId });
    return this.projectsService.create(userId, createProjectDto);
  }

  /**
   * Get all projects for the authenticated user
   */
  @Get()
  async findAll(@Req() req: AuthenticatedRequest): Promise<Project[]> {
    const userId = req.user.id;
    this.logger.debug('Get all projects request', { userId });
    return this.projectsService.findAll(userId);
  }

  /**
   * Get a single project by ID
   * User must be a member of the project
   */
  @Get(':id')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<Project> {
    const userId = req.user.id;
    this.logger.debug('Get project request', { projectId: id, userId });
    return this.projectsService.findOne(id, userId);
  }

  /**
   * Update a project
   * Only admins can update projects
   */
  @Put(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateData: UpdateProjectDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<Project> {
    const userId = req.user.id;
    this.logger.debug('Update project request', { projectId: id, userId });
    return this.projectsService.update(id, userId, updateData);
  }

  /**
   * Regenerate API key for a project
   * Only admins can regenerate API keys
   */
  @Patch(':id/regenerate-api-key')
  async regenerateApiKey(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ apiKey: string }> {
    const userId = req.user.id;
    this.logger.debug('Regenerate API key request', { projectId: id, userId });
    const apiKey = await this.projectsService.regenerateApiKey(id, userId);
    return { apiKey };
  }

  /**
   * Get activity logs for a project
   * User must be a member of the project
   */
  @Get(':id/activity')
  async getActivityLogs(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('limit', new DefaultValuePipe(API_CONSTANTS.DEFAULT_ACTIVITY_LOG_LIMIT), ParseIntPipe)
    limit: number,
    @Req() req: AuthenticatedRequest,
  ): Promise<ActivityLog[]> {
    const userId = req.user.id;
    this.logger.debug('Get activity logs request', { projectId: id, userId, limit });
    return this.projectsService.getActivityLogs(id, userId, limit);
  }
}
