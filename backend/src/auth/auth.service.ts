import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThan } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import { User } from '../entities/user.entity';
import { RefreshToken } from '../entities/refresh-token.entity';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ActivityLogService } from '../activity-log/activity-log.service';
import { LoggerService } from '../common/logger/logger.service';
import {
  AUTH_CONSTANTS,
  ERROR_MESSAGES,
} from '../common/constants';
import {
  AuthResult,
  TokenPair,
  JwtPayload,
  ClientInfo,
} from '../common/types';

/**
 * Authentication service handling user registration, login, logout,
 * and token management with comprehensive security measures
 */
@Injectable()
export class AuthService {
  private readonly refreshTokenExpiresDays: number;

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepository: Repository<RefreshToken>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly activityLogService: ActivityLogService,
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext('AuthService');
    this.refreshTokenExpiresDays = parseInt(
      this.configService.get<string>('REFRESH_TOKEN_EXPIRES_DAYS') || 
      String(AUTH_CONSTANTS.DEFAULT_REFRESH_TOKEN_EXPIRES_DAYS),
    );
  }

  /**
   * Register a new user
   * @throws ConflictException if user already exists
   * @throws InternalServerErrorException on unexpected errors
   */
  async register(
    registerDto: RegisterDto,
    clientInfo?: ClientInfo,
  ): Promise<AuthResult> {
    const { email, password, name } = registerDto;

    this.logger.debug('Attempting user registration', { email });

    try {
      // Check if user already exists (case-insensitive)
      const existingUser = await this.userRepository.findOne({
        where: { email: email.toLowerCase() },
      });

      if (existingUser) {
        this.logger.warn('Registration failed - user already exists', { email });
        await this.logSecurityEvent('user.registration_failed', { 
          reason: 'duplicate_email',
          email,
        }, clientInfo);
        throw new ConflictException(ERROR_MESSAGES.USER_ALREADY_EXISTS);
      }

      // Hash password with secure salt rounds
      const hashedPassword = await bcrypt.hash(
        password,
        AUTH_CONSTANTS.BCRYPT_SALT_ROUNDS,
      );

      // Create user with sanitized data
      const user = this.userRepository.create({
        email: email.toLowerCase(),
        hashedPassword,
        name: name?.trim() || email.split('@')[0],
      });

      const savedUser = await this.userRepository.save(user);
      this.logger.log('User registered successfully', { userId: savedUser.id, email });

      // Generate tokens
      const tokens = await this.generateTokens(savedUser);

      // Log successful registration
      await this.activityLogService.log({
        userId: savedUser.id,
        event: 'user.registered',
        data: { email: savedUser.email },
        ipAddress: clientInfo?.ipAddress,
        userAgent: clientInfo?.userAgent,
      });

      return {
        user: savedUser,
        ...tokens,
      };
    } catch (error) {
      // Re-throw known exceptions
      if (error instanceof ConflictException) {
        throw error;
      }

      // Log and wrap unexpected errors
      this.logger.error('Registration failed unexpectedly', error);
      throw new InternalServerErrorException(ERROR_MESSAGES.INTERNAL_ERROR);
    }
  }

  /**
   * Authenticate user and generate tokens
   * @throws UnauthorizedException for invalid credentials
   */
  async login(
    loginDto: LoginDto,
    clientInfo?: ClientInfo,
  ): Promise<AuthResult> {
    const { email, password } = loginDto;

    this.logger.debug('Login attempt', { email });

    try {
      // Find user by email (case-insensitive)
      const user = await this.userRepository.findOne({
        where: { email: email.toLowerCase() },
      });

      // Use constant-time comparison to prevent timing attacks
      if (!user || !user.hashedPassword) {
        // Still do a dummy hash compare to prevent timing attacks
        await bcrypt.compare(password, '$2b$12$dummyhashfortimingatttack');
        
        this.logger.warn('Login failed - user not found', { email });
        await this.logSecurityEvent('user.login_failed', {
          reason: 'user_not_found',
          email,
        }, clientInfo);
        
        throw new UnauthorizedException(ERROR_MESSAGES.INVALID_CREDENTIALS);
      }

      // Verify password
      const isPasswordValid = await bcrypt.compare(password, user.hashedPassword);

      if (!isPasswordValid) {
        this.logger.warn('Login failed - invalid password', { email, userId: user.id });
        await this.logSecurityEvent('user.login_failed', {
          reason: 'invalid_password',
          userId: user.id,
        }, clientInfo);
        
        throw new UnauthorizedException(ERROR_MESSAGES.INVALID_CREDENTIALS);
      }

      // Generate tokens
      const tokens = await this.generateTokens(user);

      this.logger.log('User logged in successfully', { userId: user.id, email });

      // Log successful login
      await this.activityLogService.log({
        userId: user.id,
        event: 'user.login',
        data: { email: user.email },
        ipAddress: clientInfo?.ipAddress,
        userAgent: clientInfo?.userAgent,
      });

      return {
        user,
        ...tokens,
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }

      this.logger.error('Login failed unexpectedly', error);
      throw new InternalServerErrorException(ERROR_MESSAGES.INTERNAL_ERROR);
    }
  }

  /**
   * Refresh access token using a valid refresh token
   * Implements token rotation for security
   * @throws UnauthorizedException for invalid or expired tokens
   */
  async refreshToken(
    refreshTokenString: string,
    clientInfo?: ClientInfo,
  ): Promise<TokenPair> {
    this.logger.debug('Token refresh attempt');

    try {
      // Find the refresh token
      const refreshToken = await this.refreshTokenRepository.findOne({
        where: { token: refreshTokenString },
        relations: ['user'],
      });

      // Validate token exists and is not revoked
      if (!refreshToken) {
        this.logger.warn('Token refresh failed - token not found');
        await this.logSecurityEvent('token.refresh_failed', {
          reason: 'token_not_found',
        }, clientInfo);
        throw new UnauthorizedException(ERROR_MESSAGES.INVALID_TOKEN);
      }

      if (refreshToken.revoked) {
        // Token reuse detected - potential security breach
        this.logger.warn('Token reuse detected - revoking all user tokens', {
          userId: refreshToken.userId,
        });
        await this.logSecurityEvent('security.token_reuse_detected', {
          userId: refreshToken.userId,
        }, clientInfo);
        
        // Revoke ALL refresh tokens for this user (security measure)
        await this.revokeAllUserTokens(refreshToken.userId);
        
        throw new UnauthorizedException(ERROR_MESSAGES.SESSION_EXPIRED);
      }

      // Check expiration
      if (new Date() > refreshToken.expiresAt) {
        this.logger.warn('Token refresh failed - token expired', {
          userId: refreshToken.userId,
        });
        
        // Mark as revoked
        refreshToken.revoked = true;
        refreshToken.revokedAt = new Date();
        await this.refreshTokenRepository.save(refreshToken);
        
        throw new UnauthorizedException(ERROR_MESSAGES.TOKEN_EXPIRED);
      }

      const user = refreshToken.user;
      if (!user) {
        this.logger.error('Token refresh failed - user not found for token');
        throw new UnauthorizedException(ERROR_MESSAGES.INVALID_TOKEN);
      }

      // Revoke old token (token rotation)
      refreshToken.revoked = true;
      refreshToken.revokedAt = new Date();
      await this.refreshTokenRepository.save(refreshToken);

      // Generate new tokens
      const tokens = await this.generateTokens(user);

      this.logger.debug('Token refreshed successfully', { userId: user.id });

      // Log token refresh
      await this.activityLogService.log({
        userId: user.id,
        event: 'token.refreshed',
        data: {},
        ipAddress: clientInfo?.ipAddress,
        userAgent: clientInfo?.userAgent,
      });

      return tokens;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }

      this.logger.error('Token refresh failed unexpectedly', error);
      throw new InternalServerErrorException(ERROR_MESSAGES.INTERNAL_ERROR);
    }
  }

  /**
   * Logout user by revoking refresh token
   */
  async logout(
    refreshTokenString: string,
    userId: string,
    clientInfo?: ClientInfo,
  ): Promise<void> {
    this.logger.debug('Logout attempt', { userId });

    try {
      // Find and revoke the refresh token
      const refreshToken = await this.refreshTokenRepository.findOne({
        where: { token: refreshTokenString, userId },
      });

      if (refreshToken && !refreshToken.revoked) {
        refreshToken.revoked = true;
        refreshToken.revokedAt = new Date();
        await this.refreshTokenRepository.save(refreshToken);
      }

      this.logger.log('User logged out successfully', { userId });

      // Log logout
      await this.activityLogService.log({
        userId,
        event: 'user.logout',
        data: {},
        ipAddress: clientInfo?.ipAddress,
        userAgent: clientInfo?.userAgent,
      });
    } catch (error) {
      // Don't fail logout on errors, just log
      this.logger.error('Logout error (non-fatal)', error);
    }
  }

  /**
   * Validate user by ID for JWT strategy
   */
  async validateUser(userId: string): Promise<User | null> {
    try {
      const user = await this.userRepository.findOne({
        where: { id: userId },
        relations: ['projectUsers', 'projectUsers.project'],
      });
      return user || null;
    } catch (error) {
      this.logger.error('User validation failed', error);
      return null;
    }
  }

  /**
   * Generate JWT access token and refresh token
   */
  private async generateTokens(user: User): Promise<TokenPair> {
    // Clean up old tokens for this user (keep only recent active ones)
    await this.cleanupOldTokens(user.id);

    // Get user's projects and roles for JWT payload
    const userWithProjects = await this.userRepository.findOne({
      where: { id: user.id },
      relations: ['projectUsers', 'projectUsers.project'],
    });

    const projects = userWithProjects?.projectUsers?.map((pu) => ({
      id: pu.project.id,
      role: pu.role,
    })) || [];

    // Generate access token
    const payload: Omit<JwtPayload, 'iat' | 'exp'> = {
      sub: user.id,
      email: user.email,
      projects: projects as JwtPayload['projects'],
    };

    const accessToken = this.jwtService.sign(payload);

    // Generate refresh token
    const refreshTokenValue = randomUUID();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + this.refreshTokenExpiresDays);

    const refreshToken = this.refreshTokenRepository.create({
      userId: user.id,
      token: refreshTokenValue,
      expiresAt,
    });

    await this.refreshTokenRepository.save(refreshToken);

    return {
      accessToken,
      refreshToken: refreshTokenValue,
    };
  }

  /**
   * Revoke all refresh tokens for a user (security measure)
   */
  private async revokeAllUserTokens(userId: string): Promise<void> {
    await this.refreshTokenRepository.update(
      { userId, revoked: false },
      { revoked: true, revokedAt: new Date() },
    );
    this.logger.warn('All refresh tokens revoked for user', { userId });
  }

  /**
   * Clean up old tokens, keeping only the most recent active ones
   */
  private async cleanupOldTokens(userId: string): Promise<void> {
    try {
      // Get all active tokens for user
      const activeTokens = await this.refreshTokenRepository.find({
        where: {
          userId,
          revoked: false,
          expiresAt: MoreThan(new Date()),
        },
        order: { createdAt: 'DESC' },
      });

      // If user has more than max allowed tokens, revoke oldest ones
      if (activeTokens.length >= AUTH_CONSTANTS.MAX_REFRESH_TOKENS_PER_USER) {
        const tokensToRevoke = activeTokens.slice(AUTH_CONSTANTS.MAX_REFRESH_TOKENS_PER_USER - 1);
        
        for (const token of tokensToRevoke) {
          token.revoked = true;
          token.revokedAt = new Date();
        }
        
        await this.refreshTokenRepository.save(tokensToRevoke);
        this.logger.debug('Cleaned up old refresh tokens', {
          userId,
          revokedCount: tokensToRevoke.length,
        });
      }

      // Also clean up expired tokens periodically
      await this.refreshTokenRepository.delete({
        userId,
        expiresAt: MoreThan(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)), // Older than 30 days
        revoked: true,
      });
    } catch (error) {
      // Non-fatal error
      this.logger.error('Failed to cleanup old tokens', error);
    }
  }

  /**
   * Log security-related events
   */
  private async logSecurityEvent(
    event: string,
    data: Record<string, unknown>,
    clientInfo?: ClientInfo,
  ): Promise<void> {
    try {
      await this.activityLogService.log({
        event,
        data,
        ipAddress: clientInfo?.ipAddress,
        userAgent: clientInfo?.userAgent,
      });
    } catch (error) {
      // Don't fail on logging errors
      this.logger.error('Failed to log security event', error);
    }
  }
}
