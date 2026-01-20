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
