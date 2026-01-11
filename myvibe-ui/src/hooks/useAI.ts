'use client';

import { useState, useCallback } from 'react';

interface ReviewResult {
  approved: boolean;
  issues: Array<{
    severity: 'low' | 'medium' | 'high' | 'critical';
    description: string;
    suggestion?: string;
  }>;
  suggestions: string[];
  summary: string;
}

interface ChallengeResult {
  edgeCases: string[];
  contradictions: string[];
  securityConcerns: string[];
  scalabilityConcerns: string[];
  potentialIssues: string[];
}

interface ConsensusResult {
  hasConsensus: boolean;
  chatgptApproved: boolean;
  geminiApproved: boolean;
  combinedFeedback: string;
  disagreements?: Array<{
    id: string;
    topic: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    chatgptPosition: string;
    geminiPosition: string;
  }>;
}

interface NegotiationResult {
  resolved: boolean;
  resolvedDisagreements: string[];
  remainingDisagreements: string[];
  escalateToHuman: boolean;
  proposedResolution?: string;
}

interface UseAIReturn {
  loading: boolean;
  error: string | null;
  reviewArtifact: (
    artifact: string,
    artifactType: string,
    context?: string,
    projectId?: string,
    projectName?: string,
    phase?: string
  ) => Promise<ReviewResult | null>;
  challengeArtifact: (
    artifact: string,
    artifactType: string,
    context?: string,
    focusAreas?: string[],
    projectId?: string,
    projectName?: string,
    phase?: string
  ) => Promise<ChallengeResult | null>;
  checkConsensus: (
    artifact: string,
    artifactType: string,
    chatgptReview: string,
    geminiChallenge: string
  ) => Promise<ConsensusResult | null>;
  negotiate: (
    artifact: string,
    artifactType: string,
    disagreements: Array<{
      id: string;
      topic: string;
      severity: string;
      chatgptPosition: string;
      geminiPosition: string;
    }>,
    currentIteration: number,
    maxIterations: number,
    projectId?: string,
    projectName?: string,
    phase?: string
  ) => Promise<NegotiationResult | null>;
  invokeChatGPT: (
    prompt: string,
    role?: string,
    context?: string,
    projectId?: string,
    projectName?: string,
    phase?: string
  ) => Promise<string | null>;
  invokeGemini: (
    prompt: string,
    role?: string,
    context?: string,
    projectId?: string,
    projectName?: string,
    phase?: string
  ) => Promise<string | null>;
  clearError: () => void;
}

export function useAI(): UseAIReturn {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reviewArtifact = useCallback(
    async (
      artifact: string,
      artifactType: string,
      context?: string,
      projectId?: string,
      projectName?: string,
      phase?: string
    ): Promise<ReviewResult | null> => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch('/api/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'review',
            artifact,
            artifactType,
            context,
            projectId,
            projectName,
            phase,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to review artifact');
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

  const challengeArtifact = useCallback(
    async (
      artifact: string,
      artifactType: string,
      context?: string,
      focusAreas?: string[],
      projectId?: string,
      projectName?: string,
      phase?: string
    ): Promise<ChallengeResult | null> => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch('/api/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'challenge',
            artifact,
            artifactType,
            context,
            focusAreas,
            projectId,
            projectName,
            phase,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to challenge artifact');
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

  const checkConsensus = useCallback(
    async (
      artifact: string,
      artifactType: string,
      chatgptReview: string,
      geminiChallenge: string
    ): Promise<ConsensusResult | null> => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch('/api/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'consensus',
            artifact,
            artifactType,
            chatgptReview,
            geminiChallenge,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to check consensus');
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

  const negotiate = useCallback(
    async (
      artifact: string,
      artifactType: string,
      disagreements: Array<{
        id: string;
        topic: string;
        severity: string;
        chatgptPosition: string;
        geminiPosition: string;
      }>,
      currentIteration: number,
      maxIterations: number,
      projectId?: string,
      projectName?: string,
      phase?: string
    ): Promise<NegotiationResult | null> => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch('/api/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'negotiate',
            artifact,
            artifactType,
            disagreements,
            currentIteration,
            maxIterations,
            projectId,
            projectName,
            phase,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to negotiate');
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

  const invokeChatGPT = useCallback(
    async (
      prompt: string,
      role = 'assistant',
      context?: string,
      projectId?: string,
      projectName?: string,
      phase?: string
    ): Promise<string | null> => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch('/api/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'invoke_chatgpt',
            prompt,
            role,
            context,
            projectId,
            projectName,
            phase,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to invoke ChatGPT');
        }

        const data = await response.json();
        return data.response || data;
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

  const invokeGemini = useCallback(
    async (
      prompt: string,
      role = 'assistant',
      context?: string,
      projectId?: string,
      projectName?: string,
      phase?: string
    ): Promise<string | null> => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch('/api/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'invoke_gemini',
            prompt,
            role,
            context,
            projectId,
            projectName,
            phase,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to invoke Gemini');
        }

        const data = await response.json();
        return data.response || data;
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
    loading,
    error,
    reviewArtifact,
    challengeArtifact,
    checkConsensus,
    negotiate,
    invokeChatGPT,
    invokeGemini,
    clearError,
  };
}
