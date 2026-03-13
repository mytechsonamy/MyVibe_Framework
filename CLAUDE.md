# MyVibe Framework

AI-Orchestrated SDLC Framework — 14 MCP Server, 7-Phase SDLC, Multi-AI Consensus.

## Project Structure

```
MyVibe_Framework/
├── sdlc-orchestrator-mcp-server/    # Workflow engine (brain)
├── project-state-mcp-server/        # PostgreSQL state (Prisma)
├── ai-gateway-mcp-server/           # Multi-AI consensus engine
├── dev-tools-mcp-server/            # Git + filesystem ops
├── design-tools-mcp-server/         # UI/UX + accessibility
├── figma-mcp-connector/             # Figma integration
├── repo-indexer-mcp-server/         # AST + symbol parsing
├── context-orchestrator-mcp-server/ # Token budget management
├── session-persistence-mcp-server/  # Context recovery
├── delivery-planner-mcp-server/     # PR slicing
├── test-intelligence-mcp-server/    # Smart test selection
├── arch-guardrails-mcp-server/      # Architecture rules
├── pr-orchestrator-mcp-server/      # VCS workflow
├── hotspot-analyzer-mcp-server/     # Churn + risk analysis
├── repo-fingerprint-mcp-server/     # Style learning
├── sdlc-observability/              # ELK + Grafana (Docker)
├── myvibe-ui/                       # Next.js 16 dashboard
└── .claude/                         # Claude context & plans
```

## Tech Stack

- **Language:** TypeScript (all servers)
- **UI:** Next.js 16, React 19, Tailwind 4, Radix UI, NextAuth v5
- **DB:** PostgreSQL (Prisma ORM), port 5433 (Docker)
- **AI Review:** CLI-based — `codex` (ChatGPT), `gemini` (Gemini), NOT API
- **Protocol:** MCP (Model Context Protocol) — servers communicate via stdio
- **Observability:** Elasticsearch + Kibana + Grafana (Docker Compose)

## Key Architecture Decisions

- Claude is the orchestrator; ChatGPT reviews, Gemini challenges
- AI reviews switched from API SDKs to CLI subprocess calls (codex/gemini)
- MCP servers are spawned as child processes by myvibe-ui via stdio transport
- 4-level consensus: Decision → Change → Artifact → Integration
- 7 quality gates: L1 (task) through L7 (regression)
- Human-in-the-loop at phase transitions only

## SDLC Phases

REQUIREMENTS → DESIGN → ARCHITECTURE → PLANNING → DEVELOPMENT → TESTING → DEPLOYMENT

## Build & Run

```bash
# All MCP servers: npm install && npm run build
# project-state needs: npx prisma generate && npx prisma db push
# UI: cd myvibe-ui && npm run dev (or next start for production)
# DB: Docker PostgreSQL on port 5433
# Observability: cd sdlc-observability && docker-compose up -d
```

## Important Files

- `sdlc-orchestrator-mcp-server/src/index.ts` — Main orchestrator logic
- `sdlc-orchestrator-mcp-server/src/workflow.ts` — Phase configs, consensus config
- `sdlc-orchestrator-mcp-server/src/enforcement.ts` — Phase prerequisites
- `sdlc-orchestrator-mcp-server/src/skills.ts` — Skill matching
- `sdlc-orchestrator-mcp-server/src/skill-generator.ts` — Auto skill generation
- `sdlc-orchestrator-mcp-server/src/agents.ts` — 20 agent types registry
- `sdlc-orchestrator-mcp-server/src/parallel-executor.ts` — Batch execution
- `sdlc-orchestrator-mcp-server/src/dependency-graph.ts` — Kahn's topological sort
- `project-state-mcp-server/src/schemas/state.ts` — Zod validation schemas
- `project-state-mcp-server/prisma/schema.prisma` — Database schema
- `ai-gateway-mcp-server/src/services/cli-executor.ts` — CLI subprocess calls
- `ai-gateway-mcp-server/src/services/consensus-engine.ts` — In-memory consensus
- `myvibe-ui/src/lib/mcp/client.ts` — MCP client pool (stdio transport)

## Known Issues (Active Plan)

See `.claude/plan.md` for the full prioritized TODO list.

## Documentation

- `.claude/plan.md` — Active implementation plan
- `.claude/docs/` — Consolidated project documentation
- `ARCHITECTURE.md` — System architecture
- `docs/technical-overview.md` — Technical overview (Turkish)
- `docs/multi-level-consensus.md` — 4-level consensus details
- `Product_Roadmap/` — Productization roadmap & MVP UX
- `PlanningFiles/` — Design phase implementation notes
