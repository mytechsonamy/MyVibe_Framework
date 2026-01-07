# SDLC Framework - DESIGN Phase Implementation

## Görev Özeti
SDLC Framework'e DESIGN fazı ekle. Bu faz, onaylanmış gereksinimlerden UI/UX tasarımları üretecek, AI review cycle'dan geçirecek ve human approval alana kadar iterate edecek.

---

## 1. DESIGN Fazı Konfigürasyonu

### project-state-mcp-server Güncellemeleri

**Dosya:** `/Users/musti/Documents/Projects/MyVibe_Framework/project-state-mcp-server/src/types.ts`

```typescript
// PhaseType enum'a DESIGN ekle (REQUIREMENTS'tan sonra)
export type PhaseType = 
  | "REQUIREMENTS" 
  | "DESIGN"        // ← YENİ
  | "ARCHITECTURE" 
  | "PLANNING" 
  | "DEVELOPMENT" 
  | "TESTING" 
  | "DEPLOYMENT";

// PHASE_CONFIGS'e DESIGN ekle
export const PHASE_CONFIGS: Record<PhaseType, PhaseConfig> = {
  REQUIREMENTS: { ... },
  
  DESIGN: {
    maxIterations: 5,
    requiredArtifacts: [
      'wireframes',
      'mockups', 
      'design_tokens',
      'component_map',
      'figma_url'
    ],
    exitCriteria: [
      'Wireframes approved by all AIs',
      'High-fidelity mockups complete',
      'Design tokens exported',
      'Accessibility review passed',
      'Human approval received'
    ],
    agents: ['UI_DESIGNER', 'UX_RESEARCHER']
  },
  
  ARCHITECTURE: { ... },
  // ... diğerleri
};
```

---

## 2. Design Agent Tanımları

**Dosya:** Yeni agent'lar register edilecek

```typescript
// UI Designer Agent
{
  agentType: "UI_DESIGNER",
  name: "UI Designer",
  techStack: ["Figma", "Design Systems", "Component Libraries"],
  responsibilities: [
    "Create wireframes from requirements",
    "Design high-fidelity mockups",
    "Build reusable component library",
    "Export design tokens (colors, typography, spacing)",
    "Create interactive prototypes"
  ],
  qualityGates: ["L1_DESIGN_REVIEW", "L2_ACCESSIBILITY", "L3_CONSISTENCY"]
}

// UX Researcher Agent
{
  agentType: "UX_RESEARCHER",
  name: "UX Researcher",
  techStack: ["User Flows", "Journey Maps", "Personas"],
  responsibilities: [
    "Analyze requirements for UX implications",
    "Create user flow diagrams",
    "Design information architecture",
    "Identify edge cases and error states",
    "Validate against usability heuristics"
  ],
  qualityGates: ["L1_UX_REVIEW", "L2_FLOW_VALIDATION"]
}
```

---

## 3. design-tools-mcp-server (Yeni MCP Server)

**Lokasyon:** `/Users/musti/Documents/Projects/MyVibe_Framework/design-tools-mcp-server/`

### Proje Yapısı
```
design-tools-mcp-server/
├── src/
│   ├── index.ts           # MCP server + tools
│   ├── figma-client.ts    # Figma API wrapper
│   ├── design-tokens.ts   # Token extraction/export
│   └── schemas/
│       └── design.ts      # Zod schemas
├── package.json
├── tsconfig.json
└── README.md
```

### Tools (10 adet)

```typescript
// ============================================================================
// FIGMA TOOLS
// ============================================================================

// 1. design_create_file
// Yeni Figma dosyası oluştur
{
  name: "design_create_file",
  description: "Create a new Figma design file for the project",
  params: {
    projectId: string,
    projectName: string,
    designType: "wireframe" | "mockup" | "prototype"
  },
  returns: {
    fileId: string,
    fileUrl: string
  }
}

// 2. design_create_frame
// Figma'da yeni frame/artboard oluştur
{
  name: "design_create_frame",
  description: "Create a new frame/artboard in Figma file",
  params: {
    fileId: string,
    frameName: string,
    frameType: "mobile" | "tablet" | "desktop" | "component",
    width: number,
    height: number
  }
}

// 3. design_add_component
// Figma'ya component ekle
{
  name: "design_add_component",
  description: "Add a UI component to a Figma frame",
  params: {
    fileId: string,
    frameId: string,
    componentType: "button" | "input" | "card" | "nav" | "modal" | "list" | "form",
    properties: object
  }
}

// 4. design_create_flow
// User flow diagram oluştur
{
  name: "design_create_flow",
  description: "Create user flow diagram connecting screens",
  params: {
    fileId: string,
    screens: string[],
    connections: Array<{from: string, to: string, action: string}>
  }
}

// 5. design_get_file
// Figma dosyasını oku
{
  name: "design_get_file",
  description: "Get Figma file details and structure",
  params: {
    fileId: string
  },
  returns: {
    name: string,
    frames: Frame[],
    components: Component[],
    lastModified: string
  }
}

// ============================================================================
// DESIGN TOKEN TOOLS
// ============================================================================

// 6. design_extract_tokens
// Figma'dan design token'ları çıkar
{
  name: "design_extract_tokens",
  description: "Extract design tokens from Figma file",
  params: {
    fileId: string
  },
  returns: {
    colors: ColorToken[],
    typography: TypographyToken[],
    spacing: SpacingToken[],
    shadows: ShadowToken[],
    borderRadius: BorderRadiusToken[]
  }
}

// 7. design_export_tokens
// Token'ları CSS/JSON/Tailwind formatında export et
{
  name: "design_export_tokens",
  description: "Export design tokens to various formats",
  params: {
    tokens: DesignTokens,
    format: "css" | "scss" | "json" | "tailwind" | "styled-components"
  },
  returns: {
    content: string,
    filePath: string
  }
}

// ============================================================================
// REVIEW TOOLS
// ============================================================================

// 8. design_review_accessibility
// Accessibility kontrolü
{
  name: "design_review_accessibility",
  description: "Run accessibility checks on design",
  params: {
    fileId: string
  },
  returns: {
    score: number,
    issues: AccessibilityIssue[],
    suggestions: string[]
  }
}

// 9. design_review_consistency
// Design system consistency kontrolü
{
  name: "design_review_consistency",
  description: "Check design consistency against design system",
  params: {
    fileId: string,
    designSystemId?: string
  },
  returns: {
    score: number,
    violations: ConsistencyViolation[],
    suggestions: string[]
  }
}

// 10. design_generate_component_map
// Frontend için component mapping
{
  name: "design_generate_component_map",
  description: "Generate component mapping for frontend development",
  params: {
    fileId: string,
    framework: "react" | "vue" | "angular" | "svelte"
  },
  returns: {
    components: ComponentMapping[],
    hierarchy: ComponentTree,
    propsDefinitions: PropDefinition[]
  }
}
```

---

## 4. SDLC Orchestrator Güncellemeleri

**Dosya:** `/Users/musti/Documents/Projects/MyVibe_Framework/sdlc-orchestrator-mcp-server/src/workflow.ts`

### DESIGN Fazı Workflow

```typescript
// DESIGN phase configuration
DESIGN: {
  iterations: [
    {
      number: 1,
      name: "Wireframes",
      tasks: [
        "Analyze approved requirements",
        "Create user flow diagrams",
        "Design low-fidelity wireframes",
        "Map screen navigation"
      ],
      artifacts: ["wireframes", "user_flows"],
      reviewFocus: {
        claude: "Information architecture, component structure",
        chatgpt: "User flow clarity, navigation logic",
        gemini: "Edge cases, error states, accessibility basics"
      }
    },
    {
      number: 2,
      name: "Mockups",
      tasks: [
        "Apply visual design to wireframes",
        "Create component library",
        "Design responsive variants",
        "Add micro-interactions"
      ],
      artifacts: ["mockups", "component_library"],
      reviewFocus: {
        claude: "Design system adherence, component reusability",
        chatgpt: "Visual hierarchy, user experience",
        gemini: "Color contrast, WCAG compliance"
      }
    },
    {
      number: 3,
      name: "Prototype & Export",
      tasks: [
        "Create interactive prototype",
        "Extract design tokens",
        "Generate component map",
        "Document design decisions"
      ],
      artifacts: ["prototype", "design_tokens", "component_map"],
      reviewFocus: {
        claude: "Token consistency, export quality",
        chatgpt: "Interaction patterns, usability",
        gemini: "Final accessibility audit"
      }
    }
  ]
}
```

### Human Review Integration

```typescript
// DESIGN fazında human review için Figma link göster
async function requestDesignHumanReview(
  projectId: string,
  iteration: number,
  figmaUrl: string
): Promise<HumanReviewRequest> {
  return {
    type: "DESIGN_REVIEW",
    message: `
## 🎨 Design Review Required (Iteration ${iteration})

**Figma Link:** ${figmaUrl}

### Review Checklist:
- [ ] Genel tasarım yönü doğru mu?
- [ ] Marka kimliği ile uyumlu mu?
- [ ] Kullanıcı akışları mantıklı mı?
- [ ] Eksik ekran/durum var mı?
- [ ] Responsive tasarım yeterli mi?

### Actions:
- **onayla** - Tasarımı onayla ve devam et
- **revize: [feedback]** - Feedback ile revision iste

Örnek: "revize: Login ekranında social login butonları eksik, header'daki logo daha küçük olmalı"
    `,
    waitForResponse: true,
    expectedResponses: ["onayla", "revize:*"]
  };
}
```

---

## 5. AI Review Prompts for DESIGN Phase

### Claude (Design System Review)

```typescript
const claudeDesignReviewPrompt = `
Sen bir Design System uzmanısın. Figma tasarımını incele ve şunları değerlendir:

1. **Component Consistency**
   - Benzer elementler tutarlı mı?
   - Spacing/padding kurallara uyuyor mu?
   - Typography scale doğru kullanılmış mı?

2. **Reusability**
   - Component'lar yeniden kullanılabilir mi?
   - Atomic design prensipleri uygulanmış mı?
   - Variants/states tanımlı mı?

3. **Token Readiness**
   - Renkler token'lanabilir mi?
   - Typography sistem olarak çıkarılabilir mi?
   - Spacing değerleri tutarlı mı?

Figma URL: {figmaUrl}
Requirements: {requirements}

Sonuç formatı:
- approved: boolean
- score: 1-100
- feedback: string[]
- suggestions: string[]
`;
```

### ChatGPT (UX Review)

```typescript
const chatgptUXReviewPrompt = `
Sen bir UX Expert'sin. Tasarımı kullanıcı deneyimi açısından değerlendir:

1. **User Flow**
   - Kullanıcı hedefine ulaşabiliyor mu?
   - Gereksiz adımlar var mı?
   - Navigation açık mı?

2. **Information Architecture**
   - İçerik mantıklı gruplandı mı?
   - Hiyerarşi net mi?
   - Arama/filtreleme yeterli mi?

3. **Error Handling**
   - Empty states tanımlı mı?
   - Error messages açık mı?
   - Recovery yolları var mı?

4. **Cognitive Load**
   - Ekranda çok mu bilgi var?
   - Karar noktaları net mi?
   - Progressive disclosure uygulanmış mı?

Figma URL: {figmaUrl}
User Stories: {userStories}

Sonuç: approved/rejected + feedback
`;
```

### Gemini (Accessibility Challenge)

```typescript
const geminiA11yReviewPrompt = `
Sen bir Accessibility & QA Challenger'sın. Tasarımı sorgula ve zayıf noktaları bul:

1. **WCAG Compliance**
   - Color contrast (4.5:1 normal, 3:1 large text)
   - Touch target size (min 44x44px)
   - Focus indicators var mı?

2. **Screen Reader**
   - Heading hierarchy doğru mu?
   - Image alt text tanımlanabilir mi?
   - Form labels açık mı?

3. **Edge Cases**
   - Uzun text'ler nasıl handle ediliyor?
   - Farklı ekran boyutları düşünülmüş mü?
   - Offline/slow connection durumu?

4. **Internationalization**
   - RTL support gerekiyor mu?
   - Text expansion için yer var mı?
   - Tarih/sayı formatları?

Figma URL: {figmaUrl}

Sonuç: approved/rejected + kritik sorunlar listesi
`;
```

---

## 6. Logger Events for DESIGN Phase

**Dosya:** `/Users/musti/Documents/Projects/MyVibe_Framework/sdlc-observability/shared/logger.ts`

```typescript
// Design-specific events ekle
export type EventType =
  | ... // mevcut event'ler
  | 'design_file_created'
  | 'design_wireframe_created'
  | 'design_mockup_created'
  | 'design_tokens_exported'
  | 'design_accessibility_check'
  | 'design_consistency_check'
  | 'design_human_review_requested'
  | 'design_human_feedback_received';

// Logger methods
logDesignFileCreated(projectId: string, projectName: string, fileId: string, figmaUrl: string): void;
logDesignIterationCreated(projectId: string, projectName: string, iteration: number, type: 'wireframe' | 'mockup' | 'prototype'): void;
logDesignTokensExported(projectId: string, projectName: string, tokenCount: number, format: string): void;
logDesignAccessibilityScore(projectId: string, projectName: string, score: number, issueCount: number): void;
```

---

## 7. Grafana Dashboard - Design Metrics

**Dosya:** `/Users/musti/Documents/Projects/MyVibe_Framework/sdlc-observability/grafana/dashboards/sdlc-design.json`

### Panels:
1. **Design Iterations** - Her projede kaç iteration yapıldı
2. **Accessibility Scores** - Projeler arası a11y karşılaştırması
3. **Token Export Stats** - Kaç token export edildi
4. **Human Feedback** - Approval vs revision oranı
5. **Time to Approval** - Tasarımın onaylanma süresi

---

## 8. Implementation Steps

### Adım 1: Types Güncelle
```bash
cd /Users/musti/Documents/Projects/MyVibe_Framework/project-state-mcp-server
# types.ts'e DESIGN fazı ekle
# Prisma schema güncelle (yeni phase type)
npx prisma migrate dev --name add_design_phase
npm run build
```

### Adım 2: design-tools-mcp-server Oluştur
```bash
cd /Users/musti/Documents/Projects/MyVibe_Framework
mkdir -p design-tools-mcp-server/src/schemas
cd design-tools-mcp-server
npm init -y
npm install @modelcontextprotocol/sdk zod typescript
# index.ts, figma-client.ts, schemas/design.ts oluştur
npm run build
```

### Adım 3: MCP Config Güncelle
```bash
# ~/.claude/settings.json'a design-tools ekle
{
  "design-tools": {
    "command": "node",
    "args": ["/path/to/design-tools-mcp-server/dist/index.js"],
    "env": {
      "FIGMA_ACCESS_TOKEN": "your-figma-token"
    }
  }
}
```

### Adım 4: Orchestrator Güncelle
```bash
cd /Users/musti/Documents/Projects/MyVibe_Framework/sdlc-orchestrator-mcp-server
# workflow.ts'e DESIGN phase logic ekle
# Decision tree'yi güncelle
npm run build
```

### Adım 5: Logger & Dashboard Güncelle
```bash
# logger.ts'e design event'leri ekle
# Grafana dashboard JSON oluştur
docker-compose restart grafana
```

### Adım 6: Test
```bash
# Yeni proje oluştur ve DESIGN fazını test et
claude
> "Yeni proje oluştur: E-Commerce Mobile App. REQUIREMENTS fazını tamamla, sonra DESIGN fazına geç."
```

---

## 9. Figma Access Token Alma

1. Figma'ya giriş yap: https://www.figma.com
2. Profil → Settings → Personal Access Tokens
3. "Generate new token" → Kopyala
4. `~/.claude/settings.json`'a ekle:
   ```json
   "env": {
     "FIGMA_ACCESS_TOKEN": "figd_..."
   }
   ```

---

## 10. Örnek Kullanım Senaryosu

```
User: "Todo List API için mobil uygulama tasarla"

Claude (Orchestrator):
1. REQUIREMENTS fazından onaylanmış gereksinimleri al
2. DESIGN fazını başlat
3. UI_DESIGNER agent'ı aktive et
4. design_create_file → Yeni Figma dosyası
5. design_create_frame → Login, Register, Todo List, Settings ekranları
6. design_add_component → UI elementleri

Claude: "Wireframe'ler hazır. AI review başlıyor..."

[AI Review Cycle]
- Claude: "Component structure uygun ✓"
- ChatGPT: "User flow net ✓, empty state eksik ⚠️"
- Gemini: "Touch targets küçük ⚠️, contrast OK ✓"

Consensus: NEEDS_REVISION

Claude: "Revizyon yapılıyor..."
[Fix empty states, increase touch targets]

[AI Review Cycle - Iteration 2]
- All AIs: APPROVED ✓

Claude: "
🎨 Design Review Required

Figma Link: https://figma.com/file/xxx

Onaylıyor musunuz?
- onayla
- revize: [feedback]
"

User: "onayla"

Claude: "Design onaylandı! ARCHITECTURE fazına geçiliyor..."
```

---

## Notlar

- Figma MCP kullanıcının connector'larında zaten mevcut
- Figma API rate limit: 60 request/minute
- Large file'lar için pagination gerekebilir
- Design token export için Figma Tokens plugin entegrasyonu düşünülebilir
