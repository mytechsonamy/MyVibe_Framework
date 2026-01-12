'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AppLayout } from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ArtifactRenderer } from '@/components/artifact';
import {
  ClipboardList,
  ChevronLeft,
  Sparkles,
  RefreshCw,
  Clock,
  AlertTriangle,
  FileText,
  Database,
} from 'lucide-react';

interface Artifact {
  id: string;
  type: string;
  title: string;
  content: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

function RightPanel({
  artifacts,
  activeTab,
  onTabChange
}: {
  artifacts: Record<string, Artifact | null>;
  activeTab: string;
  onTabChange: (tab: string) => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-purple-500" />
          <h3 className="font-semibold text-gray-900">Planning Artifacts</h3>
        </div>
        <div className="space-y-2">
          {artifacts.epicBreakdown && (
            <Card
              className={`bg-purple-50 border-purple-100 cursor-pointer transition-all hover:shadow-md ${activeTab === 'epic' ? 'ring-2 ring-purple-500' : ''}`}
              onClick={() => onTabChange('epic')}
            >
              <CardContent className="p-3 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-purple-700">Epic Breakdown</span>
                  <Badge variant="outline">v{artifacts.epicBreakdown.version}</Badge>
                </div>
              </CardContent>
            </Card>
          )}
          {artifacts.taskList && (
            <Card
              className={`bg-indigo-50 border-indigo-100 cursor-pointer transition-all hover:shadow-md ${activeTab === 'tasks' ? 'ring-2 ring-indigo-500' : ''}`}
              onClick={() => onTabChange('tasks')}
            >
              <CardContent className="p-3 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-indigo-700">Task List</span>
                  <Badge variant="outline">v{artifacts.taskList.version}</Badge>
                </div>
              </CardContent>
            </Card>
          )}
          {artifacts.apiContracts && (
            <Card
              className={`bg-cyan-50 border-cyan-100 cursor-pointer transition-all hover:shadow-md ${activeTab === 'api' ? 'ring-2 ring-cyan-500' : ''}`}
              onClick={() => onTabChange('api')}
            >
              <CardContent className="p-3 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-cyan-700">API Contracts</span>
                  <Badge variant="outline">v{artifacts.apiContracts.version}</Badge>
                </div>
              </CardContent>
            </Card>
          )}
          {artifacts.dataModel && (
            <Card
              className={`bg-pink-50 border-pink-100 cursor-pointer transition-all hover:shadow-md ${activeTab === 'data' ? 'ring-2 ring-pink-500' : ''}`}
              onClick={() => onTabChange('data')}
            >
              <CardContent className="p-3 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-pink-700">Data Model</span>
                  <Badge variant="outline">v{artifacts.dataModel.version}</Badge>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function PlanningContent() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get('projectId');

  const [artifacts, setArtifacts] = useState<Record<string, Artifact | null>>({
    epicBreakdown: null,
    taskList: null,
    apiContracts: null,
    dataModel: null,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('epic');

  const fetchArtifacts = async () => {
    if (!projectId) {
      setLoading(false);
      return;
    }

    try {
      const types = ['EPIC_BREAKDOWN', 'TASK_LIST', 'API_CONTRACTS', 'DATA_MODEL'];
      const results: Record<string, Artifact | null> = {};

      for (const type of types) {
        const response = await fetch(`/api/artifacts?projectId=${projectId}&type=${type}`);
        if (response.ok) {
          const data = await response.json();
          const key = type === 'EPIC_BREAKDOWN' ? 'epicBreakdown' :
                      type === 'TASK_LIST' ? 'taskList' :
                      type === 'API_CONTRACTS' ? 'apiContracts' : 'dataModel';
          results[key] = data.artifact || null;
        }
      }

      setArtifacts(results);
    } catch (err) {
      console.error('Error fetching artifacts:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchArtifacts();
  }, [projectId]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchArtifacts();
    setRefreshing(false);
  };

  const renderArtifactContent = (artifact: Artifact | null, type: string, icon: React.ReactNode) => {
    if (!artifact) {
      return (
        <Card className="border-gray-200">
          <CardContent className="p-6 text-center">
            {icon}
            <h3 className="font-semibold text-gray-900 mb-2 mt-4">No {type} Found</h3>
            <p className="text-gray-600">This artifact hasn&apos;t been created yet.</p>
          </CardContent>
        </Card>
      );
    }

    return (
      <>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">{artifact.title}</h2>
            <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
              <div className="flex items-center gap-1">
                <Clock className="w-4 h-4" />
                Updated {new Date(artifact.updatedAt).toLocaleDateString()}
              </div>
              <Badge variant="outline">Version {artifact.version}</Badge>
            </div>
          </div>
        </div>
        {/* Visual JIRA-like rendering */}
        <ArtifactRenderer
          content={artifact.content}
          title={artifact.title}
          defaultViewMode="cards"
          showTableOfContents={true}
          maxHeight="calc(100vh - 350px)"
        />
      </>
    );
  };

  return (
    <AppLayout
      title="Planning"
      subtitle="Epic breakdown, tasks, and API contracts"
      rightPanel={<RightPanel artifacts={artifacts} activeTab={activeTab} onTabChange={setActiveTab} />}
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Link href={`/dashboard?projectId=${projectId}`}>
            <Button variant="ghost" size="sm" className="gap-2">
              <ChevronLeft className="w-4 h-4" />
              Back to Dashboard
            </Button>
          </Link>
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

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-96 w-full" />
          </div>
        ) : !projectId ? (
          <Card className="border-orange-200 bg-orange-50">
            <CardContent className="p-6 text-center">
              <AlertTriangle className="w-12 h-12 text-orange-500 mx-auto mb-4" />
              <h3 className="font-semibold text-gray-900 mb-2">No Project Selected</h3>
              <p className="text-gray-600">Please select a project to view planning artifacts.</p>
              <Link href="/projects">
                <Button className="mt-4">Go to Projects</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="epic" className="gap-2">
                <ClipboardList className="w-4 h-4" />
                Epic Breakdown
              </TabsTrigger>
              <TabsTrigger value="tasks" className="gap-2">
                <FileText className="w-4 h-4" />
                Task List
              </TabsTrigger>
              <TabsTrigger value="api" className="gap-2">
                <FileText className="w-4 h-4" />
                API Contracts
              </TabsTrigger>
              <TabsTrigger value="data" className="gap-2">
                <Database className="w-4 h-4" />
                Data Model
              </TabsTrigger>
            </TabsList>

            <TabsContent value="epic" className="mt-6">
              {renderArtifactContent(
                artifacts.epicBreakdown,
                'Epic Breakdown',
                <ClipboardList className="w-12 h-12 text-gray-400 mx-auto" />
              )}
            </TabsContent>

            <TabsContent value="tasks" className="mt-6">
              {renderArtifactContent(
                artifacts.taskList,
                'Task List',
                <FileText className="w-12 h-12 text-gray-400 mx-auto" />
              )}
            </TabsContent>

            <TabsContent value="api" className="mt-6">
              {renderArtifactContent(
                artifacts.apiContracts,
                'API Contracts',
                <FileText className="w-12 h-12 text-gray-400 mx-auto" />
              )}
            </TabsContent>

            <TabsContent value="data" className="mt-6">
              {renderArtifactContent(
                artifacts.dataModel,
                'Data Model',
                <Database className="w-12 h-12 text-gray-400 mx-auto" />
              )}
            </TabsContent>
          </Tabs>
        )}
      </div>
    </AppLayout>
  );
}

function PlanningSkeleton() {
  return (
    <AppLayout
      title="Planning"
      subtitle="Epic breakdown, tasks, and API contracts"
      rightPanel={<div className="space-y-4"><Skeleton className="h-32" /></div>}
    >
      <div className="space-y-6">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    </AppLayout>
  );
}

export default function PlanningPage() {
  return (
    <Suspense fallback={<PlanningSkeleton />}>
      <PlanningContent />
    </Suspense>
  );
}
