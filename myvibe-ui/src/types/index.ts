// Project Types
export type ProjectType = 'GREENFIELD' | 'BROWNFIELD';

export type ProjectPhase =
  | 'REQUIREMENTS'
  | 'DESIGN'
  | 'ARCHITECTURE'
  | 'DEVELOPMENT'
  | 'TESTING'
  | 'DEPLOYMENT';

export interface Project {
  id: string;
  name: string;
  description?: string;
  type: ProjectType;
  phase: ProjectPhase;
  iteration: number;
  createdAt: string;
  updatedAt: string;
}

// Navigation Types
export interface NavItem {
  id: string;
  label: string;
  icon: string;
  href: string;
  badge?: number;
}

// Decision Types
export type DecisionStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ESCALATED';

export interface AIConsensus {
  claude: { approved: boolean; confidence: number };
  chatgpt: { approved: boolean; confidence: number };
  gemini: { approved: boolean; confidence: number };
}

export interface Decision {
  id: string;
  title: string;
  description: string;
  type: 'ARCHITECTURE' | 'DESIGN' | 'CODE' | 'REQUIREMENT';
  status: DecisionStatus;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  consensus: AIConsensus;
  createdBy: string;
  createdAt: string;
}

// Requirement Types
export interface Requirement {
  id: string;
  title: string;
  description: string;
  status: 'DRAFT' | 'APPROVED' | 'REJECTED';
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  category: string;
  linkedDecisions: number;
}

// Integration Types
export interface Integration {
  id: string;
  name: string;
  type: 'CLAUDE' | 'OPENAI' | 'GEMINI' | 'GIT' | 'FIGMA';
  status: 'CONNECTED' | 'NOT_CONNECTED' | 'ERROR';
  required: boolean;
}

// Code Change Types
export interface FileChange {
  path: string;
  additions: number;
  deletions: number;
  type: 'ADDED' | 'MODIFIED' | 'DELETED';
}

export interface CodeReview {
  id: string;
  title: string;
  files: FileChange[];
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  testImpact: string[];
  aiExplanation: string;
  sideEffects: string[];
}

// Audit Types
export interface AuditEvent {
  id: string;
  timestamp: string;
  actor: 'HUMAN' | 'CLAUDE' | 'CHATGPT' | 'GEMINI' | 'SYSTEM';
  actorName: string;
  action: string;
  description: string;
  artifactType?: string;
  artifactId?: string;
}

// Human Decision Model (from UX spec)
export interface HumanDecisionOption {
  id: string;
  label: string;
  description?: string;
  risk?: 'LOW' | 'MEDIUM' | 'HIGH';
  cost?: string;
  effort?: string;
}

export interface HumanDecisionState {
  state: 'AWAITING_HUMAN_DECISION';
  decisionId: string;
  title: string;
  summary: string;
  options: HumanDecisionOption[];
}
