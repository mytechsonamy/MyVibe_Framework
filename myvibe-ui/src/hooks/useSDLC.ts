'use client';

import { useState, useCallback } from 'react';

interface PhaseStatus {
  phaseType: string;
  status: string;
  currentIteration: number;
  maxIterations: number;
  latestIteration?: {
    iterationNumber: number;
    consensusStatus: string;
    humanApproved: boolean;
  };
}

interface SDLCStatus {
  projectId: string;
  projectName: string;
  currentPhase: string;
  status: string;
  nextAction?: string;
  artifacts?: Array<{ type: string; version: number }>;
}

interface UseSDLCReturn {
  status: SDLCStatus | null;
  phase: PhaseStatus | null;
  loading: boolean;
  error: string | null;
  getStatus: (projectId: string) => Promise<SDLCStatus | null>;
  getPhase: (projectId: string, phaseType?: string) => Promise<PhaseStatus | null>;
  getNextAction: (projectId: string) => Promise<string | null>;
  continueWorkflow: (projectId: string, feedback?: string) => Promise<unknown>;
  advancePhase: (projectId: string, force?: boolean) => Promise<unknown>;
  recordApproval: (
    projectId: string,
    iterationNumber: number,
    approved: boolean,
    feedback?: string,
    approvedBy?: string
  ) => Promise<unknown>;
  clearError: () => void;
}

export function useSDLC(): UseSDLCReturn {
  const [status, setStatus] = useState<SDLCStatus | null>(null);
  const [phase, setPhase] = useState<PhaseStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getStatus = useCallback(async (projectId: string): Promise<SDLCStatus | null> => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/sdlc?projectId=${projectId}&action=status`);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch status');
      }

      const data = await response.json();
      setStatus(data);
      return data;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const getPhase = useCallback(async (projectId: string, phaseType?: string): Promise<PhaseStatus | null> => {
    setLoading(true);
    setError(null);

    try {
      let url = `/api/sdlc?projectId=${projectId}&action=phase`;
      if (phaseType) {
        url += `&phaseType=${phaseType}`;
      }

      const response = await fetch(url);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch phase');
      }

      const data = await response.json();
      setPhase(data);
      return data;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const getNextAction = useCallback(async (projectId: string): Promise<string | null> => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/sdlc?projectId=${projectId}&action=next`);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch next action');
      }

      const data = await response.json();
      return data.nextAction || null;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const continueWorkflow = useCallback(async (projectId: string, feedback?: string) => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/sdlc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          action: 'continue',
          feedback,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to continue workflow');
      }

      return await response.json();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const advancePhase = useCallback(async (projectId: string, force = false) => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/sdlc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          action: 'advance_phase',
          force,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to advance phase');
      }

      return await response.json();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const recordApproval = useCallback(
    async (
      projectId: string,
      iterationNumber: number,
      approved: boolean,
      feedback?: string,
      approvedBy?: string
    ) => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch('/api/sdlc', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId,
            action: 'record_human_approval',
            iterationNumber,
            approved,
            feedback,
            approvedBy,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to record approval');
        }

        return await response.json();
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
    status,
    phase,
    loading,
    error,
    getStatus,
    getPhase,
    getNextAction,
    continueWorkflow,
    advancePhase,
    recordApproval,
    clearError,
  };
}
