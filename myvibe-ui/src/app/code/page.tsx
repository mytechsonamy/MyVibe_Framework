'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AppLayout } from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  File,
  Folder,
  FolderOpen,
  Check,
  X,
  RefreshCw,
  AlertTriangle,
  Sparkles,
  Code,
  FileCode,
  CheckCircle2,
  Clock,
} from 'lucide-react';

interface FileEntry {
  name: string;
  path: string;
  type: 'file' | 'directory';
  children?: FileEntry[];
}

interface Task {
  id: string;
  title: string;
  status: string;
  output?: string;
  description?: string;
}

interface TaskExecution {
  taskId: string;
  taskTitle: string;
  output: string;
  chatgptReview?: string;
  geminiChallenge?: string;
  consensus: boolean;
}

function FileTreeNode({
  entry,
  depth = 0,
  onSelect
}: {
  entry: FileEntry;
  depth?: number;
  onSelect?: (path: string) => void;
}) {
  const [expanded, setExpanded] = useState(depth < 2);
  const paddingLeft = depth * 16;

  if (entry.type === 'directory') {
    return (
      <div>
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full flex items-center gap-2 py-1.5 px-2 hover:bg-gray-50 rounded text-left"
          style={{ paddingLeft }}
        >
          {expanded ? (
            <ChevronDown className="w-4 h-4 text-gray-400" />
          ) : (
            <ChevronRight className="w-4 h-4 text-gray-400" />
          )}
          {expanded ? (
            <FolderOpen className="w-4 h-4 text-yellow-500" />
          ) : (
            <Folder className="w-4 h-4 text-yellow-500" />
          )}
          <span className="text-sm text-gray-700">{entry.name}</span>
        </button>
        {expanded && entry.children?.map((child, i) => (
          <FileTreeNode key={i} entry={child} depth={depth + 1} onSelect={onSelect} />
        ))}
      </div>
    );
  }

  const getFileIcon = (name: string) => {
    if (name.endsWith('.ts') || name.endsWith('.tsx')) return 'text-blue-500';
    if (name.endsWith('.js') || name.endsWith('.jsx')) return 'text-yellow-500';
    if (name.endsWith('.json')) return 'text-green-500';
    if (name.endsWith('.md')) return 'text-gray-500';
    if (name.endsWith('.css') || name.endsWith('.scss')) return 'text-pink-500';
    return 'text-gray-400';
  };

  return (
    <button
      onClick={() => onSelect?.(entry.path)}
      className="w-full flex items-center gap-2 py-1.5 px-2 hover:bg-blue-50 rounded text-left"
      style={{ paddingLeft: paddingLeft + 24 }}
    >
      <FileCode className={`w-4 h-4 ${getFileIcon(entry.name)}`} />
      <span className="text-sm text-gray-700">{entry.name}</span>
    </button>
  );
}

function RightPanel({ completedTasks }: { completedTasks: Task[] }) {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-purple-500" />
          <h3 className="font-semibold text-gray-900">Completed Tasks</h3>
        </div>
        {completedTasks.length === 0 ? (
          <Card className="bg-gray-50 border-gray-200">
            <CardContent className="p-4 text-sm text-gray-500">
              No completed tasks with code output yet.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {completedTasks.slice(0, 5).map((task) => (
              <Card key={task.id} className="hover:bg-gray-50 cursor-pointer">
                <CardContent className="p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                    <span className="text-sm font-medium text-gray-900 truncate">
                      {task.title}
                    </span>
                  </div>
                  {task.output && (
                    <p className="text-xs text-gray-500 line-clamp-2 mt-1">
                      {task.output.substring(0, 100)}...
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <div>
        <div className="flex items-center gap-2 mb-3">
          <Clock className="w-4 h-4 text-blue-500" />
          <h3 className="font-semibold text-gray-900">Quick Stats</h3>
        </div>
        <Card className="bg-blue-50 border-blue-100">
          <CardContent className="p-4 text-sm">
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-600">Completed Tasks</span>
                <span className="font-medium text-blue-700">{completedTasks.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">With Code Output</span>
                <span className="font-medium text-blue-700">
                  {completedTasks.filter(t => t.output).length}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function CodeContent() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get('projectId');

  const [files, setFiles] = useState<FileEntry[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<string | null>(null);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  // Convert flat file list to tree structure
  const buildFileTree = (paths: string[]): FileEntry[] => {
    const root: FileEntry[] = [];
    const dirMap = new Map<string, FileEntry>();

    // Sort paths to ensure directories come before their contents
    const sortedPaths = [...paths].sort();

    for (const filePath of sortedPaths) {
      const isDirectory = filePath.endsWith('/');
      const cleanPath = isDirectory ? filePath.slice(0, -1) : filePath;
      const parts = cleanPath.split('/');
      const name = parts[parts.length - 1];

      const entry: FileEntry = {
        name,
        path: cleanPath,
        type: isDirectory ? 'directory' : 'file',
        children: isDirectory ? [] : undefined,
      };

      if (parts.length === 1) {
        // Root level entry
        root.push(entry);
        if (isDirectory) {
          dirMap.set(cleanPath, entry);
        }
      } else {
        // Find parent directory
        const parentPath = parts.slice(0, -1).join('/');
        const parent = dirMap.get(parentPath);
        if (parent && parent.children) {
          parent.children.push(entry);
          if (isDirectory) {
            dirMap.set(cleanPath, entry);
          }
        }
      }
    }

    return root;
  };

  const fetchData = async () => {
    if (!projectId) {
      setLoading(false);
      return;
    }

    try {
      // Fetch workspace files
      const filesRes = await fetch(`/api/workspace?projectId=${projectId}&action=list`);
      if (filesRes.ok) {
        const filesData = await filesRes.json();
        const fileTree = buildFileTree(filesData.files || []);
        setFiles(fileTree);
      }

      // Fetch completed tasks
      const tasksRes = await fetch(`/api/sdlc?projectId=${projectId}&action=tasks`);
      if (tasksRes.ok) {
        const tasksData = await tasksRes.json();
        const completedTasks = (tasksData.tasks || []).filter(
          (t: Task) => t.status === 'COMPLETED'
        );
        setTasks(completedTasks);
      }
    } catch (err) {
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [projectId]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const handleFileSelect = async (path: string) => {
    setSelectedFile(path);
    setSelectedTask(null);
    try {
      const res = await fetch(`/api/workspace?projectId=${projectId}&action=read&path=${encodeURIComponent(path)}`);
      if (res.ok) {
        const data = await res.json();
        setFileContent(data.content || '');
      } else {
        setFileContent('// Unable to read file');
      }
    } catch (err) {
      setFileContent('// Error reading file');
    }
  };

  const handleTaskSelect = (task: Task) => {
    setSelectedTask(task);
    setSelectedFile(null);
    setFileContent(null);
  };

  const completedTasks = tasks.filter(t => t.status === 'COMPLETED');

  return (
    <AppLayout
      title="Code & Artifacts"
      subtitle="View project workspace and task outputs"
      rightPanel={<RightPanel completedTasks={completedTasks} />}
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
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : !projectId ? (
          <Card className="border-orange-200 bg-orange-50">
            <CardContent className="p-6 text-center">
              <AlertTriangle className="w-12 h-12 text-orange-500 mx-auto mb-4" />
              <h3 className="font-semibold text-gray-900 mb-2">No Project Selected</h3>
              <p className="text-gray-600">Please select a project to view code and artifacts.</p>
              <Link href="/projects">
                <Button className="mt-4">Go to Projects</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-3 gap-6">
            {/* Left: File Tree & Tasks */}
            <div className="space-y-4">
              {/* Workspace Files */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Folder className="w-4 h-4 text-yellow-500" />
                    Workspace Files
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-2 max-h-64 overflow-y-auto">
                  {files.length === 0 ? (
                    <p className="text-sm text-gray-500 p-2">No workspace files yet.</p>
                  ) : (
                    files.map((entry, i) => (
                      <FileTreeNode key={i} entry={entry} onSelect={handleFileSelect} />
                    ))
                  )}
                </CardContent>
              </Card>

              {/* Completed Tasks */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                    Task Outputs ({completedTasks.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-2 max-h-64 overflow-y-auto">
                  {completedTasks.length === 0 ? (
                    <p className="text-sm text-gray-500 p-2">No completed tasks.</p>
                  ) : (
                    <div className="space-y-1">
                      {completedTasks.map((task) => (
                        <button
                          key={task.id}
                          onClick={() => handleTaskSelect(task)}
                          className={`w-full text-left p-2 rounded text-sm hover:bg-blue-50 ${
                            selectedTask?.id === task.id ? 'bg-blue-100' : ''
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <Code className="w-4 h-4 text-blue-500" />
                            <span className="truncate">{task.title}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Right: Content Viewer */}
            <div className="col-span-2">
              <Card className="h-full">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <FileCode className="w-4 h-4 text-blue-500" />
                    {selectedFile || selectedTask?.title || 'Select a file or task'}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {selectedFile && fileContent !== null ? (
                    <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg text-xs overflow-auto max-h-96 font-mono">
                      {fileContent || '// Empty file'}
                    </pre>
                  ) : selectedTask ? (
                    <div className="space-y-4">
                      <div>
                        <h4 className="text-sm font-medium text-gray-700 mb-2">Task Description</h4>
                        <p className="text-sm text-gray-600">{selectedTask.description || 'No description'}</p>
                      </div>
                      {selectedTask.output && (
                        <div>
                          <h4 className="text-sm font-medium text-gray-700 mb-2">Generated Code</h4>
                          <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg text-xs overflow-auto max-h-64 font-mono">
                            {selectedTask.output}
                          </pre>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-center h-48 text-gray-400">
                      <div className="text-center">
                        <FileCode className="w-12 h-12 mx-auto mb-2 opacity-50" />
                        <p>Select a file or task to view content</p>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

function CodeSkeleton() {
  return (
    <AppLayout
      title="Code & Artifacts"
      subtitle="View project workspace and task outputs"
      rightPanel={<div className="space-y-4"><Skeleton className="h-48" /></div>}
    >
      <div className="space-y-6">
        <Skeleton className="h-8 w-32" />
        <div className="grid grid-cols-3 gap-6">
          <Skeleton className="h-64" />
          <Skeleton className="h-64 col-span-2" />
        </div>
      </div>
    </AppLayout>
  );
}

export default function CodePage() {
  return (
    <Suspense fallback={<CodeSkeleton />}>
      <CodeContent />
    </Suspense>
  );
}
