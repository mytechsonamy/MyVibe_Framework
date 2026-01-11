'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Plus,
  FolderOpen,
  GitBranch,
  Clock,
  ArrowRight,
  Shield,
  LogOut,
} from 'lucide-react';
import { useAuth } from '@/hooks';

interface Project {
  id: string;
  name: string;
  description?: string;
  type: 'GREENFIELD' | 'BROWNFIELD';
  status: string;
  currentPhase: string;
  updatedAt: string;
}

function formatDate(dateString: string) {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getPhaseColor(phase: string) {
  const colors: Record<string, string> = {
    REQUIREMENTS: 'bg-purple-100 text-purple-700',
    ARCHITECTURE: 'bg-blue-100 text-blue-700',
    PLANNING: 'bg-orange-100 text-orange-700',
    DEVELOPMENT: 'bg-green-100 text-green-700',
    TESTING: 'bg-yellow-100 text-yellow-700',
    DEPLOYMENT: 'bg-pink-100 text-pink-700',
  };
  return colors[phase] || 'bg-gray-100 text-gray-700';
}

export default function ProjectsPage() {
  const { user, isLoading, signOut } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadProjects = async () => {
      try {
        const response = await fetch('/api/projects');
        if (!response.ok) {
          throw new Error('Failed to fetch projects');
        }
        const data = await response.json();
        // Map API response to Project interface
        const mappedProjects: Project[] = (data.projects || []).map((p: Record<string, unknown>) => ({
          id: p.id,
          name: p.name,
          description: p.description,
          type: p.type,
          status: p.status,
          currentPhase: (p.phases as Array<{ type: string }> || [])[0]?.type || 'REQUIREMENTS',
          updatedAt: p.updatedAt,
        }));
        setProjects(mappedProjects);
      } catch (err) {
        console.error('Error loading projects:', err);
        setError(err instanceof Error ? err.message : 'Failed to load projects');
      } finally {
        setLoading(false);
      }
    };
    loadProjects();
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Skeleton className="w-8 h-8 rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-semibold text-gray-900">MyVibe</h1>
              <p className="text-xs text-gray-500">{user?.email}</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={signOut} className="gap-2">
            <LogOut className="w-4 h-4" />
            Sign Out
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 py-8">
        {/* Page Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Your Projects</h2>
            <p className="text-gray-500 mt-1">
              Manage your software development projects
            </p>
          </div>
          <Button asChild className="gap-2 bg-blue-600 hover:bg-blue-700">
            <Link href="/onboarding/project">
              <Plus className="w-4 h-4" />
              New Project
            </Link>
          </Button>
        </div>

        {/* Error Display */}
        {error && (
          <Card className="border-red-200 bg-red-50 mb-6">
            <CardContent className="p-4 text-red-700 text-sm">
              {error}
            </CardContent>
          </Card>
        )}

        {/* Projects Grid */}
        {loading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <CardContent className="p-6">
                  <Skeleton className="h-6 w-3/4 mb-4" />
                  <Skeleton className="h-4 w-full mb-2" />
                  <Skeleton className="h-4 w-2/3" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : projects.length === 0 ? (
          <Card className="bg-white">
            <CardContent className="p-12 text-center">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <FolderOpen className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                No projects yet
              </h3>
              <p className="text-gray-500 mb-6 max-w-sm mx-auto">
                Get started by creating your first project. MyVibe will guide
                you through the entire SDLC process.
              </p>
              <Button asChild className="gap-2 bg-blue-600 hover:bg-blue-700">
                <Link href="/onboarding/project">
                  <Plus className="w-4 h-4" />
                  Create Your First Project
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map((project) => (
              <Link
                key={project.id}
                href={`/dashboard?projectId=${project.id}`}
              >
                <Card className="hover:shadow-lg transition-shadow cursor-pointer h-full">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                            project.type === 'GREENFIELD'
                              ? 'bg-green-100'
                              : 'bg-orange-100'
                          }`}
                        >
                          {project.type === 'GREENFIELD' ? (
                            <FolderOpen
                              className={`w-5 h-5 ${
                                project.type === 'GREENFIELD'
                                  ? 'text-green-600'
                                  : 'text-orange-600'
                              }`}
                            />
                          ) : (
                            <GitBranch className="w-5 h-5 text-orange-600" />
                          )}
                        </div>
                        <div>
                          <CardTitle className="text-base">
                            {project.name}
                          </CardTitle>
                          <Badge
                            variant="outline"
                            className="mt-1 text-xs font-normal"
                          >
                            {project.type}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {project.description && (
                      <CardDescription className="mb-4 line-clamp-2">
                        {project.description}
                      </CardDescription>
                    )}
                    <div className="flex items-center justify-between">
                      <Badge className={getPhaseColor(project.currentPhase)}>
                        {project.currentPhase}
                      </Badge>
                      <div className="flex items-center gap-1 text-xs text-gray-500">
                        <Clock className="w-3 h-3" />
                        {formatDate(project.updatedAt)}
                      </div>
                    </div>
                    <div className="flex items-center justify-end mt-4 text-sm text-blue-600">
                      Open Project
                      <ArrowRight className="w-4 h-4 ml-1" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}

            {/* New Project Card */}
            <Link href="/onboarding/project">
              <Card className="border-dashed border-2 hover:border-blue-300 hover:bg-blue-50/50 transition-all cursor-pointer h-full flex items-center justify-center min-h-[200px]">
                <CardContent className="text-center py-8">
                  <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Plus className="w-6 h-6 text-blue-600" />
                  </div>
                  <p className="font-medium text-gray-700">Create New Project</p>
                  <p className="text-sm text-gray-500 mt-1">
                    Start a new SDLC journey
                  </p>
                </CardContent>
              </Card>
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
