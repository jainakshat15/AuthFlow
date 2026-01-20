import {
  Controller,
  Post,
  Body,
  Res,
  Req,
  HttpCode,
  HttpStatus,
  UseGuards,
  Get,
} from '@nestjs/common';
import { Response } from 'express';
import { Request as ExpressRequest } from 'express';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { Public } from './decorators/public.decorator';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { LoggerService } from '../common/logger/logger.service';
import {
  ThrottleAuth,
  ThrottleRegister,
  ThrottleRefresh,
} from '../common/decorators/throttle.decorator';
import {
  COOKIE_NAMES,
  COOKIE_OPTIONS,
  AUTH_CONSTANTS,
} from '../common/constants';
import { AuthenticatedRequest, ClientInfo, UserWithProjects } from '../common/types';

/**
 * Authentication controller handling user authentication endpoints
 * All public endpoints have rate limiting applied
 */
@Controller('api/auth')
export class AuthController {
  private readonly isProduction: boolean;
  private readonly cookieDomain: string | undefined;
  private readonly refreshTokenMaxAge: number;
  private readonly cookieSameSite: 'strict' | 'lax' | 'none';
  private readonly cookieSecure: boolean;

  constructor(
    private readonly authService: AuthService,
    configService: ConfigService,
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext('AuthController');
    this.isProduction = configService.get('NODE_ENV') === 'production';
    this.refreshTokenMaxAge = 
      parseInt(configService.get('REFRESH_TOKEN_EXPIRES_DAYS') || String(AUTH_CONSTANTS.DEFAULT_REFRESH_TOKEN_EXPIRES_DAYS)) * 
      24 * 60 * 60 * 1000;
    
    // Cookie Domain configuration
    // In development (localhost), don't set a domain - let browser default to current host
    // Only set domain in production for cross-subdomain cookie sharing
    const configuredDomain = configService.get<string>('COOKIE_DOMAIN');
    if (this.isProduction && configuredDomain) {
      this.cookieDomain = configuredDomain;
    } else {
      // Don't set domain for localhost - browsers handle this automatically
      this.cookieDomain = undefined;
    }
    
    // Cookie SameSite configuration
    // For cross-origin requests (e.g., frontend on localhost:3000, backend on localhost:3001),
    // set COOKIE_SAME_SITE=none and COOKIE_SECURE=true in your .env file
    const sameSite = configService.get<string>('COOKIE_SAME_SITE')?.toLowerCase();
    if (sameSite === 'strict' || sameSite === 'lax' || sameSite === 'none') {
      this.cookieSameSite = sameSite;
    } else {
      this.cookieSameSite = 'lax';
    }
    
    // Cookie Secure flag - required for SameSite=none
    // In development with HTTPS (e.g., using mkcert), set COOKIE_SECURE=true
    const secureEnv = configService.get<string>('COOKIE_SECURE');
    if (secureEnv !== undefined) {
      this.cookieSecure = secureEnv === 'true';
    } else {
      // Default: secure in production, not secure in development
      this.cookieSecure = this.isProduction;
    }
    
    // Warn if SameSite=none but Secure is false (won't work in modern browsers)
    if (this.cookieSameSite === 'none' && !this.cookieSecure) {
      this.logger.warn(
        'Cookie SameSite is "none" but Secure is false. ' +
        'Cookies will be rejected by modern browsers. ' +
        'Set COOKIE_SECURE=true and use HTTPS, or use a frontend proxy.'
      );
    }
    
    this.logger.log('Cookie configuration', {
      sameSite: this.cookieSameSite,
      secure: this.cookieSecure,
      domain: this.cookieDomain || '(not set - using default)',
      isProduction: this.isProduction,
    });
  }

  /**
   * Extract client information from request for logging
   */
  private getClientInfo(req: ExpressRequest): ClientInfo {
    const forwardedFor = req.headers['x-forwarded-for'];
    let ipAddress: string | undefined;
    
    if (forwardedFor) {
      const firstIp = Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor.split(',')[0];
      ipAddress = firstIp?.trim();
    } else {
      ipAddress = req.ip || req.socket?.remoteAddress;
    }

    return {
      ipAddress,
      userAgent: req.headers['user-agent'],
    };
  }

  /**
   * Set authentication cookies with secure options
   */
  private setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
    const baseCookieOptions: {
      httpOnly: boolean;
      secure: boolean;
      sameSite: 'strict' | 'lax' | 'none';
      path: string;
      domain?: string;
    } = {
      httpOnly: COOKIE_OPTIONS.HTTP_ONLY,
      secure: this.cookieSecure,
      sameSite: this.cookieSameSite,
      path: COOKIE_OPTIONS.PATH,
      ...(this.cookieDomain && { domain: this.cookieDomain }),
    };

    this.logger.debug('Setting auth cookies', {
      options: baseCookieOptions,
      accessTokenLength: accessToken.length,
      refreshTokenLength: refreshToken.length,
    });

    // Access token cookie (short-lived)
    res.cookie(COOKIE_NAMES.ACCESS_TOKEN, accessToken, {
      ...baseCookieOptions,
      maxAge: COOKIE_OPTIONS.ACCESS_TOKEN_MAX_AGE,
    });

    // Refresh token cookie (long-lived)
    res.cookie(COOKIE_NAMES.REFRESH_TOKEN, refreshToken, {
      ...baseCookieOptions,
      maxAge: this.refreshTokenMaxAge,
    });
  }

  /**
   * Clear authentication cookies
   */
  private clearAuthCookies(res: Response): void {
    const cookieOptions: {
      httpOnly: boolean;
      secure: boolean;
      sameSite: 'strict' | 'lax' | 'none';
      path: string;
      domain?: string;
    } = {
      httpOnly: COOKIE_OPTIONS.HTTP_ONLY,
      secure: this.cookieSecure,
      sameSite: this.cookieSameSite,
      path: COOKIE_OPTIONS.PATH,
      ...(this.cookieDomain && { domain: this.cookieDomain }),
    };

    res.clearCookie(COOKIE_NAMES.ACCESS_TOKEN, cookieOptions);
    res.clearCookie(COOKIE_NAMES.REFRESH_TOKEN, cookieOptions);
  }

  /**
   * Register a new user
   * Rate limited to prevent spam registrations
   */
  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ThrottleRegister()
  async register(
    @Body() registerDto: RegisterDto,
    @Req() req: ExpressRequest,
    @Res() res: Response,
  ): Promise<Response> {
    const clientInfo = this.getClientInfo(req);
    this.logger.debug('Registration request received', { email: registerDto.email });

    const result = await this.authService.register(registerDto, clientInfo);

    this.setAuthCookies(res, result.accessToken, result.refreshToken);

    return res.json({
      user: {
        id: result.user.id,
        email: result.user.email,
        name: result.user.name,
      },
    });
  }

  /**
   * Login with email and password
   * Rate limited to prevent brute force attacks
   */
  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ThrottleAuth()
  async login(
    @Body() loginDto: LoginDto,
    @Req() req: ExpressRequest,
    @Res() res: Response,
  ): Promise<Response> {
    const clientInfo = this.getClientInfo(req);
    this.logger.debug('Login request received', { email: loginDto.email });

    const result = await this.authService.login(loginDto, clientInfo);

    this.setAuthCookies(res, result.accessToken, result.refreshToken);

    return res.json({
      user: {
        id: result.user.id,
        email: result.user.email,
        name: result.user.name,
      },
    });
  }

  /**
   * Refresh access token using refresh token
   * Token can be provided in body or cookies
   */
  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ThrottleRefresh()
  async refresh(
    @Body() refreshTokenDto: RefreshTokenDto,
    @Req() req: ExpressRequest,
    @Res() res: Response,
  ): Promise<Response> {
    const clientInfo = this.getClientInfo(req);
    
    // Get refresh token from body or cookies
    const refreshToken = refreshTokenDto.refreshToken || req.cookies?.[COOKIE_NAMES.REFRESH_TOKEN];

    if (!refreshToken) {
      this.logger.warn('Token refresh failed - no token provided');
      return res.status(HttpStatus.UNAUTHORIZED).json({
        success: false,
        statusCode: HttpStatus.UNAUTHORIZED,
        message: 'Refresh token required',
        timestamp: new Date().toISOString(),
      });
    }

    const result = await this.authService.refreshToken(refreshToken, clientInfo);

    this.setAuthCookies(res, result.accessToken, result.refreshToken);

    return res.json({ success: true });
  }

  /**
   * Logout user and revoke refresh token
   * Requires authentication
   */
  @UseGuards(JwtAuthGuard)
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() req: AuthenticatedRequest,
    @Res() res: Response,
  ): Promise<Response> {
    const clientInfo = this.getClientInfo(req);
    const refreshToken = req.cookies?.[COOKIE_NAMES.REFRESH_TOKEN];
    const userId = req.user?.id;

    if (refreshToken && userId) {
      await this.authService.logout(refreshToken, userId, clientInfo);
    }

    this.clearAuthCookies(res);

    return res.json({ success: true });
  }

  /**
   * Get current authenticated user information
   * Requires authentication
   */
  @UseGuards(JwtAuthGuard)
  @Get('me')
  async getMe(@Req() req: AuthenticatedRequest): Promise<UserWithProjects> {
    const user = req.user;

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      projects: user.projectUsers?.map((pu) => ({
        id: pu.project.id,
        name: pu.project.name,
        role: pu.role as 'admin' | 'member' | 'viewer',
      })) || [],
    };
  }
}
