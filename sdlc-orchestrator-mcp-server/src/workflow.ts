// SDLC Phase definitions and workflow templates

export type PhaseType =
  | "REQUIREMENTS"
  | "DESIGN"
  | "ARCHITECTURE"
  | "PLANNING"
  | "DEVELOPMENT"
  | "TESTING"
  | "DEPLOYMENT";

export type UserCommand = 
  | "devam" | "d" | "continue" | "c"      // Continue to next step
  | "durum" | "status" | "s"              // Show status
  | "detay" | "detail"                    // Show more details
  | "revize" | "r"                        // Revise with feedback
  | "durdur" | "stop" | "pause"           // Pause workflow
  | "tasks" | "t"                         // Show tasks
  | "dosyalar" | "files" | "f"            // Show files
  | "commit"                              // Git commit
  | "log"                                 // Git log
  | "review"                              // Run AI review cycle
  | "sprint"                              // Sprint summary
  | "yardım" | "help" | "?"               // Show help
  ;

export interface PhaseConfig {
  type: PhaseType;
  name: string;
  nameTr: string;
  maxIterations: number;
  requiredArtifacts: string[];
  deliverables: string[];
  exitCriteria: string[];
  nextPhase: PhaseType | null;
  toolsUsed: string[];
  executionModel?: "SEQUENTIAL" | "PARALLEL_BATCH";
}

export const PHASE_CONFIGS: Record<PhaseType, PhaseConfig> = {
  REQUIREMENTS: {
    type: "REQUIREMENTS",
    name: "Requirements Analysis",
    nameTr: "Gereksinim Analizi",
    maxIterations: 5,
    requiredArtifacts: ["REQUIREMENTS", "USER_STORIES"],
    deliverables: [
      "docs/requirements.md",
      "docs/user-stories.md"
    ],
    exitCriteria: [
      "All user stories have acceptance criteria",
      "NFRs are quantified and measurable",
      "All 3 AIs approve (consensus)",
      "Human approval received"
    ],
    nextPhase: "DESIGN",
    toolsUsed: [
      "state_create_iteration",
      "state_save_artifact",
      "cli_review_chatgpt (codex CLI)",
      "cli_challenge_gemini (gemini CLI)",
      "state_record_consensus",
      "dev_file_write",
      "dev_git_commit"
    ]
  },
  DESIGN: {
    type: "DESIGN",
    name: "UI/UX Design",
    nameTr: "UI/UX Tasarım",
    maxIterations: 5,
    requiredArtifacts: ["WIREFRAMES", "MOCKUPS", "DESIGN_TOKENS", "COMPONENT_MAP"],
    deliverables: [
      "docs/design/wireframes.md",
      "docs/design/mockups.md",
      "docs/design/design-tokens.json",
      "docs/design/component-map.md"
    ],
    exitCriteria: [
      "Wireframes approved by all AIs",
      "High-fidelity mockups complete",
      "Design tokens exported",
      "Accessibility review passed (score >= 80)",
      "Design consistency validated",
      "Human approval received"
    ],
    nextPhase: "ARCHITECTURE",
    toolsUsed: [
      "design_create_file",
      "design_create_frame",
      "design_add_component",
      "design_create_flow",
      "design_extract_tokens",
      "design_export_tokens",
      "design_review_accessibility",
      "design_review_consistency",
      "design_generate_component_map",
      "cli_review_chatgpt (codex CLI)",
      "cli_challenge_gemini (gemini CLI)",
      "state_record_consensus",
      "state_save_artifact",
      "dev_file_write",
      "dev_git_commit"
    ]
  },
  ARCHITECTURE: {
    type: "ARCHITECTURE",
    name: "Architecture Design",
    nameTr: "Mimari Tasarım",
    maxIterations: 4,
    requiredArtifacts: ["ARCHITECTURE", "API_CONTRACTS", "DATA_MODEL"],
    deliverables: [
      "docs/architecture.md",
      "docs/api-contracts.yaml",
      "docs/data-model.sql"
    ],
    exitCriteria: [
      "System architecture documented (C4 model)",
      "API contracts defined (OpenAPI 3.0)",
      "Data model complete with indexes",
      "Security architecture defined",
      "All 3 AIs approve",
      "Human approval received"
    ],
    nextPhase: "PLANNING",
    toolsUsed: [
      "state_get_artifact",
      "state_create_iteration",
      "state_save_artifact",
      "cli_review_chatgpt (codex CLI)",
      "cli_challenge_gemini (gemini CLI)",
      "state_record_consensus",
      "dev_file_write",
      "dev_git_commit"
    ]
  },
  PLANNING: {
    type: "PLANNING",
    name: "Sprint Planning",
    nameTr: "Sprint Planlama",
    maxIterations: 3,
    requiredArtifacts: ["EPIC_BREAKDOWN", "TASK_LIST"],
    deliverables: [
      "docs/epic-breakdown.md",
      "docs/task-breakdown.md"
    ],
    exitCriteria: [
      "Epics defined with clear scope",
      "Tasks ≤ 4 hours each",
      "Dependencies mapped",
      "Agents assigned to tasks",
      "All 3 AIs approve",
      "Human approval received"
    ],
    nextPhase: "DEVELOPMENT",
    toolsUsed: [
      "state_get_artifact",
      "state_register_agent",
      "state_create_task",
      "state_save_artifact",
      "cli_review_chatgpt (codex CLI)",
      "cli_challenge_gemini (gemini CLI)",
      "state_record_consensus",
      "dev_file_write",
      "dev_git_commit"
    ]
  },
  DEVELOPMENT: {
    type: "DEVELOPMENT",
    name: "Development",
    nameTr: "Geliştirme",
    maxIterations: 10,
    requiredArtifacts: ["CODE"],
    deliverables: [
      "src/**/*"
    ],
    exitCriteria: [
      "All tasks completed",
      "All quality gates passed (L1-L2)",
      "Code committed to git",
      "Build successful"
    ],
    nextPhase: "TESTING",
    toolsUsed: [
      "state_get_tasks",
      "state_update_task",
      "state_create_execution",
      "state_complete_execution",
      "state_run_quality_gate",
      "sdlc_execute_sprint",
      "sdlc_get_agent_context",
      "dev_file_write",
      "dev_file_read",
      "dev_git_commit",
      "dev_run_build",
      "dev_run_tests",
      "dev_exec_command"
    ],
    executionModel: "PARALLEL_BATCH"
  },
  TESTING: {
    type: "TESTING",
    name: "Testing & QA",
    nameTr: "Test ve Kalite",
    maxIterations: 5,
    requiredArtifacts: ["TEST_PLAN", "TEST_SCENARIOS", "ACCEPTANCE_CRITERIA"],
    deliverables: [
      "docs/test-plan.md",
      "docs/test-scenarios.md",
      "docs/acceptance-criteria.md",
      "tests/**/*"
    ],
    exitCriteria: [
      "Unit test coverage ≥ 80%",
      "Integration tests passing",
      "E2E tests passing",
      "Performance targets met",
      "Security scan clean",
      "Bug fix code reviewed by AI (if applicable)"
    ],
    nextPhase: "DEPLOYMENT",
    toolsUsed: [
      "state_get_tasks",
      "state_run_quality_gate",
      "dev_run_tests",
      "dev_exec_command",
      "dev_file_write",
      "dev_git_commit",
      "cli_review_chatgpt (codex CLI)",
      "cli_challenge_gemini (gemini CLI)",
      "state_record_consensus"
    ]
  },
  DEPLOYMENT: {
    type: "DEPLOYMENT",
    name: "Deployment",
    nameTr: "Dağıtım",
    maxIterations: 3,
    requiredArtifacts: ["DOCUMENTATION"],
    deliverables: [
      "docs/deployment.md",
      "docs/runbook.md",
      "README.md"
    ],
    exitCriteria: [
      "Deployment successful",
      "Health checks passing",
      "Documentation complete",
      "Runbook created"
    ],
    nextPhase: null,
    toolsUsed: [
      "dev_file_write",
      "dev_run_build",
      "dev_exec_command",
      "dev_git_commit",
      "state_advance_phase"
    ]
  }
};

// Sprint configuration for DEVELOPMENT phase
export interface SprintConfig {
  maxTasksPerSprint: number;
  maxHoursPerSprint: number;
  maxParallelAgents: number;
  qualityGatesRequired: string[];
  batchIntegrationRequired: boolean;
}

export const SPRINT_CONFIG: SprintConfig = {
  maxTasksPerSprint: 10,
  maxHoursPerSprint: 40,
  maxParallelAgents: 5,
  qualityGatesRequired: ["L1_TASK_COMPLETION", "L2_UNIT_TESTING"],
  batchIntegrationRequired: true
};

// Command shortcuts mapping
export const COMMAND_MAP: Record<string, string> = {
  "d": "continue",
  "devam": "continue",
  "c": "continue",
  "s": "status",
  "durum": "status",
  "r": "revise",
  "revize": "revise",
  "t": "tasks",
  "f": "files",
  "dosyalar": "files",
  "?": "help",
  "yardım": "help"
};

// Multi-Level Consensus Configuration per Phase
export interface PhaseConsensusConfig {
  level1_decisions: boolean;  // Use Decision Consensus for architectural choices
  level2_changes: boolean;    // Use Change Consensus for code reviews
  level3_artifacts: boolean;  // Use Artifact Consensus for documents
  level4_integration: boolean; // Use Integration Consensus for cross-component
  decisionCategories?: string[]; // Which decision types to trigger consensus
}

export const PHASE_CONSENSUS_CONFIG: Record<PhaseType, PhaseConsensusConfig> = {
  REQUIREMENTS: {
    level1_decisions: false,
    level2_changes: false,
    level3_artifacts: true,
    level4_integration: false
  },
  DESIGN: {
    level1_decisions: true,  // Design decisions need consensus
    level2_changes: false,
    level3_artifacts: true,
    level4_integration: false,
    decisionCategories: ["technology_choice", "api_design"]
  },
  ARCHITECTURE: {
    level1_decisions: true,  // All architectural decisions need consensus
    level2_changes: false,
    level3_artifacts: true,
    level4_integration: false,
    decisionCategories: [
      "technology_choice",
      "architecture_pattern",
      "data_model",
      "security_approach",
      "performance_tradeoff",
      "api_design"
    ]
  },
  PLANNING: {
    level1_decisions: true,
    level2_changes: false,
    level3_artifacts: true,
    level4_integration: false,
    decisionCategories: ["testing_strategy", "error_handling"]
  },
  DEVELOPMENT: {
    level1_decisions: true,  // Implementation decisions
    level2_changes: true,    // Code review for each changeset
    level3_artifacts: false,
    level4_integration: true, // Validate component integration
    decisionCategories: ["technology_choice", "error_handling", "performance_tradeoff"]
  },
  TESTING: {
    level1_decisions: false,
    level2_changes: true,    // Test code review
    level3_artifacts: true,
    level4_integration: true  // Validate test coverage across components
  },
  DEPLOYMENT: {
    level1_decisions: false,
    level2_changes: false,
    level3_artifacts: true,
    level4_integration: true  // Final integration validation
  }
};

// Decision triggers - patterns that should trigger Decision Consensus
export const DECISION_TRIGGERS: Record<string, string> = {
  // Technology choices
  "JWT|Session|OAuth|Auth": "security_approach",
  "REST|GraphQL|gRPC": "api_design",
  "SQL|NoSQL|MongoDB|PostgreSQL|Redis": "data_model",
  "Microservice|Monolith|Serverless": "architecture_pattern",
  "Cache|CDN|Edge": "performance_tradeoff",

  // Architecture patterns
  "Repository Pattern|Unit of Work|CQRS|Event Sourcing": "architecture_pattern",
  "Clean Architecture|Hexagonal|Onion|Layered": "architecture_pattern",

  // Error handling
  "Global Error|Exception Handling|Retry|Circuit Breaker": "error_handling",

  // Testing
  "Unit Test|Integration Test|E2E|TDD|BDD": "testing_strategy"
};

// Response templates
export const RESPONSE_TEMPLATES = {
  awaitingInput: (phase: string, options: string[]) => `
📍 **${phase}** fazında bekliyorum.

Komutlar:
${options.map(o => `- \`${o}\``).join("\n")}
`,

  phaseComplete: (phase: string, nextPhase: string | null) => `
✅ **${phase}** fazı tamamlandı!

${nextPhase ? `Sonraki faz: **${nextPhase}**\n\n\`devam\` yazarak devam edebilirsin.` : "🎉 Proje tamamlandı!"}
`,

  negotiationInProgress: (iteration: number, maxIterations: number, round: number) => `
🔄 **Agent Negotiation** (İterasyon ${iteration}/${maxIterations}, Round ${round})

AI agent'lar anlaşmazlıkları çözmeye çalışıyor...
Bu süreç otomatik olarak devam ediyor.
`,

  consensusNeeded: (iteration: number, maxIterations: number) => `
🔄 Consensus için çalışılıyor (İterasyon ${iteration}/${maxIterations})

AI agent'lar otomatik olarak negotiate ediyor ve revizyon yapıyor.
Max iterasyona kadar kullanıcı müdahalesi gerekmez.
`,

  humanDecisionNeeded: () => `
⚠️ **İnsan Kararı Gerekli**

Max iterasyona ulaşıldı ve aşağıdaki kritik konularda AI agent'lar uzlaşamadı:

Bu konularda kararınızı belirtmeniz gerekiyor:
- Her konu için ChatGPT veya Gemini pozisyonunu seçin
- Ya da kendi çözümünüzü belirtin

Komutlar:
- \`karar: [konu_id] chatgpt\` → ChatGPT pozisyonunu kabul et
- \`karar: [konu_id] gemini\` → Gemini pozisyonunu kabul et
- \`karar: [konu_id] [özel çözüm]\` → Kendi çözümünüzü belirtin
- \`detay\` → Tüm pozisyonları görüntüle
`,

  humanApprovalNeeded: () => `
🔔 **İnsan Onayı Gerekli**

Consensus sağlandı. Devam etmek için:
- \`onayla\` veya \`devam\` → Sonraki faza geç
- \`revize: [feedback]\` → Değişiklik iste
`,

  autoIterating: (iteration: number, maxIterations: number, resolvedCount: number, totalCount: number) => `
🔄 **Otomatik İterasyon** (${iteration}/${maxIterations})

Çözülen: ${resolvedCount}/${totalCount} konu
Agent'lar kalan konuları çözmek için çalışıyor...
`
};
