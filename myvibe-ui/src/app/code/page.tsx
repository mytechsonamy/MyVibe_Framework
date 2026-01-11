'use client';

import { AppLayout } from '@/components/layout';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  ChevronRight,
  ChevronDown,
  File,
  Folder,
  FolderOpen,
  Check,
  X,
  RefreshCw,
  AlertTriangle,
  Sparkles,
  GitPullRequest,
} from 'lucide-react';
import { useState } from 'react';

interface FileNode {
  name: string;
  type: 'file' | 'folder';
  additions?: number;
  deletions?: number;
  children?: FileNode[];
  expanded?: boolean;
}

const fileTree: FileNode[] = [
  {
    name: 'src',
    type: 'folder',
    expanded: true,
    children: [
      {
        name: 'components',
        type: 'folder',
        expanded: true,
        children: [
          { name: 'UserProfile.tsx', type: 'file', additions: 23, deletions: 8 },
          { name: 'Dashboard.tsx', type: 'file', additions: 45, deletions: 12 },
        ],
      },
      {
        name: 'services',
        type: 'folder',
        expanded: true,
        children: [
          { name: 'api.ts', type: 'file', additions: 67, deletions: 34 },
        ],
      },
      {
        name: 'utils',
        type: 'folder',
        expanded: true,
        children: [
          { name: 'formatters.ts', type: 'file', additions: 12, deletions: 3 },
        ],
      },
    ],
  },
];

function FileTreeNode({ node, depth = 0 }: { node: FileNode; depth?: number }) {
  const [expanded, setExpanded] = useState(node.expanded ?? false);

  const paddingLeft = depth * 16;

  if (node.type === 'folder') {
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
          <span className="text-sm text-gray-700">{node.name}</span>
        </button>
        {expanded && node.children?.map((child, i) => (
          <FileTreeNode key={i} node={child} depth={depth + 1} />
        ))}
      </div>
    );
  }

  return (
    <div
      className="flex items-center justify-between py-1.5 px-2 hover:bg-gray-50 rounded"
      style={{ paddingLeft: paddingLeft + 24 }}
    >
      <div className="flex items-center gap-2">
        <File className="w-4 h-4 text-gray-400" />
        <span className="text-sm text-gray-700">{node.name}</span>
      </div>
      <div className="flex items-center gap-2 text-xs">
        <span className="text-green-600">+{node.additions}</span>
        <span className="text-red-600">-{node.deletions}</span>
      </div>
    </div>
  );
}

function RightPanel() {
  return (
    <div className="space-y-6">
      {/* AI Explanation */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-purple-500" />
          <h3 className="font-semibold text-gray-900">AI Explanation</h3>
        </div>
        <Card className="bg-blue-50 border-blue-100">
          <CardContent className="p-4 text-sm text-blue-800">
            <p>
              This change improves error handling in the UserProfile component by adding proper
              error state management and loading indicators. The modification ensures that API
              failures are caught and displayed to users, preventing silent failures.
            </p>
            <p className="mt-3">
              The loading state is now managed more precisely, starting as false and only
              becoming true during the actual fetch operation, which improves the initial render
              performance.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Potential Side Effects */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <AlertTriangle className="w-4 h-4 text-orange-500" />
          <h3 className="font-semibold text-gray-900">Potential Side Effects</h3>
        </div>
        <div className="space-y-2">
          <div className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 bg-orange-400 rounded-full mt-2" />
            <span className="text-sm text-gray-700">May affect user authentication flow</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 bg-orange-400 rounded-full mt-2" />
            <span className="text-sm text-gray-700">Error handling changes could impact downstream services</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 bg-orange-400 rounded-full mt-2" />
            <span className="text-sm text-gray-700">Loading state modification affects UI responsiveness</span>
          </div>
        </div>
      </div>

      {/* Related Past Changes */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <GitPullRequest className="w-4 h-4 text-blue-500" />
          <h3 className="font-semibold text-gray-900">Related Past Changes</h3>
        </div>
        <div className="space-y-2">
          <Card className="hover:bg-gray-50 cursor-pointer">
            <CardContent className="p-3">
              <div className="text-xs text-blue-600 font-mono">PR-1247</div>
              <div className="text-sm font-medium text-gray-900">Refactor error handling in API service</div>
              <div className="text-xs text-gray-500 mt-1">by Sarah Chen • 2 days ago</div>
            </CardContent>
          </Card>
          <Card className="hover:bg-gray-50 cursor-pointer">
            <CardContent className="p-3">
              <div className="text-xs text-blue-600 font-mono">PR-1198</div>
              <div className="text-sm font-medium text-gray-900">Update loading states across dashboard</div>
              <div className="text-xs text-gray-500 mt-1">1 week ago</div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function CodeReviewPage() {
  return (
    <AppLayout
      title="Code & Change Review"
      subtitle="Understand what will change before it changes"
      rightPanel={<RightPanel />}
    >
      <div className="space-y-6">
        {/* Change Summary */}
        <Card>
          <CardContent className="p-4">
            <h3 className="font-semibold text-gray-900 mb-4">Change Summary</h3>
            <div className="border rounded-lg p-3 bg-gray-50">
              {fileTree.map((node, i) => (
                <FileTreeNode key={i} node={node} />
              ))}
            </div>
            <div className="flex items-center gap-4 mt-4 text-sm">
              <span className="text-gray-500">4 files changed</span>
              <span className="text-green-600">147 additions</span>
              <span className="text-red-600">57 deletions</span>
            </div>
          </CardContent>
        </Card>

        {/* Risk & Test Impact */}
        <div className="grid grid-cols-2 gap-4">
          <Card>
            <CardContent className="p-4">
              <h4 className="font-medium text-gray-900 mb-3">Risk Indicators</h4>
              <div className="flex items-center gap-2">
                <Badge className="bg-green-100 text-green-700">
                  <Check className="w-3 h-3 mr-1" />
                  Low Risk
                </Badge>
                <span className="text-sm text-gray-500">3 checks passed</span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <h4 className="font-medium text-gray-900 mb-3">Test Impact Estimate</h4>
              <div className="text-sm text-gray-600">
                <span className="font-medium">12 unit tests</span> and{' '}
                <span className="font-medium">3 integration tests</span> affected
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between pt-4 border-t">
          <div className="text-sm text-gray-500">
            Review ID: <span className="font-mono text-gray-700">CR-2847</span>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" className="gap-2">
              <RefreshCw className="w-4 h-4" />
              Request Refinement
            </Button>
            <Button variant="destructive" className="gap-2">
              <X className="w-4 h-4" />
              Block
            </Button>
            <Button className="gap-2 bg-green-600 hover:bg-green-700">
              <Check className="w-4 h-4" />
              Approve Change
            </Button>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
