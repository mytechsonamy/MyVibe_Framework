'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { AppLayout } from '@/components/layout';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import { KanbanBoard, KanbanTask } from '@/components/artifact';
import {
  ListTodo,
  ChevronLeft,
  Sparkles,
  RefreshCw,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Circle,
  PlayCircle,
  XCircle,
  AlertCircle,
  Play,
  List,
  LayoutGrid,
} from 'lucide-react';

interface Task {
  id: string;
  title: string;
  description: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'BLOCKED';
  phaseType: string;
  estimatedHours: number;
  actualHours?: number;
  createdAt: string;
  updatedAt: string;
}

interface TaskSummary {
  total: number;
  pending: number;
  inProgress: number;
  completed: number;
  failed: number;
  blocked: number;
}

type ViewMode = 'list' | 'kanban';

function RightPanel({ summary }: { summary: TaskSummary }) {
  const progress = summary.total > 0 ? (summary.completed / summary.total) * 100 : 0;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-purple-500" />
          <h3 className="font-semibold text-gray-900">Task Progress</h3>
        </div>
        <Card className="bg-blue-50 border-blue-100">
          <CardContent className="p-4">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm text-gray-600">Overall Progress</span>
              <span className="text-sm font-medium text-blue-700">{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} className="h-2" />
            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Total Tasks</span>
                <span className="font-medium">{summary.total}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-green-600">Completed</span>
                <span className="font-medium text-green-600">{summary.completed}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-blue-600">In Progress</span>
                <span className="font-medium text-blue-600">{summary.inProgress}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-yellow-600">Pending</span>
                <span className="font-medium text-yellow-600">{summary.pending}</span>
              </div>
              {summary.failed > 0 && (
                <div className="flex justify-between">
                  <span className="text-red-600">Failed</span>
                  <span className="font-medium text-red-600">{summary.failed}</span>
                </div>
              )}
              {summary.blocked > 0 && (
                <div className="flex justify-between">
                  <span className="text-orange-600">Blocked</span>
                  <span className="font-medium text-orange-600">{summary.blocked}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function TasksContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const projectId = searchParams.get('projectId');

  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);

  const fetchTasks = async () => {
    if (!projectId) {
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`/api/sdlc?projectId=${projectId}&action=tasks`);
      if (response.ok) {
        const data = await response.json();
        setTasks(data.tasks || []);
      }
    } catch (err) {
      console.error('Error fetching tasks:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, [projectId]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchTasks();
    setRefreshing(false);
  };

  const handleUpdateTask = async (taskId: string, newStatus: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'BLOCKED') => {
    if (!projectId) return;

    setUpdatingTaskId(taskId);
    try {
      const response = await fetch('/api/sdlc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          action: 'update_task',
          taskId,
          status: newStatus,
        }),
      });

      if (response.ok) {
        // Refresh tasks after update
        await fetchTasks();
      } else {
        console.error('Failed to update task');
      }
    } catch (err) {
      console.error('Error updating task:', err);
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const handleTaskClick = (task: KanbanTask) => {
    router.push(`/tasks/${task.id}?projectId=${projectId}`);
  };

  const handleTaskMove = async (taskId: string, newStatus: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'BLOCKED') => {
    await handleUpdateTask(taskId, newStatus);
  };

  const summary: TaskSummary = {
    total: tasks.length,
    pending: tasks.filter(t => t.status === 'PENDING').length,
    inProgress: tasks.filter(t => t.status === 'IN_PROGRESS').length,
    completed: tasks.filter(t => t.status === 'COMPLETED').length,
    failed: tasks.filter(t => t.status === 'FAILED').length,
    blocked: tasks.filter(t => t.status === 'BLOCKED').length,
  };

  const filteredTasks = filter === 'all'
    ? tasks
    : tasks.filter(t => t.status === filter);

  // Convert tasks to KanbanTask format
  const kanbanTasks: KanbanTask[] = tasks.map(task => ({
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    estimatedHours: task.estimatedHours,
    actualHours: task.actualHours,
  }));

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return <CheckCircle2 className="w-5 h-5 text-green-500" />;
      case 'IN_PROGRESS':
        return <PlayCircle className="w-5 h-5 text-blue-500" />;
      case 'PENDING':
        return <Circle className="w-5 h-5 text-yellow-500" />;
      case 'FAILED':
        return <XCircle className="w-5 h-5 text-red-500" />;
      case 'BLOCKED':
        return <AlertCircle className="w-5 h-5 text-orange-500" />;
      default:
        return <Circle className="w-5 h-5 text-gray-400" />;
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
      title="Tasks"
      subtitle="Project tasks and progress"
      rightPanel={<RightPanel summary={summary} />}
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Link href={`/dashboard?projectId=${projectId}`}>
            <Button variant="ghost" size="sm" className="gap-2">
              <ChevronLeft className="w-4 h-4" />
              Back to Dashboard
            </Button>
          </Link>
          <div className="flex items-center gap-2">
            {/* View Mode Toggle */}
            <div className="flex bg-gray-100 rounded-md p-1">
              <Button
                variant={viewMode === 'list' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('list')}
                className="gap-1"
              >
                <List className="w-4 h-4" />
                List
              </Button>
              <Button
                variant={viewMode === 'kanban' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('kanban')}
                className="gap-1"
              >
                <LayoutGrid className="w-4 h-4" />
                Kanban
              </Button>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={refreshing || !projectId}
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : !projectId ? (
          <Card className="border-orange-200 bg-orange-50">
            <CardContent className="p-6 text-center">
              <AlertTriangle className="w-12 h-12 text-orange-500 mx-auto mb-4" />
              <h3 className="font-semibold text-gray-900 mb-2">No Project Selected</h3>
              <p className="text-gray-600">Please select a project to view tasks.</p>
              <Link href="/projects">
                <Button className="mt-4">Go to Projects</Button>
              </Link>
            </CardContent>
          </Card>
        ) : tasks.length === 0 ? (
          <Card className="border-gray-200">
            <CardContent className="p-6 text-center">
              <ListTodo className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="font-semibold text-gray-900 mb-2">No Tasks Yet</h3>
              <p className="text-gray-600">Tasks will appear here once the Planning phase is complete.</p>
            </CardContent>
          </Card>
        ) : viewMode === 'kanban' ? (
          /* Kanban View */
          <KanbanBoard
            tasks={kanbanTasks}
            onTaskMove={handleTaskMove}
            onTaskClick={handleTaskClick}
          />
        ) : (
          /* List View */
          <>
            {/* Filter Tabs */}
            <div className="flex gap-2 flex-wrap">
              <Button
                variant={filter === 'all' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilter('all')}
              >
                All ({summary.total})
              </Button>
              <Button
                variant={filter === 'PENDING' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilter('PENDING')}
              >
                Pending ({summary.pending})
              </Button>
              <Button
                variant={filter === 'IN_PROGRESS' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilter('IN_PROGRESS')}
              >
                In Progress ({summary.inProgress})
              </Button>
              <Button
                variant={filter === 'COMPLETED' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilter('COMPLETED')}
              >
                Completed ({summary.completed})
              </Button>
            </div>

            {/* Task List */}
            <div className="space-y-3">
              {filteredTasks.map((task, index) => (
                <Card key={task.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-4">
                      <div className="mt-1">{getStatusIcon(task.status)}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs text-gray-400 font-mono">
                            T{String(index + 1).padStart(2, '0')}
                          </span>
                          <h3 className="font-medium text-gray-900 truncate">{task.title}</h3>
                        </div>
                        <p className="text-sm text-gray-600 line-clamp-2 mb-2">
                          {task.description}
                        </p>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4 text-xs text-gray-500">
                            <Badge className={getStatusBadge(task.status)}>
                              {task.status.replace('_', ' ')}
                            </Badge>
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {task.estimatedHours}h estimated
                            </span>
                            {task.actualHours && (
                              <span>{task.actualHours}h actual</span>
                            )}
                            <span className="text-gray-400">{task.phaseType}</span>
                          </div>
                          <div className="flex gap-2">
                            {task.status === 'PENDING' && (
                              <Button
                                size="sm"
                                className="gap-1 bg-blue-600 hover:bg-blue-700"
                                onClick={() => router.push(`/tasks/${task.id}?projectId=${projectId}`)}
                              >
                                <Play className="w-3 h-3" />
                                Start
                              </Button>
                            )}
                            {task.status === 'IN_PROGRESS' && (
                              <Button
                                size="sm"
                                className="gap-1 bg-purple-600 hover:bg-purple-700"
                                onClick={() => router.push(`/tasks/${task.id}?projectId=${projectId}`)}
                              >
                                <Play className="w-3 h-3" />
                                Continue
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}

function TasksSkeleton() {
  return (
    <AppLayout
      title="Tasks"
      subtitle="Project tasks and progress"
      rightPanel={<div className="space-y-4"><Skeleton className="h-48" /></div>}
    >
      <div className="space-y-6">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    </AppLayout>
  );
}

export default function TasksPage() {
  return (
    <Suspense fallback={<TasksSkeleton />}>
      <TasksContent />
    </Suspense>
  );
}
