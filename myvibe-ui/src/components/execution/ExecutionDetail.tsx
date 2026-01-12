'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { FileChangesViewer } from './FileChangesViewer';
import {
  CheckCircle2,
  XCircle,
  Loader2,
  Clock,
  ChevronLeft,
  Code,
  MessageSquare,
  Shield,
  Scale,
  FileCode,
  AlertCircle,
} from 'lucide-react';

interface ExecutionStep {
  id: string;
  stepNumber: number;
  stepName: string;
  status: string;
  output?: string;
  errorOutput?: string;
  startedAt?: string;
  completedAt?: string;
  durationMs?: number;
}

interface FileChange {
  id: string;
  filePath: string;
  action: string;
  sizeBytes?: number;
  timestamp: string;
  hasContentBefore?: boolean;
  hasContentAfter?: boolean;
}

interface ExecutionDetailData {
  id: string;
  taskId: string;
  task?: { id: string; title: string; description: string };
  executionNumber: number;
  status: string;
  startedAt: string;
  completedAt?: string;
  durationMs?: number;
  codeGeneration?: string;
  chatgptReview?: string;
  geminiChallenge?: string;
  consensusResult?: string;
  chatgptApproved?: boolean;
  geminiApproved?: boolean;
  consensusReached?: boolean;
  steps: ExecutionStep[];
  fileChanges: FileChange[];
}

interface ExecutionDetailProps {
  executionId: string;
  onBack?: () => void;
}

const STEP_ICONS: Record<string, React.ReactNode> = {
  'Code Generation': <Code className="w-4 h-4" />,
  'ChatGPT Review': <MessageSquare className="w-4 h-4" />,
  'Gemini Challenge': <Shield className="w-4 h-4" />,
  'Consensus Check': <Scale className="w-4 h-4" />,
};

export function ExecutionDetail({ executionId, onBack }: ExecutionDetailProps) {
  const [execution, setExecution] = useState<ExecutionDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('steps');

  useEffect(() => {
    const fetchExecution = async () => {
      try {
        const res = await fetch(`/api/ai/executions?executionId=${executionId}`);
        if (!res.ok) {
          throw new Error('Failed to fetch execution');
        }
        const data = await res.json();
        setExecution(data.execution || null);
        setError(null);
      } catch (err) {
        setError(String(err));
      } finally {
        setLoading(false);
      }
    };

    fetchExecution();
  }, [executionId]);

  const formatDuration = (ms?: number) => {
    if (!ms) return '-';
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  const formatDateTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString('tr-TR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  const getStepStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="w-4 h-4 text-green-500" />;
      case 'failed':
        return <XCircle className="w-4 h-4 text-red-500" />;
      case 'running':
        return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
      default:
        return <Clock className="w-4 h-4 text-gray-400" />;
    }
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-48 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (error || !execution) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <p className="text-red-700">{error || 'Execution not found'}</p>
          {onBack && (
            <Button variant="outline" onClick={onBack} className="mt-4">
              Go Back
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {onBack && (
                <Button variant="ghost" size="sm" onClick={onBack}>
                  <ChevronLeft className="w-4 h-4" />
                </Button>
              )}
              <CardTitle className="text-lg">
                Execution #{execution.executionNumber}
              </CardTitle>
            </div>
            <Badge
              variant="outline"
              className={
                execution.status === 'COMPLETED'
                  ? 'bg-green-50 text-green-700'
                  : execution.status === 'FAILED'
                  ? 'bg-red-50 text-red-700'
                  : 'bg-blue-50 text-blue-700'
              }
            >
              {execution.status}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <div className="text-gray-500">Started</div>
              <div className="font-medium">{formatDateTime(execution.startedAt)}</div>
            </div>
            <div>
              <div className="text-gray-500">Duration</div>
              <div className="font-medium">{formatDuration(execution.durationMs)}</div>
            </div>
            <div>
              <div className="text-gray-500">Steps</div>
              <div className="font-medium">{execution.steps.length}</div>
            </div>
            <div>
              <div className="text-gray-500">Consensus</div>
              <div className="flex items-center gap-1">
                {execution.consensusReached ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                    <span className="text-green-700 font-medium">Reached</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-yellow-500" />
                    <span className="text-yellow-700 font-medium">Not Reached</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Approval Status */}
          <div className="mt-4 flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500">ChatGPT:</span>
              {execution.chatgptApproved ? (
                <Badge variant="outline" className="bg-green-50 text-green-700">Approved</Badge>
              ) : (
                <Badge variant="outline" className="bg-red-50 text-red-700">Not Approved</Badge>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500">Gemini:</span>
              {execution.geminiApproved ? (
                <Badge variant="outline" className="bg-green-50 text-green-700">Approved</Badge>
              ) : (
                <Badge variant="outline" className="bg-red-50 text-red-700">Not Approved</Badge>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs for Steps, Outputs, Files */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="steps">
            <Clock className="w-4 h-4 mr-2" />
            Steps ({execution.steps.length})
          </TabsTrigger>
          <TabsTrigger value="outputs">
            <FileCode className="w-4 h-4 mr-2" />
            AI Outputs
          </TabsTrigger>
          <TabsTrigger value="files">
            <Code className="w-4 h-4 mr-2" />
            Files ({execution.fileChanges.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="steps" className="mt-4">
          <Card>
            <CardContent className="p-4 space-y-3">
              {execution.steps.map((step) => (
                <div
                  key={step.id}
                  className="border border-gray-200 rounded-lg p-3"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      {getStepStatusIcon(step.status)}
                      {STEP_ICONS[step.stepName] || <Code className="w-4 h-4" />}
                      <span className="font-medium">{step.stepName}</span>
                    </div>
                    <div className="text-sm text-gray-500">
                      {formatDuration(step.durationMs)}
                    </div>
                  </div>
                  {step.output && (
                    <pre className="bg-gray-900 text-gray-100 p-3 rounded-lg text-xs overflow-auto max-h-32 font-mono whitespace-pre-wrap mt-2">
                      {step.output}
                    </pre>
                  )}
                  {step.errorOutput && (
                    <div className="bg-red-50 border border-red-200 p-3 rounded-lg text-red-700 text-sm mt-2">
                      {step.errorOutput}
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="outputs" className="mt-4 space-y-4">
          {execution.codeGeneration && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Code className="w-4 h-4" />
                  Generated Code
                </CardTitle>
              </CardHeader>
              <CardContent>
                <pre className="bg-gray-900 text-gray-100 p-3 rounded-lg text-xs overflow-auto max-h-64 font-mono whitespace-pre-wrap">
                  {execution.codeGeneration}
                </pre>
              </CardContent>
            </Card>
          )}

          {execution.chatgptReview && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <MessageSquare className="w-4 h-4" />
                  ChatGPT Review
                  {execution.chatgptApproved && (
                    <Badge variant="outline" className="bg-green-50 text-green-700 text-xs">Approved</Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <pre className="bg-gray-50 p-3 rounded-lg text-sm overflow-auto max-h-48 whitespace-pre-wrap">
                  {execution.chatgptReview}
                </pre>
              </CardContent>
            </Card>
          )}

          {execution.geminiChallenge && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Shield className="w-4 h-4" />
                  Gemini Challenge
                  {execution.geminiApproved && (
                    <Badge variant="outline" className="bg-green-50 text-green-700 text-xs">Approved</Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <pre className="bg-gray-50 p-3 rounded-lg text-sm overflow-auto max-h-48 whitespace-pre-wrap">
                  {execution.geminiChallenge}
                </pre>
              </CardContent>
            </Card>
          )}

          {execution.consensusResult && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Scale className="w-4 h-4" />
                  Consensus Result
                </CardTitle>
              </CardHeader>
              <CardContent>
                <pre className="bg-gray-50 p-3 rounded-lg text-sm overflow-auto max-h-48 whitespace-pre-wrap">
                  {execution.consensusResult}
                </pre>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="files" className="mt-4">
          <FileChangesViewer fileChanges={execution.fileChanges} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
