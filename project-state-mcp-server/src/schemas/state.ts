import { z } from "zod";

// ============================================================================
// ENUMS AS ZOD
// ============================================================================

export const ProjectTypeSchema = z.enum([
  "GREENFIELD",
  "BROWNFIELD"
]);

export const PhaseTypeSchema = z.enum([
  "REQUIREMENTS",
  "DESIGN",
  "ARCHITECTURE",
  "PLANNING",
  "DEVELOPMENT",
  "TESTING",
  "DEPLOYMENT"
]);

export const ArtifactTypeSchema = z.enum([
  "REQUIREMENTS",
  "USER_STORIES",
  "DESIGN_BRIEF",
  "FIGMA_DRAFT",
  "UI_BASELINE",
  "DESIGN_REVIEW",
  "DESIGN_APPROVAL",
  "DESIGN_DRIFT_REPORT",
  "WIREFRAMES",
  "MOCKUPS",
  "DESIGN_TOKENS",
  "COMPONENT_MAP",
  "FIGMA_URL",
  "ARCHITECTURE",
  "API_CONTRACTS",
  "DATA_MODEL",
  "EPIC_BREAKDOWN",
  "TASK_LIST",
  "CODE",
  "TEST_PLAN",
  "TEST_SCENARIOS",
  "ACCEPTANCE_CRITERIA",
  "DOCUMENTATION"
]);

export const AgentTypeSchema = z.enum([
  "BACKEND_DOTNET",
  "BACKEND_NODE",
  "BACKEND_PYTHON",
  "FRONTEND_REACT",
  "FRONTEND_MOBILE",
  "DATABASE",
  "DEVOPS",
  "QA_UNIT",
  "QA_INTEGRATION",
  "QA_E2E",
  "QA_PERFORMANCE",
  "SECURITY"
]);

export const TaskStatusSchema = z.enum([
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
  "FAILED",
  "BLOCKED"
]);

export const ConsensusStatusSchema = z.enum([
  "PENDING",
  "APPROVED",
  "REJECTED",
  "NEEDS_REVISION"
]);

export const QualityGateLevelSchema = z.enum([
  "L1_TASK_COMPLETION",
  "L2_UNIT_TESTING",
  "L3_INTEGRATION_TESTING",
  "L4_E2E_TESTING",
  "L5_PERFORMANCE_TESTING",
  "L6_SECURITY_SCAN",
  "L7_REGRESSION_TESTING"
]);

export const SprintStatusSchema = z.enum([
  "PLANNED",
  "ACTIVE",
  "COMPLETED",
  "CANCELLED"
]);

// ============================================================================
// PROJECT SCHEMAS
// ============================================================================

export const CreateProjectSchema = z.object({
  name: z.string().min(1).max(200).describe("Project name"),
  description: z.string().optional().describe("Project description"),
  techStack: z.array(z.string()).optional().describe("Technology stack (e.g., ['dotnet', 'react', 'postgresql'])"),
  maxIterationsPerPhase: z.number().int().min(1).max(20).default(10).describe("Max iterations per phase before human escalation (can be updated in DB)"),
  // Project type - greenfield (new project) or brownfield (existing codebase)
  type: ProjectTypeSchema.optional().default("GREENFIELD").describe("Project type: GREENFIELD for new projects, BROWNFIELD for existing codebases"),
  // Brownfield-specific fields (required when type = BROWNFIELD)
  existingRepoPath: z.string().optional().describe("Path to existing repository (required for BROWNFIELD projects)"),
  // Owner user ID (optional - for multi-tenant projects)
  ownerId: z.string().uuid().optional().describe("Owner user UUID (for multi-tenant support)"),
  // Configurable phase selection
  enabledPhases: z.array(z.string()).optional().describe("Phases to include (default: all 7). E.g., ['REQUIREMENTS', 'ARCHITECTURE']")
}).strict();

// Schema for linking brownfield analysis to a project
export const LinkBrownfieldAnalysisSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  repoIndexId: z.string().optional().describe("Repo indexer analysis ID"),
  fingerprintId: z.string().optional().describe("Repo fingerprint analysis ID"),
  sessionId: z.string().optional().describe("Session persistence ID"),
  contextPlanId: z.string().optional().describe("Context orchestrator plan ID"),
  analyzedTechStack: z.array(z.string()).optional().describe("Technologies detected during analysis"),
  analyzedSymbolCount: z.number().int().optional().describe("Number of symbols indexed"),
  analyzedFileCount: z.number().int().optional().describe("Number of files analyzed"),
  hotspotCount: z.number().int().optional().describe("Number of hotspots detected")
}).strict();

// Schema for getting brownfield projects
export const GetBrownfieldProjectsSchema = z.object({
  status: z.enum(["ACTIVE", "PAUSED", "COMPLETED", "CANCELLED"]).optional().describe("Filter by project status")
}).strict();

export const GetProjectSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  ownerId: z.string().uuid().optional().describe("If provided, verifies project ownership before returning data")
}).strict();

export const ListProjectsSchema = z.object({
  ownerId: z.string().uuid().optional().describe("Filter by owner user UUID"),
  status: z.enum(["ACTIVE", "PAUSED", "COMPLETED", "CANCELLED"]).optional().describe("Filter by project status"),
  type: ProjectTypeSchema.optional().describe("Filter by project type"),
  limit: z.number().int().min(1).max(100).default(50).describe("Maximum number of projects to return"),
  offset: z.number().int().min(0).default(0).describe("Offset for pagination")
}).strict();

// ============================================================================
// PHASE SCHEMAS
// ============================================================================

export const GetPhaseSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  phaseType: PhaseTypeSchema.optional().describe("Specific phase type (omit for current phase)")
}).strict();

export const StartPhaseSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  phaseType: PhaseTypeSchema.describe("Phase to start")
}).strict();

export const AdvancePhaseSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  force: z.boolean().default(false).describe("Force advance even without full consensus (requires human approval)")
}).strict();

export const UpdatePhaseMaxIterationsSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  phaseType: PhaseTypeSchema.optional().describe("Phase type to update (omit for current phase)"),
  maxIterations: z.number().int().min(1).max(50).describe("New max iterations value"),
  reason: z.string().optional().describe("Reason for increasing max iterations")
}).strict();

// ============================================================================
// ITERATION SCHEMAS
// ============================================================================

export const CreateIterationSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  claudeOutput: z.string().optional().describe("Claude's output for this iteration")
}).strict();

export const RecordReviewSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  iterationNumber: z.number().int().min(1).describe("Iteration number"),
  chatgptReview: z.string().describe("ChatGPT's review response"),
  geminiChallenge: z.string().describe("Gemini's challenge response")
}).strict();

export const RecordConsensusSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  iterationNumber: z.number().int().min(1).describe("Iteration number"),
  claudeApproved: z.boolean().describe("Claude's approval"),
  chatgptApproved: z.boolean().describe("ChatGPT's approval"),
  geminiApproved: z.boolean().describe("Gemini's approval"),
  notes: z.string().optional().describe("Consensus notes")
}).strict();

export const RecordHumanApprovalSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  iterationNumber: z.number().int().min(1).describe("Iteration number"),
  approved: z.boolean().describe("Human approval decision"),
  feedback: z.string().optional().describe("Human feedback"),
  approvedBy: z.string().optional().describe("Approver name/ID")
}).strict();

// ============================================================================
// ARTIFACT SCHEMAS
// ============================================================================

export const SaveArtifactSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  type: ArtifactTypeSchema.describe("Artifact type"),
  title: z.string().min(1).max(200).describe("Artifact title"),
  content: z.string().min(1).describe("Artifact content"),
  metadata: z.record(z.unknown()).optional().describe("Additional metadata")
}).strict();

export const GetArtifactSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  type: ArtifactTypeSchema.describe("Artifact type"),
  version: z.number().int().min(1).optional().describe("Specific version (omit for latest)")
}).strict();

export const GetArtifactsSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  type: ArtifactTypeSchema.optional().describe("Filter by artifact type")
}).strict();

// ============================================================================
// AGENT SCHEMAS
// ============================================================================

export const RegisterAgentSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  agentType: AgentTypeSchema.describe("Agent type"),
  name: z.string().min(1).max(100).describe("Agent display name"),
  techStack: z.array(z.string()).describe("Technologies this agent works with"),
  responsibilities: z.array(z.string()).describe("Agent responsibilities"),
  systemPrompt: z.string().describe("System prompt for AI when acting as this agent"),
  qualityGates: z.array(z.string()).describe("Quality checks agent must pass"),
  collaborators: z.array(z.string()).optional().describe("Agent IDs that can collaborate")
}).strict();

export const GetAgentsSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  agentType: AgentTypeSchema.optional().describe("Filter by agent type")
}).strict();

// ============================================================================
// TASK SCHEMAS
// ============================================================================

export const CreateTaskSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  phaseType: PhaseTypeSchema.describe("Phase this task belongs to"),
  agentId: z.string().uuid().optional().describe("Assigned agent UUID"),
  title: z.string().min(1).max(200).describe("Task title"),
  description: z.string().describe("Task description"),
  estimatedHours: z.number().min(0.5).max(8).default(4).describe("Estimated hours (max 8)"),
  dependencies: z.array(z.string().uuid()).optional().describe("Task UUIDs this depends on")
}).strict();

export const UpdateTaskSchema = z.object({
  taskId: z.string().uuid().describe("Task UUID"),
  status: TaskStatusSchema.optional().describe("New status"),
  output: z.string().optional().describe("Task output/result"),
  errorOutput: z.string().optional().describe("Error output if failed"),
  actualHours: z.number().min(0).optional().describe("Actual hours spent")
}).strict();

export const GetTasksSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  phaseType: PhaseTypeSchema.optional().describe("Filter by phase"),
  status: TaskStatusSchema.optional().describe("Filter by status")
}).strict();

// ============================================================================
// QUALITY GATE SCHEMAS
// ============================================================================

export const RunQualityGateSchema = z.object({
  taskId: z.string().uuid().describe("Task UUID"),
  level: QualityGateLevelSchema.describe("Quality gate level"),
  passed: z.boolean().describe("Whether the gate passed"),
  details: z.string().optional().describe("Gate execution details (JSON)")
}).strict();

// ============================================================================
// SPRINT SCHEMAS
// ============================================================================

export const CreateSprintSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  number: z.number().int().min(1).describe("Sprint number"),
  name: z.string().optional().describe("Sprint name (e.g., 'Sprint 7 - Trading Engine')"),
  goal: z.string().optional().describe("Sprint goal/objective"),
  plannedStartDate: z.string().datetime().optional().describe("Planned start date (ISO 8601)"),
  plannedEndDate: z.string().datetime().optional().describe("Planned end date (ISO 8601)"),
  plannedStoryPoints: z.number().int().optional().describe("Total story points planned"),
  teamCapacity: z.number().int().optional().describe("Team capacity in hours")
}).strict();

export const UpdateSprintSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  sprintNumber: z.number().int().min(1).describe("Sprint number to update"),
  status: SprintStatusSchema.optional().describe("Sprint status"),
  name: z.string().optional().describe("Sprint name"),
  goal: z.string().optional().describe("Sprint goal"),
  actualStartDate: z.string().datetime().optional().describe("Actual start date"),
  actualEndDate: z.string().datetime().optional().describe("Actual end date"),
  completedStoryPoints: z.number().int().optional().describe("Story points completed"),
  tasksCompleted: z.number().int().optional().describe("Tasks completed"),
  tasksFailed: z.number().int().optional().describe("Tasks failed"),
  tasksCarriedOver: z.number().int().optional().describe("Tasks carried to next sprint"),
  retrospectiveNotes: z.string().optional().describe("Retrospective notes"),
  whatWentWell: z.string().optional().describe("What went well"),
  whatToImprove: z.string().optional().describe("What to improve"),
  actionItems: z.string().optional().describe("Action items from retrospective")
}).strict();

export const GetSprintSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  sprintNumber: z.number().int().min(1).optional().describe("Sprint number (omit for current sprint)")
}).strict();

export const GetSprintsSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  status: SprintStatusSchema.optional().describe("Filter by sprint status")
}).strict();

export const StartSprintSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  sprintNumber: z.number().int().min(1).describe("Sprint number to start")
}).strict();

export const CompleteSprintSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  sprintNumber: z.number().int().min(1).describe("Sprint number to complete"),
  retrospectiveNotes: z.string().optional().describe("Sprint retrospective notes"),
  whatWentWell: z.string().optional().describe("What went well"),
  whatToImprove: z.string().optional().describe("What to improve"),
  actionItems: z.string().optional().describe("Action items")
}).strict();

export const AssignTaskToSprintSchema = z.object({
  taskId: z.string().uuid().describe("Task UUID"),
  projectId: z.string().uuid().describe("Project UUID"),
  sprintNumber: z.number().int().min(1).describe("Sprint number to assign task to")
}).strict();

// ============================================================================
// USER & LICENSE SCHEMAS
// ============================================================================

export const LicenseTypeSchema = z.enum([
  "TRIAL",
  "PRO",
  "ENTERPRISE"
]);

export const CreateUserSchema = z.object({
  email: z.string().email().describe("User email address"),
  password: z.string().min(6).describe("User password (min 6 characters)"),
  licenseKey: z.string().describe("License key to activate"),
  name: z.string().optional().describe("User display name")
}).strict();

export const GetUserSchema = z.object({
  email: z.string().email().optional().describe("User email"),
  userId: z.string().uuid().optional().describe("User UUID")
}).strict();

export const ValidateLoginSchema = z.object({
  email: z.string().email().describe("User email"),
  password: z.string().describe("User password")
}).strict();

export const GetLicenseSchema = z.object({
  key: z.string().optional().describe("License key"),
  userId: z.string().uuid().optional().describe("User UUID")
}).strict();

export const CheckProjectLimitSchema = z.object({
  userId: z.string().uuid().describe("User UUID")
}).strict();

export const CreateLicenseSchema = z.object({
  key: z.string().describe("License key (e.g., MV-TRIAL-001)"),
  type: LicenseTypeSchema.default("TRIAL").describe("License type"),
  maxProjects: z.number().int().min(1).default(3).describe("Maximum projects allowed"),
  expiresAt: z.string().datetime().optional().describe("Expiration date (ISO 8601)")
}).strict();

// ============================================================================
// DECISIONS SCHEMAS
// ============================================================================

export const GetDecisionsSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  status: z.string().optional().describe("Filter by decision status (proposed, accepted, deprecated, superseded)")
}).strict();

export const GetIterationHistorySchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  phaseType: PhaseTypeSchema.optional().describe("Filter by phase type"),
  limit: z.number().int().min(1).max(50).default(10).describe("Maximum number of iterations to return")
}).strict();

export const CreateTasksFromArtifactSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  sprintNumber: z.number().int().min(1).optional().describe("Optional sprint number to assign tasks to"),
  maxTasks: z.number().int().min(1).max(500).default(100).describe("Maximum number of tasks to create")
}).strict();

// ============================================================================
// TASK EXECUTION TRACKING SCHEMAS
// ============================================================================

export const ExecutionStatusSchema = z.enum([
  "IN_PROGRESS",
  "COMPLETED",
  "FAILED",
  "CANCELLED"
]);

export const ExecutionStepStatusSchema = z.enum([
  "pending",
  "running",
  "completed",
  "failed"
]);

export const CreateExecutionSchema = z.object({
  taskId: z.string().uuid().describe("Task UUID")
}).strict();

export const UpdateExecutionStepSchema = z.object({
  executionId: z.string().uuid().describe("Execution UUID"),
  stepNumber: z.number().int().min(1).max(10).describe("Step number (1-5)"),
  stepName: z.string().describe("Step name (e.g., 'Code Generation')"),
  status: ExecutionStepStatusSchema.describe("Step status"),
  output: z.string().optional().describe("Step output"),
  errorOutput: z.string().optional().describe("Error output if failed")
}).strict();

export const RecordFileChangeSchema = z.object({
  executionId: z.string().uuid().describe("Execution UUID"),
  filePath: z.string().describe("File path"),
  action: z.enum(["created", "modified", "deleted"]).describe("File action"),
  contentBefore: z.string().optional().describe("Content before change"),
  contentAfter: z.string().optional().describe("Content after change"),
  sizeBytes: z.number().int().optional().describe("File size in bytes")
}).strict();

export const CompleteExecutionSchema = z.object({
  executionId: z.string().uuid().describe("Execution UUID"),
  status: ExecutionStatusSchema.describe("Final status"),
  codeGeneration: z.string().optional().describe("Generated code output"),
  chatgptReview: z.string().optional().describe("ChatGPT review output"),
  geminiChallenge: z.string().optional().describe("Gemini challenge output"),
  consensusResult: z.string().optional().describe("Consensus result"),
  chatgptApproved: z.boolean().optional().describe("ChatGPT approval"),
  geminiApproved: z.boolean().optional().describe("Gemini approval"),
  consensusReached: z.boolean().optional().describe("Whether consensus was reached")
}).strict();

export const GetExecutionsSchema = z.object({
  taskId: z.string().uuid().describe("Task UUID"),
  limit: z.number().int().min(1).max(50).default(10).describe("Maximum executions to return")
}).strict();

export const GetExecutionDetailSchema = z.object({
  executionId: z.string().uuid().describe("Execution UUID")
}).strict();

// ============================================================================
// EXPORT TYPES
// ============================================================================

export type CreateProjectInput = z.infer<typeof CreateProjectSchema>;
export type GetProjectInput = z.infer<typeof GetProjectSchema>;
export type ListProjectsInput = z.infer<typeof ListProjectsSchema>;
export type LinkBrownfieldAnalysisInput = z.infer<typeof LinkBrownfieldAnalysisSchema>;
export type GetBrownfieldProjectsInput = z.infer<typeof GetBrownfieldProjectsSchema>;
export type GetPhaseInput = z.infer<typeof GetPhaseSchema>;
export type StartPhaseInput = z.infer<typeof StartPhaseSchema>;
export type AdvancePhaseInput = z.infer<typeof AdvancePhaseSchema>;
export type UpdatePhaseMaxIterationsInput = z.infer<typeof UpdatePhaseMaxIterationsSchema>;
export type CreateIterationInput = z.infer<typeof CreateIterationSchema>;
export type RecordReviewInput = z.infer<typeof RecordReviewSchema>;
export type RecordConsensusInput = z.infer<typeof RecordConsensusSchema>;
export type RecordHumanApprovalInput = z.infer<typeof RecordHumanApprovalSchema>;
export type SaveArtifactInput = z.infer<typeof SaveArtifactSchema>;
export type GetArtifactInput = z.infer<typeof GetArtifactSchema>;
export type GetArtifactsInput = z.infer<typeof GetArtifactsSchema>;
export type RegisterAgentInput = z.infer<typeof RegisterAgentSchema>;
export type GetAgentsInput = z.infer<typeof GetAgentsSchema>;
export type CreateTaskInput = z.infer<typeof CreateTaskSchema>;
export type UpdateTaskInput = z.infer<typeof UpdateTaskSchema>;
export type GetTasksInput = z.infer<typeof GetTasksSchema>;
export type RunQualityGateInput = z.infer<typeof RunQualityGateSchema>;
export type CreateSprintInput = z.infer<typeof CreateSprintSchema>;
export type UpdateSprintInput = z.infer<typeof UpdateSprintSchema>;
export type GetSprintInput = z.infer<typeof GetSprintSchema>;
export type GetSprintsInput = z.infer<typeof GetSprintsSchema>;
export type StartSprintInput = z.infer<typeof StartSprintSchema>;
export type CompleteSprintInput = z.infer<typeof CompleteSprintSchema>;
export type AssignTaskToSprintInput = z.infer<typeof AssignTaskToSprintSchema>;

// User & License types
export type CreateUserInput = z.infer<typeof CreateUserSchema>;
export type GetUserInput = z.infer<typeof GetUserSchema>;
export type ValidateLoginInput = z.infer<typeof ValidateLoginSchema>;
export type GetLicenseInput = z.infer<typeof GetLicenseSchema>;
export type CheckProjectLimitInput = z.infer<typeof CheckProjectLimitSchema>;
export type CreateLicenseInput = z.infer<typeof CreateLicenseSchema>;

// Task creation from artifact
export type CreateTasksFromArtifactInput = z.infer<typeof CreateTasksFromArtifactSchema>;

// Task execution tracking types
export type CreateExecutionInput = z.infer<typeof CreateExecutionSchema>;
export type UpdateExecutionStepInput = z.infer<typeof UpdateExecutionStepSchema>;
export type RecordFileChangeInput = z.infer<typeof RecordFileChangeSchema>;
export type CompleteExecutionInput = z.infer<typeof CompleteExecutionSchema>;
export type GetExecutionsInput = z.infer<typeof GetExecutionsSchema>;
export type GetExecutionDetailInput = z.infer<typeof GetExecutionDetailSchema>;
