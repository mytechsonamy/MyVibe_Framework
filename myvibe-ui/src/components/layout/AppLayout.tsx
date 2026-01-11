'use client';

import { ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';

interface AppLayoutProps {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  projectName?: string;
  rightPanel?: ReactNode;
}

export function AppLayout({
  children,
  title,
  subtitle,
  projectName,
  rightPanel,
}: AppLayoutProps) {
  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <Sidebar projectName={projectName} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <Header title={title} subtitle={subtitle} />

        {/* Content */}
        <div className="flex-1 flex overflow-hidden">
          {/* Main Content */}
          <main className="flex-1 overflow-auto p-6">
            {children}
          </main>

          {/* Right Panel (AI Insights, etc.) */}
          {rightPanel && (
            <aside className="w-80 bg-white border-l border-gray-200 overflow-auto p-4">
              {rightPanel}
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
