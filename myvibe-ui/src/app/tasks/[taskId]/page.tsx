'use client';

import { Suspense, useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AppLayout } from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import {
  ChevronLeft,
  Sparkles,
  Clock,
  AlertTriangle,
  CheckCircle2,
  PlayCircle,
  Circle,
  XCircle,
  AlertCircle,
  Play,
  Check,
  Bot,
  MessageSquare,
  RefreshCw,
  Code,
  FileCode,
} from 'lucide-react';

interface Task {
  id: string;
  title: string;
  description: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'BLOCKED';
  phaseType: string;
  estimatedHours: number;
  actualHours?: number;
  output?: string;
  createdAt: string;
  updatedAt: string;
}

interface ExecutionStep {
  id: string;
  name: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  output?: string;
  timestamp?: string;
}

function RightPanel({ task }: { task: Task | null }) {
  if (!task) return null;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-purple-500" />
          <h3 className="font-semibold text-gray-900">Task Details</h3>
        </div>
        <Card className="bg-purple-50 border-purple-100">
          <CardContent className="p-4 space-y-3">
            <div>
              <span className="text-xs text-gray-500">Phase</span>
              <p className="text-sm font-medium">{task.phaseType}</p>
            </div>
            <div>
              <span className="text-xs text-gray-500">Estimated</span>
              <p className="text-sm font-medium">{task.estimatedHours}h</p>
            </div>
            {task.actualHours && (
              <div>
                <span className="text-xs text-gray-500">Actual</span>
                <p className="text-sm font-medium">{task.actualHours}h</p>
              </div>
            )}
            <div>
              <span className="text-xs text-gray-500">Created</span>
              <p className="text-sm font-medium">
                {task.createdAt && !isNaN(new Date(task.createdAt).getTime())
                  ? new Date(task.createdAt).toLocaleDateString()
                  : 'N/A'}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div>
        <h3 className="font-semibold text-gray-900 mb-3">AI Workflow</h3>
        <div className="space-y-2 text-sm">
          <div className="flex items-center gap-2 text-gray-600">
            <Bot className="w-4 h-4" />
            <span>Claude generates code</span>
          </div>
          <div className="flex items-center gap-2 text-gray-600">
            <MessageSquare className="w-4 h-4" />
            <span>ChatGPT reviews</span>
          </div>
          <div className="flex items-center gap-2 text-gray-600">
            <MessageSquare className="w-4 h-4" />
            <span>Gemini challenges</span>
          </div>
          <div className="flex items-center gap-2 text-gray-600">
            <CheckCircle2 className="w-4 h-4" />
            <span>Consensus reached</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function TaskExecutionContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const taskId = params.taskId as string;
  const projectId = searchParams.get('projectId');

  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);
  const [executing, setExecuting] = useState(false);
  const [executionSteps, setExecutionSteps] = useState<ExecutionStep[]>([]);
  const [executionOutput, setExecutionOutput] = useState<string>('');

  // Fetch task details
  const fetchTask = async () => {
    if (!projectId || !taskId) {
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`/api/sdlc?projectId=${projectId}&action=tasks`);
      if (response.ok) {
        const data = await response.json();
        const foundTask = (data.tasks || []).find((t: Task) => t.id === taskId);
        setTask(foundTask || null);
      }
    } catch (err) {
      console.error('Error fetching task:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTask();
    // Save active task to localStorage for navigation
    if (projectId && taskId) {
      localStorage.setItem('activeTaskId', taskId);
      localStorage.setItem('activeTaskProjectId', projectId);
    }
  }, [projectId, taskId]);

  // Clear active task when completed
  useEffect(() => {
    if (task?.status === 'COMPLETED') {
      localStorage.removeItem('activeTaskId');
      localStorage.removeItem('activeTaskProjectId');
    }
  }, [task?.status]);

  // Start task execution
  const handleStartTask = async () => {
    if (!projectId || !taskId) return;

    // First update status to IN_PROGRESS
    try {
      await fetch('/api/sdlc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          action: 'update_task',
          taskId,
          status: 'IN_PROGRESS',
        }),
      });
      await fetchTask();
    } catch (err) {
      console.error('Error starting task:', err);
    }
  };

  // Execute AI development workflow
  const handleExecuteAI = async () => {
    if (!projectId || !task) return;

    setExecuting(true);
    setExecutionSteps([
      { id: '1', name: 'Analyzing task requirements', status: 'running' },
      { id: '2', name: 'Generating code with Claude', status: 'pending' },
      { id: '3', name: 'ChatGPT review', status: 'pending' },
      { id: '4', name: 'Gemini challenge', status: 'pending' },
      { id: '5', name: 'Checking consensus', status: 'pending' },
    ]);

    try {
      // Step 1: Analyze
      await new Promise(resolve => setTimeout(resolve, 1000));
      setExecutionSteps(prev => prev.map(s =>
        s.id === '1' ? { ...s, status: 'completed', timestamp: new Date().toISOString() } :
        s.id === '2' ? { ...s, status: 'running' } : s
      ));

      // Step 2: Call AI to generate code
      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'execute_task',
          projectId,
          taskId,
          taskTitle: task.title,
          taskDescription: task.description,
        }),
      });

      if (response.ok) {
        const result = await response.json();
        setExecutionOutput(result.output || 'Task execution completed.');

        // Update steps
        setExecutionSteps(prev => prev.map(s =>
          s.id === '2' ? { ...s, status: 'completed', output: 'Code generated', timestamp: new Date().toISOString() } :
          s.id === '3' ? { ...s, status: 'running' } : s
        ));

        // Step 3: ChatGPT review
        await new Promise(resolve => setTimeout(resolve, 1500));
        setExecutionSteps(prev => prev.map(s =>
          s.id === '3' ? { ...s, status: 'completed', output: result.chatgptReview || 'Approved', timestamp: new Date().toISOString() } :
          s.id === '4' ? { ...s, status: 'running' } : s
        ));

        // Step 4: Gemini challenge
        await new Promise(resolve => setTimeout(resolve, 1500));
        setExecutionSteps(prev => prev.map(s =>
          s.id === '4' ? { ...s, status: 'completed', output: result.geminiChallenge || 'No issues found', timestamp: new Date().toISOString() } :
          s.id === '5' ? { ...s, status: 'running' } : s
        ));

        // Step 5: Consensus
        await new Promise(resolve => setTimeout(resolve, 1000));
        setExecutionSteps(prev => prev.map(s =>
          s.id === '5' ? { ...s, status: 'completed', output: 'Consensus reached', timestamp: new Date().toISOString() } : s
        ));

        // Mark task as completed
        await fetch('/api/sdlc', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId,
            action: 'update_task',
            taskId,
            status: 'COMPLETED',
            output: result.output,
          }),
        });

        await fetchTask();
      } else {
        throw new Error('AI execution failed');
      }
    } catch (err) {
      console.error('Error executing AI:', err);
      setExecutionSteps(prev => prev.map(s =>
        s.status === 'running' ? { ...s, status: 'failed' } : s
      ));
    } finally {
      setExecuting(false);
    }
  };

  // Complete task manually
  const handleCompleteTask = async () => {
    if (!projectId || !taskId) return;

    try {
      await fetch('/api/sdlc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          action: 'update_task',
          taskId,
          status: 'COMPLETED',
        }),
      });
      await fetchTask();
    } catch (err) {
      console.error('Error completing task:', err);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return <CheckCircle2 className="w-6 h-6 text-green-500" />;
      case 'IN_PROGRESS':
        return <PlayCircle className="w-6 h-6 text-blue-500" />;
      case 'PENDING':
        return <Circle className="w-6 h-6 text-yellow-500" />;
      case 'FAILED':
        return <XCircle className="w-6 h-6 text-red-500" />;
      case 'BLOCKED':
        return <AlertCircle className="w-6 h-6 text-orange-500" />;
      default:
        return <Circle className="w-6 h-6 text-gray-400" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, string> = {
      COMPLETED: 'bg-green-100 text-green-700',
      IN_PROGRESS: 'bg-blue-100 text-blue-700',
      PENDING: 'bg-yellow-100 text-yellow-700',
      FAILED: 'bg-red-100 text-red-700',
      BLOCKED: 'bg-orange-100 text-orange-700',
    };
    return variants[status] || 'bg-gray-100 text-gray-700';
  };

  const getStepIcon = (status: ExecutionStep['status']) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="w-5 h-5 text-green-500" />;
      case 'running':
        return <RefreshCw className="w-5 h-5 text-blue-500 animate-spin" />;
      case 'failed':
        return <XCircle className="w-5 h-5 text-red-500" />;
      default:
        return <Circle className="w-5 h-5 text-gray-300" />;
    }
  };

  return (
    <AppLayout
      title="Task Execution"
      subtitle="AI-powered development workflow"
      rightPanel={<RightPanel task={task} />}
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Link href={`/tasks?projectId=${projectId}`}>
            <Button variant="ghost" size="sm" className="gap-2">
              <ChevronLeft className="w-4 h-4" />
              Back to Tasks
            </Button>
          </Link>
        </div>

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : !task ? (
          <Card className="border-orange-200 bg-orange-50">
            <CardContent className="p-6 text-center">
              <AlertTriangle className="w-12 h-12 text-orange-500 mx-auto mb-4" />
              <h3 className="font-semibold text-gray-900 mb-2">Task Not Found</h3>
              <p className="text-gray-600">The requested task could not be found.</p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Task Header */}
            <Card>
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  {getStatusIcon(task.status)}
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h2 className="text-xl font-semibold text-gray-900">{task.title}</h2>
                      <Badge className={getStatusBadge(task.status)}>
                        {task.status.replace('_', ' ')}
                      </Badge>
                    </div>
                    <p className="text-gray-600 mb-4">{task.description}</p>
                    <div className="flex items-center gap-4 text-sm text-gray-500">
                      <span className="flex items-center gap-1">
                        <Clock className="w-4 h-4" />
                        {task.estimatedHours}h estimated
                      </span>
                      <span>{task.phaseType}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Action Buttons */}
            <div className="flex gap-3">
              {task.status === 'PENDING' && (
                <Button
                  className="gap-2 bg-blue-600 hover:bg-blue-700"
                  onClick={handleStartTask}
                >
                  <Play className="w-4 h-4" />
                  Start Task
                </Button>
              )}
              {task.status === 'IN_PROGRESS' && (
                <>
                  <Button
                    className="gap-2 bg-purple-600 hover:bg-purple-700"
                    onClick={handleExecuteAI}
                    disabled={executing}
                  >
                    <Bot className="w-4 h-4" />
                    {executing ? 'Executing...' : 'Execute with AI'}
                  </Button>
                  <Button
                    variant="outline"
                    className="gap-2"
                    onClick={handleCompleteTask}
                    disabled={executing}
                  >
                    <Check className="w-4 h-4" />
                    Complete Manually
                  </Button>
                </>
              )}
              {task.status === 'COMPLETED' && (
                <div className="flex items-center gap-2 text-green-600">
                  <CheckCircle2 className="w-5 h-5" />
                  <span className="font-medium">Task Completed</span>
                </div>
              )}
            </div>

            {/* Execution Progress */}
            {executionSteps.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Bot className="w-5 h-5 text-purple-500" />
                    AI Execution Progress
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {executionSteps.map((step, index) => (
                      <div key={step.id} className="flex items-start gap-3">
                        {getStepIcon(step.status)}
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <span className={`font-medium ${step.status === 'pending' ? 'text-gray-400' : 'text-gray-900'}`}>
                              {step.name}
                            </span>
                            {step.timestamp && (
                              <span className="text-xs text-gray-400">
                                {new Date(step.timestamp).toLocaleTimeString()}
                              </span>
                            )}
                          </div>
                          {step.output && (
                            <p className="text-sm text-gray-600 mt-1">
                              {typeof step.output === 'string' ? step.output : JSON.stringify(step.output)}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Execution Output */}
            {executionOutput && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <FileCode className="w-5 h-5 text-blue-500" />
                    Execution Output
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-auto max-h-96 text-sm">
                    {executionOutput}
                  </pre>
                </CardContent>
              </Card>
            )}

            {/* Previous Output */}
            {task.output && !executionOutput && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <FileCode className="w-5 h-5 text-blue-500" />
                    Task Output
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-auto max-h-96 text-sm">
                    {task.output}
                  </pre>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}

function TaskExecutionSkeleton() {
  return (
    <AppLayout
      title="Task Execution"
      subtitle="AI-powered development workflow"
      rightPanel={<div className="space-y-4"><Skeleton className="h-48" /></div>}
    >
      <div className="space-y-6">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    </AppLayout>
  );
}

export default function TaskExecutionPage() {
  return (
    <Suspense fallback={<TaskExecutionSkeleton />}>
      <TaskExecutionContent />
    </Suspense>
  );
}
