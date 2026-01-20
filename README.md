# AuthFlow - Multi-Tenant Authentication & SSO Platform

A production-ready, scalable authentication and Single Sign-On (SSO) platform built with modern technologies. AuthFlow provides JWT-based cookie authentication, multi-tenant project management, and a React SDK for seamless integration into client applications.

## Features

- **JWT-Based Authentication** - Secure token-based auth with HttpOnly cookies
- **Refresh Token Rotation** - Automatic token refresh with security measures
- **Multi-Tenant Architecture** - Create and manage multiple projects/tenants
- **SSO Across Subdomains** - Single sign-on support via cookie domain configuration
- **Activity Logging** - Complete audit trail of all authentication events
- **Webhook Notifications** - Real-time event notifications to your endpoints
- **React SDK** - Pre-built components and hooks for quick integration
- **API Key Management** - Per-project API keys with regeneration support
- **Role-Based Access** - Admin and member roles within projects

## Tech Stack

| Component | Technology |
|-----------|------------|
| **Frontend (Admin)** | Next.js 16, React 19, Tailwind CSS 4 |
| **Backend API** | NestJS 11, TypeORM, PostgreSQL |
| **Authentication** | JWT, Passport.js, bcrypt |
| **SDK** | React, TypeScript, Axios |
| **Database** | PostgreSQL 16 |
| **Containerization** | Docker, Docker Compose |

## Project Structure

```
auth/
├── app/                          # Main admin frontend (Next.js)
│   ├── app/                      # App Router pages
│   │   ├── login/               # Login page
│   │   ├── register/            # Registration page
│   │   ├── dashboard/           # Project dashboard
│   │   └── projects/            # Project management
│   └── package.json
│
├── backend/                      # REST API (NestJS)
│   ├── src/
│   │   ├── auth/                # Authentication module
│   │   ├── projects/            # Project management
│   │   ├── users/               # User management
│   │   ├── webhooks/            # Webhook handling
│   │   ├── activity-log/        # Activity logging
│   │   └── entities/            # TypeORM entities
│   └── package.json
│
├── packages/
│   └── sdk/                     # React SDK (@authflow/sdk)
│       ├── src/
│       │   ├── client.ts        # AuthFlow API client
│       │   ├── components/      # React components
│       │   ├── types.ts         # TypeScript definitions
│       │   └── index.ts         # Package exports
│       └── package.json
│
├── examples/
│   └── nextjs-example/          # Example Next.js integration
│
├── docker-compose.yml           # PostgreSQL container
├── PROJECT_STRUCTURE.md         # Detailed architecture docs
└── QUICKSTART.md               # Quick start guide
```

## Getting Started

### Prerequisites

- **Node.js** 18.x or higher
- **PostgreSQL** 14+ (or use Docker)
- **npm** or **yarn**

### Quick Start with Docker

1. **Start PostgreSQL**:
   ```bash
   docker compose up -d
   ```

2. **Install dependencies**:
   ```bash
   # Backend
   cd backend && npm install

   # Frontend
   cd ../app && npm install
   ```

3. **Configure environment**:
   ```bash
   cd backend
   cp .env.example .env
   # Edit .env with your settings
   ```

4. **Start the services**:
   ```bash
   # Terminal 1: Backend
   cd backend && npm run dev

   # Terminal 2: Frontend
   cd app && npm run dev
   ```

5. **Access the application**:
   - Admin Frontend: http://localhost:3000
   - Backend API: http://localhost:3001

### Manual Database Setup

If not using Docker:

```sql
-- Connect to PostgreSQL
psql -U postgres

-- Create database
CREATE DATABASE authflow;
```

## Environment Configuration

Create `backend/.env`:

```env
# Database
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=postgres
DB_NAME=authflow

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-min-32-chars
JWT_EXPIRES_IN=5m

# Refresh Token
REFRESH_TOKEN_EXPIRES_DAYS=7

# Server
PORT=3001
NODE_ENV=development

# CORS & Cookies
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3001
COOKIE_DOMAIN=localhost
```

## API Reference

### Authentication Endpoints

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/api/auth/register` | Register new user | No |
| POST | `/api/auth/login` | User login | No |
| POST | `/api/auth/logout` | User logout | Yes |
| POST | `/api/auth/refresh` | Refresh access token | No |
| GET | `/api/auth/me` | Get current user | Yes |

### Project Endpoints

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/projects` | List user's projects | Yes |
| POST | `/api/projects` | Create new project | Yes |
| GET | `/api/projects/:id` | Get project details | Yes |
| PUT | `/api/projects/:id` | Update project | Yes (Admin) |
| PATCH | `/api/projects/:id/regenerate-api-key` | Regenerate API key | Yes (Admin) |
| GET | `/api/projects/:id/activity` | Get activity logs | Yes |

### User Endpoints

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/users/me` | Get current user | Yes |
| GET | `/api/users/:id` | Get user by ID | Yes |
| GET | `/api/users/project/:projectId` | Get project members | Yes |

### Request/Response Examples

**Register User**:
```bash
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email": "user@example.com", "password": "SecurePass123!", "name": "John Doe"}'
```

**Login**:
```bash
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -c cookies.txt \
  -d '{"email": "user@example.com", "password": "SecurePass123!"}'
```

**Create Project**:
```bash
curl -X POST http://localhost:3001/api/projects \
  -H "Content-Type: application/json" \
  -b cookies.txt \
  -d '{"name": "My App", "domain": "myapp.com", "webhookUrl": "https://myapp.com/webhooks/auth"}'
```

## SDK Usage

The AuthFlow SDK provides React components and hooks for easy integration.

### Installation

```bash
npm install @authflow/sdk
# or
npm install @15jainakshat/authflow-sdk
```

### Basic Setup

```tsx
// app/providers.tsx
import { AuthProvider } from '@authflow/sdk';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider
      config={{
        apiKey: process.env.NEXT_PUBLIC_AUTHFLOW_API_KEY!,
        baseUrl: process.env.NEXT_PUBLIC_AUTHFLOW_BASE_URL || 'http://localhost:3001',
      }}
    >
      {children}
    </AuthProvider>
  );
}
```

### Using the Auth Hook

```tsx
import { useAuth } from '@authflow/sdk';

function MyComponent() {
  const { user, loading, login, logout, register } = useAuth();

  if (loading) return <div>Loading...</div>;
  if (!user) return <button onClick={() => login('email', 'pass')}>Login</button>;

  return (
    <div>
      <p>Welcome, {user.name || user.email}!</p>
      <button onClick={logout}>Logout</button>
    </div>
  );
}
```

### Protected Routes

```tsx
import { ProtectedRoute } from '@authflow/sdk';

function DashboardPage() {
  return (
    <ProtectedRoute redirectTo="/login">
      <Dashboard />
    </ProtectedRoute>
  );
}
```

See [SDK Documentation](./packages/sdk/README.md) for complete API reference.

## Security Features

| Feature | Description |
|---------|-------------|
| **HttpOnly Cookies** | Tokens stored in HttpOnly cookies prevent XSS attacks |
| **Secure Cookies** | `Secure` flag enabled in production |
| **Short-Lived Access Tokens** | 5-minute expiration reduces exposure window |
| **Refresh Token Rotation** | Old tokens invalidated on refresh |
| **Password Hashing** | bcrypt with 10 salt rounds |
| **CORS Protection** | Strict origin validation |
| **Input Validation** | class-validator for request validation |
| **SQL Injection Prevention** | TypeORM parameterized queries |

## Database Schema

```
┌─────────────────┐     ┌─────────────────┐
│      User       │     │     Project     │
├─────────────────┤     ├─────────────────┤
│ id (UUID)       │     │ id (UUID)       │
│ email           │     │ name            │
│ hashedPassword  │     │ domain          │
│ name            │     │ apiKey          │
│ emailVerified   │     │ webhookUrl      │
│ createdAt       │     │ isActive        │
│ updatedAt       │     │ createdAt       │
└────────┬────────┘     │ updatedAt       │
         │              └────────┬────────┘
         │                       │
         └───────┬───────────────┘
                 │
         ┌───────▼───────┐
         │  ProjectUser  │
         ├───────────────┤
         │ userId        │
         │ projectId     │
         │ role          │
         │ createdAt     │
         └───────────────┘

┌─────────────────┐     ┌─────────────────┐
│  RefreshToken   │     │   ActivityLog   │
├─────────────────┤     ├─────────────────┤
│ id (UUID)       │     │ id (UUID)       │
│ userId          │     │ projectId       │
│ token           │     │ userId          │
│ expiresAt       │     │ event           │
│ revoked         │     │ data (JSON)     │
│ revokedAt       │     │ ipAddress       │
│ createdAt       │     │ userAgent       │
└─────────────────┘     │ createdAt       │
                        └─────────────────┘
```

## Activity Events

The platform logs the following events:

| Event | Description |
|-------|-------------|
| `user.registered` | New user registration |
| `user.login` | Successful login |
| `user.logout` | User logout |
| `token.refreshed` | Access token refreshed |
| `project.created` | New project created |
| `project.updated` | Project settings updated |
| `project.api_key_regenerated` | API key regenerated |

## Development

### Backend Development

```bash
cd backend
npm run dev          # Start with hot-reload
npm run build        # Production build
npm run start        # Start production server
```

### Frontend Development

```bash
cd app
npm run dev          # Start dev server
npm run build        # Production build
npm run lint         # Run ESLint
```

### SDK Development

```bash
cd packages/sdk
npm run dev          # Watch mode
npm run build        # Build for production
npm publish          # Publish to npm
```

## Deployment

### Docker Production Build

```yaml
# docker-compose.prod.yml
services:
  backend:
    build: ./backend
    environment:
      - NODE_ENV=production
      - DB_HOST=postgres
    depends_on:
      - postgres

  frontend:
    build: ./app
    environment:
      - NODE_ENV=production

  postgres:
    image: postgres:16-alpine
    volumes:
      - postgres_data:/var/lib/postgresql/data
```

### Environment Variables for Production

```env
NODE_ENV=production
JWT_SECRET=<strong-random-secret-min-32-chars>
COOKIE_DOMAIN=.yourdomain.com
ALLOWED_ORIGINS=https://app.yourdomain.com,https://api.yourdomain.com
```

## Troubleshooting

### Common Issues

**Database Connection Failed**
- Verify PostgreSQL is running: `docker compose ps`
- Check credentials in `.env` file
- Ensure database `authflow` exists

**CORS Errors**
- Add your frontend URL to `ALLOWED_ORIGINS`
- Ensure credentials are included in requests

**Cookie Not Set**
- Check `COOKIE_DOMAIN` matches your domain
- In development, use `localhost` not `127.0.0.1`
- Verify `SameSite` and `Secure` flags for production

**Token Refresh Fails**
- Check if refresh token cookie exists
- Verify token hasn't been revoked
- Ensure token hasn't expired

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Commit changes: `git commit -m 'Add my feature'`
4. Push to branch: `git push origin feature/my-feature`
5. Open a Pull Request

## License

MIT License - see [LICENSE](./LICENSE) for details.

## Support

- Documentation: [PROJECT_STRUCTURE.md](./PROJECT_STRUCTURE.md)
- Quick Start: [QUICKSTART.md](./QUICKSTART.md)
- SDK Docs: [packages/sdk/README.md](./packages/sdk/README.md)
- Example App: [examples/nextjs-example](./examples/nextjs-example)
