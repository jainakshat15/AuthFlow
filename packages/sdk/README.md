# @authflow/sdk

Official React SDK for AuthFlow authentication platform. Provides React components, hooks, and utilities for integrating AuthFlow authentication into your applications.

## Features

- **AuthProvider** - React context provider for authentication state
- **useAuth Hook** - Access user state and auth methods
- **ProtectedRoute** - Route protection component
- **LoginForm** - Pre-built login/register form
- **AuthFlowClient** - Standalone API client
- **TypeScript Support** - Full type definitions included
- **SSR Compatible** - Works with Next.js and other SSR frameworks

## Installation

```bash
npm install @authflow/sdk
# or
npm install @15jainakshat/authflow-sdk
# or
yarn add @authflow/sdk
```

## Quick Start

### 1. Wrap Your App with AuthProvider

```tsx
// app/providers.tsx
"use client";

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

```tsx
// app/layout.tsx
import { Providers } from './providers';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

### 2. Use the useAuth Hook

```tsx
"use client";

import { useAuth } from '@authflow/sdk';

export default function ProfilePage() {
  const { user, loading, logout } = useAuth();

  if (loading) {
    return <div>Loading...</div>;
  }

  if (!user) {
    return <div>Please log in</div>;
  }

  return (
    <div>
      <h1>Welcome, {user.name || user.email}!</h1>
      <p>Email: {user.email}</p>
      <button onClick={logout}>Logout</button>
    </div>
  );
}
```

### 3. Protect Routes

```tsx
"use client";

import { ProtectedRoute } from '@authflow/sdk';

export default function DashboardPage() {
  return (
    <ProtectedRoute redirectTo="/login">
      <Dashboard />
    </ProtectedRoute>
  );
}

function Dashboard() {
  return <div>Protected dashboard content</div>;
}
```

## API Reference

### AuthProvider

The main context provider that manages authentication state.

```tsx
import { AuthProvider } from '@authflow/sdk';

<AuthProvider config={config}>
  {children}
</AuthProvider>
```

#### Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `config` | `AuthFlowConfig` | Yes | Configuration object |
| `children` | `ReactNode` | Yes | Child components |

#### AuthFlowConfig

```typescript
interface AuthFlowConfig {
  apiKey: string;        // Your project API key from AuthFlow dashboard
  baseUrl?: string;      // API base URL (default: 'http://localhost:3001')
  cookieDomain?: string; // Cookie domain for SSO (optional)
}
```

#### Example

```tsx
<AuthProvider
  config={{
    apiKey: 'pk_abc123...',
    baseUrl: 'https://api.authflow.example.com',
    cookieDomain: '.example.com',  // For SSO across subdomains
  }}
>
  <App />
</AuthProvider>
```

### useAuth Hook

Access authentication state and methods from any component.

```tsx
import { useAuth } from '@authflow/sdk';

const { user, loading, login, register, logout, refreshSession } = useAuth();
```

#### Return Values

| Property | Type | Description |
|----------|------|-------------|
| `user` | `User \| null` | Current authenticated user or null |
| `loading` | `boolean` | True while checking authentication |
| `login` | `(email, password) => Promise<void>` | Login function |
| `register` | `(email, password, name?) => Promise<void>` | Registration function |
| `logout` | `() => Promise<void>` | Logout function |
| `refreshSession` | `() => Promise<void>` | Refresh current session |

#### User Object

```typescript
interface User {
  id: string;
  email: string;
  name?: string;
  projects?: Array<{
    id: string;
    role: 'admin' | 'member';
  }>;
}
```

#### Example: Custom Login Form

```tsx
"use client";

import { useState } from 'react';
import { useAuth } from '@authflow/sdk';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const { login, loading } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    try {
      await login(email, password);
      router.push('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Login failed');
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      {error && <div className="error">{error}</div>}
      
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email"
        required
      />
      
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Password"
        required
      />
      
      <button type="submit" disabled={loading}>
        {loading ? 'Logging in...' : 'Login'}
      </button>
    </form>
  );
}
```

### ProtectedRoute

Protects routes from unauthenticated access.

```tsx
import { ProtectedRoute } from '@authflow/sdk';

<ProtectedRoute redirectTo="/login" fallback={<Loading />}>
  <ProtectedContent />
</ProtectedRoute>
```

#### Props

| Prop | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `children` | `ReactNode` | Yes | - | Content to protect |
| `redirectTo` | `string` | No | - | URL to redirect if not authenticated |
| `fallback` | `ReactNode` | No | `null` | Component to show while loading |

#### Examples

**With Redirect:**
```tsx
<ProtectedRoute redirectTo="/login">
  <Dashboard />
</ProtectedRoute>
```

**With Fallback:**
```tsx
<ProtectedRoute fallback={<div>Checking authentication...</div>}>
  <Dashboard />
</ProtectedRoute>
```

**Custom Behavior:**
```tsx
"use client";

import { useAuth } from '@authflow/sdk';

export default function ProtectedPage() {
  const { user, loading } = useAuth();

  if (loading) return <LoadingSpinner />;
  if (!user) return <AccessDenied />;

  return <ProtectedContent user={user} />;
}
```

### LoginForm

Pre-built login and registration form component.

```tsx
import { LoginForm } from '@authflow/sdk';

<LoginForm
  onSuccess={() => router.push('/dashboard')}
  showRegister={true}
  customStyles={{ ... }}
/>
```

#### Props

| Prop | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `onSuccess` | `() => void` | No | - | Callback after successful auth |
| `showRegister` | `boolean` | No | `false` | Show registration option |
| `customStyles` | `CustomStyles` | No | - | Custom CSS classes |

#### Custom Styles

```typescript
interface CustomStyles {
  container?: string;
  form?: string;
  input?: string;
  button?: string;
  error?: string;
  link?: string;
}
```

#### Example

```tsx
<LoginForm
  showRegister={true}
  onSuccess={() => {
    window.location.href = '/dashboard';
  }}
  customStyles={{
    container: 'max-w-md mx-auto p-6',
    input: 'w-full px-3 py-2 border rounded',
    button: 'w-full bg-blue-600 text-white py-2 rounded',
  }}
/>
```

### AuthFlowClient

Standalone API client for non-React usage or advanced scenarios.

```tsx
import { AuthFlowClient } from '@authflow/sdk';

const client = new AuthFlowClient({
  apiKey: 'your-api-key',
  baseUrl: 'https://api.authflow.example.com',
});
```

#### Methods

| Method | Parameters | Returns | Description |
|--------|------------|---------|-------------|
| `login` | `{ email, password }` | `Promise<{ user: User }>` | Login user |
| `register` | `{ email, password, name? }` | `Promise<{ user: User }>` | Register user |
| `logout` | - | `Promise<void>` | Logout user |
| `getSession` | - | `Promise<User \| null>` | Get current session |
| `refreshToken` | - | `Promise<void>` | Refresh access token |

#### Example

```typescript
import { AuthFlowClient } from '@authflow/sdk';

const client = new AuthFlowClient({
  apiKey: process.env.AUTHFLOW_API_KEY!,
  baseUrl: 'http://localhost:3001',
});

// Login
try {
  const { user } = await client.login({
    email: 'user@example.com',
    password: 'password123',
  });
  console.log('Logged in:', user.email);
} catch (error) {
  console.error('Login failed:', error.message);
}

// Check session
const user = await client.getSession();
if (user) {
  console.log('Authenticated as:', user.email);
}

// Logout
await client.logout();
```

## TypeScript Types

All types are exported for use in your TypeScript projects:

```typescript
import type {
  AuthFlowConfig,
  User,
  Session,
  LoginCredentials,
  RegisterData,
} from '@authflow/sdk';
```

### Type Definitions

```typescript
// Configuration
interface AuthFlowConfig {
  apiKey: string;
  baseUrl?: string;
  cookieDomain?: string;
}

// User object
interface User {
  id: string;
  email: string;
  name?: string;
  projects?: Array<{
    id: string;
    role: string;
  }>;
}

// Session data
interface Session {
  user: User;
  accessToken: string;
  refreshToken: string;
}

// Login credentials
interface LoginCredentials {
  email: string;
  password: string;
}

// Registration data
interface RegisterData {
  email: string;
  password: string;
  name?: string;
}
```

## Framework Integration

### Next.js (App Router)

```tsx
// app/providers.tsx
"use client";

import { AuthProvider } from '@authflow/sdk';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider
      config={{
        apiKey: process.env.NEXT_PUBLIC_AUTHFLOW_API_KEY!,
        baseUrl: process.env.NEXT_PUBLIC_AUTHFLOW_BASE_URL,
      }}
    >
      {children}
    </AuthProvider>
  );
}

// app/layout.tsx
import { Providers } from './providers';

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

### Next.js (Pages Router)

```tsx
// pages/_app.tsx
import { AuthProvider } from '@authflow/sdk';
import type { AppProps } from 'next/app';

export default function App({ Component, pageProps }: AppProps) {
  return (
    <AuthProvider
      config={{
        apiKey: process.env.NEXT_PUBLIC_AUTHFLOW_API_KEY!,
        baseUrl: process.env.NEXT_PUBLIC_AUTHFLOW_BASE_URL,
      }}
    >
      <Component {...pageProps} />
    </AuthProvider>
  );
}
```

### Create React App

```tsx
// src/index.tsx
import { AuthProvider } from '@authflow/sdk';
import App from './App';

ReactDOM.render(
  <AuthProvider
    config={{
      apiKey: process.env.REACT_APP_AUTHFLOW_API_KEY!,
      baseUrl: process.env.REACT_APP_AUTHFLOW_BASE_URL,
    }}
  >
    <App />
  </AuthProvider>,
  document.getElementById('root')
);
```

### Vite

```tsx
// src/main.tsx
import { AuthProvider } from '@authflow/sdk';
import App from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <AuthProvider
    config={{
      apiKey: import.meta.env.VITE_AUTHFLOW_API_KEY,
      baseUrl: import.meta.env.VITE_AUTHFLOW_BASE_URL,
    }}
  >
    <App />
  </AuthProvider>
);
```

## Environment Variables

### Next.js

```env
# .env.local
NEXT_PUBLIC_AUTHFLOW_API_KEY=pk_your-api-key
NEXT_PUBLIC_AUTHFLOW_BASE_URL=http://localhost:3001
```

### Create React App

```env
# .env
REACT_APP_AUTHFLOW_API_KEY=pk_your-api-key
REACT_APP_AUTHFLOW_BASE_URL=http://localhost:3001
```

### Vite

```env
# .env
VITE_AUTHFLOW_API_KEY=pk_your-api-key
VITE_AUTHFLOW_BASE_URL=http://localhost:3001
```

## SSO Configuration

For Single Sign-On across subdomains:

```tsx
<AuthProvider
  config={{
    apiKey: 'pk_your-key',
    baseUrl: 'https://api.example.com',
    cookieDomain: '.example.com',  // Note the leading dot
  }}
>
  <App />
</AuthProvider>
```

This allows authentication to work across:
- `app.example.com`
- `admin.example.com`
- `dashboard.example.com`

## Error Handling

All methods throw errors on failure:

```tsx
const { login } = useAuth();

try {
  await login(email, password);
} catch (error: any) {
  switch (error.message) {
    case 'Invalid credentials':
      // Handle wrong email/password
      break;
    case 'User not found':
      // Handle non-existent user
      break;
    default:
      // Handle other errors
      console.error('Login error:', error.message);
  }
}
```

## Troubleshooting

### "useAuth must be used within an AuthProvider"

Ensure your component is wrapped with `AuthProvider`:

```tsx
// Wrong
function App() {
  const { user } = useAuth();  // Error!
  return <div>{user?.email}</div>;
}

// Correct
function App() {
  return (
    <AuthProvider config={...}>
      <UserProfile />
    </AuthProvider>
  );
}

function UserProfile() {
  const { user } = useAuth();  // Works!
  return <div>{user?.email}</div>;
}
```

### Cookies Not Being Set

1. Ensure backend CORS includes `credentials: true`
2. Frontend requests must include `withCredentials: true` (SDK handles this)
3. Use `localhost` not `127.0.0.1`
4. Check `COOKIE_DOMAIN` matches your domain

### Session Not Persisting

1. Check if cookies exist in browser DevTools
2. Verify `access_token` and `refresh_token` cookies are set
3. Ensure the backend is correctly configured

### CORS Errors

Add your frontend URL to backend's `ALLOWED_ORIGINS`:

```env
ALLOWED_ORIGINS=http://localhost:3000,https://myapp.com
```

## Development

### Building the SDK

```bash
cd packages/sdk
npm install
npm run build
```

### Watch Mode

```bash
npm run dev
```

### Publishing

```bash
npm run build
npm publish
```

## Changelog

### v1.0.0
- Initial release
- AuthProvider, useAuth hook
- ProtectedRoute component
- LoginForm component
- AuthFlowClient class
- TypeScript support

## License

MIT

## Related

- [AuthFlow Documentation](../README.md)
- [Backend API](../backend/README.md)
- [Example App](../examples/nextjs-example/README.md)
- [Quick Start Guide](../QUICKSTART.md)
