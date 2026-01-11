'use client';

import { useState, useCallback } from 'react';

type ArtifactType =
  | 'REQUIREMENTS'
  | 'USER_STORIES'
  | 'ARCHITECTURE'
  | 'API_CONTRACTS'
  | 'DATA_MODEL'
  | 'EPIC_BREAKDOWN'
  | 'TASK_LIST'
  | 'CODE'
  | 'TEST_PLAN'
  | 'DOCUMENTATION';

interface Artifact {
  id: string;
  projectId: string;
  type: ArtifactType;
  title: string;
  content: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata?: Record<string, unknown>;
}

interface UseArtifactReturn {
  artifact: Artifact | null;
  loading: boolean;
  error: string | null;
  saveArtifact: (
    projectId: string,
    type: ArtifactType,
    title: string,
    content: string,
    metadata?: Record<string, unknown>
  ) => Promise<Artifact | null>;
  getArtifact: (
    projectId: string,
    type: ArtifactType,
    version?: number
  ) => Promise<Artifact | null>;
  clearError: () => void;
}

export function useArtifact(): UseArtifactReturn {
  const [artifact, setArtifact] = useState<Artifact | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const saveArtifact = useCallback(
    async (
      projectId: string,
      type: ArtifactType,
      title: string,
      content: string,
      metadata?: Record<string, unknown>
    ): Promise<Artifact | null> => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch('/api/artifacts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId,
            type,
            title,
            content,
            metadata,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to save artifact');
        }

        const data = await response.json();
        setArtifact(data);
        return data;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        setError(message);
        return null;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const getArtifact = useCallback(
    async (
      projectId: string,
      type: ArtifactType,
      version?: number
    ): Promise<Artifact | null> => {
      setLoading(true);
      setError(null);

      try {
        let url = `/api/artifacts?projectId=${projectId}&type=${type}`;
        if (version) {
          url += `&version=${version}`;
        }

        const response = await fetch(url);

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to fetch artifact');
        }

        const data = await response.json();
        setArtifact(data);
        return data;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        setError(message);
        return null;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    artifact,
    loading,
    error,
    saveArtifact,
    getArtifact,
    clearError,
  };
}
