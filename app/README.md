# AuthFlow Admin Frontend

The administrative frontend application for AuthFlow, built with Next.js 16 and React 19.

## Overview

This is the main dashboard application where users can:
- Register and manage their accounts
- Create and configure projects
- View and manage API keys
- Monitor activity logs
- Configure webhook endpoints

## Tech Stack

| Technology | Version | Purpose |
|------------|---------|---------|
| Next.js | 16.1 | React framework with App Router |
| React | 19.2 | UI library |
| Tailwind CSS | 4.x | Styling |
| Axios | 1.x | HTTP client |
| TypeScript | 5.x | Type safety |

## Project Structure

```
app/
├── app/                          # Next.js App Router
│   ├── api/                      # API route handlers
│   │   └── [...path]/
│   │       └── route.ts          # Catch-all API proxy
│   │
│   ├── dashboard/
│   │   └── page.tsx              # Main dashboard (project list)
│   │
│   ├── login/
│   │   └── page.tsx              # Login page
│   │
│   ├── register/
│   │   └── page.tsx              # Registration page
│   │
│   ├── projects/
│   │   ├── new/
│   │   │   └── page.tsx          # Create project form
│   │   └── [id]/
│   │       └── page.tsx          # Project details & settings
│   │
│   ├── layout.tsx                # Root layout with providers
│   ├── page.tsx                  # Home (redirects to dashboard)
│   ├── globals.css               # Global styles & Tailwind
│   └── favicon.ico
│
├── public/                       # Static assets
│   ├── file.svg
│   ├── globe.svg
│   ├── next.svg
│   ├── vercel.svg
│   └── window.svg
│
├── next.config.ts               # Next.js configuration
├── tsconfig.json                # TypeScript configuration
├── postcss.config.mjs           # PostCSS configuration
├── eslint.config.mjs            # ESLint configuration
└── package.json
```

## Pages & Routes

| Route | Page | Description | Auth Required |
|-------|------|-------------|---------------|
| `/` | `page.tsx` | Redirects to `/dashboard` | No |
| `/login` | `login/page.tsx` | User login form | No |
| `/register` | `register/page.tsx` | User registration form | No |
| `/dashboard` | `dashboard/page.tsx` | Project list and overview | Yes |
| `/projects/new` | `projects/new/page.tsx` | Create new project form | Yes |
| `/projects/[id]` | `projects/[id]/page.tsx` | Project details, settings, activity | Yes |

## Getting Started

### Prerequisites

- Node.js 18+
- Running backend API on port 3001

### Installation

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

The app will be available at http://localhost:3000

### Environment Variables

Create `.env.local` for local development:

```env
# API URL (backend)
NEXT_PUBLIC_API_URL=http://localhost:3001

# Optional: NextAuth configuration
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-nextauth-secret
```

## Development

### Available Scripts

```bash
# Start development server with hot-reload
npm run dev

# Build for production
npm run build

# Start production server
npm run start

# Run ESLint
npm run lint
```

### API Communication

The frontend communicates with the backend API using Axios with credentials:

```typescript
import axios from 'axios';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001',
  withCredentials: true,  // Include cookies in requests
  headers: {
    'Content-Type': 'application/json',
  },
});

// Example: Login
const response = await api.post('/api/auth/login', {
  email: 'user@example.com',
  password: 'password',
});
```

### Authentication Flow

1. User submits login/register form
2. Backend validates and returns user data + sets HttpOnly cookies
3. Frontend stores user state in memory/context
4. Subsequent requests automatically include cookies
5. On page load, frontend calls `/api/auth/me` to restore session

### Protected Routes

Pages requiring authentication check the session on mount:

```tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await axios.get('/api/auth/me', {
          withCredentials: true,
        });
        setUser(response.data);
      } catch {
        router.push('/login');
      } finally {
        setLoading(false);
      }
    };
    checkAuth();
  }, [router]);

  if (loading) return <div>Loading...</div>;
  if (!user) return null;

  return <div>Welcome, {user.name}!</div>;
}
```

## Styling

### Tailwind CSS 4

This project uses Tailwind CSS 4 for styling. Configuration is automatic via the PostCSS plugin.

```tsx
// Example component with Tailwind classes
export function Button({ children, variant = 'primary' }) {
  const baseClasses = 'px-4 py-2 rounded-lg font-medium transition-colors';
  const variants = {
    primary: 'bg-blue-600 text-white hover:bg-blue-700',
    secondary: 'bg-gray-200 text-gray-800 hover:bg-gray-300',
  };

  return (
    <button className={`${baseClasses} ${variants[variant]}`}>
      {children}
    </button>
  );
}
```

### Global Styles

Global styles are defined in `app/globals.css`:

```css
@import 'tailwindcss';

/* Custom global styles */
body {
  font-family: system-ui, sans-serif;
}
```

## Features

### Dashboard

- Lists all projects the user has access to
- Shows project name, domain, and creation date
- Quick access to project settings
- Create new project button

### Project Management

- Create new projects with name, domain, and webhook URL
- View and copy API key
- Regenerate API key (admin only)
- Update project settings
- View activity logs

### Activity Logging

- Real-time activity feed per project
- Filter by event type
- Shows IP address and user agent
- Timestamps in local timezone

## Building for Production

```bash
# Build the application
npm run build

# The output is in .next/

# Start production server
npm run start
```

### Docker Deployment

```dockerfile
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:18-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

EXPOSE 3000
CMD ["node", "server.js"]
```

## Troubleshooting

### CORS Errors

Ensure the backend's `ALLOWED_ORIGINS` includes this frontend's URL:
```env
ALLOWED_ORIGINS=http://localhost:3000
```

### Cookies Not Set

- Verify both frontend and backend use `localhost` (not `127.0.0.1`)
- Check browser DevTools > Application > Cookies
- Ensure `withCredentials: true` in API calls

### Hydration Errors

Make sure to use `'use client'` directive for components with:
- `useState`/`useEffect`
- Browser APIs
- Event handlers

## Related Documentation

- [Main README](../README.md) - Project overview
- [Backend README](../backend/README.md) - API documentation
- [SDK README](../packages/sdk/README.md) - Client SDK docs
- [QUICKSTART](../QUICKSTART.md) - Setup guide
