export interface AuthFlowConfig {
  apiKey: string;
  baseUrl?: string;
  cookieDomain?: string;
}

export interface User {
  id: string;
  email: string;
  name?: string;
  projects?: Array<{
    id: string;
    role: string;
  }>;
}

export interface Session {
  user: User;
  accessToken: string;
  refreshToken: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  password: string;
  name?: string;
}
