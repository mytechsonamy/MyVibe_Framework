/**
 * Multi-Level Consensus Types
 *
 * Four levels of consensus for comprehensive AI agreement:
 * - Level 1: Decision Consensus (architectural decisions, technology choices)
 * - Level 2: Change Consensus (file/changeset level reviews)
 * - Level 3: Artifact Consensus (document/phase level - existing)
 * - Level 4: Integration Consensus (cross-component validation)
 */

// =============================================================================
// ENUMS
// =============================================================================

export enum ConsensusLevel {
  DECISION = "DECISION",       // Level 1: Architectural/design decisions
  CHANGE = "CHANGE",           // Level 2: Code changes per file/changeset
  ARTIFACT = "ARTIFACT",       // Level 3: Full artifact review (existing)
  INTEGRATION = "INTEGRATION"  // Level 4: Cross-component validation
}

export enum DecisionCategory {
  TECHNOLOGY_CHOICE = "technology_choice",     // JWT vs Session, REST vs GraphQL
  ARCHITECTURE_PATTERN = "architecture_pattern", // Microservices vs Monolith
  DATA_MODEL = "data_model",                   // Schema decisions
  SECURITY_APPROACH = "security_approach",     // Auth strategy, encryption
  PERFORMANCE_TRADEOFF = "performance_tradeoff", // Caching, indexing decisions
  API_DESIGN = "api_design",                   // Endpoint structure, versioning
  ERROR_HANDLING = "error_handling",           // Error strategy, retry logic
  TESTING_STRATEGY = "testing_strategy"        // Test approach, coverage targets
}

export enum ChangeType {
  NEW_FILE = "new_file",
  MODIFIED = "modified",
  DELETED = "deleted",
  RENAMED = "renamed",
  REFACTORED = "refactored"
}

export enum IntegrationScope {
  API_CONTRACT = "api_contract",           // Frontend + Backend API alignment
  DATA_FLOW = "data_flow",                 // Database + Service layer
  SECURITY_BOUNDARY = "security_boundary", // Auth across components
  EVENT_FLOW = "event_flow",               // Event producers + consumers
  DEPENDENCY_CHAIN = "dependency_chain"    // Module dependencies
}

export enum ConsensusOutcome {
  APPROVED = "approved",
  REJECTED = "rejected",
  NEEDS_REVISION = "needs_revision",
  NEEDS_DISCUSSION = "needs_discussion",
  DEFERRED = "deferred",
  ESCALATED = "escalated"
}

// =============================================================================
// LEVEL 1: DECISION CONSENSUS
// =============================================================================

export interface DecisionProposal {
  id: string;
  projectId: string;
  category: DecisionCategory;
  title: string;
  description: string;

  // Decision options
  options: DecisionOption[];
  recommendedOption?: string; // Option ID

  // Context
  context: string;
  constraints?: string[];
  assumptions?: string[];

  // Metadata
  createdBy: "claude" | "user";
  createdAt: string;
  status: "pending" | "reviewing" | "decided" | "revisiting";
}

export interface DecisionOption {
  id: string;
  name: string;
  description: string;
  pros: string[];
  cons: string[];
  tradeoffs?: string[];
  implementationComplexity: "low" | "medium" | "high";
  estimatedImpact: "low" | "medium" | "high";
}

export interface DecisionReview {
  agentId: "claude" | "chatgpt" | "gemini";
  optionPreference?: string; // Option ID
  analysis: string;
  concerns: DecisionConcern[];
  approved: boolean;
  confidence: number; // 0-100
  timestamp: string;
}

export interface DecisionConcern {
  type: "security" | "scalability" | "maintainability" | "cost" | "complexity" | "compatibility";
  severity: "low" | "medium" | "high" | "critical";
  description: string;
  affectedOption?: string; // Option ID
  mitigation?: string;
}

export interface DecisionConsensusResult {
  decisionId: string;
  level: ConsensusLevel.DECISION;
  outcome: ConsensusOutcome;

  // Voting
  votes: {
    claude: DecisionReview;
    chatgpt: DecisionReview;
    gemini: DecisionReview;
  };

  // Final decision
  selectedOption?: string;
  rationale: string;

  // Disagreements
  disagreements: DecisionDisagreement[];
  resolvedThrough?: "consensus" | "negotiation" | "human_decision";

  // ADR (Architecture Decision Record)
  adr?: ArchitectureDecisionRecord;

  timestamp: string;
}

export interface DecisionDisagreement {
  id: string;
  topic: string;
  claudePosition?: string;
  chatgptPosition?: string;
  geminiPosition?: string;
  resolved: boolean;
  resolution?: string;
}

export interface ArchitectureDecisionRecord {
  id: string;
  title: string;
  status: "proposed" | "accepted" | "deprecated" | "superseded";
  context: string;
  decision: string;
  consequences: string[];
  alternatives: string[];
  relatedDecisions?: string[];
  createdAt: string;
}

// =============================================================================
// LEVEL 2: CHANGE CONSENSUS
// =============================================================================

export interface ChangeSet {
  id: string;
  projectId: string;
  taskId?: string;

  // Change metadata
  title: string;
  description: string;

  // Files in this changeset
  files: FileChange[];

  // Impact analysis
  impactedModules: string[];
  impactedTests: string[];
  riskLevel: "low" | "medium" | "high" | "critical";

  // Status
  status: "pending_review" | "reviewing" | "approved" | "rejected" | "merged";

  createdAt: string;
  updatedAt: string;
}

export interface FileChange {
  id: string;
  path: string;
  changeType: ChangeType;

  // Content (for review)
  oldContent?: string;
  newContent?: string;
  diff?: string;

  // Analysis
  linesAdded: number;
  linesRemoved: number;
  complexity?: number; // Cyclomatic complexity change

  // Per-file review status
  reviews: FileReview[];
  consensusStatus: ConsensusOutcome;
}

export interface FileReview {
  agentId: "claude" | "chatgpt" | "gemini";
  approved: boolean;

  // Line-level comments
  comments: LineComment[];

  // Summary
  summary: string;
  concerns: CodeConcern[];
  suggestions: CodeSuggestion[];

  // Metrics
  codeQualityScore?: number; // 0-100
  securityScore?: number;     // 0-100
  maintainabilityScore?: number; // 0-100

  timestamp: string;
}

export interface LineComment {
  line: number;
  endLine?: number;
  type: "issue" | "suggestion" | "question" | "praise";
  severity?: "info" | "warning" | "error";
  message: string;
  suggestedFix?: string;
}

export interface CodeConcern {
  type: "bug" | "security" | "performance" | "style" | "logic" | "naming" | "duplication";
  severity: "low" | "medium" | "high" | "critical";
  location: {
    file: string;
    startLine: number;
    endLine?: number;
  };
  description: string;
  suggestedFix?: string;
}

export interface CodeSuggestion {
  type: "refactor" | "optimization" | "simplification" | "best_practice" | "documentation";
  priority: "low" | "medium" | "high";
  location: {
    file: string;
    startLine: number;
    endLine?: number;
  };
  description: string;
  suggestedCode?: string;
}

export interface ChangeConsensusResult {
  changeSetId: string;
  level: ConsensusLevel.CHANGE;
  outcome: ConsensusOutcome;

  // Per-file results
  fileResults: {
    fileId: string;
    path: string;
    outcome: ConsensusOutcome;
    blockers: CodeConcern[];
    suggestions: CodeSuggestion[];
  }[];

  // Aggregate scores
  aggregateScores: {
    codeQuality: number;
    security: number;
    maintainability: number;
    testCoverage?: number;
  };

  // Blocking issues
  blockingIssues: CodeConcern[];
  mustFix: CodeConcern[];
  shouldFix: CodeConcern[];

  // Auto-fixable
  autoFixable: {
    concern: CodeConcern;
    fix: string;
  }[];

  timestamp: string;
}

// =============================================================================
// LEVEL 3: ARTIFACT CONSENSUS (Enhanced from existing)
// =============================================================================

export interface ArtifactConsensusRequest {
  projectId: string;
  artifactId: string;
  artifactType: ArtifactType;
  content: string;
  version: number;

  // Context from previous levels
  relatedDecisions?: string[]; // Decision IDs
  relatedChanges?: string[];   // ChangeSet IDs

  // Review parameters
  reviewFocus?: string[];
  previousFeedback?: string;
}

export type ArtifactType =
  | "requirements"
  | "user_stories"
  | "wireframes"
  | "architecture"
  | "api_contracts"
  | "data_model"
  | "epic_breakdown"
  | "task_list"
  | "code"
  | "test_plan"
  | "documentation";

export interface ArtifactConsensusResult {
  artifactId: string;
  level: ConsensusLevel.ARTIFACT;
  outcome: ConsensusOutcome;

  // Individual reviews
  reviews: {
    claude: ArtifactReview;
    chatgpt: ArtifactReview;
    gemini: ArtifactReview;
  };

  // Consolidated feedback
  consolidatedFeedback: ConsolidatedFeedback;

  // Negotiation (if needed)
  negotiation?: NegotiationRecord;

  // Ready for next level
  readyForIntegrationReview: boolean;

  timestamp: string;
}

export interface ArtifactReview {
  agentId: "claude" | "chatgpt" | "gemini";
  approved: boolean;

  // Structured feedback
  completeness: number;     // 0-100
  consistency: number;      // 0-100
  clarity: number;          // 0-100
  feasibility: number;      // 0-100

  // Issues found
  issues: ArtifactIssue[];
  suggestions: ArtifactSuggestion[];

  // Summary
  summary: string;

  timestamp: string;
}

export interface ArtifactIssue {
  id: string;
  type: "missing" | "incomplete" | "unclear" | "inconsistent" | "infeasible" | "security" | "performance";
  severity: "low" | "medium" | "high" | "critical";
  section?: string;
  description: string;
  suggestedResolution?: string;
}

export interface ArtifactSuggestion {
  id: string;
  type: "enhancement" | "clarification" | "alternative" | "best_practice";
  priority: "low" | "medium" | "high";
  section?: string;
  description: string;
  rationale?: string;
}

export interface ConsolidatedFeedback {
  overallScore: number; // 0-100

  // Categorized issues
  criticalIssues: ArtifactIssue[];
  majorIssues: ArtifactIssue[];
  minorIssues: ArtifactIssue[];

  // Agreed points
  agreedStrengths: string[];
  agreedWeaknesses: string[];

  // Divergent opinions
  divergentPoints: DivergentPoint[];

  // Action items
  requiredChanges: string[];
  recommendedChanges: string[];
  optionalEnhancements: string[];
}

export interface DivergentPoint {
  topic: string;
  positions: {
    claude?: string;
    chatgpt?: string;
    gemini?: string;
  };
  resolution?: string;
  resolvedBy?: "consensus" | "negotiation" | "human";
}

export interface NegotiationRecord {
  rounds: NegotiationRound[];
  totalRounds: number;
  outcome: "consensus_reached" | "escalated" | "timeout";
  finalResolutions: {
    topic: string;
    resolution: string;
    agreedBy: ("claude" | "chatgpt" | "gemini")[];
  }[];
}

export interface NegotiationRound {
  roundNumber: number;
  topic: string;

  positions: {
    claude?: NegotiationPosition;
    chatgpt?: NegotiationPosition;
    gemini?: NegotiationPosition;
  };

  outcome: "resolved" | "progressed" | "deadlock";
  resolution?: string;
}

export interface NegotiationPosition {
  stance: "maintain" | "compromise" | "concede";
  argument: string;
  proposedCompromise?: string;
}

// =============================================================================
// LEVEL 4: INTEGRATION CONSENSUS
// =============================================================================

export interface IntegrationReviewRequest {
  projectId: string;
  scope: IntegrationScope;

  // Components being integrated
  components: IntegrationComponent[];

  // Contracts/interfaces between them
  contracts: IntegrationContract[];

  // Related artifacts
  relatedArtifacts: string[]; // Artifact IDs
}

export interface IntegrationComponent {
  id: string;
  name: string;
  type: "frontend" | "backend" | "database" | "api" | "service" | "external";

  // What this component provides
  provides: string[];

  // What this component requires
  requires: string[];

  // Code references
  entryPoints: string[]; // File paths
}

export interface IntegrationContract {
  id: string;
  name: string;
  type: "api" | "event" | "data" | "dependency";

  // Provider and consumer
  provider: string; // Component ID
  consumer: string; // Component ID

  // Contract definition
  definition: string; // OpenAPI spec, event schema, etc.

  // Validation status
  validated: boolean;
  validationErrors?: string[];
}

export interface IntegrationConsensusResult {
  requestId: string;
  level: ConsensusLevel.INTEGRATION;
  outcome: ConsensusOutcome;
  scope: IntegrationScope;

  // Component compatibility
  componentResults: {
    componentId: string;
    compatible: boolean;
    issues: IntegrationIssue[];
  }[];

  // Contract validation
  contractResults: {
    contractId: string;
    valid: boolean;
    mismatches: ContractMismatch[];
  }[];

  // Cross-cutting concerns
  crossCuttingIssues: CrossCuttingIssue[];

  // Data flow validation
  dataFlowAnalysis?: DataFlowAnalysis;

  // Security boundary check
  securityAnalysis?: SecurityBoundaryAnalysis;

  // Recommendations
  recommendations: IntegrationRecommendation[];

  timestamp: string;
}

export interface IntegrationIssue {
  id: string;
  type: "compatibility" | "version_mismatch" | "missing_dependency" | "circular_dependency" | "breaking_change";
  severity: "low" | "medium" | "high" | "critical";
  components: string[]; // Affected component IDs
  description: string;
  suggestedFix?: string;
}

export interface ContractMismatch {
  type: "type_mismatch" | "missing_field" | "extra_field" | "constraint_violation" | "version_incompatible";
  location: string;
  expected: string;
  actual: string;
  breaking: boolean;
}

export interface CrossCuttingIssue {
  type: "security" | "performance" | "consistency" | "error_handling" | "logging" | "monitoring";
  severity: "low" | "medium" | "high" | "critical";
  affectedComponents: string[];
  description: string;
  recommendation: string;
}

export interface DataFlowAnalysis {
  valid: boolean;
  flows: {
    name: string;
    path: string[];
    dataTypes: string[];
    transformations: string[];
    valid: boolean;
    issues?: string[];
  }[];
}

export interface SecurityBoundaryAnalysis {
  valid: boolean;
  boundaries: {
    name: string;
    components: string[];
    authRequired: boolean;
    authImplemented: boolean;
    encryptionRequired: boolean;
    encryptionImplemented: boolean;
    issues?: string[];
  }[];
}

export interface IntegrationRecommendation {
  priority: "low" | "medium" | "high" | "critical";
  category: "architecture" | "security" | "performance" | "maintainability";
  description: string;
  affectedComponents: string[];
  suggestedAction: string;
  effort: "low" | "medium" | "high";
}

// =============================================================================
// UNIFIED CONSENSUS TRACKING
// =============================================================================

export interface ConsensusSession {
  id: string;
  projectId: string;

  // Scope
  level: ConsensusLevel;
  targetId: string; // Decision ID, ChangeSet ID, Artifact ID, or Integration Request ID

  // Timeline
  startedAt: string;
  completedAt?: string;

  // Progress
  status: "in_progress" | "completed" | "failed" | "escalated";
  currentRound: number;
  maxRounds: number;

  // Participants
  participants: {
    claude: ParticipantStatus;
    chatgpt: ParticipantStatus;
    gemini: ParticipantStatus;
  };

  // Results
  outcome?: ConsensusOutcome;
  result?: DecisionConsensusResult | ChangeConsensusResult | ArtifactConsensusResult | IntegrationConsensusResult;

  // Audit trail
  events: ConsensusEvent[];
}

export interface ParticipantStatus {
  hasReviewed: boolean;
  reviewedAt?: string;
  approved?: boolean;
  tokensUsed?: number;
}

export interface ConsensusEvent {
  timestamp: string;
  type: "started" | "review_submitted" | "negotiation_round" | "consensus_reached" | "escalated" | "completed";
  agent?: "claude" | "chatgpt" | "gemini" | "human";
  details: string;
  data?: Record<string, unknown>;
}

// =============================================================================
// CONSENSUS CONFIGURATION
// =============================================================================

export interface ConsensusConfig {
  // Level-specific settings
  decision: {
    requireUnanimity: boolean;
    maxNegotiationRounds: number;
    autoEscalateOnDeadlock: boolean;
    generateADR: boolean;
  };

  change: {
    requireAllFilesApproved: boolean;
    blockOnCriticalIssues: boolean;
    autoFixEnabled: boolean;
    minCodeQualityScore: number;
  };

  artifact: {
    requireUnanimity: boolean;
    maxIterations: number;
    minOverallScore: number;
    blockOnCriticalIssues: boolean;
  };

  integration: {
    requireContractValidation: boolean;
    requireSecurityAnalysis: boolean;
    blockOnBreakingChanges: boolean;
  };

  // Global settings
  global: {
    humanEscalationThreshold: number; // Number of failed rounds before escalation
    tokenBudgetPerReview: number;
    parallelReviews: boolean;
    cacheReviews: boolean;
    cacheTTLMinutes: number;
  };
}

export const DEFAULT_CONSENSUS_CONFIG: ConsensusConfig = {
  decision: {
    requireUnanimity: false, // 2/3 majority sufficient
    maxNegotiationRounds: 3,
    autoEscalateOnDeadlock: true,
    generateADR: true
  },
  change: {
    requireAllFilesApproved: true,
    blockOnCriticalIssues: true,
    autoFixEnabled: true,
    minCodeQualityScore: 70
  },
  artifact: {
    requireUnanimity: false,
    maxIterations: 5,
    minOverallScore: 75,
    blockOnCriticalIssues: true
  },
  integration: {
    requireContractValidation: true,
    requireSecurityAnalysis: true,
    blockOnBreakingChanges: true
  },
  global: {
    humanEscalationThreshold: 3,
    tokenBudgetPerReview: 4000,
    parallelReviews: true,
    cacheReviews: true,
    cacheTTLMinutes: 30
  }
};
