/**
 * Zod schemas for Multi-Level Consensus tools
 */

import { z } from 'zod';

// =============================================================================
// COMMON SCHEMAS
// =============================================================================

export const ConsensusLevelSchema = z.enum([
  'DECISION',
  'CHANGE',
  'ARTIFACT',
  'INTEGRATION'
]);

export const ConsensusOutcomeSchema = z.enum([
  'approved',
  'rejected',
  'needs_revision',
  'needs_discussion',
  'deferred',
  'escalated'
]);

export const SeveritySchema = z.enum(['low', 'medium', 'high', 'critical']);
export const PrioritySchema = z.enum(['low', 'medium', 'high']);

// =============================================================================
// LEVEL 1: DECISION CONSENSUS SCHEMAS
// =============================================================================

export const DecisionCategorySchema = z.enum([
  'technology_choice',
  'architecture_pattern',
  'data_model',
  'security_approach',
  'performance_tradeoff',
  'api_design',
  'error_handling',
  'testing_strategy'
]);

export const DecisionOptionSchema = z.object({
  id: z.string().describe('Unique identifier for this option'),
  name: z.string().describe('Short name for the option (e.g., "JWT Auth")'),
  description: z.string().describe('Detailed description of the option'),
  pros: z.array(z.string()).describe('List of advantages'),
  cons: z.array(z.string()).describe('List of disadvantages'),
  tradeoffs: z.array(z.string()).optional().describe('Key tradeoffs to consider'),
  implementationComplexity: z.enum(['low', 'medium', 'high']).describe('How complex to implement'),
  estimatedImpact: z.enum(['low', 'medium', 'high']).describe('Impact on the project')
});

export const DecisionProposalSchema = z.object({
  projectId: z.string().uuid().describe('Project UUID'),
  category: DecisionCategorySchema.describe('Category of the decision'),
  title: z.string().min(5).describe('Short title for the decision (e.g., "Authentication Strategy")'),
  description: z.string().describe('Detailed description of what needs to be decided'),
  options: z.array(DecisionOptionSchema).min(2).max(5).describe('2-5 options to choose from'),
  recommendedOption: z.string().optional().describe('ID of the recommended option (if any)'),
  context: z.string().describe('Background context for the decision'),
  constraints: z.array(z.string()).optional().describe('Technical or business constraints'),
  assumptions: z.array(z.string()).optional().describe('Assumptions being made')
});

export const RunDecisionConsensusSchema = z.object({
  proposal: DecisionProposalSchema.describe('The decision proposal to evaluate'),
  projectContext: z.string().optional().describe('Additional project context'),
  projectName: z.string().optional().describe('Project name for logging'),
  phase: z.string().optional().describe('Current SDLC phase')
});

// =============================================================================
// LEVEL 2: CHANGE CONSENSUS SCHEMAS
// =============================================================================

export const ChangeTypeSchema = z.enum([
  'new_file',
  'modified',
  'deleted',
  'renamed',
  'refactored'
]);

export const FileChangeSchema = z.object({
  id: z.string().describe('Unique identifier for this file change'),
  path: z.string().describe('File path relative to project root'),
  changeType: ChangeTypeSchema.describe('Type of change'),
  oldContent: z.string().optional().describe('Previous file content'),
  newContent: z.string().optional().describe('New file content'),
  diff: z.string().optional().describe('Unified diff of changes'),
  linesAdded: z.number().default(0).describe('Number of lines added'),
  linesRemoved: z.number().default(0).describe('Number of lines removed')
});

export const ChangeSetSchema = z.object({
  projectId: z.string().uuid().describe('Project UUID'),
  taskId: z.string().optional().describe('Related task ID'),
  title: z.string().describe('Title describing the changeset'),
  description: z.string().describe('Detailed description of changes'),
  files: z.array(FileChangeSchema).min(1).describe('Files included in this changeset'),
  impactedModules: z.array(z.string()).optional().describe('Modules affected by changes'),
  impactedTests: z.array(z.string()).optional().describe('Test files that should be run'),
  riskLevel: z.enum(['low', 'medium', 'high', 'critical']).optional().describe('Overall risk level')
});

export const RunChangeConsensusSchema = z.object({
  changeSet: ChangeSetSchema.describe('The changeset to review'),
  projectContext: z.string().optional().describe('Additional project context'),
  projectName: z.string().optional().describe('Project name for logging'),
  phase: z.string().optional().describe('Current SDLC phase')
});

// =============================================================================
// LEVEL 3: ARTIFACT CONSENSUS SCHEMAS
// =============================================================================

export const ArtifactTypeSchema = z.enum([
  'requirements',
  'user_stories',
  'wireframes',
  'architecture',
  'api_contracts',
  'data_model',
  'epic_breakdown',
  'task_list',
  'code',
  'test_plan',
  'documentation'
]);

export const ArtifactConsensusRequestSchema = z.object({
  projectId: z.string().uuid().describe('Project UUID'),
  artifactId: z.string().describe('Artifact identifier'),
  artifactType: ArtifactTypeSchema.describe('Type of artifact being reviewed'),
  content: z.string().describe('The artifact content to review'),
  version: z.number().default(1).describe('Artifact version number'),
  relatedDecisions: z.array(z.string()).optional().describe('IDs of related decisions'),
  relatedChanges: z.array(z.string()).optional().describe('IDs of related changesets'),
  reviewFocus: z.array(z.string()).optional().describe('Specific areas to focus review on'),
  previousFeedback: z.string().optional().describe('Previous feedback to consider')
});

export const RunArtifactConsensusSchema = z.object({
  request: ArtifactConsensusRequestSchema.describe('The artifact consensus request'),
  projectName: z.string().optional().describe('Project name for logging'),
  phase: z.string().optional().describe('Current SDLC phase')
});

// =============================================================================
// LEVEL 4: INTEGRATION CONSENSUS SCHEMAS
// =============================================================================

export const IntegrationScopeSchema = z.enum([
  'api_contract',
  'data_flow',
  'security_boundary',
  'event_flow',
  'dependency_chain'
]);

export const ComponentTypeSchema = z.enum([
  'frontend',
  'backend',
  'database',
  'api',
  'service',
  'external'
]);

export const IntegrationComponentSchema = z.object({
  id: z.string().describe('Component identifier'),
  name: z.string().describe('Component name'),
  type: ComponentTypeSchema.describe('Type of component'),
  provides: z.array(z.string()).describe('What this component provides'),
  requires: z.array(z.string()).describe('What this component requires'),
  entryPoints: z.array(z.string()).optional().describe('Main entry point files')
});

export const ContractTypeSchema = z.enum(['api', 'event', 'data', 'dependency']);

export const IntegrationContractSchema = z.object({
  id: z.string().describe('Contract identifier'),
  name: z.string().describe('Contract name'),
  type: ContractTypeSchema.describe('Type of contract'),
  provider: z.string().describe('Component ID that provides'),
  consumer: z.string().describe('Component ID that consumes'),
  definition: z.string().describe('Contract definition (OpenAPI, event schema, etc.)')
});

export const IntegrationReviewRequestSchema = z.object({
  projectId: z.string().uuid().describe('Project UUID'),
  scope: IntegrationScopeSchema.describe('Scope of integration review'),
  components: z.array(IntegrationComponentSchema).min(2).describe('Components being integrated'),
  contracts: z.array(IntegrationContractSchema).describe('Contracts between components'),
  relatedArtifacts: z.array(z.string()).optional().describe('Related artifact IDs')
});

export const RunIntegrationConsensusSchema = z.object({
  request: IntegrationReviewRequestSchema.describe('The integration review request'),
  projectName: z.string().optional().describe('Project name for logging'),
  phase: z.string().optional().describe('Current SDLC phase')
});

// =============================================================================
// CONSENSUS SESSION SCHEMAS
// =============================================================================

export const GetConsensusSessionSchema = z.object({
  sessionId: z.string().describe('Consensus session ID')
});

export const ListConsensusSessionsSchema = z.object({
  projectId: z.string().uuid().optional().describe('Filter by project ID'),
  level: ConsensusLevelSchema.optional().describe('Filter by consensus level'),
  status: z.enum(['in_progress', 'completed', 'failed', 'escalated']).optional().describe('Filter by status')
});

// =============================================================================
// CONFIGURATION SCHEMA
// =============================================================================

export const ConsensusConfigSchema = z.object({
  decision: z.object({
    requireUnanimity: z.boolean().default(false),
    maxNegotiationRounds: z.number().min(1).max(10).default(3),
    autoEscalateOnDeadlock: z.boolean().default(true),
    generateADR: z.boolean().default(true)
  }).optional(),

  change: z.object({
    requireAllFilesApproved: z.boolean().default(true),
    blockOnCriticalIssues: z.boolean().default(true),
    autoFixEnabled: z.boolean().default(true),
    minCodeQualityScore: z.number().min(0).max(100).default(70)
  }).optional(),

  artifact: z.object({
    requireUnanimity: z.boolean().default(false),
    maxIterations: z.number().min(1).max(10).default(5),
    minOverallScore: z.number().min(0).max(100).default(75),
    blockOnCriticalIssues: z.boolean().default(true)
  }).optional(),

  integration: z.object({
    requireContractValidation: z.boolean().default(true),
    requireSecurityAnalysis: z.boolean().default(true),
    blockOnBreakingChanges: z.boolean().default(true)
  }).optional()
});

export const UpdateConsensusConfigSchema = z.object({
  projectId: z.string().uuid().describe('Project UUID'),
  config: ConsensusConfigSchema.describe('Configuration overrides')
});
