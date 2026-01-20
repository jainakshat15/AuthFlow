# AuthFlow SDK - Next.js Example

A complete example demonstrating how to integrate the AuthFlow SDK into a Next.js application.

## Overview

This example showcases:
- Setting up `AuthProvider` in a Next.js App Router project
- Using the `useAuth` hook for authentication state
- Creating login and registration pages
- Protecting routes with `ProtectedRoute`
- Handling authentication flows

## Prerequisites

Before running this example, ensure you have:

1. **AuthFlow Backend Running** - The backend API should be running on `http://localhost:3001`
2. **A Project Created** - Create a project in the AuthFlow dashboard to get an API key
3. **Node.js 18+** - Required for Next.js

## Quick Start

### 1. Install Dependencies

```bash
cd examples/nextjs-example
npm install
```

### 2. Configure Environment

Create a `.env.local` file:

```env
NEXT_PUBLIC_AUTHFLOW_API_KEY=pk_your-api-key-from-dashboard
NEXT_PUBLIC_AUTHFLOW_BASE_URL=http://localhost:3001
```

Replace `pk_your-api-key-from-dashboard` with your actual API key from the AuthFlow dashboard.

### 3. Start the Backend

Make sure the AuthFlow backend is running:

```bash
# From the root of the auth project
cd backend
npm run dev
```

### 4. Run the Example

```bash
cd examples/nextjs-example
npm run dev
```

Open http://localhost:3000 to see the app.

## Project Structure

```
examples/nextjs-example/
├── app/
│   ├── dashboard/
│   │   └── page.tsx          # Protected dashboard page
│   ├── login/
│   │   └── page.tsx          # Login page with form
│   ├── register/
│   │   └── page.tsx          # Registration page
│   ├── globals.css           # Tailwind CSS styles
│   ├── layout.tsx            # Root layout with Providers
│   ├── page.tsx              # Home page
│   └── providers.tsx         # AuthProvider configuration
│
├── .env.local.example        # Environment template
├── next.config.ts            # Next.js configuration
├── package.json
├── postcss.config.mjs
├── tailwind.config.ts
└── tsconfig.json
```

## Implementation Details

### AuthProvider Setup

The SDK is configured in `providers.tsx`:

```tsx
// app/providers.tsx
"use client";

import { AuthProvider } from "@15jainakshat/authflow-sdk";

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

The provider is then used in the root layout:

```tsx
// app/layout.tsx
import { Providers } from "./providers";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

### Home Page

The home page displays different content based on authentication state:

```tsx
// app/page.tsx
"use client";

import { useAuth } from "@15jainakshat/authflow-sdk";
import Link from "next/link";

export default function HomePage() {
  const { user, loading, logout } = useAuth();

  if (loading) {
    return <LoadingSpinner />;
  }

  return (
    <div>
      {user ? (
        <>
          <p>Welcome back, {user.email}!</p>
          <Link href="/dashboard">Go to Dashboard</Link>
          <button onClick={logout}>Logout</button>
        </>
      ) : (
        <>
          <p>Please log in to continue</p>
          <Link href="/login">Login</Link>
          <Link href="/register">Register</Link>
        </>
      )}
    </div>
  );
}
```

### Login Page

A complete login form with error handling:

```tsx
// app/login/page.tsx
"use client";

import { useState } from "react";
import { useAuth } from "@15jainakshat/authflow-sdk";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function LoginPage() {
  const { login, loading, user } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  // Redirect if already logged in
  if (user) {
    router.push("/dashboard");
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    try {
      await login(email, password);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.message || "Login failed");
    }
  };

  return (
    <div className="max-w-md mx-auto mt-10 p-6">
      <h1 className="text-2xl font-bold mb-6">Login</h1>
      
      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="mb-4">
          <label className="block text-gray-700 mb-2">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-2 border rounded focus:outline-none focus:border-blue-500"
            required
          />
        </div>

        <div className="mb-6">
          <label className="block text-gray-700 mb-2">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3 py-2 border rounded focus:outline-none focus:border-blue-500"
            required
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Logging in..." : "Login"}
        </button>
      </form>

      <p className="mt-4 text-center text-gray-600">
        Don't have an account?{" "}
        <Link href="/register" className="text-blue-600 hover:underline">
          Register
        </Link>
      </p>
    </div>
  );
}
```

### Registration Page

Similar structure to login with additional name field:

```tsx
// app/register/page.tsx
"use client";

import { useState } from "react";
import { useAuth } from "@15jainakshat/authflow-sdk";
import { useRouter } from "next/navigation";

export default function RegisterPage() {
  const { register, loading } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    try {
      await register(email, password, name);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.message || "Registration failed");
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      {/* Form fields */}
    </form>
  );
}
```

### Protected Dashboard

Using `ProtectedRoute` to secure pages:

```tsx
// app/dashboard/page.tsx
"use client";

import { ProtectedRoute, useAuth } from "@15jainakshat/authflow-sdk";

export default function DashboardPage() {
  return (
    <ProtectedRoute redirectTo="/login">
      <DashboardContent />
    </ProtectedRoute>
  );
}

function DashboardContent() {
  const { user, logout } = useAuth();

  return (
    <div className="max-w-4xl mx-auto mt-10 p-6">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <button
          onClick={logout}
          className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600"
        >
          Logout
        </button>
      </div>

      <div className="bg-white shadow rounded-lg p-6">
        <h2 className="text-xl font-semibold mb-4">Profile</h2>
        <div className="space-y-2">
          <p><strong>ID:</strong> {user?.id}</p>
          <p><strong>Email:</strong> {user?.email}</p>
          <p><strong>Name:</strong> {user?.name || "Not set"}</p>
        </div>
      </div>

      {user?.projects && user.projects.length > 0 && (
        <div className="bg-white shadow rounded-lg p-6 mt-6">
          <h2 className="text-xl font-semibold mb-4">Projects</h2>
          <ul className="space-y-2">
            {user.projects.map((project) => (
              <li key={project.id} className="flex justify-between">
                <span>{project.id}</span>
                <span className="text-gray-500">{project.role}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
```

## Features Demonstrated

### Authentication State

```tsx
const { user, loading, login, logout, register, refreshSession } = useAuth();

// Check if authenticated
if (user) {
  console.log("Logged in as:", user.email);
}

// Check loading state
if (loading) {
  return <Spinner />;
}
```

### Login Flow

```tsx
const handleLogin = async () => {
  try {
    await login(email, password);
    router.push("/dashboard");
  } catch (error) {
    setError(error.message);
  }
};
```

### Registration Flow

```tsx
const handleRegister = async () => {
  try {
    await register(email, password, name);
    router.push("/dashboard");
  } catch (error) {
    setError(error.message);
  }
};
```

### Logout

```tsx
const handleLogout = async () => {
  await logout();
  router.push("/login");
};
```

### Route Protection

```tsx
// Method 1: Using ProtectedRoute component
<ProtectedRoute redirectTo="/login">
  <ProtectedContent />
</ProtectedRoute>

// Method 2: Manual check
if (!user) {
  router.push("/login");
  return null;
}
```

## Styling

This example uses Tailwind CSS for styling. The configuration is in `tailwind.config.ts`.

### Customizing Styles

Edit `app/globals.css` for global styles:

```css
@import 'tailwindcss';

/* Custom styles */
.btn-primary {
  @apply bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700;
}

.input {
  @apply w-full px-3 py-2 border rounded focus:outline-none focus:border-blue-500;
}
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `NEXT_PUBLIC_AUTHFLOW_API_KEY` | Your project API key | Required |
| `NEXT_PUBLIC_AUTHFLOW_BASE_URL` | Backend API URL | `http://localhost:3001` |

## Troubleshooting

### "Invalid API Key"

- Verify the API key in `.env.local` matches your project's API key
- Ensure the API key starts with `pk_`

### Cookies Not Being Set

- Check that backend and frontend are both using `localhost`
- Verify CORS is configured correctly in the backend

### Redirect Loop

- Check for infinite redirect between protected and login pages
- Ensure `user` state is properly checked before redirecting

### "useAuth must be used within an AuthProvider"

- Verify `Providers` wraps your app in `layout.tsx`
- Check that you're not using `useAuth` in server components

## Scripts

```bash
# Development server
npm run dev

# Production build
npm run build

# Start production server
npm run start

# Lint code
npm run lint
```

## Learn More

- [AuthFlow SDK Documentation](../../packages/sdk/README.md)
- [AuthFlow Backend API](../../backend/README.md)
- [Next.js Documentation](https://nextjs.org/docs)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)

## Related Examples

- Main AuthFlow App: `../../app/`
- SDK Source: `../../packages/sdk/`

## License

MIT
