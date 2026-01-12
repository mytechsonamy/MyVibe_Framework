'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  History,
  CheckCircle2,
  XCircle,
  Loader2,
  Clock,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';

interface Execution {
  id: string;
  executionNumber: number;
  status: string;
  startedAt: string;
  completedAt?: string;
  durationMs?: number;
  consensusReached?: boolean;
  chatgptApproved?: boolean;
  geminiApproved?: boolean;
  stepsCount: number;
  fileChangesCount: number;
}

interface ExecutionHistoryProps {
  taskId: string;
  onSelectExecution?: (executionId: string) => void;
  selectedExecutionId?: string;
}

export function ExecutionHistory({
  taskId,
  onSelectExecution,
  selectedExecutionId,
}: ExecutionHistoryProps) {
  const [executions, setExecutions] = useState<Execution[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchExecutions = async () => {
    try {
      const res = await fetch(`/api/ai/executions?taskId=${taskId}&limit=10`);
      if (!res.ok) {
        throw new Error('Failed to fetch executions');
      }
      const data = await res.json();
      setExecutions(data.executions || []);
      setError(null);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchExecutions();
  }, [taskId]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchExecutions();
  };

  const formatDuration = (ms?: number) => {
    if (!ms) return '-';
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString('tr-TR', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return <CheckCircle2 className="w-4 h-4 text-green-500" />;
      case 'FAILED':
        return <XCircle className="w-4 h-4 text-red-500" />;
      case 'IN_PROGRESS':
        return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
      default:
        return <Clock className="w-4 h-4 text-gray-400" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return <Badge variant="outline" className="bg-green-50 text-green-700">Completed</Badge>;
      case 'FAILED':
        return <Badge variant="outline" className="bg-red-50 text-red-700">Failed</Badge>;
      case 'IN_PROGRESS':
        return <Badge variant="outline" className="bg-blue-50 text-blue-700">Running</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  if (loading) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <History className="w-5 h-5" />
            Execution History
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <History className="w-5 h-5" />
            Execution History
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm mb-4">
            {error}
          </div>
        )}

        {executions.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <History className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>No execution history yet</p>
            <p className="text-sm">Run the task to see execution records</p>
          </div>
        ) : (
          <div className="space-y-2">
            {executions.map((execution) => (
              <button
                key={execution.id}
                onClick={() => onSelectExecution?.(execution.id)}
                className={`w-full p-3 border rounded-lg flex items-center justify-between hover:bg-gray-50 transition-colors text-left ${
                  selectedExecutionId === execution.id
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200'
                }`}
              >
                <div className="flex items-center gap-3">
                  {getStatusIcon(execution.status)}
                  <div>
                    <div className="font-medium text-gray-900">
                      Execution #{execution.executionNumber}
                    </div>
                    <div className="text-sm text-gray-500 flex items-center gap-2">
                      <Clock className="w-3 h-3" />
                      {formatDate(execution.startedAt)}
                      <span className="text-gray-300">|</span>
                      {formatDuration(execution.durationMs)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right text-sm">
                    <div className="flex items-center gap-1">
                      {execution.consensusReached !== undefined && (
                        execution.consensusReached
                          ? <Badge variant="outline" className="bg-green-50 text-green-700 text-xs">Consensus</Badge>
                          : <Badge variant="outline" className="bg-yellow-50 text-yellow-700 text-xs">No Consensus</Badge>
                      )}
                    </div>
                    <div className="text-gray-500 text-xs mt-1">
                      {execution.stepsCount} steps | {execution.fileChangesCount} files
                    </div>
                  </div>
                  {getStatusBadge(execution.status)}
                  <ChevronRight className="w-4 h-4 text-gray-400" />
                </div>
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
