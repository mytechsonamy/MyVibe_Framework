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
  CheckDeploymentHealthSchema,
  ExecuteSprintSchema,
  GenerateSkillsSchema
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
  resolveExecutionPlan,
  limitParallelism,
  formatExecutionPlan,
  TaskNode
} from "./dependency-graph.js";

import {
  loadProjectSkills,
  matchSkillsToTask,
  buildAgentPrompt
} from "./skills.js";

import {
  generateSprintDirective,
  formatDirectiveForClaude
} from "./parallel-executor.js";

import {
  generateSkillBlueprints,
  writeSkillFiles
} from "./skill-generator.js";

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
        "cli_review_chatgpt (codex CLI)",
        "cli_challenge_gemini (gemini CLI)",
        "state_record_review",
        "calculate_consensus (local percentage-based)",
        "state_record_consensus"
      ];

    case "iterate":
      return [
        "// Claude revises based on feedback",
        "state_save_artifact",
        "dev_file_write",
        "cli_review_chatgpt (codex CLI)",
        "cli_challenge_gemini (gemini CLI)",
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

    // Determine enabled phases
    const allPhases = ["REQUIREMENTS", "DESIGN", "ARCHITECTURE", "PLANNING", "DEVELOPMENT", "TESTING", "DEPLOYMENT"] as const;
    const enabledPhases = params.phases || [...allPhases];

    // Map phases to folder names
    // Brownfield: use a dated subfolder to avoid overwriting existing greenfield docs
    const brownfieldSuffix = isBrownfield
      ? `/bf-${new Date().toISOString().slice(0, 7)}`  // e.g. /bf-2026-03
      : "";
    const phaseFolderMap: Record<string, string> = {
      "REQUIREMENTS": `docs/01-requirements${brownfieldSuffix}`,
      "DESIGN": `docs/02-design${brownfieldSuffix}`,
      "ARCHITECTURE": `docs/03-architecture${brownfieldSuffix}`,
      "PLANNING": `docs/04-planning${brownfieldSuffix}`,
      "DEVELOPMENT": `docs/05-development${brownfieldSuffix}`,
      "TESTING": `docs/06-testing${brownfieldSuffix}`,
      "DEPLOYMENT": `docs/07-deployment${brownfieldSuffix}`
    };

    // Only create folders for enabled phases
    const phaseDirectories = enabledPhases.map(p => phaseFolderMap[p]).filter(Boolean);

    // Define folder structure for the project
    const folderStructure = {
      description: "Project folder organization",
      directories: [
        ...phaseDirectories,
        "docs/agents",  // Agent definitions for project-specific agents
        "src",
        "tests",
        ".sdlc"
      ],
      purposeMap: {
        [`docs/01-requirements${brownfieldSuffix}`]: isBrownfield ? "Brownfield requirements (isolated from existing docs)" : "Requirements documents, user stories, NFRs",
        [`docs/02-design${brownfieldSuffix}`]: isBrownfield ? "Brownfield design artifacts (isolated)" : "Wireframes, mockups, design tokens, component maps",
        [`docs/03-architecture${brownfieldSuffix}`]: isBrownfield ? "Brownfield architecture (isolated)" : "Architecture decisions, C4 diagrams, API contracts",
        [`docs/04-planning${brownfieldSuffix}`]: isBrownfield ? "Brownfield planning (isolated)" : "Epic breakdown, task lists, sprint plans",
        [`docs/05-development${brownfieldSuffix}`]: isBrownfield ? "Brownfield dev notes (isolated)" : "Development notes, code documentation",
        [`docs/06-testing${brownfieldSuffix}`]: isBrownfield ? "Brownfield test plans (isolated)" : "Test plans, test results, coverage reports",
        [`docs/07-deployment${brownfieldSuffix}`]: isBrownfield ? "Brownfield deployment docs (isolated)" : "Deployment guides, runbooks, release notes",
        "docs/agents": "Project-specific agent definitions (*.md)",
        "src": "Source code",
        "tests": "Test files",
        ".sdlc": "SDLC metadata and state files"
      },
      brownfieldNote: isBrownfield
        ? `All new docs written to dated subfolders (${brownfieldSuffix.slice(1)}) to avoid overwriting existing greenfield docs.`
        : undefined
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
          existingRepoPath: params.existingRepoPath,
          enabledPhases: params.phases || ["REQUIREMENTS", "DESIGN", "ARCHITECTURE", "PLANNING", "DEVELOPMENT", "TESTING", "DEPLOYMENT"]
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
            enabledPhases: params.phases || ["REQUIREMENTS", "DESIGN", "ARCHITECTURE", "PLANNING", "DEVELOPMENT", "TESTING", "DEPLOYMENT"],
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
        step: 4,
        action: "Create initial README.md",
        tool: "dev_file_write",
        params: {
          projectId: "{{PROJECT_ID}}",
          path: "README.md",
          content: `# ${params.name}\n\n${params.description}\n\n## Project Type\n\n${isBrownfield ? `**BROWNFIELD** - Modernizing existing codebase at: \`${params.existingRepoPath}\`` : '**GREENFIELD** - New project'}\n\n## Project Structure\n\n\`\`\`\n${folderStructure.directories.map(d => d + "/").join("\n")}\n\`\`\`\n\n## Tech Stack\n\n${params.techStack.map(t => `- ${t}`).join("\n")}\n\n## SDLC Status\n\nThis project follows the MyVibe SDLC framework with AI-assisted development.\n\nCurrent Phase: REQUIREMENTS\n`
        }
      },
      {
        step: 5,
        action: "Initialize git repository",
        tool: "dev_git_init",
        params: {
          projectId: "{{PROJECT_ID}}",
          initialBranch: "main"
        }
      },
      {
        step: 6,
        action: "Create .gitignore",
        tool: "dev_file_write",
        params: {
          projectId: "{{PROJECT_ID}}",
          path: ".gitignore",
          content: "node_modules/\n.env\n.env.local\n*.log\ndist/\nbuild/\n.DS_Store\n.sdlc/state.json\n"
        }
      },
      {
        step: 7,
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
        step: 8,
        action: "Run repo-indexer to analyze existing codebase",
        tool: "mcp__repo-indexer__repo_index",
        params: {
          repoPath: params.existingRepoPath,
          projectId: "{{PROJECT_ID}}"
        },
        storeResultAs: "repoIndexResult",
        note: "Analyzes existing codebase structure, dependencies, and symbols"
      },
      {
        step: 9,
        action: "Run context-orchestrator to create context plan",
        tool: "mcp__context-orchestrator__context_plan",
        params: {
          projectId: "{{PROJECT_ID}}",
          repoPath: params.existingRepoPath
        },
        storeResultAs: "contextPlanResult",
        note: "Creates token-aware context retrieval plan for large codebase"
      },
      {
        step: 10,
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
        action: `Start ${enabledPhases[0]} phase`,
        tool: "state_start_phase",
        params: {
          projectId: "{{PROJECT_ID}}",
          phaseType: enabledPhases[0]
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
          nextAction: "After creating iteration, create/update artifact and run AI review",
          artifactPathConvention: {
            greenfield: "docs/0{N}-{phase}/requirements-v{iter}.md  (e.g. docs/01-requirements/requirements-v1.md)",
            brownfield: "docs/0{N}-{phase}/bf-{YYYY-MM}/{docType}-v{iter}.md  (e.g. docs/01-requirements/bf-2026-03/gap-analysis-v1.md)",
            note: "Brownfield docs MUST go in the bf-YYYY-MM subfolder to avoid overwriting completed greenfield docs"
          }
        },

        // When iteration exists but no AI review done
        "ITERATION_NO_REVIEW": {
          condition: "phaseState.latestIteration && !phaseState.latestIteration.chatgptReview",
          action: "RUN_AI_REVIEW_CLI",
          description: "Run AI reviews using CLI tools (codex + gemini). NO MCP gateway needed.",
          steps: [
            {
              step: 1,
              action: "cli_review_chatgpt",
              command: `cat {{artifactFilePath}} | codex exec "You are a senior technical reviewer. Review this {{artifactType}} document for the {{projectName}} project. Evaluate: completeness, clarity, feasibility, consistency, testability. Output JSON: { approved: boolean, issues: [{ severity: critical|high|medium|low, description: string }], summary: string }" -m gpt-5.3 --skip-git-repo-check --ephemeral 2>/dev/null`,
              description: "Get ChatGPT review via codex CLI",
              storeResultAs: "chatgptReview",
              runInBackground: true
            },
            {
              step: 2,
              action: "cli_challenge_gemini",
              command: `(echo "You are a devil's advocate technical challenger. Challenge this {{artifactType}} document for the {{projectName}} project. Focus on: security vulnerabilities, edge cases, scalability, missing requirements, unrealistic assumptions. Output JSON: { approved: boolean, issues: [{ severity: critical|high|medium|low, description: string }], summary: string }" && cat {{artifactFilePath}}) | gemini --model gemini-2.5-pro 2>/dev/null`,
              description: "Get Gemini challenge via gemini CLI",
              storeResultAs: "geminiChallenge",
              runInBackground: true
            },
            {
              step: 3,
              action: "wait_for_reviews",
              description: "Wait for both CLI reviews to complete (they run in parallel)"
            },
            {
              step: 4,
              action: "calculate_consensus",
              description: "Calculate percentage-based consensus locally from review results. Rules: start at 100%, deduct per unresolved issue (critical: -25%, high: -10%, medium: -5%, low: -2%). >=90% + no critical = APPROVED, <50% or 2+ critical = REJECTED, else NEEDS_REVISION.",
              storeResultAs: "consensusResult"
            },
            {
              step: 5,
              tool: "mcp__project-state__state_record_review",
              params: { projectId, iterationNumber: "{{currentIteration}}", chatgptReview: "{{chatgptReview}}", geminiChallenge: "{{geminiChallenge}}" },
              description: "Record both reviews in DB"
            },
            {
              step: 6,
              tool: "mcp__project-state__state_record_consensus",
              params: { projectId, iterationNumber: "{{currentIteration}}", claudeApproved: true, chatgptApproved: "{{consensusResult.chatgptApproved}}", geminiApproved: "{{consensusResult.geminiApproved}}" },
              description: "Record consensus status"
            }
          ],
          nextAction: "Based on consensus result, either proceed to human approval or auto-iterate"
        },

        // When consensus needs revision (not approved)
        "CONSENSUS_NEEDS_REVISION": {
          condition: "consensusResult.consensus.status === 'NEEDS_REVISION' || consensusResult.consensus.status === 'rejected'",
          action: "AUTO_REVISE_AND_ITERATE",
          autoProcess: true,
          note: "DO NOT ask user. Execute automatically.",
          steps: [
            {
              step: 1,
              action: "Analyze all issues from ChatGPT and Gemini reviews",
              description: "Combine feedback, prioritize by severity (critical first), identify actionable changes"
            },
            {
              step: 2,
              action: "Revise the artifact addressing all critical and high issues",
              description: "Update the document content, save new version to workspace"
            },
            {
              step: 3,
              action: "Create new iteration and re-run CLI review cycle",
              description: "state_create_iteration → save revised artifact → run codex + gemini CLI reviews again"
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
            "2. **Archive intermediate docs for completed phase (phase-specific rules):**\n\nREQUIREMENTS and PLANNING phases — AUTO-ARCHIVE intermediates (old drafts have no institutional value once approved):\n  PHASE_DIR={{currentPhaseFolder}}\n  mkdir -p \"$PHASE_DIR/_archive\"\n  FILES=$(find \"$PHASE_DIR\" -maxdepth 1 -name \"*.md\" ! -name \"README.md\" | sort -V)\n  COUNT=$(echo \"$FILES\" | grep -c .)\n  if [ \"$COUNT\" -gt 1 ]; then\n    LATEST=$(echo \"$FILES\" | tail -1)\n    echo \"$FILES\" | head -n -1 | xargs -I{} mv {} \"$PHASE_DIR/_archive/\"\n  fi\n\nDESIGN phase — SUGGEST archiving (intermediates show UI evolution, may be useful reference).\n\nARCHITECTURE phase — DO NOT auto-archive. All versions must remain accessible: v1..v(n-1) document rejected approaches and ADR rationale that informs future brownfield and sprint decisions (e.g. why microservices was rejected, why a certain data model was changed). Ask human before archiving architecture docs.\n\nNEVER archive docs/agents/ or docs/skills/ — operational files active throughout entire project lifecycle.",
            "3. sdlc_validate_advance ile kontrol et",
            "4. sdlc_next ile sonraki faza geç (human approval orada alınacak)",
            "5. **If advancing from PLANNING to DEVELOPMENT:** Auto-generate skill files by calling sdlc_generate_skills with architecture doc + epic breakdown + tech stack. This creates docs/skills/*.md files that parallel sub-agents will use."
          ],
          // Phase transition hooks — auto-prepare skills, agents, and test scenarios
          phaseTransitionHooks: {
            // Every phase transition: register agents for next phase
            everyTransition: {
              action: "AUTO_REGISTER_AGENTS_AND_SKILLS",
              description: "Before any phase starts, register required agents and generate phase-specific skills",
              steps: [
                "1. Determine next phase agent types from AGENT_REGISTRY (agents.ts) — filter by nextPhase",
                "2. Register missing agents: generateAgentRegistrationSequence(projectId, techStack, nextPhase)",
                "3. Verify all required agents are registered: sdlc_validate_agents",
                "4. If agents or skills are missing, block phase start and report"
              ]
            },
            // DESIGN complete → generate test scenarios from requirements + design
            designToArchitecture: {
              condition: "currentPhase === 'DESIGN' && nextPhase === 'ARCHITECTURE'",
              action: "AUTO_GENERATE_TEST_SCENARIOS",
              description: "Generate comprehensive test scenarios from approved requirements and design artifacts. For BROWNFIELD projects, uses test-intelligence data to augment scenarios.",
              steps: [
                "1. Read requirements artifact: state_get_artifact(projectId, type='REQUIREMENTS')",
                "2. Read user stories artifact: state_get_artifact(projectId, type='USER_STORIES')",
                "3. Read design artifacts: wireframes, mockups, component map",
                "4. **[BROWNFIELD ONLY] Query test-intelligence for existing test landscape:**",
                "   4a. test_discover(repoPath) → list existing test files and frameworks",
                "   4b. test_health(repoPath) → get overall test suite health score and recommendations",
                "   4c. test_coverage_gaps(repoPath, minCoverage=80) → find under-tested files",
                "   4d. test_detect_flaky(repoPath) → identify flaky tests to replace/stabilize",
                "5. For each user story / requirement, generate test scenarios:",
                "   - Backend unit test scenarios (API endpoints, business logic, validation)",
                "   - Frontend/UI test scenarios (component rendering, user interactions, responsive)",
                "   - Integration test scenarios (API-to-DB, service-to-service)",
                "   - E2E test scenarios (full user flows from design wireframes)",
                "   - Performance test scenarios (load, stress, endurance targets)",
                "   - Security test scenarios (auth, injection, XSS, CSRF)",
                "6. **[BROWNFIELD ONLY] Enrich scenarios with test-intelligence insights:**",
                "   6a. Add coverage-gap scenarios: generate tests for files identified in step 4c",
                "   6b. Add flaky-replacement scenarios: create stable alternatives for flaky tests from step 4d",
                "   6c. Prioritize scenarios based on test health recommendations from step 4b",
                "   6d. Tag existing vs new scenarios (EXISTING_COVERAGE / NEW_COVERAGE / GAP_FILL / FLAKY_REPLACE)",
                "7. Define success criteria for each scenario (expected input/output, thresholds)",
                "8. Save as TEST_SCENARIOS artifact: state_save_artifact(projectId, type='TEST_SCENARIOS', ...)",
                "9. Save as ACCEPTANCE_CRITERIA artifact: state_save_artifact(projectId, type='ACCEPTANCE_CRITERIA', ...)",
                "10. Write to workspace: docs/test-scenarios.md, docs/acceptance-criteria.md",
                "11. Run AI review on test scenarios (codex + gemini CLI)",
                "12. Commit: dev_git_commit"
              ],
              note: "Test scenarios are created early (after design, before architecture) so architecture decisions can account for testability. Scenarios are refined during PLANNING and executed during TESTING. For BROWNFIELD projects, test-intelligence MCP server provides coverage gaps, flaky test data, and health metrics to produce smarter, targeted scenarios."
            },
            // PLANNING → DEVELOPMENT: generate skills
            planningToDevelopment: {
              condition: "currentPhase === 'PLANNING' && nextPhase === 'DEVELOPMENT'",
              action: "AUTO_GENERATE_SKILLS",
              description: "Automatically generate skill files from architecture + planning artifacts before DEVELOPMENT begins",
              steps: [
                "1. Read architecture artifact: state_get_artifact(projectId, type='ARCHITECTURE')",
                "2. Read epic breakdown artifact: state_get_artifact(projectId, type='EPIC_BREAKDOWN')",
                "3. Read test scenarios artifact: state_get_artifact(projectId, type='TEST_SCENARIOS')",
                "4. Call sdlc_generate_skills with: workspacePath, techStack, architectureContent, epicBreakdownContent",
                "5. Generate test-specific skills for QA agents from test scenarios",
                "6. **[BROWNFIELD ONLY] Enrich test skills with test-intelligence data:**",
                "   6a. test_health(repoPath) → include health recommendations in QA skill constraints",
                "   6b. test_coverage_gaps(repoPath) → add gap-fill targets to unit/integration test skills",
                "   6c. test_detect_flaky(repoPath) → add flaky-fix targets to QA skills",
                "7. Review generated skills (show summary to user)",
                "8. User can enhance/edit skills before starting development"
              ],
              note: "Skills are auto-generated as a starting point. They contain patterns, constraints, and code examples extracted from the architecture document. Test skills incorporate test scenarios for QA agents. For BROWNFIELD projects, test-intelligence data (coverage gaps, flaky tests, health) is embedded into QA agent skills."
            }
          }
        },

        // Design phase - create wireframes, mockups, design tokens
        "DESIGN_WORKFLOW": {
          condition: "phaseState.type === 'DESIGN'",
          action: "EXECUTE_DESIGN",
          humanConsentRequired: {
            question: "DESIGN fazı Figma MCP entegrasyonu kullanmaktadır. Figma lisansınız ve API erişiminiz var mı?",
            options: [
              { value: "figma", label: "Evet, Figma kullanarak tasarım yap (Figma API key gerekli)" },
              { value: "markdown", label: "Hayır, markdown tabanlı tasarım dokümanları oluştur (Figma olmadan)" }
            ],
            note: "Figma Make AI ile özellikle mobil uygulamalarda yüksek kaliteli tasarımlar üretilebilir. Figma lisansı yoksa framework markdown tabanlı wireframe ve mockup dokümanları oluşturur.",
            storeAs: "designMode"
          },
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
              condition: "designMode === 'figma'",
              action: "VALIDATE_FIGMA_API_KEY",
              description: "Validate Figma API key is set and functional before proceeding",
              validation: {
                check: "Verify FIGMA_API_KEY environment variable is set in figma-mcp-connector",
                testTool: "mcp__figma-mcp-connector__design_list_files",
                onFailure: {
                  message: "Figma API key is missing or invalid. Options: 1) Set FIGMA_API_KEY in figma-mcp-connector/.env, 2) Switch to markdown mode",
                  fallback: "Switch designMode to 'markdown' and skip Figma steps"
                }
              }
            },
            // === FIGMA MODE (steps 3-10) ===
            {
              step: 3,
              condition: "designMode === 'figma'",
              tool: "mcp__figma-mcp-connector__design_create_file",
              params: { projectId, name: "{{projectName}}-design" },
              description: "Create Figma design file",
              storeResultAs: "designFile"
            },
            {
              step: 4,
              condition: "designMode === 'figma'",
              tool: "mcp__figma-mcp-connector__design_create_frame",
              params: { projectId, fileId: "{{designFile.fileId}}", name: "Wireframes" },
              description: "Create wireframe frames for each screen",
              storeResultAs: "wireframes"
            },
            {
              step: 5,
              condition: "designMode === 'figma'",
              tool: "mcp__figma-mcp-connector__design_add_component",
              params: { projectId, fileId: "{{designFile.fileId}}" },
              description: "Add UI components to frames"
            },
            {
              step: 6,
              condition: "designMode === 'figma'",
              tool: "mcp__figma-mcp-connector__design_create_flow",
              params: { projectId, fileId: "{{designFile.fileId}}" },
              description: "Create user flow connections between screens",
              storeResultAs: "userFlow"
            },
            {
              step: 7,
              condition: "designMode === 'figma'",
              tool: "mcp__figma-mcp-connector__design_extract_tokens",
              params: { projectId, fileId: "{{designFile.fileId}}" },
              description: "Extract design tokens (colors, typography, spacing)",
              storeResultAs: "designTokens"
            },
            {
              step: 8,
              condition: "designMode === 'figma'",
              tool: "mcp__figma-mcp-connector__design_export_tokens",
              params: { projectId, tokens: "{{designTokens}}", format: "json" },
              description: "Export design tokens to JSON file"
            },
            {
              step: 9,
              condition: "designMode === 'figma'",
              tool: "mcp__figma-mcp-connector__design_review_accessibility",
              params: { projectId, fileId: "{{designFile.fileId}}" },
              description: "Run accessibility review on designs",
              storeResultAs: "accessibilityReview"
            },
            {
              step: 10,
              condition: "designMode === 'figma'",
              tool: "mcp__figma-mcp-connector__design_review_consistency",
              params: { projectId, fileId: "{{designFile.fileId}}" },
              description: "Run design consistency review",
              storeResultAs: "consistencyReview"
            },
            {
              step: 11,
              condition: "designMode === 'figma'",
              tool: "mcp__figma-mcp-connector__design_generate_component_map",
              params: { projectId, fileId: "{{designFile.fileId}}" },
              description: "Generate component map from designs",
              storeResultAs: "componentMap"
            },
            // === MARKDOWN MODE (steps 3m-10m) — no Figma dependency ===
            {
              step: "3m",
              condition: "designMode === 'markdown'",
              action: "GENERATE_MARKDOWN_WIREFRAMES",
              description: "Generate text-based wireframe descriptions from requirements",
              output: "docs/design/wireframes.md — ASCII/text wireframes per screen with layout, components, interactions",
              storeResultAs: "wireframes"
            },
            {
              step: "4m",
              condition: "designMode === 'markdown'",
              action: "GENERATE_MARKDOWN_MOCKUPS",
              description: "Generate high-fidelity design descriptions with color, typography, spacing specs",
              output: "docs/design/mockups.md — detailed visual specs per screen"
            },
            {
              step: "5m",
              condition: "designMode === 'markdown'",
              action: "GENERATE_DESIGN_TOKENS",
              description: "Define design tokens as structured markdown/JSON",
              output: "docs/design/design-tokens.json — colors, typography scale, spacing scale, breakpoints",
              storeResultAs: "designTokens"
            },
            {
              step: "6m",
              condition: "designMode === 'markdown'",
              action: "GENERATE_COMPONENT_MAP",
              description: "Generate component taxonomy from wireframes",
              output: "docs/design/component-map.md — component hierarchy, props, variants, reusability notes",
              storeResultAs: "componentMap"
            },
            {
              step: "7m",
              condition: "designMode === 'markdown'",
              action: "GENERATE_USER_FLOWS",
              description: "Document user flows as markdown diagrams (mermaid)",
              output: "docs/design/user-flows.md — mermaid flowcharts for each user journey",
              storeResultAs: "userFlow"
            },
            // === COMMON (both modes) ===
            {
              step: 12,
              tool: "mcp__project-state__state_save_artifact",
              params: { projectId, type: "WIREFRAMES", content: "{{wireframes}}", title: "UI Wireframes" },
              description: "Save wireframes artifact"
            },
            {
              step: 13,
              tool: "mcp__project-state__state_save_artifact",
              params: { projectId, type: "DESIGN_TOKENS", content: "{{designTokens}}", title: "Design Tokens" },
              description: "Save design tokens artifact"
            },
            {
              step: 14,
              tool: "mcp__project-state__state_save_artifact",
              params: { projectId, type: "COMPONENT_MAP", content: "{{componentMap}}", title: "Component Map" },
              description: "Save component map artifact"
            },
            {
              step: 15,
              description: "Run AI review cycle on design artifacts",
              action: "Call sdlc_run_ai_review with artifactType='wireframes'"
            }
          ],
          note: "DESIGN phase supports two modes: 'figma' (Figma MCP connector for visual designs) and 'markdown' (text-based wireframes, tokens, component maps). Both modes produce the same artifacts (WIREFRAMES, DESIGN_TOKENS, COMPONENT_MAP) for downstream phases."
        },

        // Development phase - parallel batch execution
        // Tasks are grouped by dependency graph into batches, each batch runs in parallel
        "DEVELOPMENT_TASKS": {
          condition: "phaseState.type === 'DEVELOPMENT' && phaseState.tasks.pending > 0",
          action: "EXECUTE_DEVELOPMENT_PARALLEL",
          iterationModel: {
            type: "BATCH_EXECUTION",
            description: "Tasks grouped into parallel batches by dependency graph. Each batch spawns N sub-agents via Agent tool with worktree isolation. AI review runs after each batch.",
            maxExecutionsPerTask: 10,
            consensusRequired: true
          },
          steps: [
            {
              step: 1,
              tool: "mcp__sdlc-orchestrator__sdlc_execute_sprint",
              params: { projectId, dryRun: false },
              description: "Execute sprint with parallel sub-agents. This tool returns a directive with batches of tasks to run in parallel.",
              storeResultAs: "sprintDirective"
            },
            {
              step: 2,
              description: "Follow the sprintDirective to execute batches",
              action: "For each batch in sprintDirective:",
              substeps: [
                "2a. Get all pending tasks for the batch (state_get_tasks)",
                "2b. Build dependency graph and resolve into parallel batches (resolveExecutionPlan from dependency-graph.ts)",
                "2c. Load project skills (loadProjectSkills from skills.ts) and match to each task (matchSkillsToTask)",
                "2d. For each task: get agent context (sdlc_get_agent_context), build full prompt (buildAgentPrompt from skills.ts)",
                "2e. Mark each task IN_PROGRESS (state_update_task) and create execution record (state_create_execution)",
                "2f. Spawn ALL tasks in the batch as parallel Agent sub-agents in a SINGLE message:",
                "    - subagent_type: 'general-purpose'",
                "    - run_in_background: true",
                "    - isolation: 'worktree'",
                "    - prompt: assembled prompt with task + agent context + skill context + architecture docs",
                "2g. Wait for all agents in the batch to complete",
                "2h. For each completed agent: state_complete_execution, state_update_task(COMPLETED or FAILED)",
                "2i. Run dev_run_build to verify integration",
                "2j. Run quality gates: L1_TASK_COMPLETION, L2_UNIT_TESTING",
                "2k. AI REVIEW: For each completed task's generated code, run CLI reviews in parallel:",
                "    - ChatGPT review: cat <code_file> | codex exec 'Review this code for correctness, security, performance, and best practices. Output JSON: { approved: boolean, issues: [{ severity: critical|high|medium|low, description: string, file: string, line: number }], summary: string }' -m gpt-5.3 --skip-git-repo-check --ephemeral 2>/dev/null",
                "    - Gemini challenge: (echo 'Challenge this code for security vulnerabilities, edge cases, error handling gaps, and performance issues. Output JSON: { approved: boolean, issues: [{ severity: critical|high|medium|low, description: string, file: string, line: number }], summary: string }' && cat <code_file>) | gemini --model gemini-2.5-pro 2>/dev/null",
                "    - Wait for both reviews to complete",
                "    - Calculate consensus: start 100%, deduct per issue (critical -25%, high -10%, medium -5%, low -2%). >=90% + no critical = APPROVED",
                "    - Record reviews: state_complete_execution with chatgptReview, geminiChallenge, consensusResult fields",
                "    - If REJECTED or NEEDS_REVISION: re-execute task with review feedback (up to maxExecutionsPerTask)",
                "2l. dev_git_commit with batch summary (only after review passes)"
              ]
            },
            {
              step: 3,
              description: "If more batches remain, repeat step 2. If all done, sprint is complete.",
              action: "Check for remaining PENDING tasks. If none, sprint is complete."
            }
          ],
          note: "DEVELOPMENT uses parallel batch execution with AI review. Each sub-agent works in an isolated worktree. Skills are loaded from docs/skills/*.md (auto-generated during PLANNING->DEVELOPMENT transition via sdlc_generate_skills, can be enhanced manually). Dependency graph determines batch order. After each batch: quality gates + CLI-based AI review (codex + gemini). Failed reviews trigger re-execution with feedback."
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
        },

        // Testing phase - bug fix AI review
        "TESTING_BUG_FIX_REVIEW": {
          condition: "phaseState.type === 'TESTING' && bugFixCode !== null",
          action: "REVIEW_BUG_FIX_CLI",
          description: "When a quality gate fails and code is fixed, trigger AI review on the fix via CLI",
          steps: [
            {
              step: 1,
              action: "cli_review_chatgpt",
              command: `echo "Review this bug fix code for correctness, security, and completeness:" && cat {{bugFixFilePath}} | codex exec "Review this bug fix. Check: correctness, no regressions, security. Output JSON: { approved: boolean, issues: [{ severity, description }] }" -m gpt-5.3 --skip-git-repo-check --ephemeral 2>/dev/null`,
              description: "Get ChatGPT review of bug fix via codex CLI",
              storeResultAs: "chatgptReview",
              runInBackground: true
            },
            {
              step: 2,
              action: "cli_challenge_gemini",
              command: `(echo "Challenge this bug fix code. Focus on: edge cases, regression risk, security:" && cat {{bugFixFilePath}}) | gemini --model gemini-2.5-pro 2>/dev/null`,
              description: "Get Gemini challenge of bug fix via gemini CLI",
              storeResultAs: "geminiChallenge",
              runInBackground: true
            },
            {
              step: 3,
              action: "calculate_consensus",
              description: "Calculate percentage-based consensus locally from review results"
            },
            {
              step: 4,
              tool: "mcp__project-state__state_record_consensus",
              params: {
                projectId,
                iterationNumber: "{{currentIteration}}",
                chatgptApproved: "{{consensusResult.chatgptApproved}}",
                geminiApproved: "{{consensusResult.geminiApproved}}"
              },
              description: "Record consensus status for bug fix review"
            }
          ],
          note: "AI review in TESTING phase only runs for bug fix code, not all test code. Uses CLI tools, not MCP."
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
          "ONLY stop for user input when: (1) consensus APPROVED and need human approval, or (2) max iterations with CRITICAL issues",
          "DEVELOPMENT phase: NO per-task AI review - quality gates are sufficient",
          "TESTING phase: AI review only for bug fix code, not all test code"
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
      description: `CLI-based AI Review Cycle for ${params.artifactType}`,
      method: "CLI_ONLY",
      note: "All AI reviews run via codex and gemini CLI tools. No MCP AI gateway needed.",
      steps: [
        {
          step: 1,
          action: "Get artifact file path from workspace",
          tool: "state_get_artifact",
          params: { projectId: params.projectId, type: params.artifactType.toUpperCase() }
        },
        {
          step: 2,
          action: "ChatGPT Review via codex CLI",
          command: `cat {{artifactFilePath}} | codex exec "You are a senior technical reviewer. Review this ${params.artifactType} document. Evaluate: completeness, clarity, feasibility, consistency, testability. Provide assessment as APPROVED or NEEDS_REVISION with issues by severity." -m gpt-5.3 --skip-git-repo-check --ephemeral 2>/dev/null`,
          runInBackground: true,
          storeResultAs: "chatgptReview"
        },
        {
          step: 3,
          action: "Gemini Challenge via gemini CLI",
          command: `(echo "Challenge this ${params.artifactType} document. Focus on: security, edge cases, scalability, missing requirements, unrealistic assumptions. Provide assessment as APPROVED or NEEDS_REVISION with issues by severity." && cat {{artifactFilePath}}) | gemini --model gemini-2.5-pro 2>/dev/null`,
          runInBackground: true,
          storeResultAs: "geminiChallenge"
        },
        {
          step: 4,
          action: "Calculate consensus locally",
          description: "Parse review outputs. Calculate percentage-based score: start 100%, deduct per issue (critical -25%, high -10%, medium -5%, low -2%). >=90% + no critical = APPROVED.",
          storeResultAs: "consensusResult"
        },
        {
          step: 5,
          action: "Record reviews and consensus in DB",
          tool: "state_record_review + state_record_consensus",
          params: { projectId: params.projectId, iterationNumber: "{{current_iteration}}" }
        }
      ],

      outcomeHandling: {
        "APPROVED": "Ready for human approval. Ask user to confirm.",
        "NEEDS_REVISION": "Auto-revise artifact and create new iteration. DO NOT ask user.",
        "REJECTED": "Major revision needed. Auto-iterate with combined feedback."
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
  "sdlc_execute_sprint",
  "Execute a sprint with parallel sub-agents. Resolves task dependencies into batches, matches skills, generates agent directives for parallel execution.",
  ExecuteSprintSchema.shape,
  async (params) => {
    const maxParallel = params.maxParallelAgents ?? 5;
    const dryRun = params.dryRun ?? false;

    // The directive tells the orchestrating Claude how to:
    // 1. Get sprint tasks from state
    // 2. Build dependency graph and resolve batches
    // 3. Match skills and build agent prompts
    // 4. Spawn parallel agents per batch
    const directive = {
      description: "Parallel Sprint Execution",
      projectId: params.projectId,
      sprintNumber: params.sprintNumber || "current",
      maxParallelAgents: maxParallel,
      dryRun,

      executionSteps: [
        {
          step: 1,
          action: "GET_SPRINT_TASKS",
          tool: "mcp__project-state__state_get_tasks",
          params: { projectId: params.projectId, status: "PENDING" },
          description: "Get all pending tasks for the sprint",
          storeResultAs: "pendingTasks"
        },
        {
          step: 2,
          action: "GET_WORKSPACE",
          tool: "mcp__dev-tools__dev_get_workspace",
          params: { projectId: params.projectId },
          description: "Get project workspace path",
          storeResultAs: "workspace"
        },
        {
          step: 3,
          action: "RESOLVE_DEPENDENCY_GRAPH",
          description: "Build dependency graph from pendingTasks and resolve into parallel batches",
          algorithm: "Topological sort (Kahn's algorithm) grouping by dependency depth",
          input: "pendingTasks[].{id, title, dependencies[], estimatedHours, agentType}",
          output: "executionPlan with batches[], criticalPath, parallelSpeedup",
          implementation: "Use resolveExecutionPlan() from dependency-graph.ts, then limitParallelism(plan, maxParallel)"
        },
        {
          step: 4,
          action: "LOAD_SKILLS",
          description: "Load project skills from docs/skills/*.md",
          implementation: "Use loadProjectSkills(workspacePath) from skills.ts"
        },
        {
          step: 5,
          action: "MATCH_SKILLS_AND_BUILD_PROMPTS",
          description: "For each task, match skills based on agent type + task description, build full agent prompt",
          implementation: "Use matchSkillsToTask() and buildAgentPrompt() from skills.ts",
          perTask: {
            inputs: ["task.id", "task.title", "task.description", "task.agentType", "matchedSkills"],
            agentContext: "Load from sdlc_get_agent_context(workspacePath, agentType)",
            output: "Full prompt string for the sub-agent"
          }
        },
        {
          step: 6,
          action: "EXECUTE_BATCHES",
          description: "For each batch in executionPlan, spawn parallel Agent sub-agents",
          perBatch: {
            spawnAgents: {
              method: "Use Agent tool for each task in batch",
              params: {
                subagent_type: "general-purpose",
                run_in_background: true,
                isolation: "worktree",
                description: "Dev: {taskTitle (truncated to 30 chars)}",
                prompt: "{assembled prompt from step 5}"
              },
              note: "Launch ALL agents in a SINGLE message for true parallelism"
            },
            waitForCompletion: "All agents in batch must complete before proceeding",
            postBatch: [
              "6a. For each completed agent: state_update_task(taskId, status: COMPLETED/FAILED)",
              "6b. For each completed agent: state_complete_execution(executionId, status, codeGeneration)",
              "6c. Run dev_run_build to verify integration",
              "6d. Run state_run_quality_gate for L1_TASK_COMPLETION and L2_UNIT_TESTING",
              "6e. dev_git_commit with batch summary message"
            ]
          },
          repeatUntil: "All batches executed"
        },
        {
          step: 7,
          action: "SPRINT_COMPLETE",
          description: "Update sprint status and generate summary",
          tools: ["state_complete_sprint", "sdlc_sprint"]
        }
      ],

      // Team composition analysis: group tasks by domain to form focused parallel teams
      teamComposition: {
        description: "Analyze pending tasks to determine optimal parallel team structure",
        algorithm: [
          "1. Group tasks by agentType → count per type",
          "2. Identify cross-cutting tasks (tasks with dependencies across agent types)",
          "3. Form teams: each team handles related tasks (e.g., backend + DB for API endpoints)",
          "4. Assign team lead agent type based on majority task type in team",
          "5. Respect maxParallelAgents — split large teams into sequential batches"
        ],
        teamFormationRules: [
          "BACKEND_NODE + DATABASE tasks for same feature → same team",
          "FRONTEND_REACT + BACKEND_NODE tasks with API dependency → sequential (backend first)",
          "UNIT_TEST_ENGINEER tasks → pair with the agent whose code they test",
          "DEVOPS tasks → run after all feature code is merged",
          "SECURITY tasks → run last, audit all prior code"
        ],
        note: "Teams are formed dynamically from the dependency graph. Tasks with no dependencies can run in any team. The dependency-graph.ts Kahn's algorithm already handles ordering — team composition adds semantic grouping on top."
      },

      notes: [
        "Each sub-agent works in an isolated git worktree",
        "Sub-agents should NOT modify files outside their task scope",
        "If a task fails, mark it FAILED and continue with remaining batch tasks",
        "Quality gates run after each batch merge, not per-task",
        dryRun ? "DRY RUN: Return this plan without executing" : "EXECUTE: Follow the steps above"
      ]
    };

    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          success: true,
          message: dryRun
            ? "Sprint execution plan (dry run - not executing):"
            : "Follow this directive to execute the sprint with parallel agents:",
          directive
        }, null, 2)
      }]
    };
  }
);

server.tool(
  "sdlc_generate_skills",
  "Auto-generate skill files from architecture and planning artifacts. Run this after PLANNING phase completes, before DEVELOPMENT begins. Skills provide project-specific patterns and constraints to parallel sub-agents.",
  GenerateSkillsSchema.shape,
  async (params) => {
    const blueprints = generateSkillBlueprints(
      params.techStack,
      params.architectureContent,
      params.epicBreakdownContent
    );

    if (blueprints.length === 0) {
      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: false,
            message: "No skills could be generated from the provided artifacts. Ensure architecture document contains service definitions, tech decisions, and patterns.",
            hint: "Skills can also be created manually at docs/skills/*.md"
          }, null, 2)
        }]
      };
    }

    const result = writeSkillFiles(params.workspacePath, blueprints, params.overwrite ?? false);

    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          success: true,
          message: `Generated ${result.generated.length} skill files, skipped ${result.skipped.length} existing, ${result.errors.length} errors.`,
          generated: result.generated,
          skipped: result.skipped,
          errors: result.errors,
          skillsDirectory: `${params.workspacePath}/docs/skills/`,
          totalBlueprints: blueprints.length,
          skillSummary: blueprints.map(bp => ({
            name: bp.name,
            agentTypes: bp.agentTypes,
            category: bp.category,
            patternCount: bp.patterns.length,
            hasCodeExamples: bp.codeExamples.length > 0,
            constraintCount: bp.constraints.length,
          })),
          nextAction: "Skills are ready. When sdlc_execute_sprint runs, these skills will be automatically loaded and matched to tasks based on agent type and task description.",
          hint: "Review generated skills and enhance with project-specific code examples and constraints. The auto-generated skills provide a good starting point based on the architecture document."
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
        "PLANNING -> DEVELOPMENT geçişinde skill dosyaları otomatik oluşturulur (sdlc_generate_skills)",
        "DEVELOPMENT fazında paralel batch execution ile sprint'ler halinde ilerlenir",
        "Skill dosyaları docs/skills/*.md altında - architecture doc'tan otomatik üretilir, manuel zenginleştirilebilir",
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

    // CLI-based review cycle — no MCP AI gateway
    const reviewSequence = {
      description: "Mandatory CLI-based AI Review Cycle",
      method: "CLI_ONLY",
      enforcement: "All steps must be completed in order. Skipping any step will block phase advancement.",

      cliCommands: {
        chatgptReview: `cat {{artifactFilePath}} | codex exec "You are a senior technical reviewer. Review this ${artifactType} document for the ${projectName} project (phase: ${currentPhase}). Evaluate: completeness, clarity, feasibility, consistency, testability. Provide assessment as APPROVED or NEEDS_REVISION. List issues with severity (critical/high/medium/low). Be concise." -m gpt-5.3 --skip-git-repo-check --ephemeral 2>/dev/null`,
        geminiChallenge: `(echo "You are a devil's advocate technical challenger. Challenge this ${artifactType} document for the ${projectName} project (phase: ${currentPhase}). Focus on: security vulnerabilities, edge cases, scalability, missing requirements, unrealistic assumptions. Provide assessment as APPROVED or NEEDS_REVISION. List issues with severity (critical/high/medium/low)." && cat {{artifactFilePath}}) | gemini --model gemini-2.5-pro 2>/dev/null`
      },

      steps: [
        {
          step: 1,
          name: "ChatGPT Review (codex CLI)",
          action: "Run cliCommands.chatgptReview as background task",
          mandatory: true,
          runInBackground: true,
          storeResultAs: "chatgptReview"
        },
        {
          step: 2,
          name: "Gemini Challenge (gemini CLI)",
          action: "Run cliCommands.geminiChallenge as background task",
          mandatory: true,
          runInBackground: true,
          storeResultAs: "geminiChallenge"
        },
        {
          step: 3,
          name: "Wait and Parse Results",
          action: "Wait for both CLI tasks, parse outputs to extract: approved (boolean), issues (array with severity)",
          mandatory: true
        },
        {
          step: 4,
          name: "Calculate Consensus (local)",
          action: "Calculate percentage-based consensus score locally",
          rules: {
            startScore: 100,
            deductions: { critical: -25, high: -10, medium: -5, low: -2 },
            reviewerPenalty: { oneNotApproved: -10, neitherApproved: -20 },
            thresholds: { approved: ">=90% AND no critical", rejected: "<50% OR 2+ critical", needsRevision: "everything else" }
          },
          mandatory: true,
          storeResultAs: "consensusResult"
        },
        {
          step: 5,
          name: "Record in DB",
          tool: "state_record_review + state_record_consensus",
          params: { projectId, iterationNumber },
          mandatory: true
        }
      ],

      postConditions: {
        "APPROVED": {
          nextAction: "Auto-advance to next phase or quality gates",
          message: "AI consensus reached. Proceeding automatically to phase advancement.",
          autoAction: {
            steps: [
              "1. Save the approved artifact if not already saved",
              "2. Call sdlc_validate_advance to check if phase can advance",
              "3. If all checks pass, call sdlc_next to advance phase",
              "4. Human approval will be requested by sdlc_next at phase transition"
            ]
          }
        },
        "NEEDS_REVISION": {
          nextAction: "Auto-revise and iterate - DO NOT ask user",
          message: "Consensus not reached. Revising artifact automatically.",
          autoAction: {
            description: "Combine feedback from both reviews, revise artifact, create new iteration, re-run CLI reviews",
            continueUntil: "consensus OR max_iterations_with_critical_issues"
          }
        },
        "REJECTED": {
          nextAction: "Auto-iterate with combined feedback - DO NOT ask user",
          autoAction: {
            description: "Major revision: address all critical/high issues, create new iteration, re-run CLI reviews",
            continueUntil: "consensus OR max_iterations"
          }
        }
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
            method: "CLI_ONLY",
            description: "Reviews are run via codex and gemini CLI tools. No MCP AI gateway. When consensus is not reached, auto-revise and re-run CLI reviews.",
            actions: {
              "NEEDS_REVISION": [
                "1. Combine feedback from codex and gemini CLI outputs",
                "2. Revise artifact addressing critical and high issues",
                "3. Create new iteration, save revised artifact",
                "4. Re-run codex + gemini CLI reviews",
                "5. ONLY if max iteration reached AND critical issues remain → ask user"
              ],
              "REJECTED": [
                "1. Combine all feedback from codex and gemini CLI outputs",
                "2. Revise the artifact addressing all issues",
                "3. Create new iteration automatically",
                "4. Re-run codex + gemini CLI reviews",
                "5. ONLY if max iteration reached → ask user"
              ]
            },
            forbidden: [
              "DO NOT use any MCP AI gateway tools",
              "DO NOT show options menu to user",
              "DO NOT ask 'How do you want to proceed?'",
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
              description: "Use the systemPrompt when Claude executes the task. Pass via codex CLI 'context' arg for ChatGPT review or gemini CLI for Gemini challenge.",
              example: {
                codexCLI: "codex exec \"{{systemPrompt}}\n\n{{task}}\" --skip-git-repo-check --ephemeral",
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
  console.error("Tools: sdlc_init, sdlc_status, sdlc_continue, sdlc_review, sdlc_sprint, sdlc_next, sdlc_help, sdlc_validate_advance, sdlc_run_ai_review, sdlc_get_agents, sdlc_get_agent_context, sdlc_validate_agents, sdlc_generate_docs, sdlc_generate_changelog, sdlc_generate_skills, sdlc_execute_sprint, sdlc_rollback, sdlc_check_deployment_health");
}

main().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
