'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  LayoutDashboard,
  FileText,
  Palette,
  GitBranch,
  Code,
  CheckSquare,
  History,
  Settings,
  FolderOpen,
  ChevronLeft,
  ListTodo,
  ClipboardList,
} from 'lucide-react';

const iconMap = {
  LayoutDashboard,
  FileText,
  Palette,
  GitBranch,
  Code,
  CheckSquare,
  History,
  Settings,
  FolderOpen,
  ListTodo,
  ClipboardList,
};

interface NavItem {
  id: string;
  label: string;
  icon: keyof typeof iconMap;
  href: string;
  badge?: number;
}

const navItems: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'LayoutDashboard', href: '/dashboard' },
  { id: 'requirements', label: 'Requirements', icon: 'FileText', href: '/requirements' },
  { id: 'design', label: 'Design', icon: 'Palette', href: '/design' },
  { id: 'architecture', label: 'Architecture', icon: 'GitBranch', href: '/architecture' },
  { id: 'planning', label: 'Planning', icon: 'ClipboardList', href: '/planning' },
  { id: 'tasks', label: 'Tasks', icon: 'ListTodo', href: '/tasks' },
  { id: 'code', label: 'Code', icon: 'Code', href: '/code' },
  { id: 'decisions', label: 'Decisions', icon: 'CheckSquare', href: '/decisions' },
  { id: 'audit', label: 'Audit', icon: 'History', href: '/audit' },
];

interface SidebarProps {
  projectName?: string;
}

// Navigation content that uses searchParams - must be wrapped in Suspense
function SidebarNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const projectId = searchParams.get('projectId');
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);

  // Check localStorage for active task on mount
  useEffect(() => {
    const storedTaskId = localStorage.getItem('activeTaskId');
    const storedProjectId = localStorage.getItem('activeTaskProjectId');
    // Only use if it matches current project
    if (storedTaskId && storedProjectId === projectId) {
      setActiveTaskId(storedTaskId);
    } else {
      setActiveTaskId(null);
    }
  }, [projectId, pathname]);

  // Check if we're on a task execution page (e.g., /tasks/[taskId])
  const isOnTaskExecution = pathname?.startsWith('/tasks/') && pathname !== '/tasks';
  const currentTaskPath = isOnTaskExecution ? pathname : null;

  // Helper to build href with projectId
  const buildHref = (basePath: string) => {
    // If clicking Tasks menu, check if there's an active task to return to
    if (basePath === '/tasks') {
      // If on task execution page, preserve current URL
      if (currentTaskPath) {
        return projectId ? `${currentTaskPath}?projectId=${projectId}` : currentTaskPath;
      }
      // If there's an active task in localStorage, navigate to it
      if (activeTaskId) {
        return projectId ? `/tasks/${activeTaskId}?projectId=${projectId}` : `/tasks/${activeTaskId}`;
      }
    }
    return projectId ? `${basePath}?projectId=${projectId}` : basePath;
  };

  return (
    <>
      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1">
        {navItems.map((item) => {
          const Icon = iconMap[item.icon];
          const isActive = pathname === item.href || pathname?.startsWith(item.href + '/');

          return (
            <Link
              key={item.id}
              href={buildHref(item.href)}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                isActive
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              )}
            >
              <Icon className="w-5 h-5" />
              <span className="flex-1">{item.label}</span>
              {item.badge && (
                <Badge variant="secondary" className="bg-blue-100 text-blue-700 text-xs">
                  {item.badge}
                </Badge>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Settings */}
      <div className="p-4 border-t border-gray-200">
        <Link
          href={buildHref('/settings')}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors"
        >
          <Settings className="w-5 h-5" />
          <span>Settings</span>
        </Link>
      </div>
    </>
  );
}

// Fallback skeleton for navigation
function SidebarNavSkeleton() {
  return (
    <>
      <nav className="flex-1 p-4 space-y-1">
        {navItems.map((item) => (
          <Skeleton key={item.id} className="h-10 w-full rounded-lg" />
        ))}
      </nav>
      <div className="p-4 border-t border-gray-200">
        <Skeleton className="h-10 w-full rounded-lg" />
      </div>
    </>
  );
}

export function Sidebar({ projectName = 'MyVibe SDLC' }: SidebarProps) {
  return (
    <aside className="w-64 bg-white border-r border-gray-200 flex flex-col h-screen">
      {/* Logo & Project */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-lg">M</span>
          </div>
          <div>
            <h1 className="font-semibold text-gray-900">{projectName}</h1>
            <p className="text-xs text-gray-500">Project Dashboard</p>
          </div>
        </div>
      </div>

      {/* All Projects Link */}
      <div className="px-4 pt-4">
        <Link
          href="/projects"
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <FolderOpen className="w-4 h-4" />
          <span>All Projects</span>
        </Link>
      </div>

      {/* Navigation with Suspense boundary */}
      <Suspense fallback={<SidebarNavSkeleton />}>
        <SidebarNav />
      </Suspense>
    </aside>
  );
}
