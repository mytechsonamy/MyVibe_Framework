'use client';

import { useState, useCallback } from 'react';

interface Project {
  id: string;
  name: string;
  description?: string;
  type: 'GREENFIELD' | 'BROWNFIELD';
  status: string;
  currentPhase: string;
  techStack: string[];
  createdAt: string;
  updatedAt: string;
}

interface CreateProjectParams {
  name: string;
  description?: string;
  type: 'GREENFIELD' | 'BROWNFIELD';
  techStack?: string[];
  existingRepoPath?: string;
}

interface UseProjectReturn {
  project: Project | null;
  loading: boolean;
  error: string | null;
  createProject: (params: CreateProjectParams) => Promise<Project | null>;
  getProject: (projectId: string) => Promise<Project | null>;
  clearError: () => void;
}

export function useProject(): UseProjectReturn {
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createProject = useCallback(async (params: CreateProjectParams): Promise<Project | null> => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to create project');
      }

      const data = await response.json();
      setProject(data);
      return data;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const getProject = useCallback(async (projectId: string): Promise<Project | null> => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/projects?id=${projectId}`);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch project');
      }

      const data = await response.json();
      setProject(data);
      return data;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    project,
    loading,
    error,
    createProject,
    getProject,
    clearError,
  };
}
