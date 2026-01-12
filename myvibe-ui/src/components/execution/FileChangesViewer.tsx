'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  File,
  FilePlus,
  FileEdit,
  FileX,
  FolderOpen,
} from 'lucide-react';

interface FileChange {
  id: string;
  filePath: string;
  action: string;
  sizeBytes?: number;
  timestamp: string;
  hasContentBefore?: boolean;
  hasContentAfter?: boolean;
}

interface FileChangesViewerProps {
  fileChanges: FileChange[];
  onSelectFile?: (fileChange: FileChange) => void;
}

export function FileChangesViewer({ fileChanges, onSelectFile }: FileChangesViewerProps) {
  const getFileIcon = (action: string) => {
    switch (action) {
      case 'created':
        return <FilePlus className="w-4 h-4 text-green-500" />;
      case 'modified':
        return <FileEdit className="w-4 h-4 text-blue-500" />;
      case 'deleted':
        return <FileX className="w-4 h-4 text-red-500" />;
      default:
        return <File className="w-4 h-4 text-gray-400" />;
    }
  };

  const getActionBadge = (action: string) => {
    switch (action) {
      case 'created':
        return <Badge variant="outline" className="bg-green-50 text-green-700 text-xs">Created</Badge>;
      case 'modified':
        return <Badge variant="outline" className="bg-blue-50 text-blue-700 text-xs">Modified</Badge>;
      case 'deleted':
        return <Badge variant="outline" className="bg-red-50 text-red-700 text-xs">Deleted</Badge>;
      default:
        return <Badge variant="outline" className="text-xs">{action}</Badge>;
    }
  };

  const formatSize = (bytes?: number) => {
    if (!bytes) return '-';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('tr-TR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  // Group files by directory
  const filesByDir = fileChanges.reduce((acc, file) => {
    const parts = file.filePath.split('/');
    const dir = parts.length > 1 ? parts.slice(0, -1).join('/') : '/';
    if (!acc[dir]) acc[dir] = [];
    acc[dir].push(file);
    return acc;
  }, {} as Record<string, FileChange[]>);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <FolderOpen className="w-5 h-5" />
          File Changes
          <Badge variant="secondary" className="ml-2">{fileChanges.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {fileChanges.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <FolderOpen className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>No file changes recorded</p>
          </div>
        ) : (
          <div className="space-y-4">
            {Object.entries(filesByDir).map(([dir, files]) => (
              <div key={dir}>
                <div className="text-sm text-gray-500 mb-2 flex items-center gap-1">
                  <FolderOpen className="w-3 h-3" />
                  {dir}
                </div>
                <div className="space-y-1 ml-4">
                  {files.map((file) => (
                    <button
                      key={file.id}
                      onClick={() => onSelectFile?.(file)}
                      className="w-full p-2 border border-gray-200 rounded-lg flex items-center justify-between hover:bg-gray-50 transition-colors text-left"
                    >
                      <div className="flex items-center gap-2">
                        {getFileIcon(file.action)}
                        <span className="text-sm font-medium text-gray-900">
                          {file.filePath.split('/').pop()}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <span>{formatSize(file.sizeBytes)}</span>
                        <span>{formatTime(file.timestamp)}</span>
                        {getActionBadge(file.action)}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
