# MyVibe MVP UX
## Wireframe-Level Screen Definitions (v1)

This document defines the **MVP user experience** of MyVibe at **wireframe / product-definition level**.

It is intentionally **design-agnostic** (no colors, no visuals) and focuses on:
- Information hierarchy
- User intent
- Control points
- Human-in-the-loop guarantees

This is the document a **UX/UI designer or frontend team** can immediately turn into Figma screens.

---

## UX Principles (Non‑Negotiable)

1. **Human is always in control** – AI never commits silently
2. **Progressive disclosure** – simple by default, depth on demand
3. **Explain before act** – every AI action is explainable
4. **Decisions > Chats** – outcomes are structured artifacts
5. **Greenfield & Brownfield parity** – same UX, different flows

---

## Global Layout (All Screens)

- **Top bar**
  - Active Project
  - Environment (Local / Enterprise)
  - License status

- **Left navigation**
  - Project Overview
  - Requirements
  - Design
  - Architecture
  - Code
  - Decisions
  - Audit

- **Main canvas**
  - Contextual to selected step

- **Right side panel (optional)**
  - AI explanations
  - Consensus state
  - Similar past decisions

---

## Human Decision & User Input Model (NEW)

All user inputs in MyVibe are handled via a **UI-agnostic Human Decision Model**, replacing CLI-based prompts.

### Design Rules
- LLMs never wait for or collect user input
- MyVibe Core emits decision requests as structured state
- UI (Web/Desktop/CLI) renders choices and collects input

### Canonical Human Decision State

```json
{
  "state": "AWAITING_HUMAN_DECISION",
  "decisionId": "dec-123",
  "title": "AI Consensus Not Reached",
  "summary": "Task List v2.0 requires refinement",
  "options": [
    { "id": "override", "label": "Override & Proceed", "risk": "Medium" },
    { "id": "iterate", "label": "Increase Iterations", "cost": "+2 iterations" },
    { "id": "manual", "label": "Manual Edit", "effort": "User driven" }
  ]
}
```

This model enables the same flow across CLI, Web, and Desktop UIs.

---

## Screen 1 — Welcome & License

### User Intent
> “Is this product authorized and ready to run?”

### Primary Elements
- License key input
- License status (valid / expired / enterprise)
- Deployment mode selector
  - Local
  - On‑prem / enterprise

### Actions
- Validate license
- Continue

---

## Screen 2 — Project Creation Wizard

### Step 2.1: Project Basics

- Project name
- Project description (optional)
- Project type
  - Greenfield
  - Brownfield

---

### Step 2.2: Project Source

#### Greenfield
- Local project folder picker
- Initial requirement input
  - Free text
  - Upload document
  - Guided discovery

#### Brownfield
- Git repository URL or local path
- Branch selection
- Analysis depth
  - Quick scan
  - Full analysis

---

### Step 2.3: Confirmation

- Summary of inputs
- Data handling notice
- Create project

---

## Screen 3 — Credentials & Integrations

### User Intent
> “Let me connect MyVibe to *my* tools, with *my* keys.”

### Integrations

Each integration block shows:
- Service name
- Required / optional
- Status indicator

#### Required
- Claude API Key

#### Optional
- OpenAI API Key
- Gemini API Key
- Git credentials
- Figma token

### Actions
- Test connection
- Save securely

---

## Screen 4 — Project Dashboard (Landing)

### User Intent
> “What is happening in my project right now?”

### Main Sections

- **Project status card**
  - Phase (analysis / design / review / idle)
  - Iteration count
  - Last action timestamp

- **Next required human action** (highlighted)

- **Recent artifacts**
  - Decisions
  - Designs
  - Architecture notes

---

## Screen 5 — Requirements & Discovery

### User Intent
> “What problem are we solving?”

### Content
- Requirements list (structured)
- Traceability view
  - Requirement → Decision → Artifact

### Actions
- Add / edit requirement
- Ask AI for clarification
- Lock requirements

---

## Screen 6 — Design Workspace

### User Intent
> “Let me review and guide the design process.”

### Main View
- Embedded Figma preview (link or iframe)
- Design iteration selector

### Side Panel
- Design principles
- Review comments
- Accessibility flags

### Actions
- Request design iteration
- Approve design
- Reject with comment

---

## Screen 7 — Architecture Workspace

### User Intent
> “Decide *how* the system should be built.”

### Content
- Architecture proposals
- ADR list
- Similar past decisions (semantic)

### Actions
- Approve ADR
- Request alternative
- View historical rationale

---

## Screen 8 — Code & Change Review

### User Intent
> “Understand what will change before it changes.”

### Content
- Change summary (files / modules)
- Risk indicators
- Test impact estimate

### Actions
- Approve change
- Request refinement
- Block

---

## Screen 9 — Decision & Approval Hub

### User Intent
> “Make explicit, auditable decisions.”

### Content
- Pending approvals
- Consensus status per item
- AI explanations (why this recommendation)

### Actions
- Approve
- Reject
- Escalate

---

## Screen 10 — Audit & History

### User Intent
> “Explain *what happened* and *why*.”

### Content
- Timeline view
- Decision provenance
- Artifact versions

### Filters
- By phase
- By actor (AI / human)
- By artifact type

---

## MVP Scope Guardrails

### Included in MVP
- Screens 1–9
- Linear happy path
- Manual refresh actions

### Excluded from MVP
- Real‑time collaboration
- Notifications
- Custom dashboards

---

## Why This UX Works

- Familiar to enterprise users
- Explicit control points
- No black‑box automation
- Scales from greenfield to brownfield

---

## Next Steps After This Document

1. Convert each screen into low‑fidelity Figma frames
2. Validate UX with 2–3 real users
3. Implement MVP with feature flags

This document should be treated as the **authoritative UX blueprint** for MyVibe v1.

