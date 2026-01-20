import axios, { AxiosInstance } from 'axios';
import type { AuthFlowConfig, LoginCredentials, RegisterData, User, Session } from './types';

export class AuthFlowClient {
  private apiKey: string;
  private baseUrl: string;
  private axiosInstance: AxiosInstance;

  constructor(config: AuthFlowConfig) {
    this.apiKey = config.apiKey;
    this.baseUrl = config.baseUrl || 'http://localhost:3001';
    this.axiosInstance = axios.create({
      baseURL: this.baseUrl,
      withCredentials: true,
      headers: {
        'X-API-Key': this.apiKey,
      },
    });
  }

  async login(credentials: LoginCredentials): Promise<{ user: User }> {
    try {
      const response = await this.axiosInstance.post('/api/auth/login', credentials);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Login failed');
    }
  }

  async register(data: RegisterData): Promise<{ user: User }> {
    try {
      const response = await this.axiosInstance.post('/api/auth/register', data);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Registration failed');
    }
  }

  async logout(): Promise<void> {
    try {
      await this.axiosInstance.post('/api/auth/logout');
    } catch (error: any) {
      console.error('Logout error:', error);
    }
  }

  async getSession(): Promise<User | null> {
    try {
      const response = await this.axiosInstance.get('/api/auth/me');
      return response.data;
    } catch (error: any) {
      return null;
    }
  }

  async refreshToken(): Promise<void> {
    try {
      await this.axiosInstance.post('/api/auth/refresh', {
        refreshToken: this.getRefreshTokenFromCookie(),
      });
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Token refresh failed');
    }
  }

  private getRefreshTokenFromCookie(): string | null {
    if (typeof document === 'undefined') return null;
    const cookies = document.cookie.split(';');
    for (const cookie of cookies) {
      const [name, value] = cookie.trim().split('=');
      if (name === 'refresh_token') {
        return value;
      }
    }
    return null;
  }
}
