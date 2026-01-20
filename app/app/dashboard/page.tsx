'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface Project {
  id: string;
  name: string;
  domain: string;
  apiKey: string;
  webhookUrl: string;
  createdAt: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const init = async () => {
      const isAuthenticated = await fetchUser();
      if (isAuthenticated) {
        await fetchProjects();
      } else {
        setLoading(false);
      }
    };
    init();
  }, []);

  const fetchUser = async (): Promise<boolean> => {
    try {
      const response = await fetch('/api/auth/me', {
        credentials: 'include',
      });

      if (!response.ok) {
        // Try to refresh the token
        const refreshResponse = await fetch('/api/auth/refresh', {
          method: 'POST',
          credentials: 'include',
        });

        if (!refreshResponse.ok) {
          router.push('/login');
          return false;
        }

        // Retry fetching user after token refresh
        const retryResponse = await fetch('/api/auth/me', {
          credentials: 'include',
        });

        if (!retryResponse.ok) {
          router.push('/login');
          return false;
        }

        const data = await retryResponse.json();
        setUser(data);
        return true;
      }

      const data = await response.json();
      setUser(data);
      return true;
    } catch (error) {
      router.push('/login');
      return false;
    }
  };

  const fetchProjects = async () => {
    try {
      const response = await fetch('/api/projects', {
        credentials: 'include',
      });

      if (!response.ok) {
        // If unauthorized, try refreshing token and retry
        if (response.status === 401) {
          const refreshResponse = await fetch('/api/auth/refresh', {
            method: 'POST',
            credentials: 'include',
          });

          if (refreshResponse.ok) {
            const retryResponse = await fetch('/api/projects', {
              credentials: 'include',
            });

            if (retryResponse.ok) {
              const data = await retryResponse.json();
              setProjects(data);
              return;
            }
          }
        }
        console.error('Failed to fetch projects');
        return;
      }

      const data = await response.json();
      setProjects(data);
    } catch (error) {
      console.error('Error fetching projects:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
      router.push('/login');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p>Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 justify-between">
            <div className="flex">
              <div className="flex shrink-0 items-center">
                <h1 className="text-xl font-bold text-gray-900">AuthFlow</h1>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-700">{user?.email}</span>
              <button
                onClick={handleLogout}
                className="rounded-md bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">Projects</h2>
          <Link
            href="/projects/new"
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Create Project
          </Link>
        </div>

        {projects.length === 0 ? (
          <div className="rounded-lg bg-white p-8 text-center shadow">
            <p className="text-gray-500">No projects yet. Create your first project to get started.</p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <div key={project.id} className="rounded-lg bg-white p-6 shadow">
                <h3 className="text-lg font-semibold text-gray-900">{project.name}</h3>
                <div className="mt-4 space-y-2 text-sm">
                  <div>
                    <span className="font-medium text-gray-500">API Key:</span>
                    <p className="mt-1 font-mono text-xs text-gray-700">{project.apiKey}</p>
                  </div>
                  {project.domain && (
                    <div>
                      <span className="font-medium text-gray-500">Domain:</span>
                      <p className="text-gray-700">{project.domain}</p>
                    </div>
                  )}
                  {project.webhookUrl && (
                    <div>
                      <span className="font-medium text-gray-500">Webhook:</span>
                      <p className="text-xs text-gray-700">{project.webhookUrl}</p>
                    </div>
                  )}
                </div>
                <Link
                  href={`/projects/${project.id}`}
                  className="mt-4 block text-sm text-blue-600 hover:text-blue-800"
                >
                  View Details →
                </Link>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
