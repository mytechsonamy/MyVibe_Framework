// Load environment variables from .env file
import 'dotenv/config';

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import {
  PHASE_CONFIGS,
  SPRINT_CONFIG,
  COMMAND_MAP,
  RESPONSE_TEMPLATES,
  PhaseType
} from "./workflow.js";

import {
  InitProjectSchema,
  StatusSchema,
  ContinueSchema,
  ReviewCycleSchema,
  SprintSummarySchema,
  ParseCommandSchema,
  NextActionSchema,
  ValidateAdvanceSchema,
  RunAIReviewSchema,
  GetAgentsSchema,
  ValidateAgentsSchema,
  GetAgentContextSchema,
  GenerateDocsSchema,
  GenerateChangelogSchema,
  RollbackSchema,
  CheckDeploymentHealthSchema
} from "./schemas/orchestrator.js";

import {
  loadProjectAgents,
  getProjectAgentByType,
  generateAgentContext,
  getAgentSystemPrompt,
  ProjectAgent
} from "./agent-loader.js";

import {
  validatePhaseAdvancement,
  generateEnforcementReport,
  getRequiredActions,
  PHASE_PREREQUISITES,
  PhaseState,
  ProjectState
} from "./enforcement.js";

import {
  AGENT_REGISTRY,
  AgentType,
  getAgentsByPhase,
  getAgentsForTechStack,
  generateAgentRegistrationSequence,
  validateAgentRegistration
} from "./agents.js";

import {
  generatePhaseDocuments,
  generateDocumentWriteSequence,
  generateChangelog,
  DocumentInput
} from "./documentation.js";

const server = new McpServer({
  name: "sdlc-orchestrator-mcp-server",
  version: "1.0.0"
});

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function getPhaseConfig(phase: string): typeof PHASE_CONFIGS[PhaseType] | null {
  return PHASE_CONFIGS[phase as PhaseType] || null;
}

function generateToolCallSequence(phase: PhaseType, action: string): string[] {
  const config = PHASE_CONFIGS[phase];
  
  switch (action) {
    case "start_iteration":
      return [
        "state_create_iteration",
        "// Claude creates artifact content",
        "state_save_artifact",
        "dev_file_write"
      ];
    
    case "run_review":
      return [
        "ai_review_artifact (ChatGPT)",
        "ai_challenge_artifact (Gemini)",
        "state_record_review",
        "ai_check_consensus",
        "state_record_consensus"
      ];
    
    case "iterate":
      return [
        "// Claude revises based on feedback",
        "state_save_artifact",
        "dev_file_write",
        "ai_review_artifact",
        "ai_challenge_artifact",
        "state_record_consensus"
      ];
    
    case "advance_phase":
      return [
        "state_record_human_approval",
        "dev_git_commit",
        "state_advance_phase"
      ];
    
    case "execute_task":
      return [
        "state_update_task (IN_PROGRESS)",
        "dev_file_write (code)",
        "state_update_task (COMPLETED)",
        "state_run_quality_gate"
      ];
    
    case "complete_sprint":
      return [
        "dev_git_commit",
        "// Summary report"
      ];
    
    default:
      return config.toolsUsed;
  }
}

// ============================================================================
// TOOLS
// ============================================================================

server.tool(
  "sdlc_init",
  "Initialize a new SDLC project - creates project, workspace, git repo, and organized folder structure. Supports GREENFIELD (new) and BROWNFIELD (existing codebase) projects.",
  InitProjectSchema.shape,
  async (params) => {
    const workspaceName = params.name.toLowerCase().replace(/\s+/g, "-");
    // Auto-detect BROWNFIELD if existingRepoPath is provided
    const projectType = params.existingRepoPath
      ? "BROWNFIELD"
      : (params.type || "GREENFIELD");
    const isBrownfield = projectType === "BROWNFIELD";

    // Validate brownfield projects have existingRepoPath
    if (isBrownfield && !params.existingRepoPath) {
      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: false,
            error: "BROWNFIELD projects require 'existingRepoPath' to be specified",
            hint: "Provide the path to the existing repository you want to analyze",
            example: {
              name: params.name,
              description: params.description,
              techStack: params.techStack,
              type: "BROWNFIELD",
              existingRepoPath: "/path/to/existing/repo"
            }
          }, null, 2)
        }],
        isError: true
      };
    }

    // Define folder structure for the project
    const folderStructure = {
      description: "Project folder organization",
      directories: [
        "docs/01-requirements",
        "docs/02-design",
        "docs/03-architecture",
        "docs/04-planning",
        "docs/05-development",
        "docs/06-testing",
        "docs/07-deployment",
        "docs/agents",  // Agent definitions for project-specific agents
        "src",
        "tests",
        ".sdlc"
      ],
      purposeMap: {
        "docs/01-requirements": "Requirements documents, user stories, NFRs",
        "docs/02-design": "Wireframes, mockups, design tokens, component maps",
        "docs/03-architecture": "Architecture decisions, C4 diagrams, API contracts",
        "docs/04-planning": "Epic breakdown, task lists, sprint plans",
        "docs/05-development": "Development notes, code documentation",
        "docs/06-testing": "Test plans, test results, coverage reports",
        "docs/07-deployment": "Deployment guides, runbooks, release notes",
        "docs/agents": "Project-specific agent definitions (*.md)",
        "src": "Source code",
        "tests": "Test files",
        ".sdlc": "SDLC metadata and state files"
      }
    };

    // Build init sequence based on project type
    const commonSteps = [
      {
        step: 1,
        action: "Create project in database",
        tool: "state_create_project",
        params: {
          name: params.name,
          description: params.description,
          techStack: params.techStack,
          maxIterationsPerPhase: params.maxIterationsPerPhase || 10,
          type: projectType,
          existingRepoPath: params.existingRepoPath
        }
      },
      {
        step: 2,
        action: "Create workspace folder",
        tool: "dev_create_workspace",
        params: {
          projectId: "{{PROJECT_ID}}",
          name: workspaceName,
          description: params.description,
          techStack: params.techStack
        }
      },
      {
        step: 3,
        action: "Create project folder structure",
        tool: "dev_exec_command",
        params: {
          projectId: "{{PROJECT_ID}}",
          command: `mkdir -p ${folderStructure.directories.join(" ")}`
        },
        note: "Creates organized directory structure for all SDLC phases"
      },
      {
        step: 4,
        action: "Create .sdlc/config.json with project metadata",
        tool: "dev_file_write",
        params: {
          projectId: "{{PROJECT_ID}}",
          path: ".sdlc/config.json",
          content: JSON.stringify({
            projectId: "{{PROJECT_ID}}",
            projectName: params.name,
            projectType: projectType,
            createdAt: new Date().toISOString(),
            techStack: params.techStack,
            existingRepoPath: params.existingRepoPath,
            nfrs: params.nfrs || {
              maxResponseTime: "200ms",
              concurrentUsers: 10000,
              uptime: "99.9%"
            },
            folderStructure: folderStructure.purposeMap
          }, null, 2)
        }
      },
      {
        step: 5,
        action: "Create initial README.md",
        tool: "dev_file_write",
        params: {
          projectId: "{{PROJECT_ID}}",
          path: "README.md",
          content: `# ${params.name}\n\n${params.description}\n\n## Project Type\n\n${isBrownfield ? `**BROWNFIELD** - Modernizing existing codebase at: \`${params.existingRepoPath}\`` : '**GREENFIELD** - New project'}\n\n## Project Structure\n\n\`\`\`\n${folderStructure.directories.map(d => d + "/").join("\n")}\n\`\`\`\n\n## Tech Stack\n\n${params.techStack.map(t => `- ${t}`).join("\n")}\n\n## SDLC Status\n\nThis project follows the MyVibe SDLC framework with AI-assisted development.\n\nCurrent Phase: REQUIREMENTS\n`
        }
      },
      {
        step: 6,
        action: "Initialize git repository",
        tool: "dev_git_init",
        params: {
          projectId: "{{PROJECT_ID}}",
          initialBranch: "main"
        }
      },
      {
        step: 7,
        action: "Create .gitignore",
        tool: "dev_file_write",
        params: {
          projectId: "{{PROJECT_ID}}",
          path: ".gitignore",
          content: "node_modules/\n.env\n.env.local\n*.log\ndist/\nbuild/\n.DS_Store\n.sdlc/state.json\n"
        }
      },
      {
        step: 8,
        action: "Initial commit",
        tool: "dev_git_commit",
        params: {
          projectId: "{{PROJECT_ID}}",
          message: `Initial project setup - ${projectType} project with SDLC folder structure`
        }
      }
    ];

    // Brownfield-specific steps
    const brownfieldSteps = isBrownfield ? [
      {
        step: 9,
        action: "Run repo-indexer to analyze existing codebase",
        tool: "mcp__repo-indexer__index_repository",
        params: {
          repoPath: params.existingRepoPath,
          projectId: "{{PROJECT_ID}}"
        },
        storeResultAs: "repoIndexResult",
        note: "Analyzes existing codebase structure, dependencies, and symbols"
      },
      {
        step: 10,
        action: "Run context-orchestrator to create context plan",
        tool: "mcp__context-orchestrator__create_context_plan",
        params: {
          projectId: "{{PROJECT_ID}}",
          repoPath: params.existingRepoPath
        },
        storeResultAs: "contextPlanResult",
        note: "Creates token-aware context retrieval plan for large codebase"
      },
      {
        step: 11,
        action: "Link brownfield analysis to project",
        tool: "state_link_brownfield_analysis",
        params: {
          projectId: "{{PROJECT_ID}}",
          repoIndexId: "{{repoIndexResult.indexId}}",
          contextPlanId: "{{contextPlanResult.planId}}",
          analyzedTechStack: "{{repoIndexResult.detectedTechnologies}}",
          analyzedSymbolCount: "{{repoIndexResult.symbolCount}}",
          analyzedFileCount: "{{repoIndexResult.fileCount}}",
          hotspotCount: "{{repoIndexResult.hotspotCount}}"
        },
        note: "Links all analysis results to project for tracking"
      },
      {
        step: 12,
        action: "Start REQUIREMENTS phase with codebase context",
        tool: "state_start_phase",
        params: {
          projectId: "{{PROJECT_ID}}",
          phaseType: "REQUIREMENTS"
        }
      }
    ] : [
      {
        step: 9,
        action: "Start REQUIREMENTS phase",
        tool: "state_start_phase",
        params: {
          projectId: "{{PROJECT_ID}}",
          phaseType: "REQUIREMENTS"
        }
      }
    ];

    const initSequence = {
      description: `${isBrownfield ? 'Brownfield' : 'Greenfield'} SDLC Project: ${params.name}`,
      projectType,
      existingRepoPath: params.existingRepoPath,
      steps: [...commonSteps, ...brownfieldSteps],
      folderStructure,
      nextAction: isBrownfield
        ? "After analysis completes, use `sdlc_continue` to begin requirements with codebase context."
        : "Begin requirements gathering. Use `sdlc_continue` to proceed.",
      nfrs: params.nfrs || {
        maxResponseTime: "200ms",
        concurrentUsers: 10000,
        uptime: "99.9%"
      }
    };

    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          success: true,
          projectType,
          message: isBrownfield
            ? `Execute these steps to initialize BROWNFIELD project. The existing codebase at "${params.existingRepoPath}" will be analyzed.`
            : "Execute these steps in order to initialize the GREENFIELD project:",
          initSequence,
          folderStructure,
          hint: isBrownfield
            ? "Brownfield projects automatically analyze the existing codebase. Analysis results are linked to the project for tracking."
            : "After running these tools, use `sdlc_continue` with the projectId to proceed.",
          brownfieldInfo: isBrownfield ? {
            existingRepoPath: params.existingRepoPath,
            analysisTools: [
              "repo-indexer: Analyzes code structure and dependencies",
              "context-orchestrator: Creates token-aware context plan",
              "hotspot-analyzer: Identifies high-risk areas (optional)",
              "arch-guardrails: Validates architecture patterns (optional)"
            ],
            stateTracking: "All analysis results are linked to project via state_link_brownfield_analysis"
          } : undefined
        }, null, 2)
      }]
    };
  }
);

server.tool(
  "sdlc_status",
  "Get comprehensive project status with next action recommendation",
  StatusSchema.shape,
  async (params) => {
    // This tool returns what information to gather and display
    const statusQuery = {
      description: "Gather project status",
      gather: [
        {
          tool: "state_get_project",
          params: { projectId: params.projectId },
          extract: ["status", "currentPhase", "phases"]
        },
        {
          tool: "state_get_phase",
          params: { projectId: params.projectId },
          extract: ["status", "currentIteration", "maxIterations"]
        },
        {
          tool: "state_get_tasks",
          params: { projectId: params.projectId },
          extract: ["total", "completed", "pending", "inProgress"]
        },
        {
          tool: "dev_file_list",
          params: { projectId: params.projectId, recursive: true },
          extract: ["files", "count"]
        }
      ],
      displayFormat: `
📊 **Proje Durumu**

| Alan | Değer |
|------|-------|
| Faz | {{currentPhase}} |
| İterasyon | {{currentIteration}}/{{maxIterations}} |
| Tasks | {{completed}}/{{total}} tamamlandı |
| Dosyalar | {{fileCount}} dosya |

**Sonraki Adım:** {{nextAction}}
`
    };

    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          success: true,
          message: "Execute these queries to get status:",
          statusQuery,
          shortCommands: {
            "devam/d": "Continue to next step",
            "durum/s": "Show this status",
            "tasks/t": "List all tasks",
            "dosyalar/f": "List workspace files",
            "review": "Run AI review cycle",
            "yardım/?": "Show help"
          }
        }, null, 2)
      }]
    };
  }
);

server.tool(
  "sdlc_continue",
  "Continue to the next logical step in the SDLC workflow (auto-determines action). Returns EXECUTABLE DIRECTIVE that MUST be followed.",
  ContinueSchema.shape,
  async (params) => {
    // This tool returns an EXECUTABLE DIRECTIVE - Claude MUST execute these steps automatically

    const projectId = params.projectId;
    const feedback = params.feedback;

    // Build execution sequence based on phase
    const executionDirective = {
      type: "EXECUTABLE_DIRECTIVE",
      autoExecute: true,
      description: "Execute the following steps in order. Do NOT ask user for confirmation.",

      // Step 1: Always start by getting current state
      prerequisite: {
        description: "First, get current phase state to determine which branch to execute",
        tool: "mcp__project-state__state_get_phase",
        params: { projectId },
        storeResultAs: "phaseState"
      },

      // Decision branches based on phase state
      branches: {
        // When phase has no iteration yet
        "NO_ITERATION": {
          condition: "phaseState.latestIteration === null || phaseState.currentIteration === 0",
          action: "CREATE_ITERATION",
          steps: [
            {
              step: 1,
              tool: "mcp__project-state__state_create_iteration",
              params: { projectId, claudeOutput: "Starting new iteration" },
              description: "Create new iteration for current phase"
            }
          ],
          nextAction: "After creating iteration, create/update artifact and run AI review"
        },

        // When iteration exists but no AI review done
        "ITERATION_NO_REVIEW": {
          condition: "phaseState.latestIteration && !phaseState.latestIteration.chatgptReview",
          action: "RUN_AI_REVIEW",
          steps: [
            {
              step: 1,
              tool: "mcp__ai-gateway__ai_review_artifact",
              params: { projectId, projectName: "{{projectName}}", artifactType: "{{artifactType}}", artifact: "{{artifactContent}}", phase: "{{currentPhase}}" },
              description: "Get ChatGPT review",
              storeResultAs: "chatgptReview"
            },
            {
              step: 2,
              tool: "mcp__ai-gateway__ai_challenge_artifact",
              params: { projectId, projectName: "{{projectName}}", artifactType: "{{artifactType}}", artifact: "{{artifactContent}}", phase: "{{currentPhase}}" },
              description: "Get Gemini challenge",
              storeResultAs: "geminiChallenge"
            },
            {
              step: 3,
              tool: "mcp__project-state__state_record_review",
              params: { projectId, iterationNumber: "{{currentIteration}}", chatgptReview: "{{chatgptReview}}", geminiChallenge: "{{geminiChallenge}}" },
              description: "Record both reviews"
            },
            {
              step: 4,
              tool: "mcp__ai-gateway__ai_check_consensus",
              params: { artifact: "{{artifactContent}}", artifactType: "{{artifactType}}", chatgptReview: "{{chatgptReview}}", geminiChallenge: "{{geminiChallenge}}" },
              description: "Check if consensus reached",
              storeResultAs: "consensusResult"
            },
            {
              step: 5,
              tool: "mcp__project-state__state_record_consensus",
              params: { projectId, iterationNumber: "{{currentIteration}}", claudeApproved: true, chatgptApproved: "{{consensusResult.chatgpt.approved}}", geminiApproved: "{{consensusResult.gemini.approved}}" },
              description: "Record consensus status"
            }
          ],
          nextAction: "Based on consensus result, either proceed to human approval or auto-iterate"
        },

        // When consensus needs revision (not approved)
        "CONSENSUS_NEEDS_REVISION": {
          condition: "consensusResult.consensus.status === 'NEEDS_REVISION' || consensusResult.consensus.status === 'rejected'",
          action: "AUTO_NEGOTIATE_AND_ITERATE",
          autoProcess: true,
          note: "DO NOT ask user. Execute automatically.",
          steps: [
            {
              step: 1,
              tool: "mcp__ai-gateway__ai_negotiate",
              params: { projectId, projectName: "{{projectName}}", artifact: "{{artifactContent}}", artifactType: "{{artifactType}}", disagreements: "{{consensusResult.disagreements.items}}", currentIteration: "{{currentIteration}}", maxIterations: "{{maxIterations}}" },
              description: "Negotiate disagreements between AI agents",
              storeResultAs: "negotiationResult"
            },
            {
              step: 2,
              condition: "negotiationResult.consensusReached",
              action: "Proceed to human approval",
              elseAction: "Create new iteration and repeat review cycle"
            }
          ]
        },

        // When consensus approved, auto-proceed to phase advancement
        "CONSENSUS_APPROVED": {
          condition: "consensusResult.consensus.status === 'APPROVED'",
          action: "AUTO_ADVANCE_PHASE",
          message: "✅ AI Consensus sağlandı. Faz geçişi için otomatik ilerleniyor.",
          autoSteps: [
            "1. Artifact'ı kaydet (state_save_artifact)",
            "2. sdlc_validate_advance ile kontrol et",
            "3. sdlc_next ile sonraki faza geç (human approval orada alınacak)"
          ]
        },

        // Design phase - create wireframes, mockups, design tokens
        "DESIGN_WORKFLOW": {
          condition: "phaseState.type === 'DESIGN'",
          action: "EXECUTE_DESIGN",
          steps: [
            {
              step: 1,
              tool: "mcp__project-state__state_get_artifact",
              params: { projectId, type: "REQUIREMENTS" },
              description: "Get requirements artifact for design reference",
              storeResultAs: "requirementsArtifact"
            },
            {
              step: 2,
              tool: "mcp__figma-mcp-connector__design_create_file",
              params: { projectId, name: "{{projectName}}-design" },
              description: "Create Figma design file",
              storeResultAs: "designFile"
            },
            {
              step: 3,
              tool: "mcp__figma-mcp-connector__design_create_frame",
              params: { projectId, fileId: "{{designFile.fileId}}", name: "Wireframes" },
              description: "Create wireframe frames for each screen",
              storeResultAs: "wireframes"
            },
            {
              step: 4,
              tool: "mcp__figma-mcp-connector__design_add_component",
              params: { projectId, fileId: "{{designFile.fileId}}" },
              description: "Add UI components to frames"
            },
            {
              step: 5,
              tool: "mcp__figma-mcp-connector__design_create_flow",
              params: { projectId, fileId: "{{designFile.fileId}}" },
              description: "Create user flow connections between screens",
              storeResultAs: "userFlow"
            },
            {
              step: 6,
              tool: "mcp__figma-mcp-connector__design_extract_tokens",
              params: { projectId, fileId: "{{designFile.fileId}}" },
              description: "Extract design tokens (colors, typography, spacing)",
              storeResultAs: "designTokens"
            },
            {
              step: 7,
              tool: "mcp__figma-mcp-connector__design_export_tokens",
              params: { projectId, tokens: "{{designTokens}}", format: "json" },
              description: "Export design tokens to JSON file"
            },
            {
              step: 8,
              tool: "mcp__figma-mcp-connector__design_review_accessibility",
              params: { projectId, fileId: "{{designFile.fileId}}" },
              description: "Run accessibility review on designs",
              storeResultAs: "accessibilityReview"
            },
            {
              step: 9,
              tool: "mcp__figma-mcp-connector__design_review_consistency",
              params: { projectId, fileId: "{{designFile.fileId}}" },
              description: "Run design consistency review",
              storeResultAs: "consistencyReview"
            },
            {
              step: 10,
              tool: "mcp__figma-mcp-connector__design_generate_component_map",
              params: { projectId, fileId: "{{designFile.fileId}}" },
              description: "Generate component map from designs",
              storeResultAs: "componentMap"
            },
            {
              step: 11,
              tool: "mcp__project-state__state_save_artifact",
              params: { projectId, type: "WIREFRAMES", content: "{{wireframes}}", title: "UI Wireframes" },
              description: "Save wireframes artifact"
            },
            {
              step: 12,
              description: "Run AI review cycle on design artifacts",
              action: "Call sdlc_run_ai_review with artifactType='wireframes'"
            }
          ],
          note: "DESIGN phase creates wireframes, mockups, design tokens and component maps using Figma MCP connector"
        },

        // Development phase - check for pending tasks
        // IMPORTANT: DEVELOPMENT uses task-level executions, NOT phase iterations
        "DEVELOPMENT_TASKS": {
          condition: "phaseState.type === 'DEVELOPMENT' && phaseState.tasks.pending > 0",
          action: "EXECUTE_DEVELOPMENT",
          iterationModel: {
            type: "TASK_EXECUTION",
            description: "Each task has its own execution iterations. Phase iteration counter is NOT used.",
            maxExecutionsPerTask: 10,
            consensusRequired: true
          },
          steps: [
            {
              step: 1,
              tool: "mcp__project-state__state_get_tasks",
              params: { projectId, status: "PENDING" },
              description: "Get pending tasks",
              storeResultAs: "pendingTasks"
            },
            {
              step: 2,
              tool: "mcp__project-state__state_update_task",
              params: { taskId: "{{pendingTasks[0].id}}", status: "IN_PROGRESS" },
              description: "Mark task as IN_PROGRESS"
            },
            {
              step: 3,
              tool: "mcp__project-state__state_create_execution",
              params: { taskId: "{{pendingTasks[0].id}}" },
              description: "Create execution record for this task iteration",
              storeResultAs: "execution",
              note: "This tracks the iteration at TASK level, not PHASE level"
            },
            {
              step: 4,
              condition: "pendingTasks.length > 0",
              description: "Get agent context for the task's assigned agent type",
              tool: "mcp__sdlc-orchestrator__sdlc_get_agent_context",
              params: {
                workspacePath: "{{workspacePath}}",
                agentType: "{{pendingTasks[0].agentType}}",
                taskDescription: "{{pendingTasks[0].description}}"
              },
              storeResultAs: "agentContext",
              note: "This provides the agent's system prompt and instructions"
            },
            {
              step: 5,
              description: "Execute the task using the agent's system prompt as context",
              action: "Apply agentContext.systemPrompt when implementing the task",
              substeps: [
                "5a. Update execution step: Code Generation (state_update_execution_step)",
                "5b. Write code to workspace (dev_file_write)",
                "5c. Update execution step: completed"
              ]
            },
            {
              step: 6,
              description: "Run AI review cycle on generated code",
              tool: "mcp__ai-gateway__ai_review_artifact",
              params: {
                projectId,
                artifactType: "code",
                artifact: "{{generatedCode}}",
                taskTitle: "{{pendingTasks[0].title}}"
              },
              storeResultAs: "chatgptReview"
            },
            {
              step: 7,
              tool: "mcp__ai-gateway__ai_challenge_artifact",
              params: {
                projectId,
                artifactType: "code",
                artifact: "{{generatedCode}}",
                taskTitle: "{{pendingTasks[0].title}}"
              },
              storeResultAs: "geminiChallenge"
            },
            {
              step: 8,
              tool: "mcp__project-state__state_complete_execution",
              params: {
                executionId: "{{execution.executionId}}",
                status: "COMPLETED",
                codeGeneration: "{{generatedCode}}",
                chatgptReview: "{{chatgptReview}}",
                geminiChallenge: "{{geminiChallenge}}",
                chatgptApproved: "{{chatgptReview.approved}}",
                geminiApproved: "{{geminiChallenge.approved}}",
                consensusReached: "{{chatgptReview.approved && geminiChallenge.approved}}"
              },
              description: "Complete execution with review results"
            },
            {
              step: 9,
              condition: "consensusReached",
              tool: "mcp__project-state__state_update_task",
              params: { taskId: "{{pendingTasks[0].id}}", status: "COMPLETED" },
              description: "Mark task as COMPLETED if consensus reached",
              elseAction: {
                description: "If no consensus, check execution count",
                condition: "execution.executionNumber < 10",
                action: "Create new execution and retry (go back to step 3)",
                maxIterationsAction: "Request human approval for this task"
              }
            }
          ],
          note: "DEVELOPMENT iterations are tracked per-task via state_create_execution, NOT via state_create_iteration"
        },

        // Development phase complete - all tasks done, advance to TESTING
        "DEVELOPMENT_COMPLETE": {
          condition: "phaseState.type === 'DEVELOPMENT' && phaseState.tasks.pending === 0 && phaseState.tasks.completed > 0",
          action: "ADVANCE_TO_TESTING",
          steps: [
            {
              step: 1,
              description: "All development tasks completed. Advancing to TESTING phase.",
              tool: "mcp__project-state__state_advance_phase",
              params: { projectId, force: true },
              note: "Development complete - moving to TESTING"
            },
            {
              step: 2,
              tool: "mcp__project-state__state_start_phase",
              params: { projectId, phaseType: "TESTING" },
              description: "Start TESTING phase"
            }
          ],
          message: "All 10 development tasks completed. Advancing to TESTING phase for quality gate validation."
        }
      },

      // Critical rules for autonomous operation
      autonomousRules: {
        principle: "MINIMIZE USER INTERRUPTION",
        mandatory: [
          "EXECUTE all steps automatically without asking user",
          "When consensus fails: AUTO-negotiate and AUTO-iterate",
          "Do NOT show options menu - just execute",
          "Do NOT ask 'how to proceed' - follow the branch logic",
          "ONLY stop for user input when: (1) consensus APPROVED and need human approval, or (2) max iterations with CRITICAL issues"
        ],
        maxIterations: {
          REQUIREMENTS: 5,
          DESIGN: 5,
          ARCHITECTURE: 4,
          PLANNING: 3,
          DEVELOPMENT: 10
        }
      },

      feedback
    };

    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          success: true,
          directive: executionDirective,
          message: "⚡ EXECUTABLE DIRECTIVE: Follow the steps above automatically. Do NOT ask user for confirmation between steps."
        }, null, 2)
      }]
    };
  }
);

server.tool(
  "sdlc_review",
  "Run the AI review cycle (ChatGPT review + Gemini challenge + consensus)",
  ReviewCycleSchema.shape,
  async (params) => {
    const reviewSequence = {
      description: `AI Review Cycle for ${params.artifactType}`,
      steps: [
        {
          step: 1,
          action: "Get artifact content",
          tool: "state_get_artifact",
          params: { projectId: params.projectId, type: params.artifactType.toUpperCase() }
        },
        {
          step: 2,
          action: "ChatGPT Review",
          tool: "ai_review_artifact",
          params: {
            artifact: "{{artifact_content}}",
            artifactType: params.artifactType,
            role: "reviewer"
          },
          expectOutput: ["approved", "feedback", "severity"]
        },
        {
          step: 3,
          action: "Gemini Challenge",
          tool: "ai_challenge_artifact",
          params: {
            artifact: "{{artifact_content}}",
            artifactType: params.artifactType,
            role: "challenger"
          },
          expectOutput: ["approved", "challenges", "edge_cases"]
        },
        {
          step: 4,
          action: "Record reviews",
          tool: "state_record_review",
          params: {
            projectId: params.projectId,
            iterationNumber: "{{current_iteration}}",
            chatgptReview: "{{chatgpt_response}}",
            geminiChallenge: "{{gemini_response}}"
          }
        },
        {
          step: 5,
          action: "Check consensus",
          tool: "ai_check_consensus",
          params: {
            artifact: "{{artifact_content}}",
            artifactType: params.artifactType,
            chatgptReview: "{{chatgpt_response}}",
            geminiChallenge: "{{gemini_response}}"
          }
        },
        {
          step: 6,
          action: "Record consensus",
          tool: "state_record_consensus",
          params: {
            projectId: params.projectId,
            iterationNumber: "{{current_iteration}}",
            claudeApproved: true,
            chatgptApproved: "{{chatgpt_approved}}",
            geminiApproved: "{{gemini_approved}}"
          }
        }
      ],
      
      outcomeHandling: {
        "all_approved": "Ready for human approval. Ask user to confirm.",
        "partial_approval": "Show feedback summary. Ask: `devam` to iterate or `detay` for more info.",
        "all_rejected": "Major revision needed. Show critical issues."
      }
    };

    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          success: true,
          message: "Execute AI review cycle:",
          reviewSequence
        }, null, 2)
      }]
    };
  }
);

server.tool(
  "sdlc_sprint",
  "Get sprint summary and plan next sprint",
  SprintSummarySchema.shape,
  async (params) => {
    const sprintQuery = {
      description: "Sprint Summary",
      
      gather: [
        {
          tool: "state_get_tasks",
          params: { projectId: params.projectId, status: "COMPLETED" },
          label: "completedTasks"
        },
        {
          tool: "state_get_tasks",
          params: { projectId: params.projectId, status: "PENDING" },
          label: "pendingTasks"
        },
        {
          tool: "dev_git_log",
          params: { projectId: params.projectId, limit: 10 },
          label: "recentCommits"
        }
      ],
      
      calculateMetrics: {
        tasksCompleted: "completedTasks.length",
        tasksPending: "pendingTasks.length",
        estimatedHours: "sum(completedTasks.estimatedHours)",
        actualHours: "sum(completedTasks.actualHours)",
        velocity: "estimatedHours / actualHours"
      },
      
      nextSprintPlanning: {
        maxTasks: SPRINT_CONFIG.maxTasksPerSprint,
        maxHours: SPRINT_CONFIG.maxHoursPerSprint,
        selectCriteria: "Pick tasks with no pending dependencies, prioritize by epic order"
      },
      
      displayFormat: `
📈 **Sprint {{sprintNumber}} Özeti**

| Metrik | Değer |
|--------|-------|
| Tamamlanan | {{tasksCompleted}} task |
| Tahmini | {{estimatedHours}}h |
| Gerçek | {{actualHours}}h |
| Verimlilik | {{velocity}}x |

**Sonraki Sprint:** {{nextSprintTasks}} task, ~{{nextSprintHours}}h

\`devam\` yazarak sonraki sprint'e başla.
`
    };

    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          success: true,
          message: "Execute sprint summary queries:",
          sprintQuery
        }, null, 2)
      }]
    };
  }
);

server.tool(
  "sdlc_next",
  "Get the single next action to take (most specific recommendation)",
  NextActionSchema.shape,
  async (params) => {
    const nextActionLogic = {
      description: "Determine the single most important next action",
      
      querySequence: [
        "state_get_project → get currentPhase",
        "state_get_phase → get iteration status, consensus",
        "state_get_tasks → get pending tasks (if DEVELOPMENT)"
      ],
      
      responseFormat: {
        action: "string - what to do",
        tool: "string - primary tool to use",
        params: "object - tool parameters",
        userPrompt: "string - what to ask user (if needed)"
      },
      
      examples: [
        {
          scenario: "REQUIREMENTS phase, no iteration yet",
          response: {
            action: "Create requirements document",
            tool: "state_create_iteration",
            followUp: "Then create REQUIREMENTS artifact"
          }
        },
        {
          scenario: "Iteration exists, no review",
          response: {
            action: "Run AI review cycle",
            tool: "sdlc_review",
            params: { artifactType: "requirements" }
          }
        },
        {
          scenario: "Consensus rejected",
          response: {
            action: "Revise based on feedback",
            userPrompt: "AI'lar şu sorunları buldu: [issues]. Düzeltip devam edeyim mi?"
          }
        },
        {
          scenario: "DEVELOPMENT, tasks pending",
          response: {
            action: "Execute next task",
            task: "{{next_task_title}}",
            tool: "dev_file_write"
          }
        }
      ]
    };

    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          success: true,
          message: "Query state and return single next action:",
          nextActionLogic,
          hint: "Always end with a clear action or question for the user."
        }, null, 2)
      }]
    };
  }
);

server.tool(
  "sdlc_help",
  "Show available commands and current workflow state",
  { },
  async () => {
    const helpContent = {
      title: "SDLC Orchestrator - Komut Rehberi",
      
      quickCommands: {
        "devam / d / c": "Sonraki adıma geç",
        "durum / s": "Proje durumunu göster",
        "tasks / t": "Task listesini göster",
        "dosyalar / f": "Workspace dosyalarını göster",
        "review": "AI review cycle başlat",
        "sprint": "Sprint özetini göster",
        "commit": "Değişiklikleri commit et",
        "log": "Git log göster",
        "detay": "Daha fazla detay göster",
        "revize: [mesaj]": "Belirtilen değişikliği yap",
        "onayla": "Human approval ver",
        "durdur": "Workflow'u duraklat",
        "yardım / ?": "Bu yardımı göster"
      },
      
      phases: Object.values(PHASE_CONFIGS).map(p => ({
        name: p.nameTr,
        type: p.type,
        maxIterations: p.maxIterations,
        deliverables: p.deliverables.length
      })),
      
      workflow: `
REQUIREMENTS → DESIGN → ARCHITECTURE → PLANNING → DEVELOPMENT → TESTING → DEPLOYMENT
     ↓           ↓           ↓            ↓            ↓            ↓          ↓
   5 iter      5 iter      4 iter       3 iter      10 iter       5 iter      3 iter
`,
      
      tips: [
        "Her fazda AI consensus gerekli (Claude + ChatGPT + Gemini)",
        "Consensus sonrası human approval istenir",
        "DEVELOPMENT fazında sprint'ler halinde ilerlenir",
        "Kısa komutlar kullanabilirsin: d, s, t, f, ?"
      ]
    };

    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          success: true,
          help: helpContent
        }, null, 2)
      }]
    };
  }
);

// ============================================================================
// TOOL: sdlc_validate_advance
// ============================================================================

server.tool(
  "sdlc_validate_advance",
  "Validate if current phase can be advanced. Checks AI reviews, consensus, human approval, and quality gates.",
  ValidateAdvanceSchema.shape,
  async (params) => {
    try {
      const { phaseState, projectState } = params;
      const currentPhase = projectState.currentPhase as PhaseType;

      // Validate phase advancement
      const validation = validatePhaseAdvancement(
        currentPhase,
        phaseState as PhaseState,
        projectState as ProjectState
      );

      // Generate report
      const report = generateEnforcementReport(currentPhase, validation);

      // Get required actions if blocked
      const requiredActions = validation.canAdvance
        ? []
        : getRequiredActions(currentPhase, validation);

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            canAdvance: validation.canAdvance,
            currentPhase,
            nextPhase: validation.canAdvance
              ? PHASE_CONFIGS[currentPhase].nextPhase
              : null,
            blockers: validation.blockers,
            warnings: validation.warnings,
            checksPerformed: validation.checksPerformed,
            requiredActions,
            report,
            message: validation.canAdvance
              ? `✅ Phase ${currentPhase} can be advanced to ${PHASE_CONFIGS[currentPhase].nextPhase}`
              : `❌ Phase ${currentPhase} cannot be advanced. ${validation.blockers.length} blocker(s) found.`
          }, null, 2)
        }]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: false,
            error: errorMessage
          }, null, 2)
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: sdlc_run_ai_review
// ============================================================================

server.tool(
  "sdlc_run_ai_review",
  "Automatically run the complete AI review cycle. Enforces that both ChatGPT review and Gemini challenge are executed.",
  RunAIReviewSchema.shape,
  async (params) => {
    const { projectId, projectName, artifactType, artifactContent, currentPhase, iterationNumber } = params;

    // This returns the sequence of tool calls that MUST be executed
    const reviewSequence = {
      description: "Mandatory AI Review Cycle",
      enforcement: "All steps must be completed in order. Skipping any step will block phase advancement.",

      steps: [
        {
          step: 1,
          name: "ChatGPT Review",
          tool: "ai_review_artifact",
          params: {
            artifact: artifactContent,
            artifactType,
            projectId,
            projectName,
            phase: currentPhase
          },
          mandatory: true,
          purpose: "Get UX-focused review and improvement suggestions"
        },
        {
          step: 2,
          name: "Gemini Challenge",
          tool: "ai_challenge_artifact",
          params: {
            artifact: artifactContent,
            artifactType,
            projectId,
            projectName,
            phase: currentPhase,
            focusAreas: ["security", "edge_cases", "scalability"]
          },
          mandatory: true,
          purpose: "Challenge with edge cases and security concerns"
        },
        {
          step: 3,
          name: "Record Reviews",
          tool: "state_record_review",
          params: {
            projectId,
            iterationNumber,
            chatgptReview: "{{STEP_1_RESPONSE}}",
            geminiChallenge: "{{STEP_2_RESPONSE}}"
          },
          mandatory: true,
          purpose: "Persist review results in database"
        },
        {
          step: 4,
          name: "Check Consensus",
          tool: "ai_check_consensus",
          params: {
            artifact: artifactContent,
            artifactType,
            chatgptReview: "{{STEP_1_RESPONSE}}",
            geminiChallenge: "{{STEP_2_RESPONSE}}"
          },
          mandatory: true,
          purpose: "Determine if all AIs approve"
        },
        {
          step: 5,
          name: "Record Consensus",
          tool: "state_record_consensus",
          params: {
            projectId,
            iterationNumber,
            claudeApproved: true,
            chatgptApproved: "{{STEP_4_CHATGPT_APPROVED}}",
            geminiApproved: "{{STEP_4_GEMINI_APPROVED}}",
            claudeNotes: "Artifact created and submitted for review",
            chatgptNotes: "{{STEP_4_CHATGPT_NOTES}}",
            geminiNotes: "{{STEP_4_GEMINI_NOTES}}"
          },
          mandatory: true,
          purpose: "Record final consensus status"
        }
      ],

      postConditions: {
        "APPROVED": {
          nextAction: "Auto-advance to next phase or quality gates",
          message: "✅ AI consensus reached. Proceeding automatically to phase advancement.",
          autoAction: {
            description: "Consensus approved - proceed automatically without asking user",
            steps: [
              "1. Save the approved artifact if not already saved",
              "2. Call sdlc_validate_advance to check if phase can advance",
              "3. If all checks pass → call sdlc_next to advance phase",
              "4. Human approval will be requested by sdlc_next at phase transition"
            ]
          }
        },
        "NEEDS_REVISION": {
          nextAction: "Start negotiation - DO NOT ask user",
          message: "🔄 Consensus not reached. Starting agent negotiation automatically.",
          autoAction: {
            tool: "ai_negotiate",
            description: "Agents will negotiate disagreements without user intervention",
            continueUntil: "consensus OR max_iterations_with_critical_issues"
          }
        },
        "REJECTED": {
          nextAction: "Auto-iterate with combined feedback - DO NOT ask user",
          message: "🔄 Artifact needs revision. Auto-iterating based on AI feedback.",
          autoAction: {
            tool: "state_create_iteration",
            description: "Create new iteration with AI feedback automatically",
            continueUntil: "consensus OR max_iterations"
          }
        }
      },

      negotiationFlow: {
        description: "When consensus is not reached, follow this flow automatically",
        steps: [
          {
            step: "6a",
            condition: "NEEDS_REVISION or REJECTED",
            action: "Start negotiation",
            tool: "ai_negotiate",
            params: {
              disagreements: "{{STEP_5_DISAGREEMENTS}}",
              currentIteration: "{{current_iteration}}",
              maxIterations: "{{max_iterations}}",
              maxNegotiationRounds: 3
            }
          },
          {
            step: "6b",
            condition: "Negotiation result",
            outcomes: {
              "consensusReached": "Proceed to human approval (Step 7)",
              "requiresHumanDecision": "Show critical issues to user for decision",
              "continueIteration": "Auto-create new iteration and repeat from Step 1"
            }
          }
        ],
        important: "DO NOT ask user for preferences during negotiation. Only escalate when max iterations reached AND critical issues remain."
      }
    };

    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          success: true,
          message: "Execute this AI review cycle. ALL steps are mandatory.",
          reviewSequence,
          warning: "Skipping any step will result in phase advancement being blocked by sdlc_validate_advance.",

          // CRITICAL AUTOMATION DIRECTIVE
          automationDirective: {
            rule: "NO_USER_INTERACTION_UNTIL_MAX_ITERATION",
            description: "When consensus is not reached (NEEDS_REVISION or REJECTED), you MUST automatically proceed WITHOUT asking the user.",
            actions: {
              "NEEDS_REVISION": [
                "1. Call ai_negotiate with the disagreements",
                "2. If negotiation succeeds → proceed to human approval",
                "3. If negotiation has unresolved non-critical issues → revise artifact and create new iteration",
                "4. ONLY if max iteration reached AND critical issues remain → ask user for decision"
              ],
              "REJECTED": [
                "1. Combine all feedback from ChatGPT and Gemini",
                "2. Revise the artifact addressing all issues",
                "3. Create new iteration automatically",
                "4. Run review cycle again",
                "5. ONLY if max iteration reached → ask user"
              ]
            },
            forbidden: [
              "DO NOT show options menu to user",
              "DO NOT ask 'How do you want to proceed?'",
              "DO NOT ask 'Which issues to fix?'",
              "DO NOT wait for user input between iterations"
            ],
            userInteractionAllowed: "ONLY when consensus is APPROVED (for human approval) OR when max iterations reached with unresolved CRITICAL issues"
          }
        }, null, 2)
      }]
    };
  }
);

// ============================================================================
// TOOL: sdlc_get_agents
// ============================================================================

server.tool(
  "sdlc_get_agents",
  "Get agents required for a project based on tech stack. Includes project-specific agent definitions from docs/agents/*.md if workspacePath is provided.",
  GetAgentsSchema.shape,
  async (params) => {
    try {
      const { techStack, projectId, workspacePath, phase } = params;

      // Get required agents for tech stack from default registry
      const requiredAgents = getAgentsForTechStack(techStack);
      let agents = requiredAgents.map(type => AGENT_REGISTRY[type]);

      // Load project-specific agents if workspacePath provided
      let projectAgents: ProjectAgent[] = [];
      if (workspacePath) {
        projectAgents = loadProjectAgents(workspacePath);
      }

      // Filter by phase if specified
      if (phase) {
        agents = agents.filter(a => a.phases.includes(phase as any));
      }

      // Generate registration sequence if projectId provided
      const registrationSequence = projectId
        ? generateAgentRegistrationSequence(projectId, techStack)
        : null;

      // Group by phase for display
      const agentsByPhase: Record<string, typeof agents> = {};
      for (const agent of agents) {
        for (const p of agent.phases) {
          if (!agentsByPhase[p]) agentsByPhase[p] = [];
          agentsByPhase[p].push(agent);
        }
      }

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            totalAgents: agents.length,
            agents: agents.map(a => ({
              type: a.type,
              name: a.name,
              description: a.description,
              phases: a.phases,
              qualityGates: a.qualityGates
            })),
            // Project-specific agents with system prompts
            projectAgents: projectAgents.map(a => ({
              type: a.type,
              name: a.name,
              techStack: a.techStack,
              responsibilities: a.responsibilities,
              hasSystemPrompt: !!a.systemPrompt,
              systemPromptPreview: a.systemPrompt?.substring(0, 200) + (a.systemPrompt?.length > 200 ? '...' : '')
            })),
            agentsByPhase: Object.fromEntries(
              Object.entries(agentsByPhase).map(([p, a]) => [p, a.map(x => x.type)])
            ),
            registrationSequence,
            message: `Found ${agents.length} default agents and ${projectAgents.length} project-specific agents`,
            instruction: projectAgents.length > 0
              ? "Use sdlc_get_agent_context to get full system prompt for task execution"
              : "No project-specific agents found. Consider creating docs/agents/*.md files."
          }, null, 2)
        }]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: false,
            error: errorMessage
          }, null, 2)
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: sdlc_get_agent_context
// ============================================================================

server.tool(
  "sdlc_get_agent_context",
  "Get project-specific agent context including system prompt for task execution. Use this to get the agent's instructions before executing a task.",
  GetAgentContextSchema.shape,
  async (params) => {
    try {
      const { workspacePath, agentType, taskDescription } = params;

      // Get project-specific agent
      const projectAgent = getProjectAgentByType(workspacePath, agentType);

      if (!projectAgent) {
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: false,
              error: `Agent type '${agentType}' not found in ${workspacePath}/docs/agents/`,
              suggestion: "Check if the agent markdown file exists or use a different agent type",
              availableAgentFiles: "Run: ls docs/agents/*.md"
            }, null, 2)
          }],
          isError: true
        };
      }

      // Generate full context
      const agentContext = generateAgentContext(workspacePath, agentType);

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            agent: {
              type: projectAgent.type,
              name: projectAgent.name,
              techStack: projectAgent.techStack,
              responsibilities: projectAgent.responsibilities,
              qualityGates: projectAgent.qualityGates,
              collaborators: projectAgent.collaborators
            },
            systemPrompt: projectAgent.systemPrompt,
            context: agentContext,
            taskExecution: taskDescription ? {
              task: taskDescription,
              instruction: `Execute this task as ${projectAgent.name}. Follow the system prompt above.`
            } : null,
            usage: {
              description: "Use the systemPrompt as context when calling ai_invoke_chatgpt or when Claude executes the task",
              example: {
                aiInvoke: "Pass systemPrompt as 'context' parameter",
                claudeExecution: "Apply the systemPrompt instructions directly"
              }
            }
          }, null, 2)
        }]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: false,
            error: errorMessage
          }, null, 2)
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: sdlc_validate_agents
// ============================================================================

server.tool(
  "sdlc_validate_agents",
  "Validate that all required agents are registered for a project",
  ValidateAgentsSchema.shape,
  async (params) => {
    try {
      const { registeredAgents, techStack } = params;

      const validation = validateAgentRegistration(
        registeredAgents as AgentType[],
        techStack
      );

      // Get details for missing agents
      const missingAgentDetails = validation.missingAgents.map(type => ({
        type,
        name: AGENT_REGISTRY[type].name,
        description: AGENT_REGISTRY[type].description,
        phases: AGENT_REGISTRY[type].phases
      }));

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            valid: validation.valid,
            registeredCount: validation.registeredAgents.length,
            missingCount: validation.missingAgents.length,
            missingAgents: missingAgentDetails,
            message: validation.valid
              ? "✅ All required agents are registered"
              : `⚠️ ${validation.missingAgents.length} agent(s) missing. Register them before proceeding to PLANNING phase.`,
            registrationCommands: validation.missingAgents.map(type => ({
              tool: "state_register_agent",
              params: {
                agentType: type,
                name: AGENT_REGISTRY[type].name,
                capabilities: AGENT_REGISTRY[type].capabilities
              }
            }))
          }, null, 2)
        }]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: false,
            error: errorMessage
          }, null, 2)
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: sdlc_generate_docs
// ============================================================================

server.tool(
  "sdlc_generate_docs",
  "Generate documentation for a phase based on artifacts and consensus. Creates phase summaries, README, and phase-specific documents.",
  GenerateDocsSchema.shape,
  async (params) => {
    try {
      // Map params to DocumentInput with defaults for optional fields
      const input: DocumentInput = {
        projectId: params.projectId,
        projectName: params.projectName,
        phase: params.phase as PhaseType,
        artifacts: (params.artifacts || []).map(a => ({
          type: a.type,
          content: a.content,
          version: a.version ?? 1
        })),
        iterations: (params.iterations || []).map(i => ({
          iterationNumber: i.iterationNumber,
          consensusStatus: i.consensusStatus ?? "pending",
          chatgptFeedback: i.chatgptFeedback,
          geminiFeedback: i.geminiFeedback,
          humanApproved: i.humanApproved ?? false
        })),
        tasks: params.tasks?.map(t => ({
          id: t.id,
          title: t.title,
          status: t.status ?? "pending",
          agentType: t.agentType ?? "unknown",
          epic: t.epic ?? "default",
          estimatedHours: t.estimatedHours ?? 0,
          actualHours: t.actualHours
        })),
        qualityGates: params.qualityGates,
        techStack: params.techStack
      };

      // Generate documents
      const documents = generatePhaseDocuments(input);

      // Generate write sequence
      const writeSequence = generateDocumentWriteSequence(
        params.projectId,
        documents
      );

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            documentsGenerated: documents.length,
            documents: documents.map(d => ({
              type: d.type,
              title: d.title,
              filename: d.filename,
              phase: d.phase,
              generatedAt: d.generatedAt,
              contentPreview: d.content.substring(0, 200) + '...'
            })),
            writeSequence,
            message: `Generated ${documents.length} document(s) for ${params.phase} phase. Execute the write sequence to save them.`
          }, null, 2)
        }]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: false,
            error: errorMessage
          }, null, 2)
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: sdlc_generate_changelog
// ============================================================================

server.tool(
  "sdlc_generate_changelog",
  "Generate a changelog entry for a release",
  GenerateChangelogSchema.shape,
  async (params) => {
    try {
      const changelog = generateChangelog(
        params.projectName,
        params.version,
        params.changes
      );

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            document: {
              type: changelog.type,
              title: changelog.title,
              filename: changelog.filename,
              generatedAt: changelog.generatedAt
            },
            content: changelog.content,
            message: `Changelog generated for version ${params.version}`
          }, null, 2)
        }]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: false,
            error: errorMessage
          }, null, 2)
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: sdlc_rollback
// ============================================================================

server.tool(
  "sdlc_rollback",
  "Rollback a failed deployment to a previous stable state. Creates a revert commit or resets to a specific tag/commit.",
  RollbackSchema.shape,
  async (params) => {
    try {
      const { projectId, workspacePath, reason, targetCommit, strategy } = params;

      const rollbackSequence = {
        description: "Automated Deployment Rollback",
        reason,
        strategy,

        preChecks: [
          {
            step: 1,
            action: "Get current git status",
            tool: "dev_git_status",
            params: { projectId },
            purpose: "Ensure clean working directory before rollback"
          },
          {
            step: 2,
            action: "List deployment tags",
            tool: "dev_git_list_tags",
            params: { projectId },
            purpose: "Find available rollback points"
          },
          {
            step: 3,
            action: "Get recent commits",
            tool: "dev_git_log",
            params: { projectId, limit: 20 },
            purpose: "Identify commits to rollback"
          }
        ],

        rollbackSteps: strategy === "revert" ? [
          {
            step: 4,
            action: "Analyze diff for rollback",
            tool: "dev_git_diff",
            params: {
              projectId,
              fromCommit: targetCommit || "{{PREVIOUS_DEPLOY_TAG}}",
              toCommit: "HEAD"
            },
            purpose: "Understand what will be reverted"
          },
          {
            step: 5,
            action: "Revert commits (safe - creates new commit)",
            tool: "dev_git_revert",
            params: {
              projectId,
              commitHash: targetCommit || "HEAD",
              noCommit: false
            },
            purpose: "Safely undo changes while preserving history"
          },
          {
            step: 6,
            action: "Tag the rollback",
            tool: "dev_git_tag",
            params: {
              projectId,
              name: `rollback-${new Date().toISOString().split('T')[0]}-${Date.now()}`,
              message: `Rollback: ${reason}`
            },
            purpose: "Mark the rollback point for future reference"
          }
        ] : [
          {
            step: 4,
            action: "Reset to target (DESTRUCTIVE)",
            tool: "dev_git_reset",
            params: {
              projectId,
              commitHash: targetCommit || "{{PREVIOUS_DEPLOY_TAG}}",
              mode: "hard"
            },
            warning: "This will discard all changes since the target commit!",
            purpose: "Hard reset to known good state"
          }
        ],

        postRollback: [
          {
            step: 7,
            action: "Verify rollback",
            tool: "dev_git_status",
            params: { projectId },
            purpose: "Confirm clean state after rollback"
          },
          {
            step: 8,
            action: "Run build to verify",
            tool: "dev_run_build",
            params: { projectId },
            purpose: "Ensure code builds successfully"
          },
          {
            step: 9,
            action: "Run tests to verify",
            tool: "dev_run_tests",
            params: { projectId },
            purpose: "Ensure tests pass after rollback"
          }
        ],

        logging: {
          event: "deployment_rollback",
          data: {
            projectId,
            reason,
            strategy,
            targetCommit,
            timestamp: new Date().toISOString()
          }
        }
      };

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            message: "Execute this rollback sequence:",
            rollbackSequence,
            warning: strategy === "reset"
              ? "⚠️ DESTRUCTIVE: Reset will permanently discard commits. Use 'revert' for safer rollback."
              : "✅ Safe rollback using revert strategy",
            automationNote: "After rollback, re-run health checks with sdlc_check_deployment_health"
          }, null, 2)
        }]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: false,
            error: errorMessage
          }, null, 2)
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: sdlc_check_deployment_health
// ============================================================================

server.tool(
  "sdlc_check_deployment_health",
  "Run health checks on a deployment. If checks fail, returns rollback recommendation.",
  CheckDeploymentHealthSchema.shape,
  async (params) => {
    try {
      const { projectId, workspacePath, checks, customCommand, healthEndpoint } = params;

      const healthCheckSequence = {
        description: "Deployment Health Check",
        checks: checks.map((check, index) => {
          switch (check) {
            case "build":
              return {
                step: index + 1,
                name: "Build Check",
                tool: "dev_run_build",
                params: { projectId },
                successCriteria: "Build completes without errors",
                failureAction: "ROLLBACK_RECOMMENDED"
              };
            case "tests":
              return {
                step: index + 1,
                name: "Test Suite",
                tool: "dev_run_tests",
                params: { projectId },
                successCriteria: "All tests pass",
                failureAction: "ROLLBACK_RECOMMENDED"
              };
            case "health_endpoint":
              return {
                step: index + 1,
                name: "Health Endpoint",
                tool: "dev_exec_command",
                params: {
                  projectId,
                  command: `curl -sf ${healthEndpoint || 'http://localhost:3000/health'} || exit 1`,
                  timeout: 30000
                },
                successCriteria: "Endpoint returns 2xx",
                failureAction: "ROLLBACK_RECOMMENDED"
              };
            case "custom_command":
              return {
                step: index + 1,
                name: "Custom Health Check",
                tool: "dev_exec_command",
                params: {
                  projectId,
                  command: customCommand || "echo 'No custom command specified'",
                  timeout: 60000
                },
                successCriteria: "Command exits with 0",
                failureAction: "ROLLBACK_RECOMMENDED"
              };
            default:
              return null;
          }
        }).filter(Boolean),

        evaluationLogic: {
          allPass: {
            result: "HEALTHY",
            action: "Continue normal operation",
            log: { event: "health_check_passed", status: "success" }
          },
          anyFail: {
            result: "UNHEALTHY",
            action: "Trigger automatic rollback",
            sequence: [
              "1. Log the failure with details",
              "2. Call sdlc_rollback with reason from failed check",
              "3. Notify stakeholders (if notification system configured)",
              "4. Re-run health checks after rollback"
            ],
            log: { event: "health_check_failed", status: "failure" }
          }
        },

        autoRollbackTrigger: {
          enabled: true,
          description: "If any critical check fails, automatically initiate rollback",
          criticalChecks: ["build", "tests"],
          rollbackParams: {
            projectId,
            workspacePath,
            reason: "Automated rollback due to failed health checks",
            strategy: "revert"
          }
        }
      };

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            message: "Execute health checks in order:",
            healthCheckSequence,
            automationNote: "If any check fails, automatically call sdlc_rollback with the failure reason",
            postCheckActions: {
              onSuccess: "Log success and continue",
              onFailure: "Trigger sdlc_rollback with strategy='revert'"
            }
          }, null, 2)
        }]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: false,
            error: errorMessage
          }, null, 2)
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// START SERVER
// ============================================================================

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error("SDLC Orchestrator MCP Server started");
  console.error("Tools: sdlc_init, sdlc_status, sdlc_continue, sdlc_review, sdlc_sprint, sdlc_next, sdlc_help, sdlc_validate_advance, sdlc_run_ai_review, sdlc_get_agents, sdlc_get_agent_context, sdlc_validate_agents, sdlc_generate_docs, sdlc_generate_changelog, sdlc_rollback, sdlc_check_deployment_health");
}

main().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
