/**
 * Common types and interfaces for the AuthFlow backend
 */

import { Request } from 'express';
import { User } from '../../entities/user.entity';

// ============================================
// Request Types
// ============================================

export interface AuthenticatedRequest extends Request {
  user: User;
}

export interface ClientInfo {
  ipAddress?: string;
  userAgent?: string;
}

// ============================================
// JWT Types
// ============================================

export interface JwtPayload {
  sub: string;
  email: string;
  projects: ProjectRole[];
  iat?: number;
  exp?: number;
}

export interface ProjectRole {
  id: string;
  role: UserRole;
}

// ============================================
// User Types
// ============================================

export type UserRole = 'admin' | 'member' | 'viewer';

export interface SafeUser {
  id: string;
  email: string;
  name: string | null;
  emailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserWithProjects extends SafeUser {
  projects: Array<{
    id: string;
    name: string;
    role: UserRole;
  }>;
}

// ============================================
// Auth Response Types
// ============================================

export interface AuthResponse {
  user: {
    id: string;
    email: string;
    name: string | null;
  };
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResult {
  user: User;
  accessToken: string;
  refreshToken: string;
}

// ============================================
// API Response Types
// ============================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  timestamp: string;
}

export interface ApiErrorResponse {
  success: false;
  statusCode: number;
  message: string;
  error?: string;
  path?: string;
  timestamp: string;
  requestId?: string;
  details?: Record<string, unknown>;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

// ============================================
// Activity Log Types
// ============================================

export type ActivityEventType =
  | 'user.registered'
  | 'user.login'
  | 'user.logout'
  | 'user.login_failed'
  | 'user.created_via_api_key'
  | 'user.registration_failed'
  | 'user.access_denied'
  | 'user.viewed_project_users'
  | 'token.refreshed'
  | 'token.refresh_failed'
  | 'project.created'
  | 'project.updated'
  | 'project.deleted'
  | 'project.api_key_regenerated'
  | 'project_user.created_via_api_key'
  | 'project_user.added'
  | 'project_user.removed'
  | 'api_key.authenticated'
  | 'api_key.auth_failed'
  | 'security.rate_limit_exceeded'
  | 'security.invalid_token'
  | 'security.token_reuse_detected';

export interface LogActivityDto {
  projectId?: string;
  userId?: string;
  event: ActivityEventType | string;
  data?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

// ============================================
// Webhook Types
// ============================================

export interface WebhookPayload {
  id: string;
  projectId: string | null;
  userId: string | null;
  event: string;
  data: Record<string, unknown>;
  createdAt: Date;
}

// ============================================
// Configuration Types
// ============================================

export interface AppConfig {
  port: number;
  nodeEnv: 'development' | 'production' | 'test';
  allowedOrigins: string[];
  cookieDomain?: string;
}

export interface DatabaseConfig {
  host: string;
  port: number;
  username: string;
  password: string;
  database: string;
}

export interface JwtConfig {
  secret: string;
  expiresIn: string;
  refreshTokenExpiresDays: number;
}

// ============================================
// Utility Types
// ============================================

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

export type Nullable<T> = T | null;

export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;
