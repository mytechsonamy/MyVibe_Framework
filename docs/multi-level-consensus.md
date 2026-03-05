# Multi-Level Consensus System

MyVibe Framework'ün gelişmiş konsensus mekanizması, 4 farklı seviyede AI onayı sağlar. Bu sayede sadece dökümanlar değil, teknik kararlar, kod değişiklikleri ve bileşen entegrasyonları da çoklu AI tarafından doğrulanır.

> **Note:** AI reviews are now executed via CLI subprocess calls (`codex` for ChatGPT, `gemini` for Gemini).
> The `ai_*` consensus tools listed below remain available in the ai-gateway codebase for reference,
> but active AI review workflows use CLI-based invocation with consensus calculated from parsed output.

## Konsensus Seviyeleri

```
┌───────────────────────────────────────────────────────────────────────────┐
│                     MULTI-LEVEL CONSENSUS MODEL                            │
├───────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│  LEVEL 1: DECISION CONSENSUS (Tasarım Kararları)                          │
│  ┌─────────────────────────────────────────────────────────────────────┐  │
│  │ "JWT mı Session mı kullanalım?"                                      │  │
│  │  ├── Claude önerir: JWT + justification                             │  │
│  │  ├── ChatGPT değerlendirir: Security implications                   │  │
│  │  ├── Gemini challenge eder: Edge cases, stateless tradeoffs         │  │
│  │  └── Consensus: Karar + ADR (Architecture Decision Record)          │  │
│  └─────────────────────────────────────────────────────────────────────┘  │
│                                                                            │
│  LEVEL 2: CHANGE CONSENSUS (Değişiklik Bazlı)                             │
│  ┌─────────────────────────────────────────────────────────────────────┐  │
│  │ Her değişiklik seti (changeset) için:                                │  │
│  │  ├── Files changed: [auth.ts, user-service.ts]                      │  │
│  │  ├── ChatGPT: Code review per file                                  │  │
│  │  ├── Gemini: Security/edge case per change                          │  │
│  │  └── Consensus: Per-file approval tracking                          │  │
│  └─────────────────────────────────────────────────────────────────────┘  │
│                                                                            │
│  LEVEL 3: ARTIFACT CONSENSUS (Faz Sonu Dokümanları)                       │
│  ┌─────────────────────────────────────────────────────────────────────┐  │
│  │ Tüm artifact'ın final review'u (requirements, architecture, etc.)   │  │
│  │  ├── Holistic review                                                │  │
│  │  ├── Consistency check                                              │  │
│  │  └── Phase gate approval                                            │  │
│  └─────────────────────────────────────────────────────────────────────┘  │
│                                                                            │
│  LEVEL 4: INTEGRATION CONSENSUS (Bileşen Entegrasyonu)                    │
│  ┌─────────────────────────────────────────────────────────────────────┐  │
│  │ Birden fazla artifact/component etkileşimi:                         │  │
│  │  ├── API contract + Frontend implementation                         │  │
│  │  ├── Database schema + Backend models                               │  │
│  │  └── Security policy + All touching code                            │  │
│  └─────────────────────────────────────────────────────────────────────┘  │
│                                                                            │
└───────────────────────────────────────────────────────────────────────────┘
```

## Level 1: Decision Consensus

### Kullanım Alanları
- Technology choices (JWT vs Session, REST vs GraphQL)
- Architecture patterns (Microservices vs Monolith)
- Data model decisions (PostgreSQL vs MongoDB)
- Security approaches
- Performance tradeoffs

### Örnek Kullanım

```typescript
// ai_decision_consensus tool kullanımı
{
  "proposal": {
    "projectId": "uuid",
    "category": "security_approach",
    "title": "Authentication Strategy",
    "description": "User authentication için hangi yaklaşımı kullanmalıyız?",
    "options": [
      {
        "id": "jwt",
        "name": "JWT Tokens",
        "description": "Stateless JWT-based authentication",
        "pros": ["Scalable", "Stateless", "Mobile-friendly"],
        "cons": ["Token revocation complex", "Larger payload"],
        "implementationComplexity": "medium",
        "estimatedImpact": "high"
      },
      {
        "id": "session",
        "name": "Session-based Auth",
        "description": "Traditional server-side sessions",
        "pros": ["Simple revocation", "Smaller payload"],
        "cons": ["Requires session store", "Not stateless"],
        "implementationComplexity": "low",
        "estimatedImpact": "medium"
      }
    ],
    "recommendedOption": "jwt",
    "context": "High-traffic e-commerce platform with mobile apps",
    "constraints": ["Must support mobile apps", "Multi-region deployment"]
  }
}
```

### Çıktı: Architecture Decision Record (ADR)

```markdown
# ADR-001: Authentication Strategy

## Status
Accepted

## Context
High-traffic e-commerce platform with mobile apps requiring authentication.
Must support mobile apps and multi-region deployment.

## Decision
We will use JWT Tokens. Stateless JWT-based authentication.

## Consequences
✅ Scalable
✅ Stateless
✅ Mobile-friendly
⚠️ Token revocation complex
⚠️ Larger payload

## Alternatives Considered
- Session-based Auth: Traditional server-side sessions
```

## Level 2: Change Consensus

### Kullanım Alanları
- Kod değişiklikleri review
- Her dosya için ayrı onay
- Bug, security, performance analizi
- Auto-fix önerileri

### Örnek Kullanım

```typescript
// ai_change_consensus tool kullanımı
{
  "changeSet": {
    "projectId": "uuid",
    "title": "Add user authentication",
    "description": "Implement JWT authentication with refresh tokens",
    "files": [
      {
        "id": "file-1",
        "path": "src/auth/jwt.service.ts",
        "changeType": "new_file",
        "newContent": "...",
        "linesAdded": 150
      },
      {
        "id": "file-2",
        "path": "src/middleware/auth.middleware.ts",
        "changeType": "modified",
        "diff": "...",
        "linesAdded": 30,
        "linesRemoved": 5
      }
    ],
    "impactedModules": ["auth", "middleware"],
    "riskLevel": "high"
  }
}
```

### Çıktı

```json
{
  "outcome": "needs_revision",
  "filesReviewed": 2,
  "filesApproved": 1,
  "aggregateScores": {
    "codeQuality": 75,
    "security": 60,
    "maintainability": 80
  },
  "blockingIssues": [
    {
      "type": "security",
      "severity": "high",
      "file": "src/auth/jwt.service.ts",
      "line": 45,
      "description": "JWT secret is hardcoded",
      "suggestedFix": "Use environment variable"
    }
  ],
  "autoFixable": [
    {
      "concern": { "type": "style", "description": "Missing semicolon" },
      "fix": "Add semicolon at line 23"
    }
  ]
}
```

## Level 3: Artifact Consensus (Enhanced)

### Kullanım Alanları
- Requirements documents
- Architecture documents
- API contracts
- Test plans
- Documentation

### Yenilikler
- Completeness, consistency, clarity, feasibility skorları
- Related decisions ve changes ile bağlantı
- Consolidated feedback ile actionable items

### Örnek Kullanım

```typescript
// ai_artifact_consensus tool kullanımı
{
  "request": {
    "projectId": "uuid",
    "artifactId": "req-001",
    "artifactType": "requirements",
    "content": "...",
    "version": 2,
    "relatedDecisions": ["decision-001", "decision-002"],
    "reviewFocus": ["security", "scalability"]
  }
}
```

## Level 4: Integration Consensus

### Kullanım Alanları
- API contract + Frontend alignment
- Database schema + Backend models
- Security boundaries across components
- Event flow validation
- Dependency chain verification

### Örnek Kullanım

```typescript
// ai_integration_consensus tool kullanımı
{
  "request": {
    "projectId": "uuid",
    "scope": "api_contract",
    "components": [
      {
        "id": "backend",
        "name": "User API",
        "type": "backend",
        "provides": ["/api/users", "/api/auth"],
        "requires": ["database"],
        "entryPoints": ["src/api/users.controller.ts"]
      },
      {
        "id": "frontend",
        "name": "User Dashboard",
        "type": "frontend",
        "provides": ["UserDashboard"],
        "requires": ["/api/users", "/api/auth"],
        "entryPoints": ["src/pages/dashboard.tsx"]
      }
    ],
    "contracts": [
      {
        "id": "user-api",
        "name": "User API Contract",
        "type": "api",
        "provider": "backend",
        "consumer": "frontend",
        "definition": "openapi: 3.0.0\npaths:\n  /api/users:\n    get:..."
      }
    ]
  }
}
```

### Çıktı

```json
{
  "outcome": "needs_revision",
  "scope": "api_contract",
  "components": {
    "total": 2,
    "compatible": 1
  },
  "contracts": {
    "total": 1,
    "valid": 0
  },
  "crossCuttingIssues": [
    {
      "type": "consistency",
      "severity": "high",
      "affectedComponents": ["backend", "frontend"],
      "description": "Response type mismatch: Backend returns array, Frontend expects object",
      "recommendation": "Update frontend types or backend response format"
    }
  ]
}
```

## Faz Bazında Konsensus Konfigürasyonu

| Faz | Level 1 (Decision) | Level 2 (Change) | Level 3 (Artifact) | Level 4 (Integration) |
|-----|-------------------|------------------|-------------------|----------------------|
| REQUIREMENTS | ❌ | ❌ | ✅ | ❌ |
| DESIGN | ✅ | ❌ | ✅ | ❌ |
| ARCHITECTURE | ✅ | ❌ | ✅ | ❌ |
| PLANNING | ✅ | ❌ | ✅ | ❌ |
| DEVELOPMENT | ✅ | ✅ | ❌ | ✅ |
| TESTING | ❌ | ✅ | ✅ | ✅ |
| DEPLOYMENT | ❌ | ❌ | ✅ | ✅ |

## Otomatik Karar Tetikleyicileri

Belirli pattern'ler tespit edildiğinde otomatik olarak Decision Consensus başlatılır:

| Pattern | Kategori |
|---------|----------|
| JWT, Session, OAuth, Auth | security_approach |
| REST, GraphQL, gRPC | api_design |
| SQL, NoSQL, MongoDB, PostgreSQL | data_model |
| Microservice, Monolith, Serverless | architecture_pattern |
| Cache, CDN, Edge | performance_tradeoff |
| Clean Architecture, Hexagonal | architecture_pattern |
| Circuit Breaker, Retry | error_handling |
| Unit Test, E2E, TDD | testing_strategy |

## Database Schema

Tüm konsensus oturumları PostgreSQL'de saklanır:

- `consensus_sessions`: Ana oturum tablosu
- `consensus_events`: Audit trail
- `architecture_decisions`: ADR'ler
- `change_sets`: Kod değişiklikleri
- `file_changes`: Dosya bazlı değişiklikler
- `integration_reviews`: Entegrasyon reviewleri

## Yeni MCP Tools

> **Note:** These tools are from the legacy AI Gateway MCP server. Active AI review workflows now use
> CLI-based invocation (`codex` for ChatGPT, `gemini` for Gemini) with consensus calculated from parsed output.
> The tools below remain in the ai-gateway codebase for reference.

| Tool | Seviye | Açıklama |
|------|--------|----------|
| `ai_decision_consensus` | L1 | Mimari karar konsensüsü |
| `ai_change_consensus` | L2 | Kod değişikliği konsensüsü |
| `ai_artifact_consensus` | L3 | Döküman konsensüsü (geliştirilmiş) |
| `ai_integration_consensus` | L4 | Entegrasyon konsensüsü |
| `ai_get_consensus_session` | - | Oturum detayları |
| `ai_list_consensus_sessions` | - | Oturum listesi |

## Migrasyon

Mevcut projeler için:

1. Database migration'ı çalıştırın:
```bash
cd project-state-mcp-server
npx prisma migrate dev --name add_multi_level_consensus
```

2. Ensure CLI tools are installed:
```bash
# Verify codex CLI (for ChatGPT reviews)
which codex && codex --version

# Verify gemini CLI (for Gemini reviews)
which gemini && gemini --version
```

3. Claude Desktop config'i yeniden yükleyin

## Best Practices

1. **Level 1**: Her önemli teknoloji kararında kullanın
2. **Level 2**: Development fazında her PR için kullanın
3. **Level 3**: Faz geçişlerinde kullanın (mevcut davranış)
4. **Level 4**: Entegrasyon testlerinden önce kullanın

## Monitoring

Grafana dashboard'larında yeni metrikler:
- Consensus approval rates by level
- ADR generation stats
- Code quality trends
- Integration compatibility scores

## Implementation Status

### Production-Ready Features ✅

| Feature | Status | Description |
|---------|--------|-------------|
| **4-Level Consensus Engine** | ✅ Complete | Decision, Change, Artifact, Integration consensus |
| **Architecture Decision Records** | ✅ Complete | Auto-generated ADRs with voting history |
| **Deterministic Rules** | ✅ Complete | Majority voting, negotiation, escalation |
| **Token Tracking** | ✅ Complete | Per-AI, per-phase cost calculation |
| **Session Management** | ✅ Complete | Consensus session tracking with audit trail |
| **Database Schema** | ✅ Complete | Full PostgreSQL schema with proper indexing |

### Decision Matching: Implemented

**Deterministic Layer (Production-Ready)**:
- Decision reuse and recommendation is **rule-based** and **keyword-based**
- Pattern triggers automatically initiate consensus (JWT, OAuth, REST, GraphQL, etc.)
- `ArchitectureDecision` table stores full voting history and ADR content
- Decisions linked via `relatedDecisions` field

**Semantic Layer (Implemented)**:
- Embedding-based similarity matching across historical decisions
- pgvector extension for PostgreSQL vector similarity search
- Semantic ADR search: "Find decisions similar to this authentication approach"
- Intelligent decision suggestions based on context embeddings

## Semantic Search Tools

| Tool | Description |
|------|-------------|
| `ai_store_embedding` | Store content embedding in vector database |
| `ai_search_embeddings` | Semantic similarity search across embeddings |
| `ai_find_similar_decisions` | Find ADRs similar to a query |
| `ai_embed_decision` | Generate and store decision embeddings |
| `ai_embed_artifact` | Generate and store artifact embeddings |
| `ai_generate_embedding` | Generate raw embedding vectors |

### Example: Finding Similar Decisions

```typescript
// When creating a new authentication decision, find similar past decisions
{
  "tool": "ai_find_similar_decisions",
  "params": {
    "query": "How should we implement user authentication with support for multiple OAuth providers?",
    "projectId": "optional-project-uuid",
    "limit": 5
  }
}

// Returns SQL to execute on database, which will return:
// [
//   { decisionId: "adr-001", title: "OAuth Integration Strategy", similarity: 0.89 },
//   { decisionId: "adr-015", title: "Authentication Architecture", similarity: 0.82 },
//   ...
// ]
```

### Database Setup

```bash
# 1. Ensure pgvector extension is available
# For AWS RDS: Enable pgvector in parameter group
# For local: Install pgvector extension

# 2. Run migration
cd project-state-mcp-server
npx prisma migrate dev --name add_vector_store

# 3. The migration creates:
# - embeddings table with vector(1536) column
# - similarity_cache table
# - Helper functions: search_similar_embeddings, find_similar_decisions
```

> **Architecture Note**: The semantic layer augments (not replaces) the deterministic decision system. Both keyword-based pattern triggers and embedding-based similarity work together for comprehensive decision support.
