'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AppLayout } from '@/components/layout';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Check,
  X,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  Clock,
  TrendingUp,
  History,
  Loader2,
  FileText,
} from 'lucide-react';
import { useSDLC } from '@/hooks';

interface AIConsensusCardProps {
  agent: string;
  approved: boolean | null;
  confidence: number;
  color: string;
  loading?: boolean;
  explanation?: string;
  showExplanation?: boolean;
}

function AIConsensusCard({
  agent,
  approved,
  confidence,
  color,
  loading,
  explanation,
  showExplanation,
}: AIConsensusCardProps) {
  if (loading) {
    return (
      <div className="p-3 rounded-lg bg-gray-50 border">
        <div className="flex items-center gap-2 mb-2">
          <Skeleton className="w-6 h-6 rounded" />
          <Skeleton className="h-4 w-16" />
        </div>
        <Skeleton className="h-4 w-20 mb-2" />
        <Skeleton className="h-1.5 w-full" />
      </div>
    );
  }

  return (
    <div className="p-3 rounded-lg bg-gray-50 border">
      <div className="flex items-center gap-2 mb-2">
        <div className={`w-6 h-6 rounded ${color} flex items-center justify-center text-white text-xs font-bold`}>
          {agent.slice(0, 2)}
        </div>
        <span className="font-medium text-gray-900 text-sm">{agent}</span>
      </div>
      <div className="flex items-center gap-2">
        {approved === null ? (
          <>
            <Loader2 className="w-4 h-4 text-gray-400 animate-spin" />
            <span className="text-sm text-gray-500">Pending...</span>
          </>
        ) : approved ? (
          <>
            <Check className="w-4 h-4 text-green-500" />
            <span className="text-sm text-green-600">Approved</span>
          </>
        ) : (
          <>
            <X className="w-4 h-4 text-red-500" />
            <span className="text-sm text-red-600">Rejected</span>
          </>
        )}
      </div>
      <div className="mt-2">
        <div className="text-xs text-gray-500 mb-1">Confidence: {confidence}%</div>
        <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
          <div
            className={`h-full ${approved === null ? 'bg-gray-400' : approved ? 'bg-green-500' : 'bg-red-500'} rounded-full`}
            style={{ width: `${confidence}%` }}
          />
        </div>
      </div>
      {showExplanation && explanation && (
        <div className="mt-3 p-2 bg-white rounded text-xs text-gray-600 border">
          {explanation}
        </div>
      )}
    </div>
  );
}

interface Iteration {
  id: string;
  phaseType: string;
  phaseStatus: string;
  number: number;
  claudeOutput?: string;
  chatgptReview?: string;
  geminiChallenge?: string;
  consensusStatus: string;
  humanApproved?: boolean;
  humanFeedback?: string;
  humanApprovedAt?: string;
  humanApprovedBy?: string;
  createdAt: string;
}

interface ArchitectureDecision {
  id: string;
  adrNumber: string;
  title: string;
  category: string;
  context: string;
  decision: string;
  status: string;
  options?: unknown;
  selectedOption?: string;
  consequences?: string[];
  alternatives?: string[];
  claudeApproved?: boolean;
  chatgptApproved?: boolean;
  geminiApproved?: boolean;
  humanApproved?: boolean;
  votes?: unknown;
  proposedAt: string;
  decidedAt?: string;
}

interface RightPanelProps {
  iterations: Iteration[];
  loading: boolean;
}

function RightPanel({ iterations, loading }: RightPanelProps) {
  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-32" />
        <Skeleton className="h-48" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Iteration History */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <History className="w-4 h-4 text-gray-500" />
          <h3 className="font-semibold text-gray-900">Recent Activity</h3>
        </div>
        {iterations.length > 0 ? (
          <div className="space-y-3">
            {iterations.slice(0, 5).map((iteration, idx) => (
              <div key={iteration.id} className="flex items-start gap-3">
                <div className={`w-2 h-2 rounded-full mt-2 ${
                  iteration.consensusStatus === 'APPROVED' ? 'bg-green-500' :
                  iteration.consensusStatus === 'REJECTED' ? 'bg-red-500' :
                  iteration.consensusStatus === 'NEEDS_REVISION' ? 'bg-orange-500' :
                  'bg-blue-500'
                }`} />
                <div>
                  <div className="text-sm font-medium text-gray-900">
                    {iteration.phaseType} - Iteration {iteration.number}
                  </div>
                  <div className="text-xs text-gray-500">
                    {iteration.consensusStatus} &bull; {new Date(iteration.createdAt).toLocaleDateString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500">No iteration history yet.</p>
        )}
      </div>

      {/* Impact Analysis */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <TrendingUp className="w-4 h-4 text-orange-500" />
          <h3 className="font-semibold text-gray-900">Consensus Summary</h3>
        </div>
        <div className="space-y-2">
          <Card className="border-green-200">
            <CardContent className="p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-900">Approved</span>
                <Badge variant="outline" className="text-green-600 border-green-300 text-xs">
                  {iterations.filter(i => i.consensusStatus === 'APPROVED').length}
                </Badge>
              </div>
            </CardContent>
          </Card>
          <Card className="border-orange-200">
            <CardContent className="p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-900">Pending</span>
                <Badge variant="outline" className="text-orange-600 border-orange-300 text-xs">
                  {iterations.filter(i => i.consensusStatus === 'PENDING').length}
                </Badge>
              </div>
            </CardContent>
          </Card>
          <Card className="border-red-200">
            <CardContent className="p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-900">Needs Revision</span>
                <Badge variant="outline" className="text-red-600 border-red-300 text-xs">
                  {iterations.filter(i => i.consensusStatus === 'NEEDS_REVISION' || i.consensusStatus === 'REJECTED').length}
                </Badge>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function DecisionsContent() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get('projectId');

  const { recordApproval, loading: sdlcLoading, error: sdlcError } = useSDLC();

  const [decisions, setDecisions] = useState<ArchitectureDecision[]>([]);
  const [iterations, setIterations] = useState<Iteration[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showExplanations, setShowExplanations] = useState(false);
  const [approving, setApproving] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      if (!projectId) {
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(`/api/decisions?projectId=${projectId}&type=all`);
        if (!response.ok) {
          throw new Error('Failed to fetch decisions');
        }
        const data = await response.json();
        setDecisions(data.decisions || []);
        setIterations(data.iterations || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load decisions');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [projectId]);

  const handleApprove = async (iterationNumber: number) => {
    if (!projectId) return;
    setApproving(String(iterationNumber));
    try {
      await recordApproval(projectId, iterationNumber, true, 'Approved via Decision Hub', 'Human Reviewer');
      // Refresh data
      const response = await fetch(`/api/decisions?projectId=${projectId}&type=all`);
      const data = await response.json();
      setIterations(data.iterations || []);
    } finally {
      setApproving(null);
    }
  };

  const handleReject = async (iterationNumber: number) => {
    if (!projectId) return;
    setRejecting(String(iterationNumber));
    try {
      await recordApproval(projectId, iterationNumber, false, 'Rejected via Decision Hub', 'Human Reviewer');
      // Refresh data
      const response = await fetch(`/api/decisions?projectId=${projectId}&type=all`);
      const data = await response.json();
      setIterations(data.iterations || []);
    } finally {
      setRejecting(null);
    }
  };

  // Get pending iterations that need review
  const pendingIterations = iterations.filter(i =>
    i.consensusStatus === 'PENDING' ||
    (i.humanApproved === null && i.consensusStatus !== 'APPROVED')
  );

  return (
    <AppLayout
      title="Decision & Approval Hub"
      subtitle="Make explicit, auditable decisions"
      rightPanel={<RightPanel iterations={iterations} loading={loading} />}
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
        {(error || sdlcError) && (
          <Card className="border-red-200 bg-red-50">
            <CardContent className="p-4 text-red-700 text-sm">
              {error || sdlcError}
            </CardContent>
          </Card>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : !projectId ? (
          <Card className="border-orange-200 bg-orange-50">
            <CardContent className="p-6 text-center">
              <AlertTriangle className="w-12 h-12 text-orange-500 mx-auto mb-4" />
              <h3 className="font-semibold text-gray-900 mb-2">No Project Selected</h3>
              <p className="text-gray-600">Please select a project from the projects page to view decisions.</p>
              <Link href="/projects">
                <Button className="mt-4">Go to Projects</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Architecture Decisions Section */}
            {decisions.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-gray-900">Architecture Decisions</h3>
                  <Badge variant="secondary">{decisions.length} decisions</Badge>
                </div>

                {decisions.map((decision) => (
                  <Card key={decision.id} className="border-2">
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <div className="flex items-center gap-2 mb-2">
                            <Badge className="bg-purple-100 text-purple-700">{decision.adrNumber}</Badge>
                            <Badge variant="outline">{decision.category}</Badge>
                            <Badge className={
                              decision.status === 'accepted' ? 'bg-green-100 text-green-700' :
                              decision.status === 'proposed' ? 'bg-blue-100 text-blue-700' :
                              'bg-gray-100 text-gray-700'
                            }>
                              {decision.status}
                            </Badge>
                          </div>
                          <h3 className="text-lg font-semibold text-gray-900">{decision.title}</h3>
                        </div>
                      </div>

                      <p className="text-gray-600 mb-4">{decision.context}</p>

                      {/* AI Consensus */}
                      <div className="mb-4">
                        <h4 className="font-medium text-gray-900 mb-3">AI Consensus</h4>
                        <div className="grid grid-cols-3 gap-3">
                          <AIConsensusCard
                            agent="Claude"
                            approved={decision.claudeApproved ?? null}
                            confidence={decision.claudeApproved ? 85 : 50}
                            color="bg-orange-500"
                            showExplanation={showExplanations}
                          />
                          <AIConsensusCard
                            agent="ChatGPT"
                            approved={decision.chatgptApproved ?? null}
                            confidence={decision.chatgptApproved ? 80 : 50}
                            color="bg-green-500"
                            showExplanation={showExplanations}
                          />
                          <AIConsensusCard
                            agent="Gemini"
                            approved={decision.geminiApproved ?? null}
                            confidence={decision.geminiApproved ? 75 : 50}
                            color="bg-blue-500"
                            showExplanation={showExplanations}
                          />
                        </div>
                      </div>

                      <div className="text-xs text-gray-500">
                        Proposed: {new Date(decision.proposedAt).toLocaleDateString()}
                        {decision.decidedAt && ` • Decided: ${new Date(decision.decidedAt).toLocaleDateString()}`}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}

            {/* Pending Iterations Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-gray-900">Pending Approvals</h3>
                <Badge variant="secondary">{pendingIterations.length} pending</Badge>
              </div>

              {pendingIterations.length === 0 && decisions.length === 0 ? (
                <Card className="border-gray-200">
                  <CardContent className="p-6 text-center">
                    <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="font-semibold text-gray-900 mb-2">No Pending Decisions</h3>
                    <p className="text-gray-600">
                      There are no architecture decisions or pending approvals for this project yet.
                    </p>
                    <p className="text-sm text-gray-500 mt-2">
                      Decisions and approvals are created during the SDLC process when AI agents review artifacts.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                pendingIterations.map((iteration) => (
                  <Card key={iteration.id} className="border-2">
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <div className="flex items-center gap-2 mb-2">
                            <Badge className="bg-orange-100 text-orange-700">{iteration.phaseType}</Badge>
                            <Badge variant="secondary">Iteration {iteration.number}</Badge>
                          </div>
                          <h3 className="text-lg font-semibold text-gray-900">
                            {iteration.phaseType} Phase - Review #{iteration.number}
                          </h3>
                          <div className="flex items-center gap-2 mt-2 text-sm text-gray-500">
                            <Clock className="w-4 h-4" />
                            <span>{new Date(iteration.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </div>

                      {/* AI Reviews */}
                      <div className="mb-6">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="font-medium text-gray-900">AI Review Status</h4>
                        </div>
                        <div className="grid grid-cols-3 gap-3">
                          <AIConsensusCard
                            agent="Claude"
                            approved={iteration.claudeOutput ? true : null}
                            confidence={iteration.claudeOutput ? 85 : 0}
                            color="bg-orange-500"
                            explanation={iteration.claudeOutput}
                            showExplanation={showExplanations}
                          />
                          <AIConsensusCard
                            agent="ChatGPT"
                            approved={iteration.chatgptReview ? true : null}
                            confidence={iteration.chatgptReview ? 80 : 0}
                            color="bg-green-500"
                            explanation={iteration.chatgptReview}
                            showExplanation={showExplanations}
                          />
                          <AIConsensusCard
                            agent="Gemini"
                            approved={iteration.geminiChallenge ? false : null}
                            confidence={iteration.geminiChallenge ? 75 : 0}
                            color="bg-blue-500"
                            explanation={iteration.geminiChallenge}
                            showExplanation={showExplanations}
                          />
                        </div>
                      </div>

                      {/* Show/Hide Explanations */}
                      <Button
                        variant="ghost"
                        className="gap-2 text-blue-600 mb-6"
                        onClick={() => setShowExplanations(!showExplanations)}
                      >
                        {showExplanations ? (
                          <>
                            <ChevronUp className="w-4 h-4" />
                            Hide AI Reviews
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-4 h-4" />
                            Show AI Reviews
                          </>
                        )}
                      </Button>

                      {/* Actions */}
                      <div className="flex items-center justify-between pt-4 border-t">
                        <div className="flex items-center gap-3">
                          <div>
                            <div className="text-sm font-medium text-gray-900">Status: {iteration.consensusStatus}</div>
                            {iteration.humanApproved !== null && (
                              <div className="text-xs text-gray-500">
                                Human: {iteration.humanApproved ? 'Approved' : 'Rejected'}
                                {iteration.humanApprovedBy && ` by ${iteration.humanApprovedBy}`}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <Button variant="outline" className="gap-2">
                            <AlertTriangle className="w-4 h-4" />
                            Escalate
                          </Button>
                          <Button
                            variant="destructive"
                            className="gap-2"
                            onClick={() => handleReject(iteration.number)}
                            disabled={rejecting === String(iteration.number) || sdlcLoading}
                          >
                            {rejecting === String(iteration.number) ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <X className="w-4 h-4" />
                            )}
                            Reject
                          </Button>
                          <Button
                            className="gap-2 bg-green-600 hover:bg-green-700"
                            onClick={() => handleApprove(iteration.number)}
                            disabled={approving === String(iteration.number) || sdlcLoading}
                          >
                            {approving === String(iteration.number) ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Check className="w-4 h-4" />
                            )}
                            Approve
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>

            {/* All Iterations History */}
            {iterations.length > 0 && (
              <div className="space-y-4">
                <h3 className="font-semibold text-gray-900">All Iterations</h3>
                <div className="space-y-2">
                  {iterations.map((iteration) => (
                    <Card key={iteration.id} className="hover:bg-gray-50">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <Badge className={
                              iteration.consensusStatus === 'APPROVED' ? 'bg-green-100 text-green-700' :
                              iteration.consensusStatus === 'REJECTED' ? 'bg-red-100 text-red-700' :
                              iteration.consensusStatus === 'NEEDS_REVISION' ? 'bg-orange-100 text-orange-700' :
                              'bg-blue-100 text-blue-700'
                            }>
                              {iteration.consensusStatus}
                            </Badge>
                            <span className="font-medium text-gray-900">
                              {iteration.phaseType} - Iteration {iteration.number}
                            </span>
                          </div>
                          <div className="flex items-center gap-4 text-sm text-gray-500">
                            {iteration.humanApproved !== null && (
                              <span className={iteration.humanApproved ? 'text-green-600' : 'text-red-600'}>
                                Human: {iteration.humanApproved ? 'Approved' : 'Rejected'}
                              </span>
                            )}
                            <span>{new Date(iteration.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}

function DecisionsSkeleton() {
  return (
    <AppLayout
      title="Decision & Approval Hub"
      subtitle="Make explicit, auditable decisions"
      rightPanel={<div className="space-y-4"><Skeleton className="h-32" /><Skeleton className="h-48" /></div>}
    >
      <div className="space-y-6">
        <Skeleton className="h-8 w-32" />
        <div className="flex items-center justify-between">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-6 w-24" />
        </div>
        <Card className="border-2">
          <CardContent className="p-6">
            <Skeleton className="h-8 w-full mb-4" />
            <Skeleton className="h-24 w-full mb-4" />
            <Skeleton className="h-32 w-full" />
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}

export default function DecisionsPage() {
  return (
    <Suspense fallback={<DecisionsSkeleton />}>
      <DecisionsContent />
    </Suspense>
  );
}
