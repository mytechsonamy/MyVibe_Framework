# Semantic Decision Reuse Demo

> **How MyVibe avoids repeating architectural mistakes by reusing prior decisions through semantic intelligence — without losing determinism**

## The Problem

Teams often face similar architectural decisions across projects:
- "Should we use JWT or sessions?"
- "REST or GraphQL?"
- "Microservices or monolith?"

Without institutional memory, teams:
- Repeat the same debates
- Make inconsistent choices
- Lose valuable context from past decisions

## The Solution: Semantic ADR Matching

MyVibe stores Architecture Decision Records (ADRs) with semantic embeddings, allowing teams to **surface relevant past decisions** when facing new choices.

**Key Principle**: The system provides **information**, not **automation**. Humans always make the final decision.

---

## Demo Walkthrough

### Step 1: A Decision is Made (Project Alpha)

During Project Alpha's architecture phase, the team decides on authentication:

```
Decision: JWT-based Authentication

Context: High-traffic e-commerce platform with mobile apps
Constraints: Must support mobile apps, multi-region deployment

Options Evaluated:
1. JWT Tokens - Stateless, scalable, mobile-friendly
2. Session-based - Simple revocation, smaller payload
3. OAuth2 only - Delegated auth, complex setup

Selected: JWT Tokens

Rationale: Stateless architecture required for horizontal scaling.
           Mobile apps need token-based auth for offline capability.

Consequences:
✅ Horizontally scalable without session store
✅ Works offline on mobile
⚠️ Token revocation requires blacklist or short expiry
⚠️ Larger payload than session cookies
```

### Step 2: Embed the Decision

The ADR is stored with a semantic embedding:

```typescript
// MCP Tool: ai_embed_decision
{
  "projectId": "project-alpha-uuid",
  "title": "JWT-based Authentication",
  "description": "Authentication strategy for high-traffic e-commerce",
  "context": "High-traffic e-commerce platform with mobile apps requiring horizontal scaling",
  "selectedOption": "JWT Tokens with refresh token rotation",
  "rationale": "Stateless architecture required for horizontal scaling. Mobile apps need token-based auth."
}

// Result: Decision embedded with 1536-dimension vector
// Stored in: embeddings table with type='DECISION'
```

### Step 3: Six Months Later (Project Beta)

A new team starts Project Beta — a SaaS dashboard with mobile companion app.

During architecture planning, they ask:
> "How should we handle user authentication?"

### Step 4: Find Similar Decisions

Before the consensus process begins, MyVibe searches for relevant past decisions:

```typescript
// MCP Tool: ai_find_similar_decisions
{
  "query": "User authentication strategy for SaaS application with mobile app support",
  "limit": 5
}

// Result:
{
  "success": true,
  "results": [
    {
      "decisionId": "adr-alpha-001",
      "title": "JWT-based Authentication",
      "category": "security_approach",
      "project": "Project Alpha",
      "similarity": 0.89,
      "summary": "Chose JWT for stateless scaling and mobile support"
    },
    {
      "decisionId": "adr-gamma-003",
      "title": "OAuth2 Integration Strategy",
      "category": "security_approach",
      "project": "Project Gamma",
      "similarity": 0.76,
      "summary": "Implemented OAuth2 for enterprise SSO requirements"
    },
    {
      "decisionId": "adr-delta-007",
      "title": "Session Management Approach",
      "category": "security_approach",
      "project": "Project Delta",
      "similarity": 0.71,
      "summary": "Used Redis sessions for internal admin tool"
    }
  ]
}
```

### Step 5: Human Reviews Context

The architect sees:

```
┌─────────────────────────────────────────────────────────────────┐
│  SIMILAR PAST DECISIONS FOUND                                    │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  89% Match: "JWT-based Authentication" (Project Alpha)           │
│  ─────────────────────────────────────────────────────────────  │
│  Context: High-traffic e-commerce with mobile apps               │
│  Decision: JWT Tokens                                            │
│  Outcome: Successfully scaled to 10K concurrent users            │
│                                                                  │
│  Key Learnings:                                                  │
│  • Implemented refresh token rotation (recommended)              │
│  • Added token blacklist for logout (overhead acceptable)        │
│  • Mobile offline mode worked well                               │
│                                                                  │
│  ⚠️ Note: This was for e-commerce. Your SaaS context may differ. │
│                                                                  │
├─────────────────────────────────────────────────────────────────┤
│  [View Full ADR]  [Use as Starting Point]  [Ignore & Proceed]   │
└─────────────────────────────────────────────────────────────────┘
```

### Step 6: Informed Decision (Not Automatic)

The architect can:

1. **Use as starting point** → Pre-populate proposal with JWT, review learnings
2. **Ignore** → Proceed with fresh analysis if context differs significantly
3. **Learn and adapt** → Take the refresh token pattern, skip the blacklist

**The system never auto-applies the decision.** It provides context for human judgment.

---

## What Makes This Deterministic?

| Aspect | Behavior |
|--------|----------|
| **Search** | Cosine similarity with explicit threshold |
| **Ranking** | Deterministic sort by similarity score |
| **Display** | All results shown with scores, nothing hidden |
| **Application** | Human explicitly chooses to use or ignore |
| **Audit** | Full trail: what was found, what was chosen, why |

### No Hidden AI Magic

```
Query → Embedding (deterministic model output)
      → Vector Search (cosine distance, sorted)
      → Results (ranked list with scores)
      → Human Review (explicit accept/reject)
      → Decision (logged with provenance)
```

Every step is:
- Reproducible
- Auditable
- Human-controlled

---

## Code Flow

```typescript
// 1. Architect starts decision process
const proposal = {
  category: 'security_approach',
  title: 'Authentication Strategy',
  context: 'SaaS dashboard with mobile companion app'
};

// 2. System searches for similar past decisions
const similarDecisions = await mcp.call('ai_find_similar_decisions', {
  query: `${proposal.title}: ${proposal.context}`,
  limit: 5
});

// 3. Results presented to architect (UI/CLI)
displaySimilarDecisions(similarDecisions);

// 4. Architect chooses action
const action = await promptUser([
  'Use ADR-001 as template',
  'View all similar decisions',
  'Proceed without template',
  'Request more context'
]);

// 5. If using template, pre-populate but require review
if (action === 'use_template') {
  proposal.options = adaptFromADR('adr-alpha-001');
  proposal.priorArt = ['adr-alpha-001']; // Audit trail

  // Still goes through full consensus!
  await runDecisionConsensus(proposal);
}

// 6. Final decision logged with provenance
// "Based on ADR-001, adapted for SaaS context"
```

---

## Benefits

### For Teams
- **Faster decisions** — Don't start from zero
- **Consistency** — Similar problems get similar solutions
- **Learning** — See what worked (and what didn't) before

### For Organizations
- **Institutional memory** — Knowledge survives team changes
- **Audit trail** — "Why did we choose this?" is always answerable
- **Pattern detection** — See which decisions come up repeatedly

### For Governance
- **Deterministic** — No black-box AI decisions
- **Transparent** — Similarity scores are visible
- **Human-in-the-loop** — System informs, humans decide

---

## What This Is NOT

| Anti-Pattern | MyVibe Approach |
|--------------|-----------------|
| "AI decided for us" | AI surfaces options, human decides |
| "Trust the algorithm" | Scores visible, human judges relevance |
| "Auto-apply similar" | Template offered, full review required |
| "Hidden matching" | All similar decisions shown with scores |

---

## Try It Yourself

```bash
# 1. Embed an existing decision
mcp call ai_embed_decision '{
  "projectId": "your-project-uuid",
  "title": "Database Selection",
  "description": "Chose PostgreSQL for ACID compliance",
  "context": "Financial application requiring strong consistency",
  "selectedOption": "PostgreSQL",
  "rationale": "ACID compliance critical for financial transactions"
}'

# 2. Later, search for similar
mcp call ai_find_similar_decisions '{
  "query": "Database choice for application requiring data consistency",
  "limit": 5
}'

# 3. Review results with similarity scores
# 4. Make informed decision
# 5. Document with reference to prior art
```

---

## Summary

MyVibe's semantic decision reuse:

1. **Embeds** past decisions as searchable vectors
2. **Surfaces** relevant history when facing new choices
3. **Presents** options with transparent similarity scores
4. **Requires** human review and explicit acceptance
5. **Maintains** full audit trail of what influenced decisions

**Result**: Teams learn from the past without surrendering control to automation.
