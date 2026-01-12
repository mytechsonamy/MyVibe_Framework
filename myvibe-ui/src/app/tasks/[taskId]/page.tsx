'use client';

import { Suspense, useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AppLayout } from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  ExecutionProgress,
  ExecutionHistory,
  ExecutionDetail,
} from '@/components/execution';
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
  FileCode,
  History,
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
  const [activeTab, setActiveTab] = useState('execution');
  const [selectedExecutionId, setSelectedExecutionId] = useState<string | null>(null);
  const [projectName, setProjectName] = useState<string>('');
  const [lastExecutionError, setLastExecutionError] = useState<string | null>(null);
  const [showManualCompleteConfirm, setShowManualCompleteConfirm] = useState(false);
  const [runningExecutionId, setRunningExecutionId] = useState<string | null>(null);
  const [executionCount, setExecutionCount] = useState(0);
  const [maxIterations, setMaxIterations] = useState(5);
  const [showHumanApproval, setShowHumanApproval] = useState(false);
  const [humanApprovalFeedback, setHumanApprovalFeedback] = useState('');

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

      // Get project name
      const projectRes = await fetch(`/api/sdlc?projectId=${projectId}&action=status`);
      if (projectRes.ok) {
        const projectData = await projectRes.json();
        setProjectName(projectData.project?.name || '');
      }
    } catch (err) {
      console.error('Error fetching task:', err);
    } finally {
      setLoading(false);
    }
  };

  // Check for running executions and iteration count
  const checkRunningExecutions = async () => {
    if (!taskId) return;
    try {
      const res = await fetch(`/api/ai/executions?taskId=${taskId}&limit=50`);
      if (res.ok) {
        const data = await res.json();
        const executions = data.executions || [];
        const running = executions.find(
          (e: { status: string; id: string }) => e.status === 'IN_PROGRESS'
        );
        setRunningExecutionId(running?.id || null);

        // Count completed/failed executions (iterations)
        const iterationCount = executions.filter(
          (e: { status: string }) => e.status === 'COMPLETED' || e.status === 'FAILED'
        ).length;
        setExecutionCount(iterationCount);

        // Check if max iterations reached (no consensus after max tries)
        const hasConsensus = executions.some(
          (e: { status: string; consensusReached?: boolean }) =>
            e.status === 'COMPLETED' && e.consensusReached === true
        );
        setShowHumanApproval(iterationCount >= maxIterations && !hasConsensus);
      }
    } catch (err) {
      console.error('Error checking running executions:', err);
    }
  };

  useEffect(() => {
    fetchTask();
    checkRunningExecutions();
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

  // Start AI execution with streaming
  const handleExecuteAI = () => {
    if (runningExecutionId) return; // Prevent starting if already running
    setExecuting(true);
    setActiveTab('execution');
    setLastExecutionError(null); // Clear previous error
  };

  // Handle execution completion
  const handleExecutionComplete = async (result: {
    success: boolean;
    executionId?: string;
    consensus?: boolean;
    chatgptApproved?: boolean;
    geminiApproved?: boolean;
  }) => {
    setExecuting(false);
    setRunningExecutionId(null); // Clear running execution

    if (result.success && result.consensus) {
      // Mark task as completed
      setLastExecutionError(null);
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
    } else if (!result.success) {
      // Execution failed - show error and redirect to history
      setLastExecutionError('Execution failed. Check the History tab for details.');
      setActiveTab('history');
      // Refresh to check if execution is still stuck as running
      await checkRunningExecutions();
    } else {
      // Success but no consensus
      setLastExecutionError('Execution completed but consensus was not reached. Review needed.');
    }
  };

  // Handle human approval
  const handleHumanApproval = async (approved: boolean) => {
    if (!projectId || !taskId) return;

    try {
      // Record human approval
      await fetch('/api/sdlc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          action: 'record_human_approval',
          iterationNumber: executionCount,
          approved,
          feedback: humanApprovalFeedback,
          approvedBy: 'user',
        }),
      });

      if (approved) {
        // Mark task as completed with human approval
        await fetch('/api/sdlc', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId,
            action: 'update_task',
            taskId,
            status: 'COMPLETED',
            output: `Human approved after ${executionCount} iterations. Feedback: ${humanApprovalFeedback || 'None'}`,
          }),
        });
      }

      setShowHumanApproval(false);
      setHumanApprovalFeedback('');
      await fetchTask();
      await checkRunningExecutions();
    } catch (err) {
      console.error('Error recording human approval:', err);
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
              {task.status === 'IN_PROGRESS' && !executing && (
                <>
                  <Button
                    className="gap-2 bg-purple-600 hover:bg-purple-700"
                    onClick={handleExecuteAI}
                    disabled={!!runningExecutionId}
                  >
                    <Bot className="w-4 h-4" />
                    {runningExecutionId ? 'Execution Running...' : 'Execute with AI'}
                  </Button>
                  {!showManualCompleteConfirm ? (
                    <Button
                      variant="outline"
                      className="gap-2"
                      onClick={() => setShowManualCompleteConfirm(true)}
                    >
                      <Check className="w-4 h-4" />
                      Complete Manually
                    </Button>
                  ) : (
                    <div className="flex items-center gap-2 p-3 bg-orange-50 border border-orange-200 rounded-lg">
                      <AlertTriangle className="w-5 h-5 text-orange-500 flex-shrink-0" />
                      <span className="text-sm text-orange-700">
                        Complete without AI consensus?
                      </span>
                      <Button
                        size="sm"
                        variant="destructive"
                        className="gap-1"
                        onClick={() => {
                          handleCompleteTask();
                          setShowManualCompleteConfirm(false);
                        }}
                      >
                        <Check className="w-3 h-3" />
                        Yes
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setShowManualCompleteConfirm(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  )}
                </>
              )}
              {task.status === 'COMPLETED' && (
                <div className="flex items-center gap-2 text-green-600">
                  <CheckCircle2 className="w-5 h-5" />
                  <span className="font-medium">Task Completed</span>
                </div>
              )}
            </div>

            {/* Tabs: Execution / History / Output */}
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="execution" className="gap-2">
                  <Bot className="w-4 h-4" />
                  Execution
                </TabsTrigger>
                <TabsTrigger value="history" className="gap-2">
                  <History className="w-4 h-4" />
                  History
                </TabsTrigger>
                <TabsTrigger value="output" className="gap-2">
                  <FileCode className="w-4 h-4" />
                  Output
                </TabsTrigger>
              </TabsList>

              <TabsContent value="execution" className="mt-4">
                {executing ? (
                  <ExecutionProgress
                    taskId={taskId}
                    taskTitle={task.title}
                    taskDescription={task.description}
                    projectId={projectId || ''}
                    projectName={projectName}
                    onComplete={handleExecutionComplete}
                    onCancel={() => setExecuting(false)}
                  />
                ) : runningExecutionId ? (
                  <Card className="border-blue-200 bg-blue-50">
                    <CardContent className="p-6 text-center">
                      <div className="flex items-center justify-center gap-2 mb-4">
                        <PlayCircle className="w-8 h-8 text-blue-500 animate-pulse" />
                      </div>
                      <h3 className="font-semibold text-gray-900 mb-2">Execution In Progress</h3>
                      <p className="text-gray-600 mb-4">
                        An execution is currently running for this task. Check the History tab for details.
                      </p>
                      <div className="flex justify-center gap-3">
                        <Button
                          variant="outline"
                          className="gap-2"
                          onClick={() => {
                            setSelectedExecutionId(runningExecutionId);
                            setActiveTab('history');
                          }}
                        >
                          <History className="w-4 h-4" />
                          View in History
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => checkRunningExecutions()}
                        >
                          Refresh Status
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ) : showHumanApproval ? (
                  <Card className="border-orange-200 bg-orange-50">
                    <CardContent className="p-6">
                      <div className="flex items-center gap-2 mb-4">
                        <AlertTriangle className="w-6 h-6 text-orange-500" />
                        <h3 className="font-semibold text-gray-900">Human Approval Required</h3>
                      </div>
                      <p className="text-gray-600 mb-4">
                        Maximum iterations ({maxIterations}) reached without AI consensus.
                        <br />
                        <span className="text-sm">
                          {executionCount} execution(s) completed. Please review and decide.
                        </span>
                      </p>
                      <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Feedback (optional)
                        </label>
                        <textarea
                          className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                          rows={3}
                          placeholder="Add your feedback or notes..."
                          value={humanApprovalFeedback}
                          onChange={(e) => setHumanApprovalFeedback(e.target.value)}
                        />
                      </div>
                      <div className="flex justify-center gap-3">
                        <Button
                          className="gap-2 bg-green-600 hover:bg-green-700"
                          onClick={() => handleHumanApproval(true)}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Approve & Complete
                        </Button>
                        <Button
                          variant="outline"
                          className="gap-2 border-orange-300 text-orange-700 hover:bg-orange-100"
                          onClick={() => {
                            setShowHumanApproval(false);
                            // Allow more iterations
                          }}
                        >
                          <Bot className="w-4 h-4" />
                          Try More Iterations
                        </Button>
                        <Button
                          variant="destructive"
                          className="gap-2"
                          onClick={() => handleHumanApproval(false)}
                        >
                          <XCircle className="w-4 h-4" />
                          Reject
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <Card>
                    <CardContent className="p-6 text-center">
                      {lastExecutionError && (
                        <div className="mb-4 p-3 bg-orange-50 border border-orange-200 rounded-lg text-orange-700 text-sm">
                          <AlertTriangle className="w-4 h-4 inline mr-2" />
                          {lastExecutionError}
                        </div>
                      )}
                      {executionCount > 0 && (
                        <div className="mb-4 text-sm text-gray-500">
                          Iteration {executionCount} of {maxIterations}
                        </div>
                      )}
                      <Bot className="w-12 h-12 text-purple-300 mx-auto mb-4" />
                      <h3 className="font-semibold text-gray-900 mb-2">Ready to Execute</h3>
                      <p className="text-gray-600 mb-4">
                        Click &quot;Execute with AI&quot; to start the automated development workflow.
                      </p>
                      {task.status === 'IN_PROGRESS' && (
                        <Button
                          className="gap-2 bg-purple-600 hover:bg-purple-700"
                          onClick={handleExecuteAI}
                        >
                          <Bot className="w-4 h-4" />
                          Execute with AI
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              <TabsContent value="history" className="mt-4">
                {selectedExecutionId ? (
                  <ExecutionDetail
                    executionId={selectedExecutionId}
                    onBack={() => setSelectedExecutionId(null)}
                  />
                ) : (
                  <ExecutionHistory
                    taskId={taskId}
                    selectedExecutionId={selectedExecutionId || undefined}
                    onSelectExecution={setSelectedExecutionId}
                  />
                )}
              </TabsContent>

              <TabsContent value="output" className="mt-4">
                {task.output ? (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <FileCode className="w-5 h-5 text-blue-500" />
                        Task Output
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-auto max-h-96 text-sm font-mono whitespace-pre-wrap">
                        {task.output}
                      </pre>
                    </CardContent>
                  </Card>
                ) : (
                  <Card>
                    <CardContent className="p-6 text-center">
                      <FileCode className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                      <h3 className="font-semibold text-gray-900 mb-2">No Output Yet</h3>
                      <p className="text-gray-600">
                        Execute the task to generate output.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>
            </Tabs>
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
