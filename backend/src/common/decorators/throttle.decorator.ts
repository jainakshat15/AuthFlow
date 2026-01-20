import { Throttle, SkipThrottle } from '@nestjs/throttler';
import { RATE_LIMIT } from '../constants';

/**
 * Skip rate limiting for a route
 */
export { SkipThrottle };

/**
 * Custom throttle decorator for authentication endpoints
 * More restrictive than default
 */
export const ThrottleAuth = () =>
  Throttle({
    default: {
      limit: RATE_LIMIT.LOGIN_LIMIT,
      ttl: RATE_LIMIT.LOGIN_TTL * 1000, // Convert to milliseconds
    },
  });

/**
 * Custom throttle for registration endpoints
 * Very restrictive to prevent spam
 */
export const ThrottleRegister = () =>
  Throttle({
    default: {
      limit: RATE_LIMIT.REGISTER_LIMIT,
      ttl: RATE_LIMIT.REGISTER_TTL * 1000,
    },
  });

/**
 * Custom throttle for token refresh
 */
export const ThrottleRefresh = () =>
  Throttle({
    default: {
      limit: RATE_LIMIT.REFRESH_LIMIT,
      ttl: RATE_LIMIT.REFRESH_TTL * 1000,
    },
  });

/**
 * Strict throttle for sensitive operations
 */
export const ThrottleStrict = () =>
  Throttle({
    default: {
      limit: 3,
      ttl: 60000, // 3 requests per minute
    },
  });
