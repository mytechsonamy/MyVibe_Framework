# MyVibe Figma MCP Connector – Tool Contracts

## Purpose
This document defines the **exact MCP tool contracts** for integrating **Figma** into the MyVibe Framework in a **deterministic, auditable, human-in-the-loop** manner.

The Figma MCP Connector is **not a creative agent**. It is a **mechanical execution layer** that translates approved design intents into Figma operations and extracts structured information from existing designs.

---

## Design Principles (Non‑Negotiable)

1. **No autonomous creativity** – all actions are driven by upstream artifacts
2. **Deterministic API usage** – idempotent where possible
3. **Human approval required** before finalization
4. **All actions logged** as design artifacts
5. **Reversible operations** (new files, new pages, versioned frames)

---

## Connector Scope

The connector supports:
- Creating and updating Figma files
- Managing pages, frames, and components
- Applying tokens (color, typography, spacing)
- Extracting design structure for brownfield analysis

The connector explicitly **does NOT**:
- Decide layout aesthetics
- Choose interaction patterns
- Replace designers

---

## MCP Server

```
figma-mcp-connector
```

Authentication:
- Figma Personal Access Token (PAT)
- Read / Write permissions

---

## Core Artifact Types

| Artifact | Description |
|-------|-------------|
| DesignBrief | Principles, constraints, intent |
| FigmaDraft | Generated or modified Figma state |
| UIBaseline | Extracted existing UI snapshot |
| DesignReview | Agent feedback |
| DesignApproval | Human sign-off |

---

## Tool Contracts

### 1. `figma_create_file`

**Purpose:** Create a new Figma file for a project or iteration.

**Input**
```json
{
  "projectId": "uuid",
  "name": "MyVibe SaaS Dashboard",
  "teamId": "figma-team-id",
  "purpose": "greenfield | brownfield",
  "metadata": {
    "iteration": 1,
    "createdBy": "myvibe"
  }
}
```

**Output**
```json
{
  "fileId": "figma-file-id",
  "url": "https://figma.com/file/...",
  "status": "CREATED"
}
```

---

### 2. `figma_create_page`

**Purpose:** Create a page inside an existing Figma file.

**Input**
```json
{
  "fileId": "figma-file-id",
  "pageName": "Iteration 1 – Draft",
  "pageType": "draft | baseline | approved"
}
```

**Output**
```json
{
  "pageId": "figma-page-id",
  "status": "CREATED"
}
```

---

### 3. `figma_generate_frames`

**Purpose:** Generate frames based on an approved Design Brief.

**Input**
```json
{
  "fileId": "figma-file-id",
  "pageId": "figma-page-id",
  "frames": [
    {
      "name": "Dashboard",
      "device": "desktop",
      "layout": "auto",
      "grid": "12-col"
    },
    {
      "name": "Dashboard – Mobile",
      "device": "mobile"
    }
  ]
}
```

**Output**
```json
{
  "createdFrames": [
    { "frameId": "frame-1", "name": "Dashboard" },
    { "frameId": "frame-2", "name": "Dashboard – Mobile" }
  ]
}
```

---

### 4. `figma_apply_design_tokens`

**Purpose:** Apply approved design tokens (colors, typography, spacing).

**Input**
```json
{
  "fileId": "figma-file-id",
  "tokens": {
    "colors": {
      "primary": "#1F3A8A",
      "secondary": "#64748B"
    },
    "typography": {
      "fontFamily": "Inter",
      "scale": "1.25"
    }
  }
}
```

**Output**
```json
{
  "status": "APPLIED",
  "affectedNodes": 42
}
```

---

### 5. `figma_extract_ui_baseline`

**Purpose:** Extract structure from an existing Figma file (brownfield).

**Input**
```json
{
  "fileId": "figma-file-id",
  "include": ["pages", "frames", "components", "styles"],
  "depth": "summary | detailed"
}
```

**Output**
```json
{
  "pages": 12,
  "frames": 148,
  "components": 63,
  "styles": {
    "colors": 27,
    "text": 14
  },
  "issues": [
    "Duplicate button styles",
    "Inconsistent spacing tokens"
  ]
}
```

---

### 6. `figma_detect_design_drift`

**Purpose:** Identify inconsistencies and drift relative to a baseline.

**Input**
```json
{
  "baselineId": "baseline-artifact-id",
  "fileId": "figma-file-id"
}
```

**Output**
```json
{
  "driftScore": 0.37,
  "findings": [
    "3 button variants not in design system",
    "Color #3B82F6 used outside token set"
  ]
}
```

---

### 7. `figma_publish_iteration`

**Purpose:** Mark a page or frame set as approved.

**Input**
```json
{
  "fileId": "figma-file-id",
  "pageId": "figma-page-id",
  "approval": {
    "approvedBy": "human-user-id",
    "timestamp": "ISO-8601",
    "notes": "Approved after minor spacing fixes"
  }
}
```

**Output**
```json
{
  "status": "APPROVED",
  "locked": true
}
```

---

## Observability & Audit

Every MCP call must emit:
- Operation type: `design`
- Artifact ID
- Figma file/page IDs
- Actor (AI or human)
- Timestamp

These are stored in `DesignArtifactRegistry`.

---

## Safety Guarantees

- No destructive operations (delete/overwrite)
- All changes are additive or versioned
- Human approval is mandatory before finalization

---

## Summary

The Figma MCP Connector:
- Integrates cleanly with MyVibe
- Preserves determinism and governance
- Supports both greenfield and brownfield flows
- Enables scalable, auditable design automation

**Design is accelerated — not automated.**

