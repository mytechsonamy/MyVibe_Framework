// Load environment variables from .env file
import 'dotenv/config';

import { initLogger } from './services/logger.js';
const logger = initLogger('project-state');
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { getDb, disconnectDb, checkDbConnection } from "./services/db.js";
import { PHASE_CONFIGS, ConsensusStatus, PhaseStatus, PhaseType } from "./types.js";
import {
  CreateProjectSchema,
  GetProjectSchema,
  ListProjectsSchema,
  GetPhaseSchema,
  StartPhaseSchema,
  AdvancePhaseSchema,
  UpdatePhaseMaxIterationsSchema,
  CreateIterationSchema,
  RecordReviewSchema,
  RecordConsensusSchema,
  RecordHumanApprovalSchema,
  SaveArtifactSchema,
  GetArtifactSchema,
  GetArtifactsSchema,
  RegisterAgentSchema,
  GetAgentsSchema,
  CreateTaskSchema,
  UpdateTaskSchema,
  GetTasksSchema,
  RunQualityGateSchema,
  LinkBrownfieldAnalysisSchema,
  GetBrownfieldProjectsSchema,
  CreateSprintSchema,
  UpdateSprintSchema,
  GetSprintSchema,
  GetSprintsSchema,
  StartSprintSchema,
  CompleteSprintSchema,
  AssignTaskToSprintSchema,
  // User & License schemas
  CreateUserSchema,
  GetUserSchema,
  ValidateLoginSchema,
  GetLicenseSchema,
  CheckProjectLimitSchema,
  CreateLicenseSchema,
  // Decision schemas
  GetDecisionsSchema,
  GetIterationHistorySchema,
  CreateTasksFromArtifactSchema,
  // Execution tracking schemas
  CreateExecutionSchema,
  UpdateExecutionStepSchema,
  RecordFileChangeSchema,
  CompleteExecutionSchema,
  GetExecutionsSchema,
  GetExecutionDetailSchema
} from "./schemas/state.js";
import bcrypt from "bcryptjs";

// Create MCP Server
const server = new McpServer({
  name: "project-state-mcp-server",
  version: "1.0.0"
});

// Helper to get current phase
async function getCurrentPhase(projectId: string) {
  const db = getDb();
  const project = await db.project.findUnique({
    where: { id: projectId },
    include: {
      phases: {
        where: { type: undefined }, // Will be overwritten
        include: { iterations: true }
      }
    }
  });

  if (!project) return null;

  const phase = await db.phase.findUnique({
    where: {
      projectId_type: {
        projectId,
        type: project.currentPhaseType
      }
    },
    include: { iterations: { orderBy: { number: "desc" }, take: 1 } }
  });

  return { project, phase };
}

// ============================================================================
// PROJECT TOOLS
// ============================================================================

server.tool(
  "state_create_project",
  "Create a new SDLC project with initial configuration. Supports both GREENFIELD (new) and BROWNFIELD (existing codebase) projects.",
  CreateProjectSchema.shape,
  async (params) => {
    try {
      const db = getDb();
      // Auto-detect BROWNFIELD if existingRepoPath is provided
      const projectType = params.existingRepoPath
        ? "BROWNFIELD"
        : (params.type || "GREENFIELD");

      // Validate brownfield projects have existingRepoPath
      if (projectType === "BROWNFIELD" && !params.existingRepoPath) {
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: false,
              error: "BROWNFIELD projects require 'existingRepoPath' to be specified",
              hint: "Provide the path to the existing repository you want to analyze"
            }, null, 2)
          }],
          isError: true
        };
      }

      // Determine enabled phases (default: all)
      const allPhaseTypes = Object.keys(PHASE_CONFIGS) as PhaseType[];
      const enabledPhases = params.enabledPhases
        ? params.enabledPhases.filter(p => allPhaseTypes.includes(p as PhaseType))
        : allPhaseTypes.map(p => p as string);

      const project = await db.project.create({
        data: {
          name: params.name,
          description: params.description,
          techStack: params.techStack || [],
          maxIterationsPerPhase: params.maxIterationsPerPhase || 5,
          type: projectType,
          existingRepoPath: params.existingRepoPath,
          analyzedTechStack: [], // Will be populated by brownfield analysis
          ownerId: params.ownerId, // Owner user ID for multi-tenant support
          enabledPhases: enabledPhases,
          // Create all phases upfront
          phases: {
            create: Object.keys(PHASE_CONFIGS).map(type => ({
              type: type as PhaseType,
              maxIterations: PHASE_CONFIGS[type].maxIterations
            }))
          }
        },
        include: { phases: true }
      });

      // 📊 LOG: Project created with type
      logger.logProjectCreated(project.id, project.name, params.techStack || []);

      // Log brownfield-specific event
      if (projectType === "BROWNFIELD") {
        logger.info('brownfield_project_created', {
          project_id: project.id,
          project_name: project.name,
          project_type: projectType,
          existing_repo_path: params.existingRepoPath,
          message: `Brownfield project "${project.name}" created for existing codebase at ${params.existingRepoPath}`
        });
      }

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            project: {
              id: project.id,
              name: project.name,
              type: project.type,
              status: project.status,
              currentPhase: project.currentPhaseType,
              existingRepoPath: project.existingRepoPath,
              phases: project.phases.map(p => ({ type: p.type, status: p.status }))
            },
            message: projectType === "BROWNFIELD"
              ? `Brownfield project "${project.name}" created. Next: Run repo analysis with state_link_brownfield_analysis after analyzing the codebase.`
              : `Project "${project.name}" created successfully. Start with REQUIREMENTS phase.`,
            nextSteps: projectType === "BROWNFIELD" ? [
              "1. Run repo-indexer to analyze the codebase",
              "2. Run context-orchestrator to create context plan",
              "3. Call state_link_brownfield_analysis to link analysis results",
              "4. Start REQUIREMENTS phase with sdlc_continue"
            ] : undefined
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to create project: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

server.tool(
  "state_get_project",
  "Get project status and summary",
  GetProjectSchema.shape,
  async (params) => {
    try {
      const db = getDb();
      const project = await db.project.findUnique({
        where: { id: params.projectId },
        include: {
          phases: { include: { iterations: true, tasks: true } },
          artifacts: { orderBy: { version: "desc" } },
          agents: true
        }
      });

      if (!project) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "Project not found" }) }],
          isError: true
        };
      }

      // Ownership check: if ownerId provided, verify it matches
      if (params.ownerId && project.ownerId && project.ownerId !== params.ownerId) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "Forbidden: ownership mismatch" }) }],
          isError: true
        };
      }

      const currentPhase = project.phases.find(p => p.type === project.currentPhaseType);
      const totalTasks = project.phases.reduce((sum, p) => sum + p.tasks.length, 0);
      const completedTasks = project.phases.reduce((sum, p) => sum + p.tasks.filter(t => t.status === "COMPLETED").length, 0);

      // 📊 LOG: Phase status for dashboard
      if (currentPhase) {
        logger.logPhaseStatus(
          project.id,
          project.name,
          project.currentPhaseType,
          currentPhase.currentIteration,
          currentPhase.maxIterations,
          currentPhase.status
        );

        // Log phase progress for each phase
        for (const phase of project.phases) {
          const phaseTasks = phase.tasks.length;
          const phaseCompleted = phase.tasks.filter(t => t.status === "COMPLETED").length;
          const progressPercent = phaseTasks > 0 ? Math.round((phaseCompleted / phaseTasks) * 100) : (phase.status === "COMPLETED" ? 100 : 0);

          logger.logPhaseProgress(
            project.id,
            project.name,
            phase.type,
            progressPercent,
            phaseCompleted,
            phaseTasks
          );
        }
      }

      const summary = {
        id: project.id,
        name: project.name,
        type: project.type,
        status: project.status,
        currentPhase: project.currentPhaseType,
        techStack: project.techStack,
        phases: project.phases.map(p => ({
          type: p.type,
          status: p.status,
          iteration: p.currentIteration,
          maxIterations: p.maxIterations,
          taskCount: p.tasks.length,
          completedTasks: p.tasks.filter(t => t.status === "COMPLETED").length
        })),
        artifactCount: project.artifacts.length,
        agentCount: project.agents.length,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
        // Brownfield-specific fields (only included for BROWNFIELD projects)
        ...(project.type === "BROWNFIELD" && {
          brownfield: {
            existingRepoPath: project.existingRepoPath,
            repoIndexId: project.repoIndexId,
            fingerprintId: project.fingerprintId,
            sessionId: project.sessionId,
            contextPlanId: project.contextPlanId,
            analyzedAt: project.analyzedAt,
            analyzedTechStack: project.analyzedTechStack,
            analyzedSymbolCount: project.analyzedSymbolCount,
            analyzedFileCount: project.analyzedFileCount,
            hotspotCount: project.hotspotCount
          }
        })
      };

      return {
        content: [{ type: "text", text: JSON.stringify({ success: true, project: summary }, null, 2) }]
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

// List projects with optional filters
server.tool(
  "state_list_projects",
  "List all projects with optional filters (ownerId, status, type). Supports pagination.",
  ListProjectsSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      // Build where clause from filters
      const where: Record<string, unknown> = {};
      if (params.ownerId) where.ownerId = params.ownerId;
      if (params.status) where.status = params.status;
      if (params.type) where.type = params.type;

      const [projects, total] = await Promise.all([
        db.project.findMany({
          where,
          orderBy: { updatedAt: 'desc' },
          take: params.limit || 50,
          skip: params.offset || 0,
          include: {
            phases: {
              select: {
                type: true,
                status: true,
                currentIteration: true
              }
            }
          }
        }),
        db.project.count({ where })
      ]);

      const projectSummaries = projects.map(project => ({
        id: project.id,
        name: project.name,
        description: project.description,
        type: project.type,
        status: project.status,
        currentPhase: project.currentPhaseType,
        techStack: project.techStack,
        ownerId: project.ownerId,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
        phaseProgress: project.phases.map(p => ({
          type: p.type,
          status: p.status,
          iteration: p.currentIteration
        }))
      }));

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            projects: projectSummaries,
            pagination: {
              total,
              limit: params.limit || 50,
              offset: params.offset || 0,
              hasMore: (params.offset || 0) + projectSummaries.length < total
            }
          }, null, 2)
        }]
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

// ============================================================================
// PHASE TOOLS
// ============================================================================

server.tool(
  "state_get_phase",
  "Get current or specific phase status with iteration details",
  GetPhaseSchema.shape,
  async (params) => {
    try {
      const db = getDb();
      const project = await db.project.findUnique({ where: { id: params.projectId } });
      if (!project) {
        return { content: [{ type: "text", text: JSON.stringify({ success: false, error: "Project not found" }) }], isError: true };
      }

      const phaseType = params.phaseType || project.currentPhaseType;
      const phase = await db.phase.findUnique({
        where: { projectId_type: { projectId: params.projectId, type: phaseType } },
        include: {
          iterations: { orderBy: { number: "desc" } },
          tasks: { include: { qualityGates: true } }
        }
      });

      if (!phase) {
        return { content: [{ type: "text", text: JSON.stringify({ success: false, error: "Phase not found" }) }], isError: true };
      }

      const config = PHASE_CONFIGS[phase.type];
      const latestIteration = phase.iterations[0];

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            phase: {
              type: phase.type,
              status: phase.status,
              currentIteration: phase.currentIteration,
              maxIterations: phase.maxIterations,
              iterationsRemaining: phase.maxIterations - phase.currentIteration,
              config: {
                requiredArtifacts: config.requiredArtifacts,
                exitCriteria: config.exitCriteria
              },
              latestIteration: latestIteration ? {
                number: latestIteration.number,
                consensusStatus: latestIteration.consensusStatus,
                humanApproved: latestIteration.humanApproved
              } : null,
              tasks: {
                total: phase.tasks.length,
                pending: phase.tasks.filter(t => t.status === "PENDING").length,
                inProgress: phase.tasks.filter(t => t.status === "IN_PROGRESS").length,
                completed: phase.tasks.filter(t => t.status === "COMPLETED").length,
                failed: phase.tasks.filter(t => t.status === "FAILED").length
              }
            }
          }, null, 2)
        }]
      };
    } catch (error) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }], isError: true };
    }
  }
);

server.tool(
  "state_start_phase",
  "Start a specific phase (sets status to IN_PROGRESS)",
  StartPhaseSchema.shape,
  async (params) => {
    try {
      const db = getDb();
      const project = await db.project.findUnique({ where: { id: params.projectId } });

      const phase = await db.phase.upsert({
        where: { projectId_type: { projectId: params.projectId, type: params.phaseType } },
        update: {
          status: "IN_PROGRESS",
          startedAt: new Date(),
          currentIteration: 1
        },
        create: {
          projectId: params.projectId,
          type: params.phaseType,
          status: "IN_PROGRESS",
          startedAt: new Date(),
          currentIteration: 1,
          maxIterations: 10
        }
      });

      // Update project's current phase
      await db.project.update({
        where: { id: params.projectId },
        data: { currentPhaseType: params.phaseType }
      });

      // 📊 LOG: Phase started
      logger.logPhaseStarted(
        params.projectId,
        project?.name || 'Unknown',
        params.phaseType,
        phase.maxIterations
      );

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            phase: { type: phase.type, status: phase.status, iteration: phase.currentIteration },
            message: `Phase ${phase.type} started. Begin iteration 1.`
          }, null, 2)
        }]
      };
    } catch (error) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }], isError: true };
    }
  }
);

server.tool(
  "state_advance_phase",
  "Advance to next phase (requires consensus or human approval)",
  AdvancePhaseSchema.shape,
  async (params) => {
    try {
      const db = getDb();
      const project = await db.project.findUnique({ where: { id: params.projectId } });
      if (!project) {
        return { content: [{ type: "text", text: JSON.stringify({ success: false, error: "Project not found" }) }], isError: true };
      }

      const currentPhase = await db.phase.findUnique({
        where: { projectId_type: { projectId: params.projectId, type: project.currentPhaseType } },
        include: { iterations: { orderBy: { number: "desc" }, take: 1 } }
      });

      if (!currentPhase) {
        return { content: [{ type: "text", text: JSON.stringify({ success: false, error: "Current phase not found" }) }], isError: true };
      }

      // Check if consensus reached or human approved
      const latestIteration = currentPhase.iterations[0];
      const canAdvance = params.force ||
        (latestIteration && (
          latestIteration.consensusStatus === "APPROVED" ||
          latestIteration.humanApproved === true
        ));

      if (!canAdvance) {
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: false,
              error: "Cannot advance phase",
              reason: "No consensus reached and no human approval",
              currentStatus: latestIteration?.consensusStatus || "NO_ITERATIONS"
            }, null, 2)
          }],
          isError: true
        };
      }

      // Determine next phase using project's enabledPhases (or default order)
      const defaultPhaseOrder: PhaseType[] = ["REQUIREMENTS", "DESIGN", "ARCHITECTURE", "PLANNING", "DEVELOPMENT", "TESTING", "DEPLOYMENT"];
      const phaseOrder = (project.enabledPhases && project.enabledPhases.length > 0)
        ? project.enabledPhases as PhaseType[]
        : defaultPhaseOrder;
      const currentIndex = phaseOrder.indexOf(project.currentPhaseType);
      const nextPhase = phaseOrder[currentIndex + 1];

      if (!nextPhase) {
        // Project complete!
        await db.project.update({
          where: { id: params.projectId },
          data: { status: "COMPLETED" }
        });

        // 📊 LOG: Phase completed (final)
        logger.logPhaseCompleted(
          params.projectId,
          project.name,
          project.currentPhaseType,
          currentPhase.currentIteration,
          0 // duration not tracked
        );

        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: true,
              message: "🎉 Project completed! All phases finished.",
              projectStatus: "COMPLETED"
            }, null, 2)
          }]
        };
      }

      // Complete current phase and start next
      await db.phase.update({
        where: { projectId_type: { projectId: params.projectId, type: project.currentPhaseType } },
        data: { status: "COMPLETED", completedAt: new Date() }
      });

      await db.phase.upsert({
        where: { projectId_type: { projectId: params.projectId, type: nextPhase } },
        update: { status: "IN_PROGRESS", startedAt: new Date(), currentIteration: 1 },
        create: { projectId: params.projectId, type: nextPhase, status: "IN_PROGRESS", startedAt: new Date(), currentIteration: 1, maxIterations: 10 }
      });

      await db.project.update({
        where: { id: params.projectId },
        data: { currentPhaseType: nextPhase }
      });

      // 📊 LOG: Phase transition
      logger.logPhaseTransition(
        params.projectId,
        project.name,
        project.currentPhaseType,
        nextPhase
      );

      // 📊 LOG: Phase completed
      logger.logPhaseCompleted(
        params.projectId,
        project.name,
        project.currentPhaseType,
        currentPhase.currentIteration,
        0
      );

      // Get the next phase's maxIterations from DB (not hardcoded PHASE_CONFIGS)
      const nextPhaseData = await db.phase.findUnique({
        where: { projectId_type: { projectId: params.projectId, type: nextPhase } }
      });

      // 📊 LOG: New phase started
      logger.logPhaseStarted(
        params.projectId,
        project.name,
        nextPhase,
        nextPhaseData?.maxIterations || PHASE_CONFIGS[nextPhase].maxIterations
      );

      // Build phase transition hooks - these are MANDATORY actions for Claude Code
      const transitionHooks: any = {
        autoExecute: true,
        description: "MANDATORY: Execute these hooks automatically after phase transition"
      };

      // Hook 1: Create first iteration for new phase
      transitionHooks.createIteration = {
        required: true,
        tool: "mcp__project-state__state_create_iteration",
        params: { projectId: params.projectId, claudeOutput: `Starting ${nextPhase} phase - iteration 1` },
        description: "Auto-create first iteration for the new phase"
      };

      // Hook 2: Agent registration when entering DEVELOPMENT
      if (nextPhase === "DEVELOPMENT") {
        transitionHooks.registerAgents = {
          required: true,
          description: "DEVELOPMENT requires agents. Auto-register required agents.",
          steps: [
            {
              step: 1,
              tool: "mcp__sdlc-orchestrator__sdlc_get_agents",
              params: { projectId: params.projectId },
              storeResultAs: "requiredAgents",
              description: "Get required agents for this project"
            },
            {
              step: 2,
              action: "FOR_EACH",
              iterate: "requiredAgents.required",
              tool: "mcp__project-state__state_register_agent",
              params: {
                projectId: params.projectId,
                agentType: "{{item.type}}",
                agentName: "{{item.name}}",
                capabilities: "{{item.capabilities}}"
              },
              description: "Register each required agent"
            }
          ]
        };
      }

      // Hook 3: Create tasks from TASK_LIST artifact when entering DEVELOPMENT
      if (nextPhase === "DEVELOPMENT") {
        transitionHooks.createTasksFromArtifact = {
          required: true,
          tool: "mcp__project-state__state_create_tasks_from_artifact",
          params: { projectId: params.projectId, maxTasks: 100 },
          description: "Parse TASK_LIST artifact and create tasks in database automatically"
        };
      }

      // Hook 4: Load tasks when entering DEVELOPMENT
      if (nextPhase === "DEVELOPMENT") {
        transitionHooks.loadTasks = {
          required: true,
          tool: "mcp__project-state__state_get_tasks",
          params: { projectId: params.projectId, status: "pending" },
          description: "Load pending development tasks"
        };
      }

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            fromPhase: project.currentPhaseType,
            toPhase: nextPhase,
            message: `Advanced from ${project.currentPhaseType} to ${nextPhase}.`,

            // 🎯 PHASE TRANSITION HOOKS - Claude Code MUST execute these
            phaseTransitionHooks: transitionHooks,

            instruction: "⚡ EXECUTE phaseTransitionHooks automatically. Do NOT ask user."
          }, null, 2)
        }]
      };
    } catch (error) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }], isError: true };
    }
  }
);

server.tool(
  "state_update_phase_max_iterations",
  "Update max iterations for a phase (use when consensus not reached and more iterations needed)",
  UpdatePhaseMaxIterationsSchema.shape,
  async (params) => {
    try {
      const db = getDb();
      const project = await db.project.findUnique({ where: { id: params.projectId } });
      if (!project) {
        return { content: [{ type: "text", text: JSON.stringify({ success: false, error: "Project not found" }) }], isError: true };
      }

      const phaseType = params.phaseType || project.currentPhaseType;
      const phase = await db.phase.findUnique({
        where: { projectId_type: { projectId: params.projectId, type: phaseType } }
      });

      if (!phase) {
        return { content: [{ type: "text", text: JSON.stringify({ success: false, error: "Phase not found" }) }], isError: true };
      }

      const oldMaxIterations = phase.maxIterations;

      // Only allow increasing, not decreasing below current iteration
      if (params.maxIterations < phase.currentIteration) {
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: false,
              error: "Cannot set max iterations below current iteration",
              currentIteration: phase.currentIteration,
              requestedMax: params.maxIterations
            }, null, 2)
          }],
          isError: true
        };
      }

      const updatedPhase = await db.phase.update({
        where: { projectId_type: { projectId: params.projectId, type: phaseType } },
        data: { maxIterations: params.maxIterations }
      });

      // 📊 LOG: Max iterations updated
      logger.info('phase_config_updated', {
        project_id: params.projectId,
        project_name: project.name,
        phase_type: phaseType,
        config_key: 'maxIterations',
        old_value: oldMaxIterations,
        new_value: params.maxIterations,
        current_iteration: phase.currentIteration,
        additional_iterations: params.maxIterations - oldMaxIterations,
        reason: params.reason || 'Manual increase by user',
        message: `Max iterations for ${phaseType} updated: ${oldMaxIterations} → ${params.maxIterations}`
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            phase: {
              type: updatedPhase.type,
              currentIteration: updatedPhase.currentIteration,
              oldMaxIterations: oldMaxIterations,
              newMaxIterations: updatedPhase.maxIterations,
              additionalIterations: updatedPhase.maxIterations - oldMaxIterations,
              iterationsRemaining: updatedPhase.maxIterations - updatedPhase.currentIteration
            },
            message: `Max iterations for ${phaseType} updated from ${oldMaxIterations} to ${params.maxIterations}. You now have ${updatedPhase.maxIterations - updatedPhase.currentIteration} more iterations available.`,
            nextStep: "Use state_create_iteration to continue with additional iterations."
          }, null, 2)
        }]
      };
    } catch (error) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }], isError: true };
    }
  }
);

// ============================================================================
// ITERATION TOOLS
// ============================================================================

server.tool(
  "state_create_iteration",
  "Create a new iteration for the current phase. NOTE: For DEVELOPMENT phase, use state_create_execution for task-level iterations instead.",
  CreateIterationSchema.shape,
  async (params) => {
    try {
      const db = getDb();
      const result = await getCurrentPhase(params.projectId);
      if (!result?.phase) {
        return { content: [{ type: "text", text: JSON.stringify({ success: false, error: "Phase not found" }) }], isError: true };
      }

      const { project, phase } = result;

      // 🔄 DEVELOPMENT phase uses task-level executions, not phase iterations
      // This prevents the phase iteration counter from being exhausted by individual task executions
      if (phase.type === "DEVELOPMENT") {
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: false,
              error: "DEVELOPMENT phase uses task-level executions",
              phase: {
                type: phase.type,
                currentIteration: phase.currentIteration,
                maxIterations: phase.maxIterations
              },
              message: "⚠️ In DEVELOPMENT phase, use state_create_execution for task-level iteration tracking instead of state_create_iteration.",
              reason: "Phase-level iterations are meant for REQUIREMENTS, ARCHITECTURE, and PLANNING phases where AI consensus is needed on artifacts. DEVELOPMENT phase tracks iterations per-task via executions.",
              correctApproach: {
                step1: {
                  tool: "state_create_execution",
                  params: { taskId: "<task_uuid>" },
                  description: "Create a new execution record for the task"
                },
                step2: {
                  tool: "state_update_execution_step",
                  description: "Track progress through execution steps"
                },
                step3: {
                  tool: "state_complete_execution",
                  description: "Complete the execution with AI review results"
                }
              },
              hint: "Get the taskId from state_get_tasks with status=PENDING"
            }, null, 2)
          }],
          isError: true
        };
      }

      const nextNumber = phase.currentIteration + 1;

      // Check max iterations (only for non-DEVELOPMENT phases)
      if (nextNumber > phase.maxIterations) {
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: false,
              error: "Max iterations reached",
              phase: {
                type: phase.type,
                currentIteration: phase.currentIteration,
                maxIterations: phase.maxIterations
              },
              message: "⚠️ Max iterations reached without consensus. Human intervention required.",
              options: [
                "1. Approve current state and advance to next phase (use state_advance_phase with force=true)",
                "2. Increase max iterations to allow more negotiation rounds (use state_update_phase_max_iterations)",
                "3. Provide specific direction for revision"
              ],
              howToIncrease: {
                tool: "state_update_phase_max_iterations",
                example: {
                  projectId: params.projectId,
                  maxIterations: phase.maxIterations + 3,
                  reason: "More iterations needed for consensus"
                }
              }
            }, null, 2)
          }],
          isError: true
        };
      }

      const iteration = await db.iteration.create({
        data: {
          phaseId: phase.id,
          number: nextNumber,
          claudeOutput: params.claudeOutput
        }
      });

      await db.phase.update({
        where: { id: phase.id },
        data: { currentIteration: nextNumber }
      });

      // 📊 LOG: Iteration created
      logger.logIterationCreated(
        params.projectId,
        project.name,
        phase.type,
        nextNumber
      );

      // 🎯 Phase-specific hooks - Different phases have different requirements
      // REQUIREMENTS, ARCHITECTURE, PLANNING: AI review required
      // DEVELOPMENT: Task execution, quality gates L1-L2
      // TESTING: Quality gates L3-L6, no AI consensus needed
      // DEPLOYMENT: Documentation, no AI consensus needed
      const requiresAIReview = ["REQUIREMENTS", "ARCHITECTURE", "PLANNING"].includes(phase.type);

      const aiReviewHooks = requiresAIReview ? {
        autoExecute: true,
        method: "CLI_ONLY",
        description: "MANDATORY: Run AI review cycle via CLI tools (codex + gemini) after iteration creation",
        steps: [
          {
            step: 1,
            action: "cli_review_chatgpt",
            command: `cat {{artifactFilePath}} | codex exec "Review this ${phase.type.toLowerCase()} document. Evaluate: completeness, clarity, feasibility, consistency, testability. Output: APPROVED or NEEDS_REVISION with issues by severity." --skip-git-repo-check --ephemeral 2>/dev/null`,
            description: "Get ChatGPT review via codex CLI (run as background task)",
            storeResultAs: "chatgptReview",
            runInBackground: true
          },
          {
            step: 2,
            action: "cli_challenge_gemini",
            command: `(echo "Challenge this ${phase.type.toLowerCase()} document. Focus on: security, edge cases, scalability, missing requirements. Output: APPROVED or NEEDS_REVISION with issues by severity." && cat {{artifactFilePath}}) | gemini --model gemini-2.0-flash 2>/dev/null`,
            description: "Get Gemini challenge via gemini CLI (run as background task)",
            storeResultAs: "geminiChallenge",
            runInBackground: true
          },
          {
            step: 3,
            action: "calculate_consensus",
            description: "Calculate percentage-based consensus locally. >=90% + no critical = APPROVED, <50% or 2+ critical = REJECTED, else NEEDS_REVISION."
          },
          {
            step: 4,
            tool: "mcp__project-state__state_record_review",
            params: {
              projectId: params.projectId,
              iterationNumber: nextNumber,
              chatgptReview: "{{chatgptReview}}",
              geminiChallenge: "{{geminiChallenge}}"
            },
            description: "Record reviews in state"
          },
          {
            step: 5,
            tool: "mcp__project-state__state_record_consensus",
            params: {
              projectId: params.projectId,
              iterationNumber: nextNumber,
              consensusStatus: "{{consensusResult.status}}",
              summary: "{{consensusResult.summary}}"
            },
            description: "Record consensus status"
          }
        ],
        onConsensusApproved: {
          description: "If consensus is APPROVED, proceed to next action",
          tool: "mcp__sdlc-orchestrator__sdlc_continue",
          params: { projectId: params.projectId }
        },
        onConsensusNeedsRevision: {
          description: "If NEEDS_REVISION, auto-revise artifact and create new iteration",
          autoRetry: true,
          maxRetries: phase.maxIterations - nextNumber,
          steps: [
            {
              action: "Combine feedback from codex and gemini CLI outputs, revise artifact addressing critical/high issues"
            },
            {
              tool: "mcp__project-state__state_create_iteration",
              params: {
                projectId: params.projectId,
                claudeOutput: "{{revisedContent}}"
              },
              description: "Create new iteration with revised content"
            }
          ]
        }
      } : null;  // No AI review hooks for DEVELOPMENT, TESTING, DEPLOYMENT phases

      // Phase-specific instructions
      const phaseInstructions: Record<string, string> = {
        REQUIREMENTS: "⚡ EXECUTE aiReviewHooks automatically. Do NOT ask user. Run full AI consensus cycle.",
        ARCHITECTURE: "⚡ EXECUTE aiReviewHooks automatically. Do NOT ask user. Run full AI consensus cycle.",
        PLANNING: "⚡ EXECUTE aiReviewHooks automatically. Do NOT ask user. Run full AI consensus cycle.",
        DEVELOPMENT: "⚡ Execute development tasks. Run quality gates L1-L2 when tasks complete. No AI consensus needed.",
        TESTING: "⚡ Execute quality gates L3-L6. No AI consensus needed. Proceed to deployment when all gates pass.",
        DEPLOYMENT: "⚡ Generate documentation. No AI consensus needed. Human approval required before final deployment."
      };

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            iteration: {
              number: iteration.number,
              phaseType: phase.type,
              remaining: phase.maxIterations - nextNumber,
              requiresAIReview
            },
            message: `Iteration ${nextNumber}/${phase.maxIterations} created.`,

            // 🎯 AI REVIEW HOOKS - Only for phases that require AI consensus
            ...(aiReviewHooks && { aiReviewHooks }),

            instruction: phaseInstructions[phase.type] || "Proceed with phase-specific tasks."
          }, null, 2)
        }]
      };
    } catch (error) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }], isError: true };
    }
  }
);

server.tool(
  "state_record_review",
  "Record ChatGPT review and Gemini challenge for current iteration",
  RecordReviewSchema.shape,
  async (params) => {
    try {
      const db = getDb();
      const result = await getCurrentPhase(params.projectId);
      if (!result?.phase) {
        return { content: [{ type: "text", text: JSON.stringify({ success: false, error: "Phase not found" }) }], isError: true };
      }

      const { project, phase } = result;

      const iteration = await db.iteration.update({
        where: {
          phaseId_number: {
            phaseId: phase.id,
            number: params.iterationNumber
          }
        },
        data: {
          chatgptReview: params.chatgptReview,
          geminiChallenge: params.geminiChallenge
        }
      });

      // 📊 LOG: AI Reviews
      // Parse reviews to determine approval status by extracting the approved field from JSON
      const parseApprovalStatus = (jsonStr: string | undefined): boolean => {
        if (!jsonStr) return false;
        try {
          // Try to parse as JSON first
          const data = JSON.parse(jsonStr);
          if (typeof data.approved === 'boolean') return data.approved;
          // Check nested review/challenge field
          if (data.review) {
            try {
              const nested = JSON.parse(data.review);
              if (typeof nested.approved === 'boolean') return nested.approved;
            } catch { /* ignore nested parse errors */ }
          }
          if (data.challenge) {
            try {
              const nested = JSON.parse(data.challenge);
              if (typeof nested.approved === 'boolean') return nested.approved;
            } catch { /* ignore nested parse errors */ }
          }
        } catch { /* not valid JSON, try regex fallback */ }

        // Fallback: Look for "approved": true or "approved": false specifically
        const lowerStr = jsonStr.toLowerCase();
        if (lowerStr.includes('"approved": true') || lowerStr.includes('"approved":true')) {
          return true;
        }
        if (lowerStr.includes('"approved": false') || lowerStr.includes('"approved":false')) {
          return false;
        }
        // Default to false if we can't determine
        return false;
      };

      const chatgptApproved = parseApprovalStatus(params.chatgptReview);
      const geminiApproved = parseApprovalStatus(params.geminiChallenge);

      logger.logAIReview(
        params.projectId,
        project.name,
        phase.type,
        params.iterationNumber,
        'chatgpt',
        chatgptApproved,
        params.chatgptReview?.split('\n').length || 0,
        chatgptApproved ? 'low' : 'high'
      );

      logger.logAIReview(
        params.projectId,
        project.name,
        phase.type,
        params.iterationNumber,
        'gemini',
        geminiApproved,
        params.geminiChallenge?.split('\n').length || 0,
        geminiApproved ? 'low' : 'high'
      );

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            iteration: iteration.number,
            message: "Review and challenge recorded. Ready for consensus check."
          }, null, 2)
        }]
      };
    } catch (error) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }], isError: true };
    }
  }
);

server.tool(
  "state_record_consensus",
  "Record consensus status from all three AIs",
  RecordConsensusSchema.shape,
  async (params) => {
    try {
      const db = getDb();
      const result = await getCurrentPhase(params.projectId);
      if (!result?.phase) {
        return { content: [{ type: "text", text: JSON.stringify({ success: false, error: "Phase not found" }) }], isError: true };
      }

      const { project, phase } = result;

      // Determine consensus status
      const allApproved = params.claudeApproved && params.chatgptApproved && params.geminiApproved;
      const allRejected = !params.claudeApproved && !params.chatgptApproved && !params.geminiApproved;

      let status: ConsensusStatus;
      if (allApproved) {
        status = "APPROVED";
      } else if (allRejected) {
        status = "REJECTED";
      } else {
        status = "NEEDS_REVISION";
      }

      const iteration = await db.iteration.update({
        where: {
          phaseId_number: {
            phaseId: phase.id,
            number: params.iterationNumber
          }
        },
        data: {
          claudeApproved: params.claudeApproved,
          chatgptApproved: params.chatgptApproved,
          geminiApproved: params.geminiApproved,
          consensusStatus: status,
          consensusNotes: params.notes || `Claude: ${params.claudeApproved}, ChatGPT: ${params.chatgptApproved}, Gemini: ${params.geminiApproved}`
        }
      });

      // Update phase status if consensus reached
      // NOTE: Don't set PENDING_HUMAN_APPROVAL here - let sdlc_next handle human approval at phase transition
      // This prevents premature user prompts during iteration cycles
      if (status === "APPROVED") {
        await db.phase.update({
          where: { id: phase.id },
          data: { status: "PENDING_REVIEW" }  // Changed from PENDING_HUMAN_APPROVAL
        });
      }

      // 📊 LOG: Consensus reached
      logger.logConsensusReached(
        params.projectId,
        project.name,
        phase.type,
        params.iterationNumber,
        status,
        params.claudeApproved,
        params.chatgptApproved,
        params.geminiApproved
      );

      // 📊 LOG: Individual AI reviews for Claude
      logger.logAIReview(
        params.projectId,
        project.name,
        phase.type,
        params.iterationNumber,
        'claude',
        params.claudeApproved,
        0,
        params.claudeApproved ? 'low' : 'high'
      );

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            consensus: {
              status,
              claude: params.claudeApproved,
              chatgpt: params.chatgptApproved,
              gemini: params.geminiApproved
            },
            readyForPhaseAdvancement: status === "APPROVED",
            message: status === "APPROVED"
              ? "✅ Consensus reached! Proceeding to phase advancement automatically."
              : status === "REJECTED"
                ? "❌ All AIs rejected. Major revision needed."
                : "⚠️ Partial consensus. Iteration needed to address feedback.",
            nextAction: status === "APPROVED"
              ? "Call sdlc_next to advance phase (human approval will be requested there)"
              : "Auto-iterate with combined feedback - DO NOT ask user"
          }, null, 2)
        }]
      };
    } catch (error) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }], isError: true };
    }
  }
);

server.tool(
  "state_record_human_approval",
  "Record human approval or rejection for current phase",
  RecordHumanApprovalSchema.shape,
  async (params) => {
    try {
      const db = getDb();
      const result = await getCurrentPhase(params.projectId);
      if (!result?.phase) {
        return { content: [{ type: "text", text: JSON.stringify({ success: false, error: "Phase not found" }) }], isError: true };
      }

      const { project, phase } = result;

      const iteration = await db.iteration.update({
        where: {
          phaseId_number: {
            phaseId: phase.id,
            number: params.iterationNumber
          }
        },
        data: {
          humanApproved: params.approved,
          humanFeedback: params.feedback,
          humanApprovedAt: params.approved ? new Date() : null,
          humanApprovedBy: params.approvedBy
        }
      });

      // 📊 LOG: Human approval
      logger.logHumanApproval(
        params.projectId,
        project.name,
        phase.type,
        params.iterationNumber,
        params.approved,
        params.feedback
      );

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            humanApproval: {
              approved: params.approved,
              feedback: params.feedback
            },
            message: params.approved
              ? "✅ Human approved! Ready to advance to next phase."
              : "❌ Human rejected. Address feedback and iterate."
          }, null, 2)
        }]
      };
    } catch (error) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }], isError: true };
    }
  }
);

// ============================================================================
// ARTIFACT TOOLS
// ============================================================================

server.tool(
  "state_save_artifact",
  "Save or update an artifact (auto-versions)",
  SaveArtifactSchema.shape,
  async (params) => {
    try {
      const db = getDb();
      const project = await db.project.findUnique({ where: { id: params.projectId } });

      // Get latest version
      const latest = await db.artifact.findFirst({
        where: { projectId: params.projectId, type: params.type },
        orderBy: { version: "desc" }
      });

      const newVersion = (latest?.version || 0) + 1;

      const artifact = await db.artifact.create({
        data: {
          projectId: params.projectId,
          type: params.type,
          version: newVersion,
          title: params.title,
          content: params.content,
          metadata: params.metadata ? JSON.parse(JSON.stringify(params.metadata)) : undefined
        }
      });

      // 📊 LOG: Artifact saved
      logger.logArtifactSaved(
        params.projectId,
        project?.name || 'Unknown',
        params.type,
        newVersion,
        project?.currentPhaseType || 'UNKNOWN'
      );

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            artifact: {
              id: artifact.id,
              type: artifact.type,
              version: artifact.version,
              title: artifact.title
            },
            message: `Artifact ${artifact.type} v${artifact.version} saved.`
          }, null, 2)
        }]
      };
    } catch (error) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }], isError: true };
    }
  }
);

server.tool(
  "state_get_artifact",
  "Get specific artifact by type and optional version",
  GetArtifactSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      let artifact;
      if (params.version) {
        artifact = await db.artifact.findUnique({
          where: {
            projectId_type_version: {
              projectId: params.projectId,
              type: params.type,
              version: params.version
            }
          }
        });
      } else {
        artifact = await db.artifact.findFirst({
          where: { projectId: params.projectId, type: params.type },
          orderBy: { version: "desc" }
        });
      }

      if (!artifact) {
        return { content: [{ type: "text", text: JSON.stringify({ success: false, error: "Artifact not found" }) }], isError: true };
      }

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            artifact: {
              id: artifact.id,
              type: artifact.type,
              version: artifact.version,
              title: artifact.title,
              content: artifact.content,
              isApproved: artifact.isApproved,
              createdAt: artifact.createdAt
            }
          }, null, 2)
        }]
      };
    } catch (error) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }], isError: true };
    }
  }
);

// ============================================================================
// AGENT TOOLS
// ============================================================================

server.tool(
  "state_register_agent",
  "Register a new agent for the project",
  RegisterAgentSchema.shape,
  async (params) => {
    try {
      const db = getDb();
      const agent = await db.agent.create({
        data: {
          projectId: params.projectId,
          agentType: params.agentType,
          name: params.name,
          techStack: params.techStack,
          responsibilities: params.responsibilities,
          systemPrompt: params.systemPrompt,
          qualityGates: params.qualityGates,
          collaborators: params.collaborators || []
        }
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            agent: {
              id: agent.id,
              type: agent.agentType,
              name: agent.name
            },
            message: `Agent "${agent.name}" registered.`
          }, null, 2)
        }]
      };
    } catch (error) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }], isError: true };
    }
  }
);

server.tool(
  "state_get_agents",
  "Get all agents for a project",
  GetAgentsSchema.shape,
  async (params) => {
    try {
      const db = getDb();
      const agents = await db.agent.findMany({
        where: {
          projectId: params.projectId,
          ...(params.agentType ? { agentType: params.agentType } : {})
        }
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            agents: agents.map(a => ({
              id: a.id,
              type: a.agentType,
              name: a.name,
              techStack: a.techStack,
              responsibilities: a.responsibilities
            })),
            count: agents.length
          }, null, 2)
        }]
      };
    } catch (error) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }], isError: true };
    }
  }
);

// ============================================================================
// TASK TOOLS
// ============================================================================

server.tool(
  "state_create_task",
  "Create a new task in a phase",
  CreateTaskSchema.shape,
  async (params) => {
    try {
      const db = getDb();
      const project = await db.project.findUnique({ where: { id: params.projectId } });
      const phase = await db.phase.findUnique({
        where: { projectId_type: { projectId: params.projectId, type: params.phaseType } }
      });

      if (!phase) {
        return { content: [{ type: "text", text: JSON.stringify({ success: false, error: "Phase not found" }) }], isError: true };
      }

      const task = await db.task.create({
        data: {
          phaseId: phase.id,
          agentId: params.agentId,
          title: params.title,
          description: params.description,
          estimatedHours: params.estimatedHours || 4,
          dependencies: params.dependencies || []
        }
      });

      // Get agent info for logging
      const agent = params.agentId ? await db.agent.findUnique({ where: { id: params.agentId } }) : null;

      // 📊 LOG: Task created
      logger.logTaskCreated(
        params.projectId,
        project?.name || 'Unknown',
        task.id,
        task.title,
        agent?.agentType || 'UNASSIGNED',
        params.phaseType,
        params.estimatedHours || 4,
        params.dependencies || []
      );

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            task: {
              id: task.id,
              title: task.title,
              status: task.status,
              estimatedHours: task.estimatedHours
            },
            message: `Task "${task.title}" created.`
          }, null, 2)
        }]
      };
    } catch (error) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }], isError: true };
    }
  }
);

server.tool(
  "state_update_task",
  "Update task status and output",
  UpdateTaskSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      // Get current task state before update
      const currentTask = await db.task.findUnique({
        where: { id: params.taskId },
        include: {
          agent: true,
          phase: {
            include: { project: true }
          }
        }
      });

      if (!currentTask) {
        return { content: [{ type: "text", text: JSON.stringify({ success: false, error: "Task not found" }) }], isError: true };
      }

      const updateData: Record<string, unknown> = {};

      if (params.status) {
        updateData.status = params.status;
        if (params.status === "IN_PROGRESS") updateData.startedAt = new Date();
        if (params.status === "COMPLETED") updateData.completedAt = new Date();
      }
      if (params.output !== undefined) updateData.output = params.output;
      if (params.errorOutput !== undefined) updateData.errorOutput = params.errorOutput;
      if (params.actualHours !== undefined) updateData.actualHours = params.actualHours;

      const task = await db.task.update({
        where: { id: params.taskId },
        data: updateData
      });

      const project = currentTask.phase.project;
      const agentType = currentTask.agent?.agentType || 'UNASSIGNED';

      // 📊 LOG: Task status change
      if (params.status && params.status !== currentTask.status) {
        logger.logTaskStatusChange(
          project.id,
          project.name,
          task.id,
          task.title,
          currentTask.status,
          params.status,
          agentType,
          currentTask.phase.type
        );

        // Log specific events
        if (params.status === "IN_PROGRESS") {
          logger.logTaskStarted(
            project.id,
            project.name,
            task.id,
            task.title,
            agentType,
            currentTask.phase.type,
            1 // sprint number - would need to track this
          );
        }

        if (params.status === "COMPLETED") {
          logger.logTaskCompleted(
            project.id,
            project.name,
            task.id,
            task.title,
            agentType,
            currentTask.phase.type,
            1, // sprint number
            currentTask.estimatedHours,
            params.actualHours || currentTask.estimatedHours
          );
        }

        if (params.status === "FAILED") {
          logger.logTaskFailed(
            project.id,
            project.name,
            task.id,
            task.title,
            params.errorOutput || 'Unknown error',
            agentType,
            currentTask.phase.type
          );
        }
      }

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            task: {
              id: task.id,
              title: task.title,
              status: task.status
            },
            message: `Task updated to ${task.status}.`
          }, null, 2)
        }]
      };
    } catch (error) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }], isError: true };
    }
  }
);

server.tool(
  "state_get_tasks",
  "Get tasks for a project with optional filters",
  GetTasksSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      const where: Record<string, unknown> = {};
      if (params.phaseType) {
        const phase = await db.phase.findUnique({
          where: { projectId_type: { projectId: params.projectId, type: params.phaseType } }
        });
        if (phase) where.phaseId = phase.id;
      }
      if (params.status) where.status = params.status;

      const tasks = await db.task.findMany({
        where,
        include: { agent: true, qualityGates: true }
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            tasks: tasks.map(t => ({
              id: t.id,
              title: t.title,
              description: t.description,
              status: t.status,
              agent: t.agent?.name,
              estimatedHours: t.estimatedHours,
              dependencies: t.dependencies,
              qualityGates: t.qualityGates.map(g => ({ level: g.level, status: g.status }))
            })),
            count: tasks.length
          }, null, 2)
        }]
      };
    } catch (error) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }], isError: true };
    }
  }
);

// ============================================================================
// TASK CREATION FROM ARTIFACT TOOLS
// ============================================================================

// Agent type mapping from task list format
const AGENT_TYPE_MAP: Record<string, string> = {
  'BACKEND_DOTNET': 'BACKEND_DOTNET',
  'BACKEND_NODE': 'BACKEND_NODE',
  'BACKEND_PYTHON': 'BACKEND_PYTHON',
  'FRONTEND_REACT': 'FRONTEND_REACT',
  'FRONTEND_MOBILE': 'FRONTEND_MOBILE',
  'DATABASE': 'DATABASE',
  'DEVOPS': 'DEVOPS',
  'QA_UNIT': 'QA_UNIT',
  'QA_INTEGRATION': 'QA_INTEGRATION',
  'QA_E2E': 'QA_E2E',
  'QA_PERFORMANCE': 'QA_PERFORMANCE',
  'SECURITY': 'SECURITY',
};

interface ParsedTask {
  id: string;
  title: string;
  agentType: string;
  estimatedHours: number;
  dependencies: string[];
  sprint?: number;
}

function parseTaskListMarkdown(content: string): ParsedTask[] {
  const tasks: ParsedTask[] = [];
  const lines = content.split('\n');

  let currentSprint = 1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    // Detect sprint headers
    const sprintMatch = line.match(/^## Sprint (\d+)/);
    if (sprintMatch) {
      currentSprint = parseInt(sprintMatch[1], 10);
      continue;
    }

    // Parse table rows: | ID | Task | Agent | Est (hrs) | Dependencies |
    if (line.startsWith('| T') || line.startsWith('| TI')) {
      const parts = line.split('|').map(p => p.trim()).filter(p => p);
      if (parts.length >= 4) {
        const id = parts[0];
        const title = parts[1];
        const agentRaw = parts[2];
        const estHoursRaw = parts[3];
        const depsRaw = parts[4] || '-';

        // Parse agent type
        const agentType = AGENT_TYPE_MAP[agentRaw] || 'BACKEND_DOTNET';

        // Parse hours (handle values like "6" or "~4")
        const estHours = parseFloat(estHoursRaw.replace(/[^0-9.]/g, '')) || 4;

        // Parse dependencies
        const deps: string[] = [];
        if (depsRaw !== '-' && depsRaw !== '') {
          const depMatches = depsRaw.match(/T\d+\.\d+\.\d+/g);
          if (depMatches) {
            deps.push(...depMatches);
          }
        }

        tasks.push({
          id,
          title: `${id}: ${title}`,
          agentType,
          estimatedHours: Math.min(estHours, 8), // Cap at 8 hours
          dependencies: deps,
          sprint: currentSprint,
        });
      }
    }
  }

  return tasks;
}

server.tool(
  "state_create_tasks_from_artifact",
  "Parse TASK_LIST artifact and create tasks in database. Call this when advancing from PLANNING to DEVELOPMENT phase.",
  CreateTasksFromArtifactSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      // Get project
      const project = await db.project.findUnique({
        where: { id: params.projectId },
        include: { phases: true }
      });

      if (!project) {
        return { content: [{ type: "text", text: JSON.stringify({ success: false, error: "Project not found" }) }], isError: true };
      }

      // Get TASK_LIST artifact
      const artifact = await db.artifact.findFirst({
        where: {
          projectId: params.projectId,
          type: 'TASK_LIST',
        },
        orderBy: { version: 'desc' },
      });

      if (!artifact) {
        return { content: [{ type: "text", text: JSON.stringify({ success: false, error: "No TASK_LIST artifact found. Complete PLANNING phase first." }) }], isError: true };
      }

      // Get DEVELOPMENT phase
      const devPhase = project.phases.find(p => p.type === 'DEVELOPMENT');
      if (!devPhase) {
        return { content: [{ type: "text", text: JSON.stringify({ success: false, error: "DEVELOPMENT phase not found" }) }], isError: true };
      }

      // Parse tasks from artifact content
      const parsedTasks = parseTaskListMarkdown(artifact.content);

      if (parsedTasks.length === 0) {
        return { content: [{ type: "text", text: JSON.stringify({ success: false, error: "No tasks found in TASK_LIST artifact" }) }], isError: true };
      }

      // Limit number of tasks
      const tasksToCreate = parsedTasks.slice(0, params.maxTasks || 100);

      // Check for existing tasks to avoid duplicates
      const existingTasks = await db.task.findMany({
        where: { phaseId: devPhase.id },
        select: { title: true },
      });
      const existingTitles = new Set(existingTasks.map(t => t.title));

      // Filter out tasks that already exist
      const newTasks = tasksToCreate.filter(t => !existingTitles.has(t.title));

      if (newTasks.length === 0) {
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: true,
              message: "All tasks already exist in database",
              existingCount: existingTasks.length,
              parsedCount: parsedTasks.length,
            }, null, 2)
          }]
        };
      }

      // Get or create agents
      const agentMap = new Map<string, string>();
      const uniqueAgentTypes = [...new Set(newTasks.map(t => t.agentType))];

      for (const agentType of uniqueAgentTypes) {
        // Check if agent exists
        let agent = await db.agent.findFirst({
          where: {
            projectId: params.projectId,
            agentType: agentType as any,
          },
        });

        // Create if not exists
        if (!agent) {
          agent = await db.agent.create({
            data: {
              projectId: params.projectId,
              agentType: agentType as any,
              name: agentType.replace('_', ' '),
              isActive: true,
              techStack: [],
              responsibilities: [],
              systemPrompt: `You are a ${agentType.replace('_', ' ')} agent.`,
              qualityGates: [],
              collaborators: [],
            },
          });
        }

        agentMap.set(agentType, agent.id);
      }

      // Create tasks in batch
      const createdTasks: { id: string; title: string; agentType: string; sprint: number }[] = [];
      const taskIdMap = new Map<string, string>(); // Map old IDs to new UUIDs

      for (const task of newTasks) {
        const agentId = agentMap.get(task.agentType);

        const created = await db.task.create({
          data: {
            phaseId: devPhase.id,
            title: task.title,
            description: `Task from TASK_LIST artifact. Sprint ${task.sprint || 1}.`,
            status: 'PENDING',
            estimatedHours: task.estimatedHours,
            dependencies: task.dependencies,
            agentId: agentId,
          },
        });

        taskIdMap.set(task.id, created.id);
        createdTasks.push({
          id: created.id,
          title: created.title,
          agentType: task.agentType,
          sprint: task.sprint || 1,
        });
      }

      // Log the creation
      logger.info('task_created', {
        project_id: params.projectId,
        project_name: project.name,
        phase: 'DEVELOPMENT',
        batch_size: createdTasks.length,
        source: 'TASK_LIST artifact',
        message: `Created ${createdTasks.length} tasks from TASK_LIST artifact`
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            message: `Created ${createdTasks.length} tasks from TASK_LIST artifact`,
            totalParsed: parsedTasks.length,
            totalCreated: createdTasks.length,
            skippedDuplicates: tasksToCreate.length - newTasks.length,
            existingTasks: existingTasks.length,
            tasksByAgent: Object.fromEntries(
              uniqueAgentTypes.map(at => [
                at,
                createdTasks.filter(t => t.agentType === at).length
              ])
            ),
            tasks: createdTasks.slice(0, 20), // First 20 for preview
          }, null, 2)
        }]
      };
    } catch (error) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }], isError: true };
    }
  }
);

// ============================================================================
// QUALITY GATE TOOLS
// ============================================================================

server.tool(
  "state_run_quality_gate",
  "Record quality gate execution result",
  RunQualityGateSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      // Get task with project info
      const task = await db.task.findUnique({
        where: { id: params.taskId },
        include: { phase: { include: { project: true } } }
      });

      const gate = await db.qualityGate.upsert({
        where: {
          taskId_level: {
            taskId: params.taskId,
            level: params.level
          }
        },
        create: {
          taskId: params.taskId,
          level: params.level,
          status: params.passed ? "PASSED" : "FAILED",
          details: params.details,
          executedAt: new Date()
        },
        update: {
          status: params.passed ? "PASSED" : "FAILED",
          details: params.details,
          executedAt: new Date()
        }
      });

      // 📊 LOG: Quality gate
      if (task) {
        logger.logQualityGate(
          task.phase.project.id,
          task.phase.project.name,
          params.taskId,
          params.level,
          params.passed,
          params.passed ? 100 : 0,
          params.details
        );
      }

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            qualityGate: {
              level: gate.level,
              status: gate.status
            },
            message: `Quality gate ${gate.level}: ${gate.status}`
          }, null, 2)
        }]
      };
    } catch (error) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }], isError: true };
    }
  }
);

// ============================================================================
// BROWNFIELD PROJECT TOOLS
// ============================================================================

server.tool(
  "state_link_brownfield_analysis",
  "Link brownfield analysis results (repo-indexer, context-orchestrator, etc.) to a project. Call this after running brownfield analysis tools.",
  LinkBrownfieldAnalysisSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      // Verify project exists and is BROWNFIELD type
      const project = await db.project.findUnique({
        where: { id: params.projectId }
      });

      if (!project) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "Project not found" }) }],
          isError: true
        };
      }

      if (project.type !== "BROWNFIELD") {
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: false,
              error: "This tool is only for BROWNFIELD projects",
              projectType: project.type,
              hint: "Create a BROWNFIELD project with state_create_project(type: 'BROWNFIELD', existingRepoPath: '...')"
            }, null, 2)
          }],
          isError: true
        };
      }

      // Build update data - only include fields that were provided
      const updateData: Record<string, unknown> = {
        analyzedAt: new Date()
      };

      if (params.repoIndexId) updateData.repoIndexId = params.repoIndexId;
      if (params.fingerprintId) updateData.fingerprintId = params.fingerprintId;
      if (params.sessionId) updateData.sessionId = params.sessionId;
      if (params.contextPlanId) updateData.contextPlanId = params.contextPlanId;
      if (params.analyzedTechStack) updateData.analyzedTechStack = params.analyzedTechStack;
      if (params.analyzedSymbolCount !== undefined) updateData.analyzedSymbolCount = params.analyzedSymbolCount;
      if (params.analyzedFileCount !== undefined) updateData.analyzedFileCount = params.analyzedFileCount;
      if (params.hotspotCount !== undefined) updateData.hotspotCount = params.hotspotCount;

      const updatedProject = await db.project.update({
        where: { id: params.projectId },
        data: updateData
      });

      // 📊 LOG: Brownfield analysis linked
      logger.info('brownfield_analysis_linked', {
        project_id: params.projectId,
        project_name: project.name,
        repo_index_id: params.repoIndexId,
        fingerprint_id: params.fingerprintId,
        session_id: params.sessionId,
        context_plan_id: params.contextPlanId,
        analyzed_symbol_count: params.analyzedSymbolCount,
        analyzed_file_count: params.analyzedFileCount,
        hotspot_count: params.hotspotCount,
        analyzed_tech_stack: params.analyzedTechStack,
        message: `Brownfield analysis linked to project "${project.name}"`
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            project: {
              id: updatedProject.id,
              name: updatedProject.name,
              type: updatedProject.type,
              existingRepoPath: updatedProject.existingRepoPath,
              linkedAnalysis: {
                repoIndexId: updatedProject.repoIndexId,
                fingerprintId: updatedProject.fingerprintId,
                sessionId: updatedProject.sessionId,
                contextPlanId: updatedProject.contextPlanId,
                analyzedAt: updatedProject.analyzedAt,
                analyzedTechStack: updatedProject.analyzedTechStack,
                analyzedSymbolCount: updatedProject.analyzedSymbolCount,
                analyzedFileCount: updatedProject.analyzedFileCount,
                hotspotCount: updatedProject.hotspotCount
              }
            },
            message: `Brownfield analysis linked to project "${project.name}". Project is now ready for SDLC workflow.`,
            nextStep: "Use sdlc_continue to start the REQUIREMENTS phase with codebase context."
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to link brownfield analysis: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

server.tool(
  "state_get_brownfield_projects",
  "Get all BROWNFIELD projects with their analysis status. Useful for finding projects that need analysis or resuming work on existing codebases.",
  GetBrownfieldProjectsSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      const where: Record<string, unknown> = {
        type: "BROWNFIELD"
      };

      if (params.status) {
        where.status = params.status;
      }

      const projects = await db.project.findMany({
        where,
        include: {
          phases: {
            orderBy: { type: 'asc' }
          }
        },
        orderBy: { updatedAt: 'desc' }
      });

      const projectSummaries = projects.map(p => ({
        id: p.id,
        name: p.name,
        status: p.status,
        currentPhase: p.currentPhaseType,
        existingRepoPath: p.existingRepoPath,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        analysisStatus: {
          hasRepoIndex: !!p.repoIndexId,
          hasFingerprint: !!p.fingerprintId,
          hasSession: !!p.sessionId,
          hasContextPlan: !!p.contextPlanId,
          analyzedAt: p.analyzedAt,
          isFullyAnalyzed: !!(p.repoIndexId && p.contextPlanId)
        },
        analysisMetrics: {
          analyzedTechStack: p.analyzedTechStack,
          symbolCount: p.analyzedSymbolCount,
          fileCount: p.analyzedFileCount,
          hotspotCount: p.hotspotCount
        }
      }));

      // Group by analysis status
      const fullyAnalyzed = projectSummaries.filter(p => p.analysisStatus.isFullyAnalyzed);
      const needsAnalysis = projectSummaries.filter(p => !p.analysisStatus.isFullyAnalyzed);

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            totalProjects: projects.length,
            fullyAnalyzed: fullyAnalyzed.length,
            needsAnalysis: needsAnalysis.length,
            projects: projectSummaries,
            summary: {
              readyForWork: fullyAnalyzed.map(p => ({ id: p.id, name: p.name, currentPhase: p.currentPhase })),
              pendingAnalysis: needsAnalysis.map(p => ({
                id: p.id,
                name: p.name,
                existingRepoPath: p.existingRepoPath,
                missingAnalysis: [
                  !p.analysisStatus.hasRepoIndex && 'repo-indexer',
                  !p.analysisStatus.hasContextPlan && 'context-orchestrator'
                ].filter(Boolean)
              }))
            },
            message: `Found ${projects.length} brownfield project(s): ${fullyAnalyzed.length} ready for work, ${needsAnalysis.length} need analysis.`
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to get brownfield projects: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

// ============================================================================
// SPRINT TOOLS
// ============================================================================

server.tool(
  "state_create_sprint",
  "Create a new sprint for a project",
  CreateSprintSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      const sprint = await db.sprint.create({
        data: {
          projectId: params.projectId,
          number: params.number,
          name: params.name,
          goal: params.goal,
          status: "PLANNED",
          plannedStartDate: params.plannedStartDate ? new Date(params.plannedStartDate) : undefined,
          plannedEndDate: params.plannedEndDate ? new Date(params.plannedEndDate) : undefined,
          plannedStoryPoints: params.plannedStoryPoints,
          teamCapacity: params.teamCapacity
        }
      });

      logger.info('sprint_created', {
        project_id: params.projectId,
        sprint_number: params.number,
        sprint_name: params.name,
        message: `Sprint ${params.number} created`
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            sprint: {
              id: sprint.id,
              number: sprint.number,
              name: sprint.name,
              status: sprint.status,
              goal: sprint.goal
            },
            message: `Sprint ${sprint.number} created successfully`
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to create sprint: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

server.tool(
  "state_get_sprint",
  "Get sprint details. If sprintNumber is omitted, returns the current active sprint.",
  GetSprintSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      let sprint;
      if (params.sprintNumber) {
        sprint = await db.sprint.findUnique({
          where: {
            projectId_number: {
              projectId: params.projectId,
              number: params.sprintNumber
            }
          },
          include: {
            tasks: {
              select: {
                id: true,
                title: true,
                status: true,
                estimatedHours: true,
                actualHours: true
              }
            }
          }
        });
      } else {
        // Get current active sprint
        const project = await db.project.findUnique({
          where: { id: params.projectId }
        });

        if (project?.currentSprintNumber) {
          sprint = await db.sprint.findUnique({
            where: {
              projectId_number: {
                projectId: params.projectId,
                number: project.currentSprintNumber
              }
            },
            include: {
              tasks: {
                select: {
                  id: true,
                  title: true,
                  status: true,
                  estimatedHours: true,
                  actualHours: true
                }
              }
            }
          });
        } else {
          // Get latest active sprint
          sprint = await db.sprint.findFirst({
            where: {
              projectId: params.projectId,
              status: "ACTIVE"
            },
            orderBy: { number: 'desc' },
            include: {
              tasks: {
                select: {
                  id: true,
                  title: true,
                  status: true,
                  estimatedHours: true,
                  actualHours: true
                }
              }
            }
          });
        }
      }

      if (!sprint) {
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: false,
              error: params.sprintNumber ? `Sprint ${params.sprintNumber} not found` : "No active sprint found"
            })
          }],
          isError: true
        };
      }

      // Calculate metrics
      const tasksByStatus = sprint.tasks.reduce((acc, t) => {
        acc[t.status] = (acc[t.status] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            sprint: {
              ...sprint,
              metrics: {
                totalTasks: sprint.tasks.length,
                tasksByStatus,
                completionRate: sprint.tasks.length > 0
                  ? Math.round((tasksByStatus['COMPLETED'] || 0) / sprint.tasks.length * 100)
                  : 0
              }
            }
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to get sprint: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

server.tool(
  "state_get_sprints",
  "Get all sprints for a project with optional status filter",
  GetSprintsSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      const where: Record<string, unknown> = { projectId: params.projectId };
      if (params.status) where.status = params.status;

      const sprints = await db.sprint.findMany({
        where,
        orderBy: { number: 'desc' },
        include: {
          _count: {
            select: { tasks: true }
          }
        }
      });

      const project = await db.project.findUnique({
        where: { id: params.projectId },
        select: { currentSprintNumber: true }
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            currentSprintNumber: project?.currentSprintNumber,
            totalSprints: sprints.length,
            sprints: sprints.map(s => ({
              number: s.number,
              name: s.name,
              status: s.status,
              goal: s.goal,
              taskCount: s._count.tasks,
              plannedStoryPoints: s.plannedStoryPoints,
              completedStoryPoints: s.completedStoryPoints,
              velocity: s.velocity,
              plannedStartDate: s.plannedStartDate,
              plannedEndDate: s.plannedEndDate,
              actualStartDate: s.actualStartDate,
              actualEndDate: s.actualEndDate
            }))
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to get sprints: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

server.tool(
  "state_start_sprint",
  "Start a sprint (changes status to ACTIVE and sets actualStartDate)",
  StartSprintSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      // Update sprint status
      const sprint = await db.sprint.update({
        where: {
          projectId_number: {
            projectId: params.projectId,
            number: params.sprintNumber
          }
        },
        data: {
          status: "ACTIVE",
          actualStartDate: new Date()
        }
      });

      // Update project's current sprint
      await db.project.update({
        where: { id: params.projectId },
        data: { currentSprintNumber: params.sprintNumber }
      });

      logger.info('sprint_started', {
        project_id: params.projectId,
        sprint_number: params.sprintNumber,
        message: `Sprint ${params.sprintNumber} started`
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            sprint: {
              number: sprint.number,
              name: sprint.name,
              status: sprint.status,
              actualStartDate: sprint.actualStartDate
            },
            message: `Sprint ${sprint.number} is now ACTIVE`
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to start sprint: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

server.tool(
  "state_complete_sprint",
  "Complete a sprint with optional retrospective notes",
  CompleteSprintSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      // Get sprint with tasks to calculate metrics
      const sprintData = await db.sprint.findUnique({
        where: {
          projectId_number: {
            projectId: params.projectId,
            number: params.sprintNumber
          }
        },
        include: {
          tasks: {
            select: { status: true }
          }
        }
      });

      if (!sprintData) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "Sprint not found" }) }],
          isError: true
        };
      }

      // Calculate final metrics
      const tasksCompleted = sprintData.tasks.filter(t => t.status === "COMPLETED").length;
      const tasksFailed = sprintData.tasks.filter(t => t.status === "FAILED").length;
      const tasksCarriedOver = sprintData.tasks.filter(t => !["COMPLETED", "FAILED"].includes(t.status)).length;

      const velocity = sprintData.plannedStoryPoints && sprintData.completedStoryPoints
        ? sprintData.completedStoryPoints / sprintData.plannedStoryPoints
        : null;

      const sprint = await db.sprint.update({
        where: {
          projectId_number: {
            projectId: params.projectId,
            number: params.sprintNumber
          }
        },
        data: {
          status: "COMPLETED",
          actualEndDate: new Date(),
          tasksCompleted,
          tasksFailed,
          tasksCarriedOver,
          velocity,
          retrospectiveNotes: params.retrospectiveNotes,
          whatWentWell: params.whatWentWell,
          whatToImprove: params.whatToImprove,
          actionItems: params.actionItems
        }
      });

      logger.info('sprint_completed', {
        project_id: params.projectId,
        sprint_number: params.sprintNumber,
        tasks_completed: tasksCompleted,
        tasks_failed: tasksFailed,
        tasks_carried_over: tasksCarriedOver,
        velocity,
        message: `Sprint ${params.sprintNumber} completed`
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            sprint: {
              number: sprint.number,
              name: sprint.name,
              status: sprint.status,
              actualEndDate: sprint.actualEndDate,
              metrics: {
                tasksCompleted,
                tasksFailed,
                tasksCarriedOver,
                velocity
              }
            },
            message: `Sprint ${sprint.number} completed successfully`
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to complete sprint: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

server.tool(
  "state_update_sprint",
  "Update sprint details (status, metrics, retrospective, etc.)",
  UpdateSprintSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      const updateData: Record<string, unknown> = {};

      if (params.status) updateData.status = params.status;
      if (params.name) updateData.name = params.name;
      if (params.goal) updateData.goal = params.goal;
      if (params.actualStartDate) updateData.actualStartDate = new Date(params.actualStartDate);
      if (params.actualEndDate) updateData.actualEndDate = new Date(params.actualEndDate);
      if (params.completedStoryPoints !== undefined) updateData.completedStoryPoints = params.completedStoryPoints;
      if (params.tasksCompleted !== undefined) updateData.tasksCompleted = params.tasksCompleted;
      if (params.tasksFailed !== undefined) updateData.tasksFailed = params.tasksFailed;
      if (params.tasksCarriedOver !== undefined) updateData.tasksCarriedOver = params.tasksCarriedOver;
      if (params.retrospectiveNotes) updateData.retrospectiveNotes = params.retrospectiveNotes;
      if (params.whatWentWell) updateData.whatWentWell = params.whatWentWell;
      if (params.whatToImprove) updateData.whatToImprove = params.whatToImprove;
      if (params.actionItems) updateData.actionItems = params.actionItems;

      const sprint = await db.sprint.update({
        where: {
          projectId_number: {
            projectId: params.projectId,
            number: params.sprintNumber
          }
        },
        data: updateData
      });

      // Update project's current sprint if this sprint became active
      if (params.status === "ACTIVE") {
        await db.project.update({
          where: { id: params.projectId },
          data: { currentSprintNumber: params.sprintNumber }
        });
      }

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            sprint: {
              number: sprint.number,
              name: sprint.name,
              status: sprint.status,
              goal: sprint.goal
            },
            message: `Sprint ${sprint.number} updated`
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to update sprint: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

server.tool(
  "state_assign_task_to_sprint",
  "Assign a task to a sprint",
  AssignTaskToSprintSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      // Get sprint ID
      const sprint = await db.sprint.findUnique({
        where: {
          projectId_number: {
            projectId: params.projectId,
            number: params.sprintNumber
          }
        }
      });

      if (!sprint) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "Sprint not found" }) }],
          isError: true
        };
      }

      const task = await db.task.update({
        where: { id: params.taskId },
        data: { sprintId: sprint.id }
      });

      // Update sprint task count
      await db.sprint.update({
        where: { id: sprint.id },
        data: {
          tasksPlanned: { increment: 1 }
        }
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            task: {
              id: task.id,
              title: task.title,
              sprintNumber: params.sprintNumber
            },
            message: `Task assigned to Sprint ${params.sprintNumber}`
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to assign task to sprint: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

// ============================================================================
// USER & LICENSE TOOLS
// ============================================================================

server.tool(
  "state_create_user",
  "Create a new user with license activation. The license key must exist and not be assigned to another user.",
  CreateUserSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      // Check if email already exists
      const existingUser = await db.user.findUnique({
        where: { email: params.email.toLowerCase() }
      });

      if (existingUser) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "Email already registered" }) }],
          isError: true
        };
      }

      // Find and validate license
      const license = await db.license.findUnique({
        where: { key: params.licenseKey }
      });

      if (!license) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "Invalid license key" }) }],
          isError: true
        };
      }

      if (license.userId) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "License key already in use" }) }],
          isError: true
        };
      }

      if (!license.isActive) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "License key is not active" }) }],
          isError: true
        };
      }

      if (license.expiresAt && new Date(license.expiresAt) < new Date()) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "License key has expired" }) }],
          isError: true
        };
      }

      // Hash password
      const passwordHash = await bcrypt.hash(params.password, 10);

      // Create user and link license
      const user = await db.user.create({
        data: {
          email: params.email.toLowerCase(),
          passwordHash,
          name: params.name,
          license: {
            connect: { id: license.id }
          }
        },
        include: { license: true }
      });

      // Update license activation timestamp
      await db.license.update({
        where: { id: license.id },
        data: { activatedAt: new Date() }
      });

      logger.info('user_created', {
        user_id: user.id,
        email: user.email,
        license_type: license.type,
        message: `User ${user.email} created with ${license.type} license`
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            user: {
              id: user.id,
              email: user.email,
              name: user.name,
              createdAt: user.createdAt
            },
            license: {
              type: user.license?.type,
              maxProjects: user.license?.maxProjects,
              expiresAt: user.license?.expiresAt
            }
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to create user: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

server.tool(
  "state_validate_login",
  "Validate user credentials and check license status. Returns user info and license details if valid.",
  ValidateLoginSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      // Find user by email
      const user = await db.user.findUnique({
        where: { email: params.email.toLowerCase() },
        include: { license: true }
      });

      if (!user) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "Invalid email or password" }) }],
          isError: true
        };
      }

      // Verify password
      const isValidPassword = await bcrypt.compare(params.password, user.passwordHash);
      if (!isValidPassword) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "Invalid email or password" }) }],
          isError: true
        };
      }

      // Check license status
      if (!user.license) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "No license associated with account" }) }],
          isError: true
        };
      }

      if (!user.license.isActive) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "License is not active" }) }],
          isError: true
        };
      }

      if (user.license.expiresAt && new Date(user.license.expiresAt) < new Date()) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "License has expired" }) }],
          isError: true
        };
      }

      logger.info('user_login', {
        user_id: user.id,
        email: user.email,
        license_type: user.license.type,
        message: `User ${user.email} logged in`
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            user: {
              id: user.id,
              email: user.email,
              name: user.name
            },
            license: {
              key: user.license.key,
              type: user.license.type,
              maxProjects: user.license.maxProjects,
              expiresAt: user.license.expiresAt,
              isActive: user.license.isActive
            }
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Login validation failed: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

server.tool(
  "state_get_user",
  "Get user by email or user ID",
  GetUserSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      if (!params.email && !params.userId) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "Either email or userId is required" }) }],
          isError: true
        };
      }

      const user = await db.user.findUnique({
        where: params.userId
          ? { id: params.userId }
          : { email: params.email?.toLowerCase() },
        include: {
          license: true,
          projects: {
            select: { id: true, name: true, status: true, currentPhaseType: true }
          }
        }
      });

      if (!user) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "User not found" }) }],
          isError: true
        };
      }

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            user: {
              id: user.id,
              email: user.email,
              name: user.name,
              createdAt: user.createdAt
            },
            license: user.license ? {
              type: user.license.type,
              maxProjects: user.license.maxProjects,
              expiresAt: user.license.expiresAt,
              isActive: user.license.isActive
            } : null,
            projectCount: user.projects.length,
            projects: user.projects
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to get user: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

server.tool(
  "state_check_project_limit",
  "Check if user can create a new project based on their license limits",
  CheckProjectLimitSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      const user = await db.user.findUnique({
        where: { id: params.userId },
        include: {
          license: true,
          projects: { select: { id: true } }
        }
      });

      if (!user) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "User not found" }) }],
          isError: true
        };
      }

      if (!user.license) {
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: true,
              canCreate: false,
              reason: "No license associated with account",
              currentCount: user.projects.length,
              maxAllowed: 0
            }, null, 2)
          }]
        };
      }

      const currentCount = user.projects.length;
      const maxAllowed = user.license.maxProjects;
      const canCreate = currentCount < maxAllowed;

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            canCreate,
            currentCount,
            maxAllowed,
            remaining: Math.max(0, maxAllowed - currentCount),
            licenseType: user.license.type,
            reason: canCreate ? null : `License limit reached (${currentCount}/${maxAllowed} projects)`
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to check project limit: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

server.tool(
  "state_create_license",
  "Create a new license key (admin operation)",
  CreateLicenseSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      // Check if key already exists
      const existing = await db.license.findUnique({
        where: { key: params.key }
      });

      if (existing) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "License key already exists" }) }],
          isError: true
        };
      }

      const license = await db.license.create({
        data: {
          key: params.key,
          type: params.type,
          maxProjects: params.maxProjects,
          expiresAt: params.expiresAt ? new Date(params.expiresAt) : null
        }
      });

      logger.info('license_created', {
        license_id: license.id,
        license_key: license.key,
        license_type: license.type,
        message: `License ${license.key} created`
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            license: {
              id: license.id,
              key: license.key,
              type: license.type,
              maxProjects: license.maxProjects,
              expiresAt: license.expiresAt,
              isActive: license.isActive
            }
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to create license: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

server.tool(
  "state_get_license",
  "Get license by key or user ID",
  GetLicenseSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      if (!params.key && !params.userId) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "Either key or userId is required" }) }],
          isError: true
        };
      }

      let license;
      if (params.key) {
        license = await db.license.findUnique({
          where: { key: params.key },
          include: { user: { select: { id: true, email: true, name: true } } }
        });
      } else {
        license = await db.license.findUnique({
          where: { userId: params.userId },
          include: { user: { select: { id: true, email: true, name: true } } }
        });
      }

      if (!license) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "License not found" }) }],
          isError: true
        };
      }

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            license: {
              id: license.id,
              key: license.key,
              type: license.type,
              maxProjects: license.maxProjects,
              expiresAt: license.expiresAt,
              isActive: license.isActive,
              activatedAt: license.activatedAt,
              user: license.user
            }
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to get license: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

// ============================================================================
// DECISIONS TOOLS
// ============================================================================

server.tool(
  "state_get_decisions",
  "Get architecture decisions for a project",
  GetDecisionsSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      const where: { projectId: string; status?: string } = { projectId: params.projectId };
      if (params.status) {
        where.status = params.status;
      }

      const decisions = await db.architectureDecision.findMany({
        where,
        orderBy: { proposedAt: "desc" }
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            decisions: decisions.map(d => ({
              id: d.id,
              adrNumber: d.adrNumber,
              title: d.title,
              category: d.category,
              context: d.context,
              decision: d.decision,
              status: d.status,
              options: d.options,
              selectedOption: d.selectedOption,
              consequences: d.consequences,
              alternatives: d.alternatives,
              claudeApproved: d.claudeApproved,
              chatgptApproved: d.chatgptApproved,
              geminiApproved: d.geminiApproved,
              humanApproved: d.humanApproved,
              votes: d.votes,
              proposedAt: d.proposedAt,
              decidedAt: d.decidedAt
            })),
            count: decisions.length
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to get decisions: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

server.tool(
  "state_get_iteration_history",
  "Get iteration history with consensus status for a project",
  GetIterationHistorySchema.shape,
  async (params) => {
    try {
      const db = getDb();

      const where: { phase: { projectId: string; type?: PhaseType } } = {
        phase: { projectId: params.projectId }
      };
      if (params.phaseType) {
        where.phase.type = params.phaseType as PhaseType;
      }

      const iterations = await db.iteration.findMany({
        where,
        include: {
          phase: {
            select: {
              type: true,
              status: true
            }
          }
        },
        orderBy: { createdAt: "desc" },
        take: params.limit || 10
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            iterations: iterations.map(i => ({
              id: i.id,
              phaseType: i.phase.type,
              phaseStatus: i.phase.status,
              number: i.number,
              claudeOutput: i.claudeOutput ? (i.claudeOutput.length > 200 ? i.claudeOutput.substring(0, 200) + '...' : i.claudeOutput) : null,
              chatgptReview: i.chatgptReview ? (i.chatgptReview.length > 200 ? i.chatgptReview.substring(0, 200) + '...' : i.chatgptReview) : null,
              geminiChallenge: i.geminiChallenge ? (i.geminiChallenge.length > 200 ? i.geminiChallenge.substring(0, 200) + '...' : i.geminiChallenge) : null,
              consensusStatus: i.consensusStatus,
              humanApproved: i.humanApproved,
              humanFeedback: i.humanFeedback,
              humanApprovedAt: i.humanApprovedAt,
              humanApprovedBy: i.humanApprovedBy,
              createdAt: i.createdAt
            })),
            count: iterations.length
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to get iteration history: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

// ============================================================================
// EXECUTION TRACKING TOOLS
// ============================================================================

server.tool(
  "state_create_execution",
  "Create a new execution record for a task. Returns execution ID to use for tracking steps and file changes.",
  CreateExecutionSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      // Get task to verify it exists
      const task = await db.task.findUnique({
        where: { id: params.taskId },
        include: {
          phase: { include: { project: true } },
          executions: { orderBy: { executionNumber: 'desc' }, take: 1 }
        }
      });

      if (!task) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "Task not found" }) }],
          isError: true
        };
      }

      // Calculate next execution number
      const nextNumber = task.executions.length > 0
        ? task.executions[0].executionNumber + 1
        : 1;

      // Create execution record
      const execution = await db.taskExecution.create({
        data: {
          taskId: params.taskId,
          executionNumber: nextNumber,
          status: 'IN_PROGRESS',
          startedAt: new Date()
        }
      });

      logger.info('execution_created', {
        project_id: task.phase.project.id,
        project_name: task.phase.project.name,
        task_id: params.taskId,
        task_title: task.title,
        execution_id: execution.id,
        execution_number: nextNumber,
        message: `Execution #${nextNumber} started for task "${task.title}"`
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            execution: {
              id: execution.id,
              taskId: execution.taskId,
              executionNumber: execution.executionNumber,
              status: execution.status,
              startedAt: execution.startedAt
            },
            message: `Execution #${nextNumber} created for task "${task.title}"`
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to create execution: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

server.tool(
  "state_update_execution_step",
  "Update or create an execution step with status and output. Use this to track real-time progress of each step.",
  UpdateExecutionStepSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      // Verify execution exists
      const execution = await db.taskExecution.findUnique({
        where: { id: params.executionId }
      });

      if (!execution) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "Execution not found" }) }],
          isError: true
        };
      }

      // Calculate timing
      const now = new Date();
      const isStarting = params.status === 'running';
      const isCompleting = params.status === 'completed' || params.status === 'failed';

      // Upsert step
      const step = await db.executionStep.upsert({
        where: {
          executionId_stepNumber: {
            executionId: params.executionId,
            stepNumber: params.stepNumber
          }
        },
        create: {
          executionId: params.executionId,
          stepNumber: params.stepNumber,
          stepName: params.stepName,
          status: params.status,
          output: params.output,
          errorOutput: params.errorOutput,
          startedAt: isStarting ? now : undefined
        },
        update: {
          stepName: params.stepName,
          status: params.status,
          output: params.output,
          errorOutput: params.errorOutput,
          startedAt: isStarting ? now : undefined,
          completedAt: isCompleting ? now : undefined,
          durationMs: isCompleting ? undefined : undefined // Will be calculated by trigger
        }
      });

      // Calculate duration if completing
      if (isCompleting && step.startedAt) {
        const durationMs = now.getTime() - step.startedAt.getTime();
        await db.executionStep.update({
          where: { id: step.id },
          data: { durationMs }
        });
      }

      logger.info('execution_step_updated', {
        execution_id: params.executionId,
        step_number: params.stepNumber,
        step_name: params.stepName,
        status: params.status,
        message: `Step ${params.stepNumber} (${params.stepName}): ${params.status}`
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            step: {
              id: step.id,
              executionId: step.executionId,
              stepNumber: step.stepNumber,
              stepName: step.stepName,
              status: step.status,
              startedAt: step.startedAt,
              completedAt: step.completedAt
            },
            message: `Step ${params.stepNumber} (${params.stepName}) updated to ${params.status}`
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to update execution step: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

server.tool(
  "state_record_file_change",
  "Record a file change during task execution. Track files created, modified, or deleted.",
  RecordFileChangeSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      // Verify execution exists
      const execution = await db.taskExecution.findUnique({
        where: { id: params.executionId }
      });

      if (!execution) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "Execution not found" }) }],
          isError: true
        };
      }

      // Create file change record
      const fileChange = await db.executionFileChange.create({
        data: {
          executionId: params.executionId,
          filePath: params.filePath,
          action: params.action,
          contentBefore: params.contentBefore,
          contentAfter: params.contentAfter,
          sizeBytes: params.sizeBytes
        }
      });

      logger.info('file_change_recorded', {
        execution_id: params.executionId,
        file_path: params.filePath,
        action: params.action,
        size_bytes: params.sizeBytes,
        message: `File ${params.action}: ${params.filePath}`
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            fileChange: {
              id: fileChange.id,
              executionId: fileChange.executionId,
              filePath: fileChange.filePath,
              action: fileChange.action,
              sizeBytes: fileChange.sizeBytes,
              timestamp: fileChange.timestamp
            },
            message: `File ${params.action}: ${params.filePath}`
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to record file change: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

server.tool(
  "state_complete_execution",
  "Mark an execution as complete with final status and results. Records AI outputs and consensus.",
  CompleteExecutionSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      // Get execution with task info
      const executionData = await db.taskExecution.findUnique({
        where: { id: params.executionId },
        include: {
          task: {
            include: {
              phase: { include: { project: true } }
            }
          }
        }
      });

      if (!executionData) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "Execution not found" }) }],
          isError: true
        };
      }

      // Calculate duration
      const now = new Date();
      const durationMs = now.getTime() - executionData.startedAt.getTime();

      // Update execution
      const execution = await db.taskExecution.update({
        where: { id: params.executionId },
        data: {
          status: params.status,
          completedAt: now,
          durationMs,
          codeGeneration: params.codeGeneration,
          chatgptReview: params.chatgptReview,
          geminiChallenge: params.geminiChallenge,
          consensusResult: params.consensusResult,
          chatgptApproved: params.chatgptApproved,
          geminiApproved: params.geminiApproved,
          consensusReached: params.consensusReached
        },
        include: {
          steps: { orderBy: { stepNumber: 'asc' } },
          fileChanges: { orderBy: { timestamp: 'asc' } }
        }
      });

      logger.info('execution_completed', {
        project_id: executionData.task.phase.project.id,
        project_name: executionData.task.phase.project.name,
        task_id: executionData.taskId,
        task_title: executionData.task.title,
        execution_id: params.executionId,
        execution_number: executionData.executionNumber,
        status: params.status,
        duration_ms: durationMs,
        consensus_reached: params.consensusReached,
        steps_count: execution.steps.length,
        file_changes_count: execution.fileChanges.length,
        message: `Execution #${executionData.executionNumber} ${params.status}: ${executionData.task.title}`
      });

      // 📊 LOG: Also emit consensus_reached event for dashboard tracking
      if (params.consensusReached) {
        logger.logConsensusReached(
          executionData.task.phase.project.id,
          executionData.task.phase.project.name,
          executionData.task.phase.type,
          executionData.executionNumber,
          'APPROVED',
          true, // Claude approved (implicit - code was generated)
          params.chatgptApproved ?? false,
          params.geminiApproved ?? false
        );
      }

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            execution: {
              id: execution.id,
              taskId: execution.taskId,
              executionNumber: execution.executionNumber,
              status: execution.status,
              startedAt: execution.startedAt,
              completedAt: execution.completedAt,
              durationMs: execution.durationMs,
              consensusReached: execution.consensusReached,
              stepsCount: execution.steps.length,
              fileChangesCount: execution.fileChanges.length
            },
            message: `Execution #${executionData.executionNumber} completed with status: ${params.status}`
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to complete execution: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

server.tool(
  "state_get_executions",
  "Get execution history for a task. Returns list of past executions with summary info.",
  GetExecutionsSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      const executions = await db.taskExecution.findMany({
        where: { taskId: params.taskId },
        orderBy: { executionNumber: 'desc' },
        take: params.limit || 10,
        include: {
          _count: {
            select: { steps: true, fileChanges: true }
          }
        }
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            executions: executions.map(e => ({
              id: e.id,
              executionNumber: e.executionNumber,
              status: e.status,
              startedAt: e.startedAt,
              completedAt: e.completedAt,
              durationMs: e.durationMs,
              consensusReached: e.consensusReached,
              chatgptApproved: e.chatgptApproved,
              geminiApproved: e.geminiApproved,
              // Include feedback fields for iteration counting
              chatgptReview: e.chatgptReview,
              geminiChallenge: e.geminiChallenge,
              stepsCount: e._count.steps,
              fileChangesCount: e._count.fileChanges
            })),
            totalCount: executions.length
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to get executions: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

// New tool to get task executions with full review feedback
server.tool(
  "state_get_task_executions",
  "Get execution history for a task including ChatGPT reviews and Gemini challenges for feedback iteration.",
  GetExecutionsSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      const executions = await db.taskExecution.findMany({
        where: { taskId: params.taskId },
        orderBy: { executionNumber: 'asc' }, // Chronological order for feedback history
        take: params.limit || 10,
        select: {
          id: true,
          executionNumber: true,
          status: true,
          chatgptReview: true,
          geminiChallenge: true,
          chatgptApproved: true,
          geminiApproved: true,
          consensusReached: true,
          startedAt: true,
          completedAt: true,
        }
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            executions: executions.map(e => ({
              id: e.id,
              executionNumber: e.executionNumber,
              status: e.status,
              chatgptReview: e.chatgptReview,
              geminiChallenge: e.geminiChallenge,
              chatgptApproved: e.chatgptApproved,
              geminiApproved: e.geminiApproved,
              consensusReached: e.consensusReached,
              startedAt: e.startedAt,
              completedAt: e.completedAt,
            })),
            totalCount: executions.length
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to get task executions: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

server.tool(
  "state_get_execution_detail",
  "Get detailed execution info including all steps, file changes, and AI outputs.",
  GetExecutionDetailSchema.shape,
  async (params) => {
    try {
      const db = getDb();

      const execution = await db.taskExecution.findUnique({
        where: { id: params.executionId },
        include: {
          task: {
            select: { id: true, title: true, description: true }
          },
          steps: { orderBy: { stepNumber: 'asc' } },
          fileChanges: { orderBy: { timestamp: 'asc' } }
        }
      });

      if (!execution) {
        return {
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "Execution not found" }) }],
          isError: true
        };
      }

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            execution: {
              id: execution.id,
              taskId: execution.taskId,
              task: execution.task,
              executionNumber: execution.executionNumber,
              status: execution.status,
              startedAt: execution.startedAt,
              completedAt: execution.completedAt,
              durationMs: execution.durationMs,
              codeGeneration: execution.codeGeneration,
              chatgptReview: execution.chatgptReview,
              geminiChallenge: execution.geminiChallenge,
              consensusResult: execution.consensusResult,
              chatgptApproved: execution.chatgptApproved,
              geminiApproved: execution.geminiApproved,
              consensusReached: execution.consensusReached,
              steps: execution.steps.map(s => ({
                id: s.id,
                stepNumber: s.stepNumber,
                stepName: s.stepName,
                status: s.status,
                output: s.output,
                errorOutput: s.errorOutput,
                startedAt: s.startedAt,
                completedAt: s.completedAt,
                durationMs: s.durationMs
              })),
              fileChanges: execution.fileChanges.map(f => ({
                id: f.id,
                filePath: f.filePath,
                action: f.action,
                sizeBytes: f.sizeBytes,
                timestamp: f.timestamp,
                hasContentBefore: !!f.contentBefore,
                hasContentAfter: !!f.contentAfter
              }))
            }
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('error', { message: `Failed to get execution detail: ${error}` });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: String(error) }) }],
        isError: true
      };
    }
  }
);

// ============================================================================
// START SERVER
// ============================================================================

async function main() {
  // Check database connection
  const dbConnected = await checkDbConnection();
  if (!dbConnected) {
    console.error("Failed to connect to database. Check DATABASE_URL.");
    process.exit(1);
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error("Project State MCP Server started successfully");
  console.error("Available tools: state_create_project, state_get_project, state_get_phase, state_start_phase, state_advance_phase, state_update_phase_max_iterations, state_create_iteration, state_record_review, state_record_consensus, state_record_human_approval, state_save_artifact, state_get_artifact, state_register_agent, state_get_agents, state_create_task, state_update_task, state_get_tasks, state_run_quality_gate, state_link_brownfield_analysis, state_get_brownfield_projects, state_create_sprint, state_get_sprint, state_get_sprints, state_start_sprint, state_complete_sprint, state_update_sprint, state_assign_task_to_sprint, state_create_user, state_validate_login, state_get_user, state_check_project_limit, state_create_license, state_get_license, state_get_decisions, state_get_iteration_history, state_create_execution, state_update_execution_step, state_record_file_change, state_complete_execution, state_get_executions, state_get_execution_detail");
}

// Handle shutdown
process.on("SIGINT", async () => {
  await logger.close();
  await disconnectDb();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  await logger.close();
  await disconnectDb();
  process.exit(0);
});

main().catch(async (error) => {
  console.error("Failed to start server:", error);
  await disconnectDb();
  process.exit(1);
});