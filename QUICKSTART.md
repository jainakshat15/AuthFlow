# Quick Start Guide

Get AuthFlow running in under 5 minutes with this step-by-step guide.

## Prerequisites

Before you begin, ensure you have:

- **Node.js** 18.x or higher (`node --version`)
- **npm** 8.x or higher (`npm --version`)
- **Docker** (optional, for PostgreSQL) or PostgreSQL 14+ installed locally

## Step 1: Clone & Setup

```bash
# Navigate to the project
cd auth
```

## Step 2: Start the Database

### Option A: Using Docker (Recommended)

```bash
# Start PostgreSQL container
docker compose up -d

# Verify it's running
docker compose ps
```

The container creates:
- Database: `authflow`
- User: `postgres`
- Password: `postgres`
- Port: `5432`

### Option B: Manual PostgreSQL Setup

```bash
# Connect to PostgreSQL
psql -U postgres

# Create the database
CREATE DATABASE authflow;

# Verify and exit
\l
\q
```

## Step 3: Configure Environment

```bash
# Navigate to backend
cd backend

# Create environment file
cp .env.example .env
```

Edit `backend/.env` with your settings:

```env
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=postgres
DB_NAME=authflow

# JWT Configuration (use strong secrets in production!)
JWT_SECRET=your-super-secret-jwt-key-minimum-32-characters
JWT_EXPIRES_IN=5m

# Refresh Token
REFRESH_TOKEN_EXPIRES_DAYS=7

# Server
PORT=3001
NODE_ENV=development

# CORS
ALLOWED_ORIGINS=http://localhost:3000

# Cookie Domain (for local development)
COOKIE_DOMAIN=localhost
```

## Step 4: Install Dependencies

```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../app
npm install
```

## Step 5: Start the Application

Open two terminal windows:

**Terminal 1 - Backend:**
```bash
cd backend
npm run dev
```

You should see:
```
[Nest] Application is running on: http://localhost:3001
```

**Terminal 2 - Frontend:**
```bash
cd app
npm run dev
```

You should see:
```
- Local: http://localhost:3000
```

## Step 6: Verify Installation

1. **Check Backend Health:**
   ```bash
   curl http://localhost:3001/api/auth/me
   # Should return: {"statusCode":401,"message":"Unauthorized"}
   ```

2. **Open Frontend:**
   - Navigate to http://localhost:3000
   - You should see the login page

## Step 7: Create Your First User

1. Go to http://localhost:3000/register
2. Fill in the registration form:
   - Email: `admin@example.com`
   - Password: `YourSecurePassword123!`
   - Name: `Admin User`
3. Click "Create account"
4. You'll be redirected to the dashboard

## Step 8: Create Your First Project

1. On the dashboard, click "New Project"
2. Fill in project details:
   - Name: `My First App`
   - Domain: `myapp.localhost` (optional)
   - Webhook URL: Leave empty for now
3. Click "Create Project"
4. **Save the API Key** - you'll need it for SDK integration

## Step 9: Test the API

```bash
# Login and save cookies
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -c cookies.txt \
  -d '{"email": "admin@example.com", "password": "YourSecurePassword123!"}'

# Get current user (using saved cookies)
curl http://localhost:3001/api/auth/me \
  -b cookies.txt

# List projects
curl http://localhost:3001/api/projects \
  -b cookies.txt
```

## Using the SDK in Your App

### Install the SDK

```bash
# In your client application
npm install @authflow/sdk
# or
npm install @15jainakshat/authflow-sdk
```

### Setup Environment Variables

Create `.env.local` in your Next.js app:

```env
NEXT_PUBLIC_AUTHFLOW_API_KEY=pk_your-api-key-from-dashboard
NEXT_PUBLIC_AUTHFLOW_BASE_URL=http://localhost:3001
```

### Add the Provider

```tsx
// app/providers.tsx
"use client";

import { AuthProvider } from "@authflow/sdk";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider
      config={{
        apiKey: process.env.NEXT_PUBLIC_AUTHFLOW_API_KEY || "",
        baseUrl: process.env.NEXT_PUBLIC_AUTHFLOW_BASE_URL || "http://localhost:3001",
      }}
    >
      {children}
    </AuthProvider>
  );
}
```

### Use in Layout

```tsx
// app/layout.tsx
import { Providers } from "./providers";

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

### Create a Protected Page

```tsx
// app/dashboard/page.tsx
"use client";

import { useAuth, ProtectedRoute } from "@authflow/sdk";

export default function DashboardPage() {
  const { user, logout } = useAuth();

  return (
    <ProtectedRoute redirectTo="/login">
      <div>
        <h1>Welcome, {user?.name || user?.email}!</h1>
        <button onClick={logout}>Logout</button>
      </div>
    </ProtectedRoute>
  );
}
```

## Common Issues & Solutions

### Database Connection Failed

```
Error: connect ECONNREFUSED 127.0.0.1:5432
```

**Solution:**
- Ensure PostgreSQL is running: `docker compose ps` or `pg_isready`
- Verify credentials in `.env`
- Check if port 5432 is available

### CORS Error

```
Access-Control-Allow-Origin missing
```

**Solution:**
- Add your frontend URL to `ALLOWED_ORIGINS` in `.env`:
  ```env
  ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3002
  ```
- Restart the backend

### Cookies Not Being Set

**Solution:**
- Ensure `withCredentials: true` in your axios/fetch config
- Check that frontend and backend are on compatible domains
- In development, both should use `localhost`
- Don't use `127.0.0.1` - use `localhost`

### "Unauthorized" When Logged In

**Solution:**
- Check if cookies exist in browser DevTools > Application > Cookies
- Verify `COOKIE_DOMAIN` matches your domain
- Try clearing cookies and logging in again

### TypeORM Sync Errors

```
QueryFailedError: relation "user" already exists
```

**Solution:**
- This can happen when schema changes. In development:
  ```bash
  # Reset the database (DELETES ALL DATA)
  docker compose down -v
  docker compose up -d
  ```

### Port Already in Use

```
Error: listen EADDRINUSE :::3001
```

**Solution:**
- Find and kill the process using the port:
  ```bash
  # Windows
  netstat -ano | findstr :3001
  taskkill /PID <PID> /F

  # macOS/Linux
  lsof -i :3001
  kill -9 <PID>
  ```
- Or change the port in `.env`

## Next Steps

1. **Explore the Example App:**
   ```bash
   cd examples/nextjs-example
   npm install
   npm run dev
   ```

2. **Read the Documentation:**
   - [README.md](./README.md) - Full project documentation
   - [PROJECT_STRUCTURE.md](./PROJECT_STRUCTURE.md) - Architecture details
   - [packages/sdk/README.md](./packages/sdk/README.md) - SDK API reference

3. **Set Up Webhooks:**
   - Configure a webhook URL in your project settings
   - Receive real-time notifications for auth events

4. **Configure SSO:**
   - Set `COOKIE_DOMAIN=.yourdomain.com` for cross-subdomain SSO
   - Ensure all subdomains use the same API

## Development Commands Reference

| Command | Location | Description |
|---------|----------|-------------|
| `npm run dev` | `/backend` | Start backend with hot-reload |
| `npm run dev` | `/app` | Start frontend dev server |
| `npm run build` | `/backend` | Build backend for production |
| `npm run build` | `/app` | Build frontend for production |
| `npm run dev` | `/packages/sdk` | SDK watch mode |
| `npm run build` | `/packages/sdk` | Build SDK |
| `docker compose up -d` | `/` | Start PostgreSQL |
| `docker compose down` | `/` | Stop PostgreSQL |
| `docker compose logs -f` | `/` | View PostgreSQL logs |

## Support

Having issues? Check:
1. [Troubleshooting section](#common-issues--solutions) above
2. [GitHub Issues](../../issues)
3. Project documentation in this repository
