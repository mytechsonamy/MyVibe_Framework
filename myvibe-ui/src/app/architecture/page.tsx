'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AppLayout } from '@/components/layout';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ArtifactRenderer } from '@/components/artifact';
import {
  GitBranch,
  ChevronLeft,
  Sparkles,
  AlertTriangle,
  Link2,
  RefreshCw,
  Clock,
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

function RightPanel({ artifact, projectId }: { artifact?: Artifact; projectId?: string }) {
  return (
    <div className="space-y-6">
      {/* Artifact Info */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-purple-500" />
          <h3 className="font-semibold text-gray-900">Artifact Info</h3>
        </div>
        {artifact ? (
          <Card className="bg-orange-50 border-orange-100">
            <CardContent className="p-4 text-sm space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-600">Version</span>
                <Badge variant="outline">v{artifact.version}</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Type</span>
                <span className="text-orange-700">{artifact.type}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Updated</span>
                <span className="text-gray-700">
                  {new Date(artifact.updatedAt).toLocaleDateString()}
                </span>
              </div>
            </CardContent>
          </Card>
        ) : (
          <p className="text-sm text-gray-500">No architecture artifact found for this project.</p>
        )}
      </div>

      {/* Related Links */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Link2 className="w-4 h-4 text-blue-500" />
          <h3 className="font-semibold text-gray-900">Related Artifacts</h3>
        </div>
        <div className="space-y-2 text-sm">
          <p className="text-gray-500">View related project artifacts:</p>
          <div className="space-y-1">
            <Link href={`/requirements?projectId=${projectId}`} className="block text-blue-600 hover:underline">Requirements Document</Link>
            <Link href={`/planning?projectId=${projectId}`} className="block text-blue-600 hover:underline">API Contracts</Link>
            <Link href={`/planning?projectId=${projectId}`} className="block text-blue-600 hover:underline">Data Model</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function ArchitectureContent() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get('projectId');

  const [artifact, setArtifact] = useState<Artifact | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchArchitecture = async () => {
    if (!projectId) {
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`/api/artifacts?projectId=${projectId}&type=ARCHITECTURE`);
      if (!response.ok) {
        if (response.status === 404) {
          setArtifact(null);
        } else {
          throw new Error('Failed to fetch architecture');
        }
      } else {
        const data = await response.json();
        setArtifact(data.artifact || null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load architecture');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchArchitecture();
  }, [projectId]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchArchitecture();
    setRefreshing(false);
  };

  return (
    <AppLayout
      title="Architecture Design"
      subtitle="System architecture and design decisions"
      rightPanel={<RightPanel artifact={artifact || undefined} projectId={projectId || undefined} />}
    >
      <div className="space-y-6">
        {/* Back Button */}
        <Link href={`/dashboard?projectId=${projectId}`}>
          <Button variant="ghost" size="sm" className="gap-2">
            <ChevronLeft className="w-4 h-4" />
            Back to Dashboard
          </Button>
        </Link>

        {/* Error Display */}
        {error && (
          <Card className="border-red-200 bg-red-50">
            <CardContent className="p-4 text-red-700 text-sm">
              {error}
            </CardContent>
          </Card>
        )}

        {/* Loading State */}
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
              <p className="text-gray-600">Please select a project from the projects page to view architecture.</p>
              <Link href="/projects">
                <Button className="mt-4">Go to Projects</Button>
              </Link>
            </CardContent>
          </Card>
        ) : !artifact ? (
          <Card className="border-gray-200">
            <CardContent className="p-6 text-center">
              <GitBranch className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="font-semibold text-gray-900 mb-2">No Architecture Found</h3>
              <p className="text-gray-600">This project doesn&apos;t have an architecture artifact yet.</p>
              <p className="text-sm text-gray-500 mt-2">
                Architecture documents are typically created during the Architecture phase of the SDLC process.
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Header */}
            <div className="flex items-center justify-between">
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
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={refreshing}
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </div>

            {/* Content - Visual JIRA-like rendering */}
            <ArtifactRenderer
              content={artifact.content}
              title={artifact.title}
              defaultViewMode="cards"
              showTableOfContents={true}
              maxHeight="calc(100vh - 300px)"
            />
          </>
        )}
      </div>
    </AppLayout>
  );
}

function ArchitectureSkeleton() {
  return (
    <AppLayout
      title="Architecture Design"
      subtitle="System architecture and design decisions"
      rightPanel={<div className="space-y-4"><Skeleton className="h-32" /><Skeleton className="h-48" /></div>}
    >
      <div className="space-y-6">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    </AppLayout>
  );
}

export default function ArchitecturePage() {
  return (
    <Suspense fallback={<ArchitectureSkeleton />}>
      <ArchitectureContent />
    </Suspense>
  );
}
