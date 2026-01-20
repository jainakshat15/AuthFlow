# AuthFlow Backend API

Enterprise-grade REST API backend for the AuthFlow authentication platform, built with NestJS 11, TypeORM, and PostgreSQL. Features comprehensive security measures, rate limiting, structured logging, and production-ready error handling.

## Overview

The backend provides:
- JWT-based authentication with HttpOnly cookies
- Refresh token rotation for secure session management
- Multi-tenant project management
- Activity logging and webhook notifications
- User and role management
- **Rate limiting** to prevent brute force attacks
- **Comprehensive security headers** via Helmet
- **Structured logging** for debugging and monitoring
- **Global exception handling** with consistent error responses
- **Input validation** with class-validator
- **SQL injection prevention** via parameterized queries (TypeORM)

## Tech Stack

| Technology | Version | Purpose |
|------------|---------|---------|
| NestJS | 11.x | Node.js framework |
| TypeORM | 0.3.x | Database ORM (SQL injection prevention) |
| PostgreSQL | 16.x | Database |
| Passport | 0.7.x | Authentication middleware |
| JWT | 9.x | Token generation |
| bcrypt | 6.x | Password hashing (12 salt rounds) |
| class-validator | 0.14.x | Request validation |
| Helmet | 8.x | Security headers |
| @nestjs/throttler | 6.x | Rate limiting |

## Security Features

### Authentication & Authorization
- **JWT tokens** stored in HttpOnly cookies (prevents XSS attacks)
- **Refresh token rotation** - old tokens are invalidated on use
- **Token reuse detection** - all tokens revoked if reuse detected
- **Password strength requirements** - min 8 chars, uppercase, lowercase, number
- **Bcrypt hashing** with 12 salt rounds
- **Constant-time password comparison** to prevent timing attacks
- **Maximum active sessions** per user (configurable)

### Input Validation
- **Strict DTO validation** with class-validator
- **Whitelist mode** - strips unknown properties
- **Transform mode** - sanitizes input (trim, lowercase email)
- **UUID validation** on all ID parameters
- **URL validation** for webhook URLs
- **Maximum length limits** on all string fields

### Rate Limiting
| Endpoint | Limit | Window |
|----------|-------|--------|
| Default | 100 | 60s |
| Login | 5 | 60s |
| Register | 5 | 1 hour |
| Token Refresh | 10 | 60s |

### Security Headers (via Helmet)
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `X-XSS-Protection: 1; mode=block`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Cache-Control: no-store` (for API responses)
- Content Security Policy (production)

### Database Security
- **Parameterized queries** (TypeORM prevents SQL injection)
- **Connection pooling** for performance
- **SSL connections** in production
- **Auto-sync disabled** in production

### Webhook Security
- **URL validation** (http/https only)
- **Private IP blocking** in production (prevents SSRF)
- **Timeout limits** (10 seconds)
- **Retry with exponential backoff**

## Project Structure

```
backend/
├── src/
│   ├── auth/                     # Authentication Module
│   │   ├── auth.module.ts
│   │   ├── auth.controller.ts    # Auth endpoints with rate limiting
│   │   ├── auth.service.ts       # Auth logic with security measures
│   │   ├── decorators/
│   │   │   └── public.decorator.ts
│   │   ├── dto/
│   │   │   ├── login.dto.ts      # Validated login request
│   │   │   ├── register.dto.ts   # Strong password requirements
│   │   │   └── refresh-token.dto.ts
│   │   ├── guards/
│   │   │   └── jwt-auth.guard.ts # JWT authentication guard
│   │   └── strategies/
│   │       └── jwt.strategy.ts   # JWT extraction strategy
│   │
│   ├── projects/                 # Projects Module
│   │   ├── projects.module.ts
│   │   ├── projects.controller.ts
│   │   ├── projects.service.ts   # Role-based access control
│   │   └── dto/
│   │       └── create-project.dto.ts
│   │
│   ├── users/                    # Users Module
│   │   ├── users.module.ts
│   │   ├── users.controller.ts
│   │   └── users.service.ts
│   │
│   ├── webhooks/                 # Webhooks Module
│   │   ├── webhooks.module.ts
│   │   └── webhooks.controller.ts
│   │
│   ├── activity-log/             # Activity Logging Module
│   │   ├── activity-log.module.ts
│   │   └── activity-log.service.ts
│   │
│   ├── common/                   # Shared Utilities
│   │   ├── constants/            # App-wide constants
│   │   │   └── index.ts
│   │   ├── decorators/           # Custom decorators
│   │   │   └── throttle.decorator.ts
│   │   ├── filters/              # Exception filters
│   │   │   ├── all-exceptions.filter.ts
│   │   │   └── http-exception.filter.ts
│   │   ├── guards/               # Custom guards
│   │   │   └── throttler-behind-proxy.guard.ts
│   │   ├── logger/               # Structured logging
│   │   │   ├── logger.module.ts
│   │   │   └── logger.service.ts
│   │   ├── middleware/           # HTTP middleware
│   │   │   ├── request-id.middleware.ts
│   │   │   └── security-headers.middleware.ts
│   │   ├── pipes/                # Validation pipes
│   │   │   └── parse-uuid.pipe.ts
│   │   └── types/                # TypeScript types
│   │       └── index.ts
│   │
│   ├── entities/                 # TypeORM Entities
│   │   ├── user.entity.ts
│   │   ├── project.entity.ts
│   │   ├── project-user.entity.ts
│   │   ├── user-identity.entity.ts
│   │   ├── refresh-token.entity.ts
│   │   └── activity-log.entity.ts
│   │
│   ├── app.module.ts             # Root module with guards
│   └── main.ts                   # Entry point with security setup
│
├── .env.example                  # Environment template
├── package.json
├── tsconfig.json                 # Strict TypeScript config
└── README.md
```

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL 14+ (or Docker)

### Installation

```bash
# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Edit .env with your settings
# IMPORTANT: Set a strong JWT_SECRET (64+ characters)
```

### Environment Configuration

```env
# Application
NODE_ENV=development
PORT=3001
LOG_LEVEL=debug

# Database
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=postgres
DB_NAME=authflow
DB_POOL_MAX=20

# JWT Configuration (CRITICAL for security)
JWT_SECRET=your-super-secret-key-minimum-64-characters-for-production
JWT_EXPIRES_IN=15m

# Refresh Token
REFRESH_TOKEN_EXPIRES_DAYS=7

# CORS
ALLOWED_ORIGINS=http://localhost:3000

# Cookie Domain (for SSO)
COOKIE_DOMAIN=
```

### Running the Server

```bash
# Development with hot-reload
npm run dev

# Type checking
npm run typecheck

# Production build
npm run build

# Start production server
npm run start:prod
```

Server runs at http://localhost:3001

## API Endpoints

### Authentication

| Method | Endpoint | Description | Auth | Rate Limit |
|--------|----------|-------------|------|------------|
| POST | `/api/auth/register` | Register new user | Public | 5/hour |
| POST | `/api/auth/login` | User login | Public | 5/min |
| POST | `/api/auth/logout` | User logout | Required | 100/min |
| POST | `/api/auth/refresh` | Refresh tokens | Public | 10/min |
| GET | `/api/auth/me` | Get current user | Required | 100/min |

### Projects

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/projects` | List user's projects | Required |
| POST | `/api/projects` | Create new project | Required |
| GET | `/api/projects/:id` | Get project details | Required |
| PUT | `/api/projects/:id` | Update project | Admin |
| PATCH | `/api/projects/:id/regenerate-api-key` | Regenerate API key | Admin |
| GET | `/api/projects/:id/activity` | Get activity logs | Required |

### Users

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/users/me` | Get current user | Required |
| GET | `/api/users/:id` | Get user by ID | Required |
| GET | `/api/users/project/:projectId` | Get project members | Required |

## Error Response Format

All errors follow a consistent format:

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Validation failed",
  "error": "Bad Request",
  "path": "/api/auth/register",
  "timestamp": "2026-01-20T10:00:00.000Z",
  "requestId": "550e8400-e29b-41d4-a716-446655440000",
  "details": {
    "validationErrors": [
      "Password must contain at least one uppercase letter"
    ]
  }
}
```

## Logging

The backend uses structured logging with different levels:

| Level | Usage |
|-------|-------|
| `error` | Errors that need immediate attention |
| `warn` | Security events, deprecations |
| `info` | Important business events |
| `debug` | Detailed debugging information |
| `verbose` | Very detailed trace information |

In production, logs are output as JSON for log aggregation:
```json
{
  "timestamp": "2026-01-20T10:00:00.000Z",
  "level": "info",
  "context": "AuthService",
  "message": "User logged in successfully",
  "data": { "userId": "..." }
}
```

## Request Tracing

Every request is assigned a unique ID (`X-Request-Id` header) for tracing through logs:

```bash
curl -i http://localhost:3001/api/auth/me
# Response includes: X-Request-Id: 550e8400-e29b-41d4-a716-446655440000
```

## Production Checklist

Before deploying to production:

- [ ] Set `NODE_ENV=production`
- [ ] Generate a strong `JWT_SECRET` (64+ characters)
  ```bash
  node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
  ```
- [ ] Configure proper `ALLOWED_ORIGINS`
- [ ] Set up SSL/TLS termination
- [ ] Configure `COOKIE_DOMAIN` for your domain
- [ ] Use secure database credentials
- [ ] Set up database backups
- [ ] Configure monitoring and alerting
- [ ] Enable database connection pooling
- [ ] Review rate limiting settings
- [ ] Set up log aggregation (e.g., ELK, CloudWatch)
- [ ] Configure health checks for load balancers

## Security Audit Points

When auditing this codebase, verify:

1. **Authentication**: JWT stored in HttpOnly cookies only
2. **Password Storage**: Bcrypt with sufficient salt rounds (12)
3. **Rate Limiting**: Applied to all auth endpoints
4. **Input Validation**: All DTOs have proper validation
5. **SQL Injection**: Only parameterized queries (TypeORM)
6. **CORS**: Properly configured for your domains
7. **Error Messages**: No sensitive info leaked in production
8. **Logging**: No passwords or tokens logged
9. **Webhook URLs**: Validated and SSRF-protected
10. **Session Management**: Token rotation on refresh

## Activity Events

The following events are logged:

| Event | Trigger |
|-------|---------|
| `user.registered` | New user registration |
| `user.login` | Successful login |
| `user.login_failed` | Failed login attempt |
| `user.logout` | User logout |
| `token.refreshed` | Token refresh |
| `token.refresh_failed` | Failed token refresh |
| `project.created` | New project created |
| `project.updated` | Project settings updated |
| `project.api_key_regenerated` | API key regenerated |
| `security.token_reuse_detected` | Potential security breach |

## Docker Deployment

```dockerfile
FROM node:18-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci --only=production

# Copy built application
COPY dist ./dist

# Security: Run as non-root user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nestjs -u 1001
USER nestjs

ENV NODE_ENV=production
EXPOSE 3001

# Health check
HEALTHCHECK --interval=30s --timeout=3s \
  CMD wget -q --spider http://localhost:3001/api/health || exit 1

CMD ["node", "dist/main.js"]
```

## Related Documentation

- [Main README](../README.md) - Project overview
- [Frontend README](../app/README.md) - Admin frontend docs
- [SDK README](../packages/sdk/README.md) - Client SDK docs
- [PROJECT_STRUCTURE](../PROJECT_STRUCTURE.md) - Architecture details
