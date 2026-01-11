'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AppLayout } from '@/components/layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import {
  FileText,
  Palette,
  GitBranch,
  ArrowRight,
  Clock,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Link2,
  RefreshCw,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useSDLC, useProject } from '@/hooks';

interface AIInsightsPanelProps {
  loading?: boolean;
  projectName?: string;
}

// Right Panel Component
function AIInsightsPanel({ loading, projectName }: AIInsightsPanelProps) {
  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* AI Insights */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-purple-500" />
          <h3 className="font-semibold text-gray-900">AI Insights</h3>
        </div>
        <Card className="bg-purple-50 border-purple-100">
          <CardContent className="p-4 text-sm text-purple-800">
            {projectName ? (
              <>The project &quot;{projectName}&quot; is progressing well. Consider scheduling a team review for the current phase to maintain momentum.</>
            ) : (
              <>Select a project to see AI-generated insights and recommendations.</>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Consensus Status */}
      <div>
        <h3 className="font-semibold text-gray-900 mb-3">Consensus Status</h3>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-500" />
              <span className="text-sm text-gray-700">Architecture Approach</span>
            </div>
            <span className="text-xs text-gray-500">Approved by team</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-500" />
              <span className="text-sm text-gray-700">Tech Stack</span>
            </div>
            <span className="text-xs text-gray-500">Consensus reached</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-orange-500" />
              <span className="text-sm text-gray-700">API Design Pattern</span>
            </div>
            <span className="text-xs text-orange-600">Pending review</span>
          </div>
        </div>
      </div>

      {/* Similar Decisions */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Link2 className="w-4 h-4 text-blue-500" />
          <h3 className="font-semibold text-gray-900">Similar Decisions</h3>
        </div>
        <div className="space-y-2">
          <Card className="hover:bg-gray-50 cursor-pointer transition-colors">
            <CardContent className="p-3">
              <div className="text-sm font-medium text-gray-900">REST vs GraphQL API</div>
              <div className="text-xs text-gray-500">Project: Mobile App v2</div>
              <div className="text-xs text-blue-600 mt-1">View decision →</div>
            </CardContent>
          </Card>
          <Card className="hover:bg-gray-50 cursor-pointer transition-colors">
            <CardContent className="p-3">
              <div className="text-sm font-medium text-gray-900">Microservices Architecture</div>
              <div className="text-xs text-gray-500">Project: Enterprise Platform</div>
              <div className="text-xs text-blue-600 mt-1">View decision →</div>
            </CardContent>
          </Card>
          <Card className="hover:bg-gray-50 cursor-pointer transition-colors">
            <CardContent className="p-3">
              <div className="text-sm font-medium text-gray-900">Database Selection</div>
              <div className="text-xs text-gray-500">Project: Analytics Dashboard</div>
              <div className="text-xs text-blue-600 mt-1">View decision →</div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

interface ArtifactCounts {
  requirements: number;
  architecture: number;
  epicBreakdown: number;
  taskList: number;
  apiContracts: number;
  dataModel: number;
  code: number;
  tests: number;
  total: number;
}

interface TaskSummary {
  total: number;
  pending: number;
  inProgress: number;
  completed: number;
}

function DashboardContent() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get('projectId');
  const router = useRouter();

  const { status, phase, loading: sdlcLoading, error: sdlcError, getStatus, getPhase, getNextAction } = useSDLC();
  const { project, loading: projectLoading, getProject } = useProject();
  const [nextAction, setNextAction] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [artifactCounts, setArtifactCounts] = useState<ArtifactCounts>({
    requirements: 0, architecture: 0, epicBreakdown: 0, taskList: 0,
    apiContracts: 0, dataModel: 0, code: 0, tests: 0, total: 0
  });
  const [taskSummary, setTaskSummary] = useState<TaskSummary>({ total: 0, pending: 0, inProgress: 0, completed: 0 });

  // Fetch artifacts count
  const fetchArtifactCounts = async (projectId: string) => {
    try {
      const types = ['REQUIREMENTS', 'ARCHITECTURE', 'EPIC_BREAKDOWN', 'TASK_LIST', 'API_CONTRACTS', 'DATA_MODEL', 'CODE', 'TEST_PLAN'];
      const counts: ArtifactCounts = {
        requirements: 0, architecture: 0, epicBreakdown: 0, taskList: 0,
        apiContracts: 0, dataModel: 0, code: 0, tests: 0, total: 0
      };

      for (const type of types) {
        const res = await fetch(`/api/artifacts?projectId=${projectId}&type=${type}`);
        if (res.ok) {
          const data = await res.json();
          if (data.artifact) {
            if (type === 'REQUIREMENTS') counts.requirements = data.artifact.version || 1;
            else if (type === 'ARCHITECTURE') counts.architecture = data.artifact.version || 1;
            else if (type === 'EPIC_BREAKDOWN') counts.epicBreakdown = data.artifact.version || 1;
            else if (type === 'TASK_LIST') counts.taskList = data.artifact.version || 1;
            else if (type === 'API_CONTRACTS') counts.apiContracts = data.artifact.version || 1;
            else if (type === 'DATA_MODEL') counts.dataModel = data.artifact.version || 1;
            else if (type === 'CODE') counts.code = data.artifact.version || 1;
            else if (type === 'TEST_PLAN') counts.tests = data.artifact.version || 1;
            counts.total++;
          }
        }
      }
      setArtifactCounts(counts);
    } catch (err) {
      console.error('Error fetching artifact counts:', err);
    }
  };

  // Fetch tasks summary
  const fetchTaskSummary = async (projectId: string) => {
    try {
      const res = await fetch(`/api/sdlc?projectId=${projectId}&action=status`);
      if (res.ok) {
        const data = await res.json();
        if (data.tasks) {
          setTaskSummary({
            total: data.tasks.total || 0,
            pending: data.tasks.pending || 0,
            inProgress: data.tasks.inProgress || 0,
            completed: data.tasks.completed || 0
          });
        }
      }
    } catch (err) {
      console.error('Error fetching task summary:', err);
    }
  };

  // Fetch data when projectId changes
  useEffect(() => {
    if (projectId) {
      getProject(projectId);
      getStatus(projectId);
      getPhase(projectId);
      getNextAction(projectId).then(setNextAction);
      fetchArtifactCounts(projectId);
      fetchTaskSummary(projectId);
    }
  }, [projectId, getProject, getStatus, getPhase, getNextAction]);

  const handleRefresh = async () => {
    if (!projectId) return;
    setRefreshing(true);
    await Promise.all([
      getProject(projectId),
      getStatus(projectId),
      getPhase(projectId),
      getNextAction(projectId).then(setNextAction),
      fetchArtifactCounts(projectId),
      fetchTaskSummary(projectId),
    ]);
    setRefreshing(false);
  };

  // Handle Continue button - navigate based on current phase
  const handleContinue = () => {
    if (!projectId) return;

    const phase = currentPhase.toUpperCase();

    switch (phase) {
      case 'REQUIREMENTS':
        router.push(`/requirements?projectId=${projectId}`);
        break;
      case 'ARCHITECTURE':
        router.push(`/architecture?projectId=${projectId}`);
        break;
      case 'PLANNING':
        // Navigate to decisions or task list
        router.push(`/decisions?projectId=${projectId}`);
        break;
      case 'DEVELOPMENT':
        // Navigate to tasks page to show pending tasks
        router.push(`/tasks?projectId=${projectId}`);
        break;
      case 'TESTING':
        router.push(`/audit?projectId=${projectId}`);
        break;
      case 'DEPLOYMENT':
        router.push(`/audit?projectId=${projectId}`);
        break;
      default:
        router.push(`/requirements?projectId=${projectId}`);
    }
  };

  const loading = sdlcLoading || projectLoading;
  const currentPhase = status?.currentPhase || phase?.phaseType || 'Requirements';
  const currentIteration = phase?.currentIteration || 1;

  return (
    <AppLayout
      title={project?.name || 'Project Dashboard'}
      subtitle="MyVibe SDLC Platform"
      rightPanel={<AIInsightsPanel loading={loading} projectName={project?.name} />}
    >
      <div className="space-y-6">
        {/* Error Display */}
        {sdlcError && (
          <Card className="border-red-200 bg-red-50">
            <CardContent className="p-4 text-red-700 text-sm">
              {sdlcError}
            </CardContent>
          </Card>
        )}

        {/* Project Status Card */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">Project Status</CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleRefresh}
                disabled={refreshing || !projectId}
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="grid grid-cols-3 gap-6">
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-6">
                <div>
                  <div className="text-sm text-gray-500 mb-1">Current Phase</div>
                  <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100">
                    {currentPhase}
                  </Badge>
                </div>
                <div>
                  <div className="text-sm text-gray-500 mb-1">Iteration</div>
                  <div className="font-semibold text-gray-900">Iteration {currentIteration}</div>
                </div>
                <div>
                  <div className="text-sm text-gray-500 mb-1">Status</div>
                  <div className="flex items-center gap-1 text-gray-600">
                    <Clock className="w-4 h-4" />
                    <span>{status?.status || 'Not started'}</span>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Next Required Action */}
        <Card className="border-blue-200 bg-blue-50">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-semibold text-gray-900 mb-2">Next Required Action</h3>
                {loading ? (
                  <Skeleton className="h-6 w-96" />
                ) : (
                  <p className="text-gray-600">
                    {nextAction || status?.nextAction || 'Review and approve the current phase before proceeding.'}
                  </p>
                )}
              </div>
              <Button
                className="gap-2 bg-blue-600 hover:bg-blue-700"
                disabled={!projectId || loading}
                onClick={handleContinue}
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Task Summary */}
        {taskSummary.total > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Tasks Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-4 gap-4">
                <div className="text-center p-3 bg-gray-50 rounded-lg">
                  <div className="text-2xl font-bold text-gray-900">{taskSummary.total}</div>
                  <div className="text-xs text-gray-500">Total Tasks</div>
                </div>
                <div className="text-center p-3 bg-yellow-50 rounded-lg">
                  <div className="text-2xl font-bold text-yellow-600">{taskSummary.pending}</div>
                  <div className="text-xs text-gray-500">Pending</div>
                </div>
                <div className="text-center p-3 bg-blue-50 rounded-lg">
                  <div className="text-2xl font-bold text-blue-600">{taskSummary.inProgress}</div>
                  <div className="text-xs text-gray-500">In Progress</div>
                </div>
                <div className="text-center p-3 bg-green-50 rounded-lg">
                  <div className="text-2xl font-bold text-green-600">{taskSummary.completed}</div>
                  <div className="text-xs text-gray-500">Completed</div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Project Artifacts */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900">Project Artifacts</h3>
            <Badge variant="outline">{artifactCounts.total} artifacts</Badge>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
            <Link href={`/requirements?projectId=${projectId}`}>
              <Card className={`hover:shadow-md transition-shadow cursor-pointer ${artifactCounts.requirements > 0 ? 'border-green-200' : ''}`}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                      <FileText className="w-4 h-4 text-blue-600" />
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-900 text-sm">Requirements</h4>
                      {artifactCounts.requirements > 0 ? (
                        <Badge className="bg-green-100 text-green-700 text-xs">v{artifactCounts.requirements}</Badge>
                      ) : (
                        <span className="text-xs text-gray-400">Not created</span>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href={`/architecture?projectId=${projectId}`}>
              <Card className={`hover:shadow-md transition-shadow cursor-pointer ${artifactCounts.architecture > 0 ? 'border-green-200' : ''}`}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center">
                      <GitBranch className="w-4 h-4 text-orange-600" />
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-900 text-sm">Architecture</h4>
                      {artifactCounts.architecture > 0 ? (
                        <Badge className="bg-green-100 text-green-700 text-xs">v{artifactCounts.architecture}</Badge>
                      ) : (
                        <span className="text-xs text-gray-400">Not created</span>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href={`/planning?projectId=${projectId}`}>
              <Card className={`hover:shadow-md transition-shadow cursor-pointer ${artifactCounts.epicBreakdown > 0 ? 'border-green-200' : ''}`}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                      <Palette className="w-4 h-4 text-purple-600" />
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-900 text-sm">Epic Breakdown</h4>
                      {artifactCounts.epicBreakdown > 0 ? (
                        <Badge className="bg-green-100 text-green-700 text-xs">v{artifactCounts.epicBreakdown}</Badge>
                      ) : (
                        <span className="text-xs text-gray-400">Not created</span>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href={`/tasks?projectId=${projectId}`}>
              <Card className={`hover:shadow-md transition-shadow cursor-pointer ${artifactCounts.taskList > 0 ? 'border-green-200' : ''}`}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center">
                      <FileText className="w-4 h-4 text-indigo-600" />
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-900 text-sm">Task List</h4>
                      {artifactCounts.taskList > 0 ? (
                        <Badge className="bg-green-100 text-green-700 text-xs">v{artifactCounts.taskList}</Badge>
                      ) : (
                        <span className="text-xs text-gray-400">Not created</span>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href={`/planning?projectId=${projectId}`}>
              <Card className={`hover:shadow-md transition-shadow cursor-pointer ${artifactCounts.apiContracts > 0 ? 'border-green-200' : ''}`}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-8 h-8 bg-cyan-100 rounded-lg flex items-center justify-center">
                      <GitBranch className="w-4 h-4 text-cyan-600" />
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-900 text-sm">API Contracts</h4>
                      {artifactCounts.apiContracts > 0 ? (
                        <Badge className="bg-green-100 text-green-700 text-xs">v{artifactCounts.apiContracts}</Badge>
                      ) : (
                        <span className="text-xs text-gray-400">Not created</span>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href={`/planning?projectId=${projectId}`}>
              <Card className={`hover:shadow-md transition-shadow cursor-pointer ${artifactCounts.dataModel > 0 ? 'border-green-200' : ''}`}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-8 h-8 bg-pink-100 rounded-lg flex items-center justify-center">
                      <FileText className="w-4 h-4 text-pink-600" />
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-900 text-sm">Data Model</h4>
                      {artifactCounts.dataModel > 0 ? (
                        <Badge className="bg-green-100 text-green-700 text-xs">v{artifactCounts.dataModel}</Badge>
                      ) : (
                        <span className="text-xs text-gray-400">Not created</span>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href={`/decisions?projectId=${projectId}`}>
              <Card className="hover:shadow-md transition-shadow cursor-pointer">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center">
                      <CheckCircle2 className="w-4 h-4 text-amber-600" />
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-900 text-sm">Decisions</h4>
                      <span className="text-xs text-gray-400">View approvals</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          </div>
        </div>

      </div>
    </AppLayout>
  );
}

function DashboardSkeleton() {
  return (
    <AppLayout
      title="Project Dashboard"
      subtitle="MyVibe SDLC Platform"
      rightPanel={<AIInsightsPanel loading />}
    >
      <div className="space-y-6">
        <Card>
          <CardHeader className="pb-2">
            <Skeleton className="h-6 w-32" />
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-6">
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-blue-200 bg-blue-50">
          <CardContent className="p-6">
            <Skeleton className="h-6 w-96" />
          </CardContent>
        </Card>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      </div>
    </AppLayout>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
