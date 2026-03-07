import { z } from "zod";

// Project type enum
export const ProjectTypeSchema = z.enum(["GREENFIELD", "BROWNFIELD"]);

// Initialize a new SDLC project with full setup
export const InitProjectSchema = z.object({
  name: z.string().min(1).max(100).describe("Project name (e.g., 'todo-list-api')"),
  description: z.string().describe("Brief project description"),
  techStack: z.array(z.string()).describe("Technologies (e.g., ['dotnet', 'postgresql', 'docker'])"),
  maxIterationsPerPhase: z.number().int().min(1).max(20).optional().describe("Max AI iterations per phase before human escalation (default: 10, can be changed in DB)"),
  nfrs: z.object({
    maxResponseTime: z.string().optional().describe("e.g., '200ms'"),
    concurrentUsers: z.number().optional().describe("e.g., 10000"),
    uptime: z.string().optional().describe("e.g., '99.9%'")
  }).optional().describe("Non-functional requirements"),
  // Project type - GREENFIELD for new projects, BROWNFIELD for existing codebases
  type: ProjectTypeSchema.optional().default("GREENFIELD").describe("Project type: GREENFIELD for new projects, BROWNFIELD for existing codebases"),
  // Brownfield-specific: path to existing repository
  existingRepoPath: z.string().optional().describe("Path to existing repository (required for BROWNFIELD projects)"),
  // Configurable phase selection
  phases: z.array(z.enum([
    "REQUIREMENTS", "DESIGN", "ARCHITECTURE", "PLANNING",
    "DEVELOPMENT", "TESTING", "DEPLOYMENT"
  ])).optional().describe("Phases to include (default: all). E.g., ['REQUIREMENTS', 'ARCHITECTURE'] for analysis only")
}).strict();

// Get comprehensive project status
export const StatusSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID")
}).strict();

// Continue to next step (auto-determines what to do)
export const ContinueSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  feedback: z.string().optional().describe("Optional feedback/revision instructions")
}).strict();

// Run AI review cycle
export const ReviewCycleSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  artifactType: z.enum([
    "requirements", "architecture", "epic_breakdown",
    "task_list", "code", "test_plan", "documentation",
    "wireframes", "mockups", "design_tokens", "component_map"
  ]).describe("Type of artifact to review")
}).strict();

// Get sprint summary
export const SprintSummarySchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  sprintNumber: z.number().int().min(1).optional().describe("Specific sprint (default: current)")
}).strict();

// Parse user command
export const ParseCommandSchema = z.object({
  input: z.string().describe("User input to parse")
}).strict();

// Get next action recommendation
export const NextActionSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID")
}).strict();

// Validate phase advancement
export const ValidateAdvanceSchema = z.object({
  projectId: z.string().describe("The project ID"),
  phaseState: z.object({
    status: z.string().optional(),
    currentIteration: z.number().optional(),
    maxIterations: z.number().optional(),
    latestIteration: z.object({
      iterationNumber: z.number().optional(),
      chatgptReview: z.string().optional(),
      geminiChallenge: z.string().optional(),
      consensusStatus: z.string().optional(),
      humanApproved: z.boolean().optional(),
      feedback: z.string().optional()
    }).optional()
  }).describe("Current phase state from state_get_phase"),
  projectState: z.object({
    id: z.string().optional(),
    name: z.string().optional(),
    currentPhase: z.string(),
    tasks: z.object({
      total: z.number().optional(),
      completed: z.number().optional(),
      pending: z.number().optional()
    }).optional(),
    qualityGates: z.array(z.object({
      taskId: z.string().optional(),
      level: z.string().optional(),
      passed: z.boolean().optional()
    })).optional(),
    artifacts: z.array(z.object({
      type: z.string().optional(),
      version: z.number().optional()
    })).optional()
  }).describe("Project state from state_get_project")
}).strict();

// Run AI review cycle
export const RunAIReviewSchema = z.object({
  projectId: z.string().describe("The project ID"),
  projectName: z.string().describe("The project name (for logging)"),
  artifactType: z.enum([
    "requirements", "architecture", "epic_breakdown",
    "task_list", "code", "test_plan", "documentation",
    "wireframes", "mockups", "design_tokens", "component_map"
  ]).describe("Type of artifact to review"),
  artifactContent: z.string().describe("The artifact content to review"),
  currentPhase: z.string().describe("Current SDLC phase"),
  iterationNumber: z.number().describe("Current iteration number")
}).strict();

// Get agents for tech stack
export const GetAgentsSchema = z.object({
  techStack: z.array(z.string()).describe("Technology stack (e.g., ['dotnet', 'postgresql', 'react'])"),
  projectId: z.string().optional().describe("Project ID (optional, for generating registration sequence)"),
  workspacePath: z.string().optional().describe("Project workspace path to load project-specific agent definitions from docs/agents/*.md"),
  phase: z.enum([
    "REQUIREMENTS", "DESIGN", "ARCHITECTURE", "PLANNING",
    "DEVELOPMENT", "TESTING", "DEPLOYMENT"
  ]).optional().describe("Filter agents by phase (optional)")
}).strict();

// Validate agent registration
export const ValidateAgentsSchema = z.object({
  registeredAgents: z.array(z.string()).describe("List of registered agent types from state_get_agents"),
  techStack: z.array(z.string()).describe("Project tech stack")
}).strict();

// Get agent context for task execution
export const GetAgentContextSchema = z.object({
  workspacePath: z.string().describe("Project workspace path"),
  agentType: z.string().describe("Agent type (e.g., BACKEND_NODE, FRONTEND_REACT)"),
  taskDescription: z.string().optional().describe("Task description to include in context")
}).strict();

// Generate phase documentation
export const GenerateDocsSchema = z.object({
  projectId: z.string().describe("The project ID"),
  projectName: z.string().describe("The project name"),
  phase: z.enum([
    "REQUIREMENTS", "DESIGN", "ARCHITECTURE", "PLANNING",
    "DEVELOPMENT", "TESTING", "DEPLOYMENT"
  ]).describe("Current SDLC phase"),
  artifacts: z.array(z.object({
    type: z.string(),
    content: z.string(),
    version: z.number().optional()
  })).optional().describe("Artifacts created in this phase"),
  iterations: z.array(z.object({
    iterationNumber: z.number(),
    consensusStatus: z.string().optional(),
    chatgptFeedback: z.string().optional(),
    geminiFeedback: z.string().optional(),
    humanApproved: z.boolean().optional()
  })).optional().describe("Iteration history for the phase"),
  tasks: z.array(z.object({
    id: z.string(),
    title: z.string(),
    status: z.string().optional(),
    agentType: z.string().optional(),
    epic: z.string().optional(),
    estimatedHours: z.number().optional(),
    actualHours: z.number().optional()
  })).optional().describe("Tasks (for DEVELOPMENT phase)"),
  qualityGates: z.array(z.object({
    level: z.string(),
    passed: z.boolean(),
    details: z.string().optional()
  })).optional().describe("Quality gate results (for TESTING phase)"),
  techStack: z.array(z.string()).describe("Project tech stack")
}).strict();

// Generate changelog
export const GenerateChangelogSchema = z.object({
  projectName: z.string().describe("The project name"),
  version: z.string().describe("Version number (e.g., '1.0.0')"),
  changes: z.array(z.object({
    type: z.enum(["added", "changed", "fixed", "removed"]).describe("Type of change"),
    description: z.string().describe("Description of the change")
  })).describe("List of changes")
}).strict();

// Rollback deployment
export const RollbackSchema = z.object({
  projectId: z.string().describe("The project ID"),
  workspacePath: z.string().describe("Project workspace path"),
  reason: z.string().describe("Reason for rollback"),
  targetCommit: z.string().optional().describe("Specific commit hash to rollback to (default: previous deployment tag)"),
  strategy: z.enum(["revert", "reset"]).default("revert").describe("Rollback strategy: revert (safe, creates new commit) or reset (destructive)")
}).strict();

// Check deployment health
export const CheckDeploymentHealthSchema = z.object({
  projectId: z.string().describe("The project ID"),
  workspacePath: z.string().describe("Project workspace path"),
  checks: z.array(z.enum([
    "build", "tests", "health_endpoint", "custom_command"
  ])).default(["build", "tests"]).describe("Health checks to run"),
  customCommand: z.string().optional().describe("Custom health check command (required if 'custom_command' in checks)"),
  healthEndpoint: z.string().optional().describe("Health endpoint URL (required if 'health_endpoint' in checks)")
}).strict();

// Generate skill files from architecture + planning artifacts
export const GenerateSkillsSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  workspacePath: z.string().describe("Project workspace path"),
  techStack: z.array(z.string()).describe("Project tech stack (e.g., ['nestjs', 'postgresql', 'react'])"),
  architectureContent: z.string().describe("Architecture document content (markdown)"),
  epicBreakdownContent: z.string().optional().describe("Epic breakdown content (markdown) for task-specific skill hints"),
  overwrite: z.boolean().default(false).describe("If true, overwrite existing skill files. Default: skip existing.")
}).strict();

// Execute sprint with parallel sub-agents
export const ExecuteSprintSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  sprintNumber: z.number().int().min(1).optional().describe("Sprint number to execute (default: current active sprint)"),
  maxParallelAgents: z.number().int().min(1).max(10).default(5).describe("Max concurrent sub-agents per batch (default: 5)"),
  dryRun: z.boolean().default(false).describe("If true, return execution plan without spawning agents")
}).strict();

// Export types
export type InitProjectInput = z.infer<typeof InitProjectSchema>;
export type StatusInput = z.infer<typeof StatusSchema>;
export type ContinueInput = z.infer<typeof ContinueSchema>;
export type ReviewCycleInput = z.infer<typeof ReviewCycleSchema>;
export type SprintSummaryInput = z.infer<typeof SprintSummarySchema>;
export type ParseCommandInput = z.infer<typeof ParseCommandSchema>;
export type NextActionInput = z.infer<typeof NextActionSchema>;
export type RollbackInput = z.infer<typeof RollbackSchema>;
export type CheckDeploymentHealthInput = z.infer<typeof CheckDeploymentHealthSchema>;
export type ExecuteSprintInput = z.infer<typeof ExecuteSprintSchema>;
export type GenerateSkillsInput = z.infer<typeof GenerateSkillsSchema>;
