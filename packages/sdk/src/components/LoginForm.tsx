'use client';

import React, { useState } from 'react';
import { useAuth } from './AuthProvider';

interface LoginFormProps {
  onSuccess?: () => void;
  showRegister?: boolean;
  customStyles?: {
    container?: string;
    input?: string;
    button?: string;
    error?: string;
  };
}

export function LoginForm({ onSuccess, showRegister = false, customStyles }: LoginFormProps) {
  const { login, register } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [isRegister, setIsRegister] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isRegister) {
        await register(email, password, name);
      } else {
        await login(email, password);
      }
      onSuccess?.();
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const defaultStyles = {
    container: 'w-full max-w-md space-y-6',
    input: 'w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500',
    button: 'w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50',
    error: 'text-red-600 text-sm',
  };

  const styles = {
    container: customStyles?.container || defaultStyles.container,
    input: customStyles?.input || defaultStyles.input,
    button: customStyles?.button || defaultStyles.button,
    error: customStyles?.error || defaultStyles.error,
  };

  return (
    <form onSubmit={handleSubmit} className={styles.container}>
      {error && <div className={styles.error}>{error}</div>}

      {isRegister && (
        <div>
          <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
            Name
          </label>
          <input
            id="name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={styles.input}
          />
        </div>
      )}

      <div>
        <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
          Email
        </label>
        <input
          id="email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={styles.input}
        />
      </div>

      <div>
        <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
          Password
        </label>
        <input
          id="password"
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={styles.input}
        />
      </div>

      <button type="submit" disabled={loading} className={styles.button}>
        {loading ? 'Loading...' : isRegister ? 'Register' : 'Login'}
      </button>

      {showRegister && (
        <button
          type="button"
          onClick={() => setIsRegister(!isRegister)}
          className="text-sm text-blue-600 hover:text-blue-800"
        >
          {isRegister ? 'Already have an account? Login' : "Don't have an account? Register"}
        </button>
      )}
    </form>
  );
}
