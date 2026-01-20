import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '../auth.service';
import { LoggerService } from '../../common/logger/logger.service';
import { COOKIE_NAMES, ERROR_MESSAGES } from '../../common/constants';
import { JwtPayload } from '../../common/types';
import { Request } from 'express';

/**
 * JWT Strategy for Passport
 * Extracts JWT from cookies or Authorization header
 * Validates user exists in database
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly authService: AuthService,
    configService: ConfigService,
    private readonly logger: LoggerService,
  ) {
    const secret = configService.get<string>('JWT_SECRET') || 'your-secret-key-change-in-production';
    
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        // First try Authorization header
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        // Then try cookies
        (request: Request) => {
          return request?.cookies?.[COOKIE_NAMES.ACCESS_TOKEN] || null;
        },
      ]),
      ignoreExpiration: false,
      secretOrKey: secret,
      // Pass request to validate method
      passReqToCallback: false,
    });

    this.logger.setContext('JwtStrategy');

    // Warn if using default/weak secret
    if (!secret || secret.length < 32 || secret.includes('change-in-production')) {
      this.logger.warn(
        'JWT_SECRET is not set or is using a weak default value. ' +
        'Please set a strong secret in production!',
      );
    }
  }

  /**
   * Validate JWT payload and return user
   * Called automatically by Passport after JWT verification
   */
  async validate(payload: JwtPayload) {
    // Validate payload structure
    if (!payload?.sub) {
      this.logger.warn('Invalid JWT payload - missing subject');
      throw new UnauthorizedException(ERROR_MESSAGES.INVALID_TOKEN);
    }

    // Fetch full user from database
    const user = await this.authService.validateUser(payload.sub);
    
    if (!user) {
      this.logger.warn('JWT validation failed - user not found', {
        userId: payload.sub,
      });
      throw new UnauthorizedException(ERROR_MESSAGES.UNAUTHORIZED);
    }

    // Return user object - will be attached to request.user
    return user;
  }
}
