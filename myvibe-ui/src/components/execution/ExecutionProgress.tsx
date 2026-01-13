'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Loader2,
  CheckCircle2,
  XCircle,
  Circle,
  Code,
  MessageSquare,
  Shield,
  Scale,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';

interface ExecutionStep {
  stepNumber: number;
  stepName: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  output?: string;
  error?: string;
}

interface ExecutionProgressProps {
  taskId: string;
  taskTitle: string;
  taskDescription: string;
  projectId: string;
  projectName?: string;
  maxIterations?: number; // Override max iterations (for "Try More Iterations" flow)
  onComplete?: (result: {
    success: boolean;
    executionId?: string;
    consensus?: boolean;
    chatgptApproved?: boolean;
    geminiApproved?: boolean;
  }) => void;
  onCancel?: () => void;
}

const STEP_ICONS: Record<string, React.ReactNode> = {
  'Code Generation': <Code className="w-4 h-4" />,
  'ChatGPT Review': <MessageSquare className="w-4 h-4" />,
  'Gemini Challenge': <Shield className="w-4 h-4" />,
  'Consensus Check': <Scale className="w-4 h-4" />,
};

const INITIAL_STEPS: ExecutionStep[] = [
  { stepNumber: 1, stepName: 'Code Generation', status: 'pending' },
  { stepNumber: 2, stepName: 'ChatGPT Review', status: 'pending' },
  { stepNumber: 3, stepName: 'Gemini Challenge', status: 'pending' },
  { stepNumber: 4, stepName: 'Consensus Check', status: 'pending' },
];

export function ExecutionProgress({
  taskId,
  taskTitle,
  taskDescription,
  projectId,
  projectName,
  maxIterations: maxIterationsProp,
  onComplete,
  onCancel,
}: ExecutionProgressProps) {
  const [steps, setSteps] = useState<ExecutionStep[]>(INITIAL_STEPS);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedSteps, setExpandedSteps] = useState<Set<number>>(new Set());
  const [executionId, setExecutionId] = useState<string | null>(null);
  const [currentIteration, setCurrentIteration] = useState<number>(1);
  const [maxIterations, setMaxIterations] = useState<number>(5);
  const [iterationMessage, setIterationMessage] = useState<string | null>(null);

  // Ref to prevent multiple executions from starting
  const executionStartedRef = useRef(false);

  const toggleStepExpanded = (stepNumber: number) => {
    setExpandedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(stepNumber)) {
        next.delete(stepNumber);
      } else {
        next.add(stepNumber);
      }
      return next;
    });
  };

  const startExecution = useCallback(async () => {
    // Prevent multiple executions from starting
    if (executionStartedRef.current) {
      console.warn('Execution already started, ignoring duplicate call');
      return;
    }
    executionStartedRef.current = true;

    setIsRunning(true);
    setError(null);
    setSteps(INITIAL_STEPS);
    setExpandedSteps(new Set());

    let streamCompleted = false;

    try {
      // Add timeout for the initial connection
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 300000); // 5 minute timeout

      const response = await fetch('/api/ai/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId,
          taskTitle,
          taskDescription,
          projectId,
          projectName,
          maxIterations: maxIterationsProp, // Override max iterations if provided
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Failed to start execution: ${response.statusText}`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('No response body');
      }

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          // Stream ended - check if we got a proper completion event
          if (!streamCompleted) {
            console.warn('Stream ended without completion event');
            setError('Connection closed unexpectedly. Check execution history for status.');
            // Notify parent that execution ended (even if not cleanly)
            onComplete?.({ success: false });
          }
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const event = JSON.parse(line.slice(6));
              // Track if we received a completion event
              if (event.type === 'execution_complete' || event.type === 'error') {
                streamCompleted = true;
              }
              handleEvent(event);
            } catch (e) {
              console.error('Failed to parse event:', e);
            }
          }
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setError('Execution timed out after 5 minutes. Check execution history for status.');
      } else {
        setError(String(err));
      }
      // Notify parent of failure
      onComplete?.({ success: false });
    } finally {
      // Always set isRunning to false when done
      setIsRunning(false);
    }
  }, [taskId, taskTitle, taskDescription, projectId, projectName, maxIterationsProp, onComplete]);

  const handleEvent = (event: {
    type: string;
    stepNumber?: number;
    stepName?: string;
    output?: string;
    error?: string;
    executionId?: string;
    consensus?: boolean;
    chatgptApproved?: boolean;
    geminiApproved?: boolean;
    iteration?: number;
    maxIterations?: number;
    requiresHumanApproval?: boolean;
  }) => {
    switch (event.type) {
      case 'iteration_start':
        if (event.iteration) setCurrentIteration(event.iteration);
        if (event.maxIterations) setMaxIterations(event.maxIterations);
        if (event.output) setIterationMessage(event.output);
        break;

      case 'step_start':
        setSteps((prev) =>
          prev.map((s) =>
            s.stepNumber === event.stepNumber
              ? { ...s, status: 'running' }
              : s
          )
        );
        if (event.executionId) {
          setExecutionId(event.executionId);
        }
        break;

      case 'step_complete':
        setSteps((prev) =>
          prev.map((s) =>
            s.stepNumber === event.stepNumber
              ? { ...s, status: 'completed', output: event.output }
              : s
          )
        );
        // Auto-expand completed steps
        if (event.stepNumber) {
          setExpandedSteps((prev) => new Set([...prev, event.stepNumber!]));
        }
        break;

      case 'step_error':
        setSteps((prev) =>
          prev.map((s) =>
            s.stepNumber === event.stepNumber
              ? { ...s, status: 'failed', error: event.error }
              : s
          )
        );
        break;

      case 'execution_complete':
        setIsRunning(false);
        onComplete?.({
          success: true,
          executionId: event.executionId,
          consensus: event.consensus,
          chatgptApproved: event.chatgptApproved,
          geminiApproved: event.geminiApproved,
        });
        break;

      case 'error':
        setError(event.error || 'Unknown error');
        setIsRunning(false);
        onComplete?.({ success: false });
        break;
    }
  };

  useEffect(() => {
    // Auto-start execution on mount (only once due to ref guard)
    startExecution();
    // Note: No cleanup - we don't want to reset the ref on unmount
    // because that would allow duplicate executions on remount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Empty deps - only run once on mount

  const getStepIcon = (step: ExecutionStep) => {
    switch (step.status) {
      case 'running':
        return <Loader2 className="w-4 h-4 animate-spin text-blue-500" />;
      case 'completed':
        return <CheckCircle2 className="w-4 h-4 text-green-500" />;
      case 'failed':
        return <XCircle className="w-4 h-4 text-red-500" />;
      default:
        return <Circle className="w-4 h-4 text-gray-300" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'running':
        return <Badge variant="outline" className="bg-blue-50 text-blue-700">Running</Badge>;
      case 'completed':
        return <Badge variant="outline" className="bg-green-50 text-green-700">Complete</Badge>;
      case 'failed':
        return <Badge variant="outline" className="bg-red-50 text-red-700">Failed</Badge>;
      default:
        return <Badge variant="outline" className="bg-gray-50 text-gray-500">Pending</Badge>;
    }
  };

  const completedSteps = steps.filter((s) => s.status === 'completed').length;
  const progress = (completedSteps / steps.length) * 100;

  return (
    <Card className="w-full">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            {isRunning && <Loader2 className="w-5 h-5 animate-spin text-blue-500" />}
            Execution Progress
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge
              variant={currentIteration > 1 ? "default" : "secondary"}
              className={`text-xs ${currentIteration > 1 ? 'bg-orange-500' : ''}`}
            >
              Iteration {currentIteration}/{maxIterations}
            </Badge>
            {executionId && (
              <Badge variant="secondary" className="text-xs">
                ID: {executionId.slice(0, 8)}...
              </Badge>
            )}
          </div>
        </div>
        {iterationMessage && currentIteration > 1 && (
          <div className="mt-2 p-2 bg-orange-50 border border-orange-200 rounded-lg text-orange-700 text-sm">
            🔄 {iterationMessage}
          </div>
        )}
        <div className="mt-2">
          <div className="flex justify-between text-sm text-gray-500 mb-1">
            <span>{completedSteps} of {steps.length} steps</span>
            <span>{Math.round(progress)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-500 h-2 rounded-full transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm mb-4">
            {error}
          </div>
        )}

        {steps.map((step) => (
          <div
            key={step.stepNumber}
            className={`border rounded-lg transition-all ${
              step.status === 'running' ? 'border-blue-300 bg-blue-50' : 'border-gray-200'
            }`}
          >
            <button
              onClick={() => step.output && toggleStepExpanded(step.stepNumber)}
              className="w-full p-3 flex items-center justify-between hover:bg-gray-50 rounded-lg"
              disabled={!step.output}
            >
              <div className="flex items-center gap-3">
                {getStepIcon(step)}
                <div className="flex items-center gap-2">
                  {STEP_ICONS[step.stepName]}
                  <span className="font-medium text-gray-900">{step.stepName}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {getStatusBadge(step.status)}
                {step.output && (
                  expandedSteps.has(step.stepNumber)
                    ? <ChevronDown className="w-4 h-4 text-gray-400" />
                    : <ChevronRight className="w-4 h-4 text-gray-400" />
                )}
              </div>
            </button>
            {expandedSteps.has(step.stepNumber) && step.output && (
              <div className="px-3 pb-3">
                <pre className="bg-gray-900 text-gray-100 p-3 rounded-lg text-xs overflow-auto max-h-48 font-mono whitespace-pre-wrap">
                  {step.output}
                </pre>
              </div>
            )}
            {step.error && (
              <div className="px-3 pb-3">
                <div className="bg-red-50 border border-red-200 p-3 rounded-lg text-red-700 text-sm">
                  {step.error}
                </div>
              </div>
            )}
          </div>
        ))}

        {!isRunning && onCancel && (
          <div className="pt-4 flex justify-end">
            <Button variant="outline" onClick={onCancel}>
              Close
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
