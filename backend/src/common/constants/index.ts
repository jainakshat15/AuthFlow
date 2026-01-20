/**
 * Application-wide constants
 */

// ============================================
// Authentication Constants
// ============================================

export const AUTH_CONSTANTS = {
  /** Minimum password length */
  MIN_PASSWORD_LENGTH: 8,
  /** Maximum password length to prevent DoS */
  MAX_PASSWORD_LENGTH: 128,
  /** Bcrypt salt rounds */
  BCRYPT_SALT_ROUNDS: 12,
  /** Default JWT expiration */
  DEFAULT_JWT_EXPIRES_IN: '15m',
  /** Default refresh token expiration in days */
  DEFAULT_REFRESH_TOKEN_EXPIRES_DAYS: 7,
  /** Maximum active refresh tokens per user */
  MAX_REFRESH_TOKENS_PER_USER: 5,
} as const;

// ============================================
// Rate Limiting Constants
// ============================================

export const RATE_LIMIT = {
  /** TTL for rate limit window in seconds */
  DEFAULT_TTL: 60,
  /** Default max requests per window */
  DEFAULT_LIMIT: 100,
  /** Login endpoint - more strict */
  LOGIN_TTL: 60,
  LOGIN_LIMIT: 5,
  /** Registration endpoint */
  REGISTER_TTL: 3600,
  REGISTER_LIMIT: 5,
  /** Token refresh endpoint */
  REFRESH_TTL: 60,
  REFRESH_LIMIT: 10,
  /** Password reset endpoint */
  PASSWORD_RESET_TTL: 3600,
  PASSWORD_RESET_LIMIT: 3,
} as const;

// ============================================
// Cookie Constants
// ============================================

export const COOKIE_NAMES = {
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
} as const;

export const COOKIE_OPTIONS = {
  HTTP_ONLY: true,
  SECURE_IN_PRODUCTION: true,
  /** 
   * SameSite options:
   * - 'strict': Most restrictive, cookies only sent in same-site context
   * - 'lax': Cookies sent on top-level navigations and GET requests from third-party sites
   * - 'none': Cookies sent in all contexts (requires Secure flag)
   * 
   * For cross-origin development (frontend on different port), use 'none' with secure:true
   * or configure your frontend to proxy requests through the same origin.
   */
  SAME_SITE: 'lax' as const,
  SAME_SITE_CROSS_ORIGIN: 'none' as const,
  PATH: '/',
  /** Access token max age in milliseconds (15 minutes) */
  ACCESS_TOKEN_MAX_AGE: 15 * 60 * 1000,
} as const;

// ============================================
// Validation Constants
// ============================================

export const VALIDATION = {
  /** Maximum length for user name */
  MAX_NAME_LENGTH: 100,
  /** Maximum length for email */
  MAX_EMAIL_LENGTH: 255,
  /** Maximum length for project name */
  MAX_PROJECT_NAME_LENGTH: 100,
  /** Maximum length for domain */
  MAX_DOMAIN_LENGTH: 255,
  /** Maximum length for webhook URL */
  MAX_WEBHOOK_URL_LENGTH: 2048,
  /** Allowed project roles */
  PROJECT_ROLES: ['admin', 'member', 'viewer'] as const,
} as const;

// ============================================
// API Constants
// ============================================

export const API_CONSTANTS = {
  /** Default pagination limit */
  DEFAULT_PAGE_SIZE: 20,
  /** Maximum pagination limit */
  MAX_PAGE_SIZE: 100,
  /** Default activity log limit */
  DEFAULT_ACTIVITY_LOG_LIMIT: 100,
  /** Maximum activity log limit */
  MAX_ACTIVITY_LOG_LIMIT: 500,
} as const;

// ============================================
// Webhook Constants
// ============================================

export const WEBHOOK_CONSTANTS = {
  /** Maximum retry attempts */
  MAX_RETRIES: 3,
  /** Initial delay in milliseconds */
  INITIAL_DELAY: 1000,
  /** Request timeout in milliseconds */
  TIMEOUT: 10000,
  /** Maximum URL length */
  MAX_URL_LENGTH: 2048,
} as const;

// ============================================
// Security Headers
// ============================================

export const SECURITY_HEADERS = {
  /** Headers to expose in CORS */
  EXPOSED_HEADERS: ['X-Request-Id'],
  /** Allowed headers in CORS */
  ALLOWED_HEADERS: [
    'Content-Type',
    'Authorization',
    'X-API-Key',
    'X-Request-Id',
  ],
  /** Allowed HTTP methods */
  ALLOWED_METHODS: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
} as const;

// ============================================
// Error Messages
// ============================================

export const ERROR_MESSAGES = {
  // Authentication errors
  INVALID_CREDENTIALS: 'Invalid email or password',
  USER_NOT_FOUND: 'User not found',
  USER_ALREADY_EXISTS: 'A user with this email already exists',
  INVALID_TOKEN: 'Invalid or expired token',
  TOKEN_EXPIRED: 'Token has expired',
  UNAUTHORIZED: 'Unauthorized access',
  SESSION_EXPIRED: 'Your session has expired. Please log in again.',

  // Authorization errors
  FORBIDDEN: 'You do not have permission to perform this action',
  ADMIN_REQUIRED: 'Admin privileges required',
  PROJECT_ACCESS_DENIED: 'You do not have access to this project',

  // Validation errors
  VALIDATION_FAILED: 'Validation failed',
  INVALID_UUID: 'Invalid ID format',
  INVALID_EMAIL: 'Invalid email format',
  PASSWORD_TOO_WEAK: 'Password does not meet security requirements',

  // Resource errors
  PROJECT_NOT_FOUND: 'Project not found',
  RESOURCE_NOT_FOUND: 'Resource not found',

  // Rate limiting
  RATE_LIMIT_EXCEEDED: 'Too many requests. Please try again later.',

  // Server errors
  INTERNAL_ERROR: 'An unexpected error occurred. Please try again later.',
  DATABASE_ERROR: 'A database error occurred',
  SERVICE_UNAVAILABLE: 'Service temporarily unavailable',
} as const;

// ============================================
// Regex Patterns
// ============================================

export const REGEX_PATTERNS = {
  /** UUID v4 pattern */
  UUID: /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  /** Email pattern (RFC 5322 simplified) */
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  /** Strong password pattern: min 8 chars, 1 uppercase, 1 lowercase, 1 number */
  STRONG_PASSWORD: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/,
  /** Domain pattern */
  DOMAIN: /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/,
  /** URL pattern */
  URL: /^https?:\/\/[^\s/$.?#].[^\s]*$/i,
  /** API key pattern */
  API_KEY: /^pk_[a-f0-9]{32}$/,
} as const;
