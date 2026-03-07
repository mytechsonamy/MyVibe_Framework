# SDLC Orchestrator MCP Server

The brain of the AI-Orchestrated SDLC Framework. Provides workflow automation with minimal user input.

## Overview

This server orchestrates project-state and dev-tools MCP servers, and invokes ChatGPT/Gemini reviews via CLI subprocess calls (codex and gemini commands). It guides Claude through the entire SDLC workflow with simple commands.

The DEVELOPMENT phase uses a **parallel batch execution model** -- tasks are grouped by dependency graph into batches and executed by parallel Claude Code sub-agents with worktree isolation.

## Quick Commands

| Command | Alias | Description |
|---------|-------|-------------|
| `devam` | `d`, `c` | Continue to next step |
| `durum` | `s` | Show project status |
| `tasks` | `t` | List all tasks |
| `dosyalar` | `f` | List workspace files |
| `review` | - | Run AI review cycle |
| `sprint` | - | Show sprint summary |
| `commit` | - | Git commit changes |
| `detay` | - | Show more details |
| `revize: [msg]` | `r` | Request revision |
| `onayla` | - | Give human approval |
| `yardim` | `?` | Show help |

## Installation

```bash
cd sdlc-orchestrator-mcp-server
npm install
npm run build
```

## Available Tools

| Tool | Description |
|------|-------------|
| `sdlc_init` | Initialize new SDLC project (creates everything) |
| `sdlc_status` | Comprehensive project status |
| `sdlc_continue` | Auto-determine and execute next step |
| `sdlc_review` | Run AI review cycle |
| `sdlc_sprint` | Sprint summary and planning |
| `sdlc_next` | Get single next action |
| `sdlc_help` | Show command reference |
| `sdlc_validate_advance` | Check if phase can advance (enforcement) |
| `sdlc_run_ai_review` | Execute full AI review sequence via CLI |
| `sdlc_get_agents` | Get agents for tech stack |
| `sdlc_get_agent_context` | Get agent system prompt |
| `sdlc_validate_agents` | Validate required agents |
| `sdlc_generate_docs` | Generate phase documentation |
| `sdlc_generate_changelog` | Generate changelog |
| `sdlc_rollback` | Rollback deployment |
| `sdlc_check_deployment_health` | Health check with auto-rollback |
| `sdlc_generate_skills` | Auto-generate skill files from architecture + planning artifacts |
| `sdlc_execute_sprint` | Execute sprint with parallel sub-agents |

## Workflow

```
REQUIREMENTS -> DESIGN -> ARCHITECTURE -> PLANNING -----> DEVELOPMENT -> TESTING -> DEPLOYMENT
     |           |          |             |        |           |            |          |
   5 iter      5 iter     4 iter       3 iter   Auto-Gen   sprints       5 iter      3 iter
     |           |          |             |      Skills        |            |          |
  AI Review   AI Review  AI Review    AI Review    |       Parallel      Quality     Deploy
  Consensus   Consensus  Consensus    Consensus    v       Batches       Gates       Verify
     |           |          |             |     docs/skills/   |            |          |
  Human OK    Human OK   Human OK     Human OK     *.md    Sprint OK    Human OK    Complete!
```

## Parallel Development Framework

The DEVELOPMENT phase uses a parallel batch execution model for maximum throughput.

### Architecture

```
sdlc_continue (DEVELOPMENT phase)
  |
  v
sdlc_execute_sprint
  |
  v
Dependency Graph Resolver (Kahn's algorithm)
  |-- Batch 1: [Task A, Task B, Task C] (no deps, parallelizable)
  |-- Batch 2: [Task D, Task E] (depend on Batch 1)
  |-- Batch 3: [Task F] (depends on Batch 2)
  v
For each batch:
  Skill Matcher --> assigns agent type + loads skill context per task
  |
  Parallel Executor --> spawns N Claude Code Agent sub-agents
  |  |-- Agent 1: Task A (worktree isolation, BACKEND_NODE skills)
  |  |-- Agent 2: Task B (worktree isolation, FRONTEND_REACT skills)
  |  |-- Agent 3: Task C (worktree isolation, DATABASE skills)
  |  v
  Wait for all agents --> collect results
  |
  Post-batch Integration --> quality gates, build, git commit
  |
  Next batch...
```

### How It Works

1. **`sdlc_execute_sprint`** resolves pending tasks into a dependency graph
2. Tasks are grouped into **parallel batches** using topological sort
3. Each batch spawns N **Claude Code Agent sub-agents** with:
   - `run_in_background: true` -- agents work in parallel
   - `isolation: "worktree"` -- each agent gets its own git worktree
4. After each batch: merge changes, run quality gates, verify build, commit
5. Continue to next batch until all tasks complete

### Skill System

Skills are project-specific patterns and conventions loaded from `docs/skills/*.md` files in the project workspace. They provide agents with context about how to implement tasks correctly.

**Auto-generation:** When transitioning from PLANNING to DEVELOPMENT, `sdlc_generate_skills` automatically generates skill files by analyzing the architecture document and epic breakdown. The generator extracts:
- Service definitions and their interaction patterns
- Technology decisions and their rationale
- Data patterns (RLS, outbox, CQRS, idempotency)
- Messaging patterns (Kafka, dead letter, backpressure)
- Security patterns (OAuth2, JWT, RBAC, MFA)
- Observability patterns (OpenTelemetry, Prometheus)
- Domain-specific modules (detected from epic names)

Auto-generated skills provide a good starting point. They can be enhanced with project-specific code examples and additional constraints before development begins.

**Skill file format** (`docs/skills/{name}.md`):

```markdown
# Skill: nestjs-service-creation

## Metadata
| Key | Value |
|-----|-------|
| **Agent Types** | BACKEND_NODE |
| **Category** | backend |

## Description
Creating NestJS microservices with proper module structure.

## Patterns
- Use NestJS module/controller/service pattern
- Each service gets its own module directory

## Architecture Reference
architecture-v3.md#section-4

## Code Examples
// Example code here

## Constraints
- All services must include OpenTelemetry instrumentation
```

Skills are automatically matched to tasks based on:
- Task description keywords vs skill name/description
- Agent type compatibility
- Skill dependency resolution (referenced skills are included)

### Dependency Graph

Tasks with `dependencies` arrays are resolved into execution batches:
- **Topological sort** (Kahn's algorithm) determines execution order
- **Batch grouping** by depth -- tasks at the same depth run in parallel
- **Critical path** calculation for estimated duration
- **Circular dependency detection** with clear error messages
- **Parallelism limiting** -- oversized batches split to respect `maxParallelAgents`

### Sprint Configuration

```typescript
{
  maxTasksPerSprint: 10,
  maxHoursPerSprint: 40,
  maxParallelAgents: 5,
  qualityGatesRequired: ["L1_TASK_COMPLETION", "L2_UNIT_TESTING"],
  batchIntegrationRequired: true
}
```

## AI Review (CLI-Based)

AI reviews are executed via CLI subprocess calls, not through MCP tools:

- **ChatGPT**: `codex exec` command
- **Gemini**: `gemini` CLI command
- Reviews run as parallel background tasks
- Results are parsed and consensus is calculated by Claude
- Consensus recorded via `state_record_consensus`

### Phase-specific AI Review Rules

| Phase | AI Review | Scope |
|-------|-----------|-------|
| REQUIREMENTS | Required | Full artifact |
| DESIGN | Required | Full artifact |
| ARCHITECTURE | Required | Full artifact |
| PLANNING | Required | Full artifact |
| DEVELOPMENT | Not needed | Quality gates + parallel batches |
| TESTING | Required | Bug fixes only |
| DEPLOYMENT | Not needed | - |

## Agent System

20 specialized agent types, each with default skills:

| Agent Type | Skills |
|------------|--------|
| BACKEND_NODE | nestjs-service-creation, prisma-schema-design, kafka, redis, jest |
| FRONTEND_REACT | react-components, tailwind, react-query, testing-library |
| DATABASE | postgresql-schema, prisma-migrations, rls, index-optimization |
| DEVOPS | docker, kubernetes, ci-cd, terraform |
| ... | See `agents.ts` for all 20 types |

Agents are loaded from:
1. **Built-in defaults** in `agents.ts`
2. **Project-specific overrides** from `docs/agents/*.md` files

## Usage Example

### Start New Project
```
> Yeni bir e-commerce API projesi baslat

Claude: sdlc_init cagiriyorum...
Proje olusturuldu
Workspace hazir
Git initialized
REQUIREMENTS fazinda. `devam` yazarak basla.
```

### Continue Workflow
```
> devam

Claude: Requirements olusturuyorum...
[creates document]
AI Review baslatiyorum...
ChatGPT: Approved (3 minor suggestions)
Gemini: 2 challenges found
Consensus: NEEDS_REVISION

Duzeltip devam edeyim mi? (d/detay/revize)
```

### Parallel Development
```
> devam (in DEVELOPMENT phase)

Claude: sdlc_execute_sprint cagiriyorum...
Sprint 1: 8 tasks in 3 batches

Batch 1 (3 parallel agents):
  - [BACKEND_NODE] Auth service
  - [DATABASE] Schema migrations
  - [FRONTEND_REACT] Login page

Batch 2 (2 parallel agents):
  - [BACKEND_NODE] Product API (depends on schema)
  - [FRONTEND_REACT] Product listing (depends on schema)

Batch 3 (1 agent):
  - [BACKEND_NODE] Order flow (depends on auth + product)

Spawning batch 1 agents...
```

### Simple Commands
```
> d                    # Continue
> durum                # Status check
> revize: Add rate limiting details
> onayla               # Approve and advance
```

## Claude Desktop Configuration

Add to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "sdlc-orchestrator": {
      "command": "node",
      "args": ["/path/to/sdlc-orchestrator-mcp-server/dist/index.js"]
    }
  }
}
```

## Key Source Files

| File | Purpose |
|------|---------|
| `src/index.ts` | MCP server, all tool handlers, phase directives |
| `src/workflow.ts` | Phase configs, sprint config, consensus config |
| `src/agents.ts` | 20 agent type definitions with skills |
| `src/skills.ts` | Skill loader, matcher, prompt builder |
| `src/skill-generator.ts` | Auto-generates skill files from architecture + planning artifacts |
| `src/dependency-graph.ts` | Topological sort, batch resolution, critical path |
| `src/parallel-executor.ts` | Batch directive generator for parallel agents |
| `src/enforcement.ts` | Phase advancement validation rules |
| `src/schemas/orchestrator.ts` | Zod schemas for all tool inputs |

## Philosophy

- **Minimal Input**: User says `devam`, Claude handles the rest
- **Smart Defaults**: Auto-detects what phase/action is needed
- **Parallel by Default**: DEVELOPMENT phase uses parallel batch execution
- **Skill-Aware**: Agents get project-specific patterns and conventions
- **Transparent**: Always shows what's happening
- **Controllable**: User can override with `revize` or `durdur`

## License

MIT

## Author

Mustafa Yildirim
