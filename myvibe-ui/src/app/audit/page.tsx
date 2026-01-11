'use client';

import { AppLayout } from '@/components/layout';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  CheckCircle2,
  XCircle,
  AlertCircle,
  FileText,
  GitBranch,
  Palette,
  Code,
  Bot,
  User,
  Download,
  Filter,
  Calendar,
  ExternalLink,
} from 'lucide-react';

const auditEvents = [
  {
    id: '1',
    timestamp: '2026-01-10 14:32:15',
    actor: 'HUMAN',
    actorName: 'John Doe',
    action: 'Approved',
    description: 'Approved architecture decision: Microservices Architecture',
    type: 'decision',
    status: 'success',
  },
  {
    id: '2',
    timestamp: '2026-01-10 14:15:00',
    actor: 'CLAUDE',
    actorName: 'Claude',
    action: 'Analyzed',
    description: 'Completed analysis of architecture options with 92% confidence',
    type: 'analysis',
    status: 'info',
  },
  {
    id: '3',
    timestamp: '2026-01-10 13:45:22',
    actor: 'CHATGPT',
    actorName: 'ChatGPT',
    action: 'Reviewed',
    description: 'Code review completed for PR-2847 with approval recommendation',
    type: 'code',
    status: 'success',
  },
  {
    id: '4',
    timestamp: '2026-01-10 12:30:00',
    actor: 'GEMINI',
    actorName: 'Gemini',
    action: 'Challenged',
    description: 'Raised concerns about database migration timeline',
    type: 'decision',
    status: 'warning',
  },
  {
    id: '5',
    timestamp: '2026-01-10 11:20:45',
    actor: 'HUMAN',
    actorName: 'Sarah Chen',
    action: 'Created',
    description: 'Created new requirement: Real-time Collaboration Features',
    type: 'requirement',
    status: 'info',
  },
  {
    id: '6',
    timestamp: '2026-01-10 10:15:30',
    actor: 'SYSTEM',
    actorName: 'System',
    action: 'Updated',
    description: 'Project phase transitioned from Requirements to Design',
    type: 'system',
    status: 'info',
  },
  {
    id: '7',
    timestamp: '2026-01-09 16:45:00',
    actor: 'HUMAN',
    actorName: 'John Doe',
    action: 'Rejected',
    description: 'Rejected design iteration v1 with feedback for improvements',
    type: 'design',
    status: 'error',
  },
];

const getActorIcon = (actor: string) => {
  switch (actor) {
    case 'HUMAN':
      return <User className="w-4 h-4" />;
    case 'CLAUDE':
    case 'CHATGPT':
    case 'GEMINI':
      return <Bot className="w-4 h-4" />;
    default:
      return <AlertCircle className="w-4 h-4" />;
  }
};

const getActorColor = (actor: string) => {
  switch (actor) {
    case 'HUMAN':
      return 'bg-blue-100 text-blue-700';
    case 'CLAUDE':
      return 'bg-orange-100 text-orange-700';
    case 'CHATGPT':
      return 'bg-green-100 text-green-700';
    case 'GEMINI':
      return 'bg-purple-100 text-purple-700';
    default:
      return 'bg-gray-100 text-gray-700';
  }
};

const getTypeIcon = (type: string) => {
  switch (type) {
    case 'decision':
      return <CheckCircle2 className="w-4 h-4 text-green-500" />;
    case 'code':
      return <Code className="w-4 h-4 text-blue-500" />;
    case 'design':
      return <Palette className="w-4 h-4 text-purple-500" />;
    case 'requirement':
      return <FileText className="w-4 h-4 text-orange-500" />;
    case 'analysis':
      return <GitBranch className="w-4 h-4 text-cyan-500" />;
    default:
      return <AlertCircle className="w-4 h-4 text-gray-500" />;
  }
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'success':
      return 'border-l-green-500';
    case 'warning':
      return 'border-l-orange-500';
    case 'error':
      return 'border-l-red-500';
    default:
      return 'border-l-blue-500';
  }
};

function RightPanel() {
  return (
    <div className="space-y-6">
      {/* Selected Event Details */}
      <div>
        <h3 className="font-semibold text-gray-900 mb-3">Event Details</h3>
        <Card>
          <CardContent className="p-4 space-y-3">
            <div>
              <div className="text-xs text-gray-500">Event ID</div>
              <div className="text-sm font-mono text-gray-900">EVT-2847-001</div>
            </div>
            <div>
              <div className="text-xs text-gray-500">Timestamp</div>
              <div className="text-sm text-gray-900">2026-01-10 14:32:15 UTC</div>
            </div>
            <div>
              <div className="text-xs text-gray-500">Duration</div>
              <div className="text-sm text-gray-900">2.3 seconds</div>
            </div>
            <div>
              <div className="text-xs text-gray-500">Related Artifact</div>
              <Button variant="link" className="p-0 h-auto text-blue-600 text-sm">
                ADR-001: Microservices Architecture
                <ExternalLink className="w-3 h-3 ml-1" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Related Artifacts */}
      <div>
        <h3 className="font-semibold text-gray-900 mb-3">Related Artifacts</h3>
        <div className="space-y-2">
          <Card className="hover:bg-gray-50 cursor-pointer">
            <CardContent className="p-3 flex items-center gap-3">
              <FileText className="w-4 h-4 text-gray-400" />
              <div className="flex-1">
                <div className="text-sm font-medium text-gray-900">Architecture Decision</div>
                <div className="text-xs text-gray-500">v2.0 • Updated 2 hours ago</div>
              </div>
            </CardContent>
          </Card>
          <Card className="hover:bg-gray-50 cursor-pointer">
            <CardContent className="p-3 flex items-center gap-3">
              <Code className="w-4 h-4 text-gray-400" />
              <div className="flex-1">
                <div className="text-sm font-medium text-gray-900">Code Review CR-2847</div>
                <div className="text-xs text-gray-500">Approved • 3 hours ago</div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Export Options */}
      <div>
        <h3 className="font-semibold text-gray-900 mb-3">Export Options</h3>
        <div className="space-y-2">
          <Button variant="outline" className="w-full justify-start gap-2">
            <Download className="w-4 h-4" />
            Export as CSV
          </Button>
          <Button variant="outline" className="w-full justify-start gap-2">
            <Download className="w-4 h-4" />
            Export as JSON
          </Button>
          <Button variant="outline" className="w-full justify-start gap-2">
            <Download className="w-4 h-4" />
            Generate PDF Report
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function AuditPage() {
  return (
    <AppLayout
      title="Audit & History"
      subtitle="Explain what happened and why"
      rightPanel={<RightPanel />}
    >
      <div className="space-y-6">
        {/* Filters */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-gray-500" />
                <span className="text-sm font-medium text-gray-700">Filters:</span>
              </div>
              <Select defaultValue="all-phases">
                <SelectTrigger className="w-36">
                  <SelectValue placeholder="Phase" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all-phases">All Phases</SelectItem>
                  <SelectItem value="requirements">Requirements</SelectItem>
                  <SelectItem value="design">Design</SelectItem>
                  <SelectItem value="architecture">Architecture</SelectItem>
                  <SelectItem value="development">Development</SelectItem>
                </SelectContent>
              </Select>
              <Select defaultValue="all-actors">
                <SelectTrigger className="w-36">
                  <SelectValue placeholder="Actor" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all-actors">All Actors</SelectItem>
                  <SelectItem value="human">Human</SelectItem>
                  <SelectItem value="ai">AI Agents</SelectItem>
                  <SelectItem value="system">System</SelectItem>
                </SelectContent>
              </Select>
              <Select defaultValue="all-types">
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="Artifact Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all-types">All Types</SelectItem>
                  <SelectItem value="decision">Decisions</SelectItem>
                  <SelectItem value="code">Code Changes</SelectItem>
                  <SelectItem value="design">Design</SelectItem>
                  <SelectItem value="requirement">Requirements</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" className="gap-2">
                <Calendar className="w-4 h-4" />
                Date Range
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Timeline */}
        <div className="space-y-3">
          {auditEvents.map((event, index) => (
            <Card
              key={event.id}
              className={`border-l-4 ${getStatusColor(event.status)} hover:shadow-md transition-shadow cursor-pointer`}
            >
              <CardContent className="p-4">
                <div className="flex items-start gap-4">
                  {/* Type Icon */}
                  <div className="mt-1">{getTypeIcon(event.type)}</div>

                  {/* Content */}
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-gray-900">{event.action}</span>
                      <Badge variant="outline" className={`text-xs ${getActorColor(event.actor)}`}>
                        {getActorIcon(event.actor)}
                        <span className="ml-1">{event.actorName}</span>
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-600">{event.description}</p>
                  </div>

                  {/* Timestamp */}
                  <div className="text-xs text-gray-400 whitespace-nowrap">
                    {event.timestamp}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Load More */}
        <div className="text-center">
          <Button variant="outline">Load More Events</Button>
        </div>
      </div>
    </AppLayout>
  );
}
