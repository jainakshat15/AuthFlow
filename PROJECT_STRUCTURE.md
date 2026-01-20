# Project Structure & Architecture

This document provides a detailed overview of the AuthFlow platform architecture, including component design, data flow, and implementation details.

## Table of Contents

- [Overview](#overview)
- [Architecture Diagram](#architecture-diagram)
- [Directory Structure](#directory-structure)
- [Backend Architecture](#backend-architecture)
- [Frontend Architecture](#frontend-architecture)
- [SDK Architecture](#sdk-architecture)
- [Database Schema](#database-schema)
- [Authentication Flow](#authentication-flow)
- [API Design](#api-design)
- [Security Architecture](#security-architecture)

## Overview

AuthFlow is a multi-tenant authentication platform consisting of three main components:

1. **Admin Frontend (`app/`)** - Next.js application for managing projects and users
2. **Backend API (`backend/`)** - NestJS REST API handling authentication and data
3. **Client SDK (`packages/sdk/`)** - React SDK for integrating authentication in client apps

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              Client Applications                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                         @authflow/sdk                                │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────────┐ │   │
│  │  │ AuthProvider│  │  useAuth()  │  │ ProtectedRoute / LoginForm  │ │   │
│  │  └──────┬──────┘  └──────┬──────┘  └──────────────┬──────────────┘ │   │
│  │         │                │                        │                 │   │
│  │         └────────────────┼────────────────────────┘                 │   │
│  │                          │                                          │   │
│  │                  ┌───────▼───────┐                                  │   │
│  │                  │AuthFlowClient │                                  │   │
│  │                  └───────┬───────┘                                  │   │
│  └──────────────────────────┼──────────────────────────────────────────┘   │
│                             │ HTTP + Cookies                                │
└─────────────────────────────┼───────────────────────────────────────────────┘
                              │
┌─────────────────────────────▼───────────────────────────────────────────────┐
│                           Backend API (NestJS)                               │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                          Controllers                                 │   │
│  │  ┌───────────────┐  ┌────────────────┐  ┌────────────────────────┐ │   │
│  │  │AuthController │  │ProjectsController│  │    UsersController    │ │   │
│  │  └───────┬───────┘  └────────┬───────┘  └───────────┬────────────┘ │   │
│  │          │                   │                      │              │   │
│  │  ┌───────▼───────────────────▼──────────────────────▼────────────┐ │   │
│  │  │                         Services                               │ │   │
│  │  │  AuthService  |  ProjectsService  |  UsersService  |  etc.   │ │   │
│  │  └───────┬───────────────────┬──────────────────────┬────────────┘ │   │
│  │          │                   │                      │              │   │
│  │  ┌───────▼───────────────────▼──────────────────────▼────────────┐ │   │
│  │  │                    TypeORM Repositories                        │ │   │
│  │  └───────────────────────────┬───────────────────────────────────┘ │   │
│  └──────────────────────────────┼──────────────────────────────────────┘   │
│                                 │                                           │
└─────────────────────────────────┼───────────────────────────────────────────┘
                                  │
                          ┌───────▼───────┐
                          │  PostgreSQL   │
                          └───────────────┘
```

## Directory Structure

```
auth/
├── app/                              # Admin Frontend (Next.js 16)
│   ├── app/                          # App Router
│   │   ├── api/                      # API routes (proxy)
│   │   │   └── [...path]/
│   │   │       └── route.ts          # Catch-all API proxy
│   │   ├── dashboard/
│   │   │   └── page.tsx              # Dashboard page
│   │   ├── login/
│   │   │   └── page.tsx              # Login page
│   │   ├── register/
│   │   │   └── page.tsx              # Registration page
│   │   ├── projects/
│   │   │   ├── [id]/
│   │   │   │   └── page.tsx          # Project detail page
│   │   │   └── new/
│   │   │       └── page.tsx          # Create project page
│   │   ├── layout.tsx                # Root layout
│   │   ├── page.tsx                  # Home (redirects to dashboard)
│   │   └── globals.css               # Global styles
│   ├── public/                       # Static assets
│   ├── package.json
│   ├── next.config.ts
│   ├── tsconfig.json
│   ├── postcss.config.mjs
│   └── eslint.config.mjs
│
├── backend/                          # Backend API (NestJS 11)
│   ├── src/
│   │   ├── auth/                     # Authentication Module
│   │   │   ├── auth.module.ts        # Module definition
│   │   │   ├── auth.controller.ts    # Auth endpoints
│   │   │   ├── auth.service.ts       # Auth business logic
│   │   │   ├── decorators/
│   │   │   │   └── public.decorator.ts
│   │   │   ├── dto/
│   │   │   │   ├── login.dto.ts
│   │   │   │   ├── register.dto.ts
│   │   │   │   └── refresh-token.dto.ts
│   │   │   ├── guards/
│   │   │   │   └── jwt-auth.guard.ts
│   │   │   └── strategies/
│   │   │       └── jwt.strategy.ts
│   │   │
│   │   ├── projects/                 # Projects Module
│   │   │   ├── projects.module.ts
│   │   │   ├── projects.controller.ts
│   │   │   ├── projects.service.ts
│   │   │   └── dto/
│   │   │       └── create-project.dto.ts
│   │   │
│   │   ├── users/                    # Users Module
│   │   │   ├── users.module.ts
│   │   │   ├── users.controller.ts
│   │   │   └── users.service.ts
│   │   │
│   │   ├── webhooks/                 # Webhooks Module
│   │   │   ├── webhooks.module.ts
│   │   │   └── webhooks.controller.ts
│   │   │
│   │   ├── activity-log/             # Activity Logging Module
│   │   │   ├── activity-log.module.ts
│   │   │   └── activity-log.service.ts
│   │   │
│   │   ├── entities/                 # TypeORM Entities
│   │   │   ├── user.entity.ts
│   │   │   ├── project.entity.ts
│   │   │   ├── project-user.entity.ts
│   │   │   ├── user-identity.entity.ts
│   │   │   ├── refresh-token.entity.ts
│   │   │   └── activity-log.entity.ts
│   │   │
│   │   ├── app.module.ts             # Root module
│   │   └── main.ts                   # Application entry
│   │
│   ├── package.json
│   └── tsconfig.json
│
├── packages/
│   └── sdk/                          # React SDK Package
│       ├── src/
│       │   ├── client.ts             # AuthFlowClient class
│       │   ├── types.ts              # TypeScript interfaces
│       │   ├── index.ts              # Package exports
│       │   └── components/
│       │       ├── AuthProvider.tsx  # Context provider
│       │       ├── LoginForm.tsx     # Pre-built login form
│       │       └── ProtectedRoute.tsx # Route protection
│       ├── package.json
│       ├── tsconfig.json
│       └── README.md
│
├── examples/
│   └── nextjs-example/               # Example Integration
│       ├── app/
│       │   ├── providers.tsx
│       │   ├── layout.tsx
│       │   ├── page.tsx
│       │   ├── login/page.tsx
│       │   ├── register/page.tsx
│       │   └── dashboard/page.tsx
│       └── package.json
│
├── docker-compose.yml                # PostgreSQL container
├── README.md                         # Main documentation
├── PROJECT_STRUCTURE.md              # This file
└── QUICKSTART.md                     # Quick start guide
```

## Backend Architecture

### Module Structure

The backend follows NestJS's modular architecture:

```
AppModule
├── ConfigModule (global)
├── TypeOrmModule (global)
├── AuthModule
│   ├── JwtModule
│   ├── PassportModule
│   └── ActivityLogModule
├── ProjectsModule
│   └── ActivityLogModule
├── UsersModule
├── WebhooksModule
└── ActivityLogModule
```

### Module Responsibilities

| Module | Responsibility |
|--------|----------------|
| **AuthModule** | User registration, login, logout, token management |
| **ProjectsModule** | Project CRUD, API key management, activity logs |
| **UsersModule** | User profile management, project membership |
| **WebhooksModule** | Receiving and processing external webhooks |
| **ActivityLogModule** | Logging all events, webhook notifications |

### Service Layer

```typescript
// AuthService - Core authentication logic
class AuthService {
  register(dto, ipAddress, userAgent)  // Create user + generate tokens
  login(dto, ipAddress, userAgent)     // Validate + generate tokens
  logout(refreshToken, userId)         // Revoke refresh token
  refreshToken(token)                  // Rotate tokens
  validateUser(userId)                 // Get user for JWT strategy
}

// ProjectsService - Project management
class ProjectsService {
  create(userId, dto)                  // Create project + assign admin
  findAll(userId)                      // Get user's projects
  findOne(id, userId)                  // Get single project
  update(id, userId, data)             // Update project (admin only)
  regenerateApiKey(id, userId)         // New API key (admin only)
  getActivityLogs(projectId, userId)   // Get project activity
}

// ActivityLogService - Audit logging
class ActivityLogService {
  log(data)                            // Create activity log entry
  getLogs(projectId, userId, limit)    // Retrieve logs
  sendWebhook(project, event, data)    // POST to webhook URL
}
```

### Guards & Decorators

```typescript
// JWT Auth Guard - Protects routes requiring authentication
@UseGuards(JwtAuthGuard)

// Public Decorator - Bypasses JWT guard
@Public()
@Post('login')

// Request User Access
@Req() req: Request
const user = req.user; // Injected by JwtStrategy
```

## Frontend Architecture

### Page Structure

| Route | Component | Description |
|-------|-----------|-------------|
| `/` | `page.tsx` | Redirects to `/dashboard` |
| `/login` | `login/page.tsx` | User login form |
| `/register` | `register/page.tsx` | User registration |
| `/dashboard` | `dashboard/page.tsx` | Project list |
| `/projects/new` | `projects/new/page.tsx` | Create project |
| `/projects/[id]` | `projects/[id]/page.tsx` | Project details |

### Data Fetching

The frontend uses `axios` with credentials for API communication:

```typescript
const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001',
  withCredentials: true, // Include cookies
});
```

### Authentication State

Client-side auth state is managed by checking the `/api/auth/me` endpoint on page load.

## SDK Architecture

### Core Components

```typescript
// 1. AuthFlowClient - HTTP client for API calls
class AuthFlowClient {
  login(credentials): Promise<{ user: User }>
  register(data): Promise<{ user: User }>
  logout(): Promise<void>
  getSession(): Promise<User | null>
  refreshToken(): Promise<void>
}

// 2. AuthProvider - React Context provider
function AuthProvider({ children, config }): JSX.Element
// Provides: user, loading, login, register, logout, refreshSession

// 3. useAuth - Hook for accessing auth state
function useAuth(): AuthContextType

// 4. ProtectedRoute - Route protection component
function ProtectedRoute({ children, redirectTo, fallback }): JSX.Element

// 5. LoginForm - Pre-built login/register form
function LoginForm({ onSuccess, showRegister, customStyles }): JSX.Element
```

### SDK Data Flow

```
User Action (login) 
    │
    ▼
useAuth().login(email, password)
    │
    ▼
AuthFlowClient.login()
    │
    ▼
POST /api/auth/login (with credentials)
    │
    ▼
Backend sets HttpOnly cookies
    │
    ▼
Response: { user: {...} }
    │
    ▼
setUser(response.user)
    │
    ▼
UI re-renders with authenticated state
```

## Database Schema

### Entity Relationships

```
User (1) ─────────── (N) ProjectUser (N) ─────────── (1) Project
  │                                                        │
  │ (1)                                                    │ (1)
  │                                                        │
  ▼ (N)                                                    ▼ (N)
RefreshToken                                          ActivityLog
  
User (1) ─────────── (N) UserIdentity
```

### Entities Detail

#### User Entity

```typescript
@Entity('user')
class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column({ nullable: true })
  hashedPassword: string;  // bcrypt hashed

  @Column({ nullable: true })
  name: string;

  @Column({ default: false })
  emailVerified: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // Relations
  @OneToMany(() => ProjectUser, pu => pu.user)
  projectUsers: ProjectUser[];

  @OneToMany(() => UserIdentity, i => i.user)
  identities: UserIdentity[];

  @OneToMany(() => RefreshToken, t => t.user)
  refreshTokens: RefreshToken[];
}
```

#### Project Entity

```typescript
@Entity('project')
class Project {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ unique: true, nullable: true })
  domain: string;  // For SSO

  @Column({ unique: true })
  apiKey: string;  // Format: pk_<uuid>

  @Column({ nullable: true })
  webhookUrl: string;  // Activity notifications

  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // Relations
  @OneToMany(() => ProjectUser, pu => pu.project)
  projectUsers: ProjectUser[];

  @OneToMany(() => ActivityLog, log => log.project)
  activityLogs: ActivityLog[];
}
```

#### ProjectUser Entity (Join Table)

```typescript
@Entity('project_user')
class ProjectUser {
  @PrimaryColumn('uuid')
  projectId: string;

  @PrimaryColumn('uuid')
  userId: string;

  @Column({ default: 'member' })
  role: 'admin' | 'member';  // Roles within project

  @CreateDateColumn()
  createdAt: Date;

  // Relations
  @ManyToOne(() => Project, p => p.projectUsers)
  project: Project;

  @ManyToOne(() => User, u => u.projectUsers)
  user: User;
}
```

#### RefreshToken Entity

```typescript
@Entity('refresh_token')
class RefreshToken {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  userId: string;

  @Column({ unique: true })
  token: string;  // UUID

  @Column()
  expiresAt: Date;

  @Column({ default: false })
  revoked: boolean;

  @Column({ nullable: true })
  revokedAt: Date;

  @CreateDateColumn()
  createdAt: Date;

  // Relations
  @ManyToOne(() => User, u => u.refreshTokens)
  user: User;
}
```

#### ActivityLog Entity

```typescript
@Entity('activity_log')
class ActivityLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid', { nullable: true })
  projectId: string;

  @Column('uuid', { nullable: true })
  userId: string;

  @Column()
  event: string;  // e.g., 'user.login', 'project.created'

  @Column('jsonb', { default: {} })
  data: Record<string, any>;

  @Column({ nullable: true })
  ipAddress: string;

  @Column({ nullable: true })
  userAgent: string;

  @CreateDateColumn()
  createdAt: Date;

  // Relations
  @ManyToOne(() => Project, p => p.activityLogs)
  project: Project;
}
```

## Authentication Flow

### Login Flow

```
┌──────────┐    POST /api/auth/login       ┌─────────┐
│  Client  │ ───────────────────────────── │ Backend │
│          │ { email, password }           │         │
└──────────┘                               └────┬────┘
                                                │
                                                ▼
                                    ┌───────────────────────┐
                                    │ 1. Find user by email │
                                    │ 2. Compare passwords  │
                                    │    (bcrypt.compare)   │
                                    │ 3. Generate JWT       │
                                    │ 4. Create refresh     │
                                    │    token in DB        │
                                    │ 5. Log activity       │
                                    └───────────┬───────────┘
                                                │
┌──────────┐    Response + Cookies             │
│  Client  │ ◄──────────────────────────────────
│          │ Set-Cookie: access_token=...
│          │ Set-Cookie: refresh_token=...
│          │ { user: {...} }
└──────────┘
```

### Token Refresh Flow

```
┌──────────┐    POST /api/auth/refresh     ┌─────────┐
│  Client  │ ───────────────────────────── │ Backend │
│          │ Cookie: refresh_token=xxx     │         │
└──────────┘                               └────┬────┘
                                                │
                                                ▼
                                    ┌───────────────────────┐
                                    │ 1. Find token in DB   │
                                    │ 2. Verify not revoked │
                                    │ 3. Check expiration   │
                                    │ 4. Revoke old token   │
                                    │ 5. Generate new pair  │
                                    │ 6. Log activity       │
                                    └───────────┬───────────┘
                                                │
┌──────────┐    New Cookies                    │
│  Client  │ ◄──────────────────────────────────
│          │ Set-Cookie: access_token=NEW
│          │ Set-Cookie: refresh_token=NEW
└──────────┘
```

### JWT Token Structure

```javascript
// Access Token Payload
{
  "sub": "uuid-user-id",           // User ID
  "email": "user@example.com",     // User email
  "projects": [                    // User's projects & roles
    { "id": "uuid", "role": "admin" },
    { "id": "uuid", "role": "member" }
  ],
  "iat": 1704067200,              // Issued at
  "exp": 1704067500               // Expires (5 min)
}
```

## API Design

### RESTful Conventions

| Action | HTTP Method | URL Pattern | Example |
|--------|-------------|-------------|---------|
| List | GET | `/resources` | `GET /api/projects` |
| Create | POST | `/resources` | `POST /api/projects` |
| Read | GET | `/resources/:id` | `GET /api/projects/123` |
| Update | PUT | `/resources/:id` | `PUT /api/projects/123` |
| Delete | DELETE | `/resources/:id` | `DELETE /api/projects/123` |
| Custom | PATCH | `/resources/:id/action` | `PATCH /api/projects/123/regenerate-api-key` |

### Response Formats

**Success Response:**
```json
{
  "id": "uuid",
  "name": "My Project",
  "domain": "myapp.com",
  "createdAt": "2026-01-20T10:00:00.000Z"
}
```

**Error Response:**
```json
{
  "statusCode": 400,
  "message": "Validation failed",
  "error": "Bad Request"
}
```

### Validation

Request validation uses `class-validator` decorators:

```typescript
export class RegisterDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  password: string;

  @IsString()
  @IsOptional()
  name?: string;
}
```

## Security Architecture

### Cookie Security

| Cookie | HttpOnly | Secure | SameSite | Max Age |
|--------|----------|--------|----------|---------|
| `access_token` | Yes | Prod only | Lax | 5 min |
| `refresh_token` | Yes | Prod only | Lax | 7 days |

### Authentication Guard

```typescript
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    // Check for @Public() decorator
    const isPublic = this.reflector.getAllAndOverride<boolean>(
      IS_PUBLIC_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (isPublic) return true;
    
    return super.canActivate(context);
  }
}
```

### Password Storage

```typescript
// Hashing (registration)
const hashedPassword = await bcrypt.hash(password, 10);

// Verification (login)
const isValid = await bcrypt.compare(password, hashedPassword);
```

### CORS Configuration

```typescript
app.enableCors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
  credentials: true,  // Required for cookies
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key'],
});
```

## Extending the Platform

### Adding a New Module

1. Create module directory: `backend/src/new-feature/`
2. Create files:
   - `new-feature.module.ts`
   - `new-feature.controller.ts`
   - `new-feature.service.ts`
   - `dto/` (if needed)
3. Import in `AppModule`
4. Add routes to controller

### Adding a New Entity

1. Create entity in `backend/src/entities/`
2. Add to TypeORM module entities
3. Create repository injection in service
4. TypeORM auto-syncs in development

### Extending the SDK

1. Add new method to `AuthFlowClient`
2. Update types in `types.ts`
3. Export from `index.ts`
4. Update `AuthProvider` if needed

---

For quick setup instructions, see [QUICKSTART.md](./QUICKSTART.md).
