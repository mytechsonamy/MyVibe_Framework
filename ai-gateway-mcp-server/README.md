# AI Gateway MCP Server

> **DEPRECATED**: AI reviews are no longer routed through this MCP server. ChatGPT and Gemini reviews are now executed via CLI subprocess calls (`codex` and `gemini` commands). This server remains in the codebase for reference and consensus type definitions, but is no longer included in the active MCP server configuration.
>
> **Current AI Review Approach:**
> - ChatGPT: `cat prompt.txt doc.md | codex exec - --skip-git-repo-check --ephemeral 2>/dev/null`
> - Gemini: `(echo 'prompt' && cat doc.md) | gemini --model gemini-2.0-flash 2>/dev/null`
> - Reviews run as parallel background tasks via Claude Code's Task/Agent system
> - Consensus is calculated by Claude from CLI output and recorded via `state_record_consensus`

An MCP (Model Context Protocol) server that ~~provides~~ previously provided unified access to ChatGPT and Google Gemini for AI-orchestrated SDLC workflows.

## Overview (Deprecated)

> This server is no longer actively used. AI reviews are now handled via direct CLI calls to `codex` and `gemini` commands, which eliminated the need for API key management and SDK dependencies.

This server was originally designed to enable Claude to orchestrate multiple AI systems (ChatGPT and Gemini) through the MCP protocol for the AI-Orchestrated SDLC Framework where:

- **Claude** acts as the orchestrator and primary developer
- **ChatGPT** serves as the reviewer (UX perspective, alternatives)
- **Gemini** serves as the challenger (edge cases, validation)

## Features

- 🤖 **Multi-AI Invocation**: Direct access to ChatGPT and Gemini
- 📝 **Artifact Review**: Structured review with feedback
- ⚡ **Challenge System**: Edge case and contradiction detection
- ✅ **Consensus Checking**: Automated approval status aggregation
- 🎭 **Role-based Prompts**: 12 pre-configured roles for SDLC phases

## Installation

> **N/A** -- This server is deprecated. No installation required. See the deprecation notice above for the current CLI-based approach.

## Configuration

> **N/A** -- No API keys or MCP server configuration needed. The `codex` and `gemini` CLI tools use their own authentication mechanisms.

## Available Tools

### `ai_invoke_chatgpt`

Send a prompt to ChatGPT with role context.

```typescript
{
  prompt: string,      // The prompt to send
  role: AIRole,        // Role context (reviewer, challenger, etc.)
  context?: string,    // Additional context
  temperature?: number,// 0-2 (default varies by role)
  maxTokens?: number   // Max response tokens
}
```

### `ai_invoke_gemini`

Send a prompt to Gemini with role context.

```typescript
{
  prompt: string,
  role: AIRole,
  context?: string,
  temperature?: number,
  maxTokens?: number
}
```

### `ai_review_artifact`

Submit an artifact for ChatGPT review.

```typescript
{
  artifact: string,           // Content to review
  artifactType: ArtifactType, // requirements, architecture, code, etc.
  context?: string,
  previousFeedback?: string
}
```

### `ai_challenge_artifact`

Submit an artifact for Gemini challenge.

```typescript
{
  artifact: string,
  artifactType: ArtifactType,
  context?: string,
  focusAreas?: string[]  // e.g., ["security", "scalability"]
}
```

### `ai_check_consensus`

Check if both AIs approved an artifact.

```typescript
{
  artifact: string,
  artifactType: ArtifactType,
  chatgptReview: string,   // Response from ai_review_artifact
  geminiChallenge: string  // Response from ai_challenge_artifact
}
```

## Available Roles

| Role | Use Case |
|------|----------|
| `lead_analyst` | Requirements gathering |
| `reviewer` | Artifact review (ChatGPT default) |
| `challenger` | Edge case finding (Gemini default) |
| `architect` | System design |
| `alternative_explorer` | Alternative approaches |
| `validator` | Technical validation |
| `planner` | Task breakdown |
| `optimizer` | Efficiency improvements |
| `dependency_analyzer` | Dependency mapping |
| `developer` | Code generation |
| `code_reviewer` | Code review |
| `assistant` | General purpose |

## Artifact Types

- `requirements` - User stories, NFRs
- `architecture` - System design docs
- `epic_breakdown` - Epic/feature breakdown
- `task_list` - Development tasks
- `code` - Source code
- `test_plan` - Test strategies
- `documentation` - Technical docs

## Development

> **N/A** -- This server is deprecated and no longer actively developed.

## Example Usage (Current CLI Approach)

```bash
# Run ChatGPT review via codex CLI
cat prompt.txt artifact.md | codex exec - --skip-git-repo-check --ephemeral 2>/dev/null

# Run Gemini review via gemini CLI
(echo 'Review this artifact for edge cases and contradictions:' && cat artifact.md) | gemini --model gemini-2.0-flash 2>/dev/null

# Both are run as parallel background Task agents in Claude Code
# Consensus is then calculated from CLI output and recorded via state_record_consensus
```

## License

MIT

## Author

Mustafa Yıldırım
