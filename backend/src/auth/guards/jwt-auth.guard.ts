import {
  Injectable,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ERROR_MESSAGES } from '../../common/constants';

/**
 * JWT Authentication Guard
 * - Checks for @Public() decorator to allow public routes
 * - Validates JWT token from cookies or Authorization header
 * - Returns proper error messages for unauthorized access
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  /**
   * Check if the route should be protected or is public
   */
  override canActivate(context: ExecutionContext) {
    // Check for @Public() decorator
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    return super.canActivate(context);
  }

  /**
   * Handle request after JWT validation
   * Provides meaningful error messages
   */
  override handleRequest<TUser>(
    err: Error | null,
    user: TUser | false,
    info: Error | undefined,
  ): TUser {
    // Handle JWT errors with specific messages
    if (err || !user) {
      if (info?.name === 'TokenExpiredError') {
        throw new UnauthorizedException(ERROR_MESSAGES.SESSION_EXPIRED);
      }
      
      if (info?.name === 'JsonWebTokenError') {
        throw new UnauthorizedException(ERROR_MESSAGES.INVALID_TOKEN);
      }

      if (info?.name === 'NotBeforeError') {
        throw new UnauthorizedException(ERROR_MESSAGES.INVALID_TOKEN);
      }

      throw new UnauthorizedException(ERROR_MESSAGES.UNAUTHORIZED);
    }

    return user;
  }
}
