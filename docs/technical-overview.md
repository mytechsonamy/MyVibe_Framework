# MyVibe Framework
## AI-Orchestrated Software Development Lifecycle

---

## Vizyon

Yazılım geliştirme süreçlerini **yapay zeka orkestrasyonu** ile otomatikleştiren, üç farklı AI motorunun konsensüs mekanizmasıyla çalıştığı, uçtan uca SDLC platformu.

> "İnsanlar strateji belirler, AI'lar uygular, birlikte doğrular."

---

## Problem: Neden Buna İhtiyaç Var?

### Mevcut Yazılım Geliştirme Zorlukları

**1. Parçalı AI Araçları**
```
Developer günlük rutini:
├── Copilot → Kod tamamlama
├── ChatGPT → Soru-cevap
├── Claude → Dokümantasyon
├── Cursor → Refactoring
└── ... birbirinden kopuk, bağlamsız
```

**2. Tek AI'ın Yetersizliği**
- Bir AI hem kod yazıp hem review edemez (kendi hatasını göremez)
- Hallucination riski yüksek
- Context window sınırları

**3. Büyük Projelerde Kaybolma**
- 100K+ satır kodda AI'lar bağlamı kaybeder
- Her oturumda sıfırdan başlama
- Teknik borç körlüğü

**4. İnsan-AI Dengesizliği**
- Ya çok otonom (Devin) - kontrol kaybı
- Ya sürekli insan müdahalesi - verimlilik kaybı

---

## Çözüm: Multi-AI Consensus

MyVibe Framework, **üç AI motorunu** farklı rollerle koordine eder:

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                  │
│    ┌──────────────┐                                             │
│    │    CLAUDE    │  "Orkestra Şefi"                            │
│    │  Orchestrator │  - Workflow'u yönetir                       │
│    │              │  - Artifact üretir                          │
│    └──────┬───────┘  - Kararları uygular                        │
│           │                                                      │
│           ▼                                                      │
│    ┌──────────────┐      ┌──────────────┐                       │
│    │   CHATGPT    │◄────►│    GEMINI    │                       │
│    │   Reviewer   │      │  Challenger  │                       │
│    │              │      │              │                       │
│    │ "Kalite      │      │ "Şeytanın    │                       │
│    │  Kontrolcüsü"│      │  Avukatı"    │                       │
│    │              │      │              │                       │
│    │ - Doğrular   │      │ - Sorgular   │                       │
│    │ - Onaylar    │      │ - Edge case  │                       │
│    │ - İyileştirir│      │ - Güvenlik   │                       │
│    └──────────────┘      └──────────────┘                       │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Neden 3 AI?

| Tek AI | Multi-AI Consensus |
|--------|-------------------|
| Kendi hatasını göremez | Farklı perspektifler |
| Hallucination riski | Karşılıklı doğrulama |
| Tek bakış açısı | Review + Challenge |
| "Yes-man" eğilimi | Yapıcı eleştiri |

---

## Sistem Mimarisi

```
┌────────────────────────────────────────────────────────────────────────┐
│                         MyVibe Framework                                │
│                   14 MCP Server • 7 Faz • 3 AI                         │
├────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  ╔═══════════════════════════════════════════════════════════════════╗ │
│  ║                    AI ORCHESTRATION LAYER                          ║ │
│  ║                   (CLI-based AI reviews)                           ║ │
│  ║                                                                    ║ │
│  ║   Claude Opus 4        ChatGPT via           Gemini via           ║ │
│  ║   [Orchestrator]  ◄──► codex CLI        ◄──► gemini CLI          ║ │
│  ║                        [Reviewer]             [Challenger]         ║ │
│  ║                                                                    ║ │
│  ╚═══════════════════════════════════════════════════════════════════╝ │
│                                    │                                    │
│                                    ▼                                    │
│  ╔═══════════════════════════════════════════════════════════════════╗ │
│  ║                      CORE MCP SERVERS (4)                          ║ │
│  ║                                                                    ║ │
│  ║  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐  ║ │
│  ║  │    SDLC     │ │  Project    │ │  Dev Tools  │ │Design Tools │  ║ │
│  ║  │ Orchestrator│ │   State     │ │             │ │             │  ║ │
│  ║  │             │ │             │ │ Git + File  │ │ Figma +     │  ║ │
│  ║  │  Workflow   │ │ PostgreSQL  │ │ Operations  │ │ Design      │  ║ │
│  ║  │   Engine    │ │ Persistence │ │             │ │ Tokens+WCAG │  ║ │
│  ║  └─────────────┘ └─────────────┘ └─────────────┘ └─────────────┘  ║ │
│  ╚═══════════════════════════════════════════════════════════════════╝ │
│                                    │                                    │
│                                    ▼                                    │
│  ╔═══════════════════════════════════════════════════════════════════╗ │
│  ║                 BROWNFIELD SUPPORT LAYER (9)                       ║ │
│  ║           Büyük Projeler için Özel Sunucular (100K+ LOC)          ║ │
│  ║                                                                    ║ │
│  ║  P0: Core Infrastructure                                           ║ │
│  ║  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐                  ║ │
│  ║  │Repo Indexer │ │  Context    │ │  Session    │                  ║ │
│  ║  │AST + Symbol │ │ Orchestrator│ │ Persistence │                  ║ │
│  ║  │  Parsing    │ │Token Budget │ │Context Recov│                  ║ │
│  ║  └─────────────┘ └─────────────┘ └─────────────┘                  ║ │
│  ║                                                                    ║ │
│  ║  P1: Workflow Enhancement                                          ║ │
│  ║  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐                  ║ │
│  ║  │  Delivery   │ │    Test     │ │Architecture │                  ║ │
│  ║  │  Planner    │ │Intelligence │ │ Guardrails  │                  ║ │
│  ║  │ PR Slicing  │ │Smart Select │ │Layer Rules  │                  ║ │
│  ║  └─────────────┘ └─────────────┘ └─────────────┘                  ║ │
│  ║                                                                    ║ │
│  ║  P2: Integration & Analytics                                       ║ │
│  ║  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐                  ║ │
│  ║  │     PR      │ │   Hotspot   │ │    Repo     │                  ║ │
│  ║  │ Orchestrator│ │  Analyzer   │ │ Fingerprint │                  ║ │
│  ║  │ CODEOWNERS  │ │ Churn+Risk  │ │Style Learn  │                  ║ │
│  ║  └─────────────┘ └─────────────┘ └─────────────┘                  ║ │
│  ╚═══════════════════════════════════════════════════════════════════╝ │
│                                    │                                    │
│                                    ▼                                    │
│  ╔═══════════════════════════════════════════════════════════════════╗ │
│  ║                      OBSERVABILITY LAYER                           ║ │
│  ║       Elasticsearch  ◄────►  Kibana  ◄────►  Grafana              ║ │
│  ╚═══════════════════════════════════════════════════════════════════╝ │
│                                                                         │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 7 Aşamalı SDLC

Framework, yazılım geliştirmenin **tüm aşamalarını** kapsar:

```
┌──────────────────────────────────────────────────────────────────────────┐
│                                                                           │
│  REQUIREMENTS ──► DESIGN ──► ARCHITECTURE ──► PLANNING                   │
│       │             │            │               │                        │
│       ▼             ▼            ▼               ▼                        │
│    5 iter        5 iter       4 iter          3 iter                     │
│       │             │            │               │                        │
│       ▼             ▼            ▼               ▼                        │
│  ┌─────────┐   ┌─────────┐  ┌─────────┐    ┌─────────┐                   │
│  │ChatGPT  │   │ChatGPT  │  │ChatGPT  │    │ChatGPT  │                   │
│  │Review ✓ │   │Review ✓ │  │Review ✓ │    │Review ✓ │                   │
│  ├─────────┤   ├─────────┤  ├─────────┤    ├─────────┤                   │
│  │Gemini   │   │Gemini   │  │Gemini   │    │Gemini   │                   │
│  │Challenge│   │Challenge│  │Challenge│    │Challenge│                   │
│  └────┬────┘   └────┬────┘  └────┬────┘    └────┬────┘                   │
│       │             │            │               │                        │
│       ▼             ▼            ▼               ▼                        │
│   CONSENSUS     CONSENSUS    CONSENSUS      CONSENSUS                    │
│       │             │            │               │                        │
│       ▼             ▼            ▼               ▼                        │
│  🧑 Human OK   🧑 Human OK  🧑 Human OK    🧑 Human OK                   │
│                                                                           │
│                            ──► DEVELOPMENT ──► TESTING ──► DEPLOYMENT    │
│                                    │             │            │           │
│                                    ▼             ▼            ▼           │
│                                 Sprints       5 iter       3 iter        │
│                                    │             │            │           │
│                                    ▼             ▼            ▼           │
│                               ┌─────────┐  ┌─────────┐  ┌─────────┐      │
│                               │Quality  │  │Quality  │  │ Deploy  │      │
│                               │Gates    │  │Gates    │  │ Verify  │      │
│                               │L1-L2    │  │L3-L7    │  │         │      │
│                               └────┬────┘  └────┬────┘  └────┬────┘      │
│                                    │             │            │           │
│                                    ▼             ▼            ▼           │
│                               Sprint OK    🧑 Human OK    Complete! 🎉   │
│                                                                           │
└──────────────────────────────────────────────────────────────────────────┘
```

### Her Fazda Ne Üretilir?

| Faz | Çıktılar | AI Consensus | İnsan Rolü |
|-----|----------|--------------|------------|
| **Requirements** | User stories, kabul kriterleri, NFR'ler | ✅ Gerekli | Sadece onay |
| **Design** | Wireframe, mockup, design token, a11y raporu | ✅ Gerekli | Sadece onay |
| **Architecture** | C4 diyagram, API kontrat, veri modeli, güvenlik tasarımı | ✅ Gerekli | Sadece onay |
| **Planning** | Epic breakdown, task listesi (≤4 saat), bağımlılıklar | ✅ Gerekli | Sadece onay |
| **Development** | Kod, unit testler, skill dosyaları | ✅ Gerekli (batch sonrası) | Sprint review |
| **Testing** | Test planı, test senaryoları, kabul kriterleri, integration/E2E testler | ✅ Gerekli (bug fix sonrası) | Sadece onay |
| **Deployment** | Dokümantasyon, deploy scriptleri, changelog | ❌ Gerekli değil | Final onay |

---

## Consensus Mekanizması

Her artifact için 3 aşamalı doğrulama:

```
                    ┌────────────────────┐
                    │  Artifact Created  │
                    │   (by Claude)      │
                    └─────────┬──────────┘
                              │
              ┌───────────────┴───────────────┐
              ▼                               ▼
    ┌──────────────────┐            ┌──────────────────┐
    │  ChatGPT Review  │            │ Gemini Challenge │
    │                  │            │                  │
    │ • Doğruluk       │            │ • Edge cases     │
    │ • Tutarlılık     │            │ • Güvenlik       │
    │ • Best practice  │            │ • Çelişkiler     │
    │ • Eksikler       │            │ • Scalability    │
    └────────┬─────────┘            └────────┬─────────┘
             │                               │
             ▼                               ▼
         APPROVED?                       APPROVED?
             │                               │
     ┌───YES─┴─NO───┐               ┌───YES─┴─NO───┐
     │              │               │              │
     ▼              ▼               ▼              ▼
    ✅             ❌              ✅             ❌
     │              │               │              │
     └──────────────┴───────┬───────┴──────────────┘
                            │
                            ▼
              ┌─────────────────────────────┐
              │      CONSENSUS CHECK        │
              ├─────────────────────────────┤
              │ Both ✅ → Human Approval    │
              │ Any ❌  → Auto-Negotiate    │
              │          (max 3 rounds)     │
              │ Still ❌ → Human Escalation │
              └─────────────────────────────┘
```

### Negotiation Süreci

AI'lar anlaşamazsa, otomatik müzakere başlar:

```
Round 1: ChatGPT pozisyon → Gemini karşı argüman → Uzlaşma denemesi
Round 2: Revize edilmiş artifact → Yeniden değerlendirme
Round 3: Final uzlaşma denemesi
─────────────────────────────────────────────────────────────────
Hala anlaşmazlık? → Human escalation (insan karar verir)
```

---

## 14 MCP Server Detayları

### Core Servers (5)

#### 1. SDLC Orchestrator
**Sistemin beyni** - tüm workflow'u yönetir.

```typescript
// Temel komutlar
sdlc_init              // Yeni proje başlat (greenfield/brownfield)
sdlc_continue          // Sonraki adıma geç (otomatik belirle)
sdlc_status            // Proje durumu
sdlc_review            // AI review döngüsü başlat
sdlc_sprint            // Sprint özeti
sdlc_next              // Tek sonraki aksiyon
sdlc_validate_advance  // Faz geçiş kontrolü (enforcement)
sdlc_run_ai_review     // CLI-based AI review çalıştır
sdlc_get_agents        // Proje agent'larını listele
sdlc_validate_agents   // Agent readiness kontrolü
sdlc_execute_sprint    // Paralel sprint çalıştır
sdlc_generate_skills   // Skill dosyaları oto-oluştur
sdlc_rollback          // Deployment geri al
```

#### 2. AI Reviews (CLI-based, MCP gateway yok)
AI review'lar artık CLI araçları üzerinden yapılmaktadır. Ayrı bir MCP gateway sunucusuna gerek yoktur.

- **ChatGPT:** `codex` CLI ile çağrılır (subprocess)
- **Gemini:** `gemini` CLI ile çağrılır (subprocess)
- Review'lar paralel background process olarak çalıştırılır
- Sonuçlar SDLC Orchestrator tarafından toplanıp konsensüs hesaplanır

#### 3. Project State
**PostgreSQL-backed** durum yönetimi.

```typescript
state_create_project    // Proje oluştur
state_get_project       // Proje bilgisi
state_advance_phase     // Faz ilerlet
state_save_artifact     // Artifact kaydet (versiyonlu)
state_record_review     // AI review kaydet
state_run_quality_gate  // Kalite kapısı çalıştır
```

#### 4. Dev Tools
**Geliştirme operasyonları** - Git ve dosya işlemleri.

```typescript
dev_file_write/read     // Dosya okuma/yazma
dev_git_init/commit     // Git işlemleri
dev_git_branch/checkout // Branch yönetimi
dev_run_tests           // Test çalıştır
dev_run_build           // Build çalıştır
dev_run_lint            // Linter çalıştır
```

#### 5. Design Tools
**UI/UX otomasyonu** - Figma ve accessibility.

```typescript
design_create_file      // Figma dosyası oluştur
design_create_frame     // Frame ekle (mobile/tablet/desktop)
design_add_component    // UI component ekle
design_extract_tokens   // Design token çıkar
design_review_accessibility // WCAG kontrolü
design_review_consistency   // Design system tutarlılığı
```

---

### Brownfield Support Servers (9)

Büyük, mevcut projelerde çalışabilmek için özel sunucular:

#### P0: Core Infrastructure

| Server | Ne Yapar | Neden Önemli |
|--------|----------|--------------|
| **Repo Indexer** | AST parsing, sembol çıkarma, dependency graph | AI'ın kodu anlaması için |
| **Context Orchestrator** | Token budget yönetimi, akıllı chunking | 100K+ LOC'ta kaybolmamak için |
| **Session Persistence** | Context recovery, auto-snapshot | Uzun projelerde süreklilik için |

#### P1: Workflow Enhancement

| Server | Ne Yapar | Neden Önemli |
|--------|----------|--------------|
| **Delivery Planner** | PR slicing, feature flags, rollback planları | Büyük değişiklikleri yönetilebilir parçalara bölmek için |
| **Test Intelligence** | Impact-based test seçimi, flaky detection | Sadece etkilenen testleri çalıştırmak için |
| **Arch Guardrails** | Katman kuralları, pattern validation | Mimari bütünlüğü korumak için |

#### P2: Integration & Analytics

| Server | Ne Yapar | Neden Önemli |
|--------|----------|--------------|
| **PR Orchestrator** | CODEOWNERS, AI provenance, reviewer önerileri | PR sürecini otomatize etmek için |
| **Hotspot Analyzer** | Churn analizi, bug-prone tespiti, ownership mapping | Riskli alanları önceden bilmek için |
| **Repo Fingerprint** | Coding style öğrenme, convention tespiti | Proje "dialektini" korumak için |

---

## Quality Gates (7 Seviye)

Her seviye bir kalite kapısı:

```
┌─────────────────────────────────────────────────────────────┐
│                     QUALITY GATES                            │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  L1  ████████████████  Task Completion                      │
│      Her task tamamlandı mı?                                │
│                                                              │
│  L2  ████████████████  Unit Testing                         │
│      Unit testler geçiyor mu?                               │
│                                                              │
│  L3  ████████████████  Integration Testing                  │
│      Entegrasyon testleri başarılı mı?                      │
│                                                              │
│  L4  ████████████████  E2E Testing                          │
│      End-to-end senaryolar çalışıyor mu?                    │
│                                                              │
│  L5  ████████████████  Performance Testing                  │
│      Performans hedefleri karşılanıyor mu?                  │
│                                                              │
│  L6  ████████████████  Security Scan                        │
│      Güvenlik taraması temiz mi?                            │
│                                                              │
│  L7  ████████████████  Regression Testing                   │
│      Mevcut özellikler hala çalışıyor mu?                   │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

---

## Observability Stack

Real-time monitoring ve analytics:

```
┌─────────────────────────────────────────────────────────────┐
│                    OBSERVABILITY                             │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌─────────────────┐                                        │
│  │ Elasticsearch   │  Log storage & indexing                │
│  │ :9200           │  - Tüm SDLC event'leri                 │
│  └────────┬────────┘  - AI review logları                   │
│           │           - Quality gate sonuçları              │
│           ▼                                                  │
│  ┌─────────────────┐                                        │
│  │     Kibana      │  Log exploration & search              │
│  │ :5601           │  - Event timeline                      │
│  └────────┬────────┘  - Error analizi                       │
│           │                                                  │
│           ▼                                                  │
│  ┌─────────────────┐                                        │
│  │    Grafana      │  Dashboards & alerts                   │
│  │ :3000           │                                        │
│  └─────────────────┘                                        │
│                                                              │
│  Dashboards:                                                │
│  ├── SDLC Pipeline Overview                                 │
│  ├── Task Velocity & Sprints                                │
│  ├── AI Consensus Tracking                                  │
│  ├── Project Progress                                       │
│  ├── Multi-Project Dashboard                                │
│  └── Agent Collaboration                                    │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

---

## Kurulum

### Gereksinimler
- Node.js ≥ 18
- PostgreSQL ≥ 15
- Docker (observability için)
- Claude Desktop veya Claude Code CLI

### Hızlı Başlangıç

```bash
# 1. Repo'yu klonla
git clone https://github.com/mytechsonamy/MyVibe_Framework.git
cd MyVibe_Framework

# 2. PostgreSQL başlat
docker run -d --name sdlc-postgres \
  -e POSTGRES_USER=sdlc \
  -e POSTGRES_PASSWORD=password \
  -e POSTGRES_DB=sdlc_db \
  -p 5433:5432 postgres:15

# 3. Core server'ları kur
for server in project-state dev-tools sdlc-orchestrator; do
  cd ${server}-mcp-server
  npm install && npm run build
  cd ..
done

# 4. Observability stack'i başlat
cd sdlc-observability
docker-compose up -d

# 5. Claude Desktop'ı yapılandır (README'deki config)
```

### Erişim Noktaları
- **Grafana:** http://localhost:3000 (admin/sdlc2024)
- **Kibana:** http://localhost:5601
- **Elasticsearch:** http://localhost:9200

---

## Kullanım Örneği

Tipik bir proje akışı:

```
┌─────────────────────────────────────────────────────────────┐
│ User: Yeni bir Todo List API projesi başlat                 │
├─────────────────────────────────────────────────────────────┤
│ Claude: sdlc_init çağırıyorum...                            │
│                                                              │
│ ✅ Proje oluşturuldu: Todo List API                         │
│ ✅ Workspace: ~/Documents/Projects/todo-list-api            │
│ ✅ Git initialized                                          │
│ 📍 REQUIREMENTS fazında. `devam` yazarak başla.             │
├─────────────────────────────────────────────────────────────┤
│ User: devam                                                  │
├─────────────────────────────────────────────────────────────┤
│ Claude: Requirements oluşturuyorum...                        │
│ [requirements.md, user-stories.md oluşturuldu]              │
│                                                              │
│ AI Review başlatıyorum...                                   │
│ → ChatGPT: ✅ Approved (3 minor suggestions)                │
│ → Gemini: ⚠️ 2 challenges found                             │
│ → Consensus: NEEDS_REVISION                                 │
│                                                              │
│ Düzeltip devam edeyim mi? (d/detay/revize)                  │
├─────────────────────────────────────────────────────────────┤
│ User: d                                                      │
├─────────────────────────────────────────────────────────────┤
│ Claude: Feedback'e göre revize ediyorum...                   │
│ [dokümanlar güncellendi]                                    │
│                                                              │
│ → ChatGPT: ✅ Approved                                      │
│ → Gemini: ✅ Approved                                       │
│ → Consensus: APPROVED ✅                                    │
│                                                              │
│ 🔔 İnsan Onayı Gerekli                                      │
│ `onayla` veya `devam` ile sonraki faza geç.                 │
├─────────────────────────────────────────────────────────────┤
│ User: onayla                                                 │
├─────────────────────────────────────────────────────────────┤
│ Claude: ✅ REQUIREMENTS fazı tamamlandı!                     │
│ 📍 DESIGN fazına geçiliyor...                               │
└─────────────────────────────────────────────────────────────┘
```

### Hızlı Komutlar

| Komut | Alias | Açıklama |
|-------|-------|----------|
| `devam` | `d`, `c` | Sonraki adıma geç |
| `durum` | `s` | Proje durumu |
| `tasks` | `t` | Task listesi |
| `onayla` | - | İnsan onayı ver |
| `revize: [mesaj]` | `r` | Revizyon iste |
| `review` | - | AI review başlat |
| `sprint` | - | Sprint özeti |
| `yardim` | `?` | Yardım |

---

## Desteklenen Teknolojiler

### Programlama Dilleri
TypeScript/JavaScript, Python, Go, Java, C#, Rust

### Frameworks
React, Vue, Angular, Node.js, Express, Django, Spring Boot, .NET

### Veritabanları
PostgreSQL, MongoDB, Redis, Elasticsearch, SQLite

### Cloud & DevOps
AWS, GCP, Azure, Docker, Kubernetes, GitHub Actions, GitLab CI

---

## Proje Yapısı

```
MyVibe_Framework/
├── sdlc-orchestrator-mcp-server/    # Ana orchestrator
├── project-state-mcp-server/        # State management
├── dev-tools-mcp-server/            # Dev operations
├── design-tools-mcp-server/         # UI/UX tools
├── repo-indexer-mcp-server/         # Codebase intelligence
├── context-orchestrator-mcp-server/ # Context management
├── session-persistence-mcp-server/  # Session recovery
├── delivery-planner-mcp-server/     # PR management
├── test-intelligence-mcp-server/    # Smart testing
├── arch-guardrails-mcp-server/      # Architecture rules
├── pr-orchestrator-mcp-server/      # VCS workflow
├── hotspot-analyzer-mcp-server/     # Risk analysis
├── repo-fingerprint-mcp-server/     # Style learning
├── sdlc-observability/              # Monitoring stack
└── docs/                            # Documentation
```

---

## Yazar

**Mustafa Yildirim**

GitHub: [github.com/mytechsonamy/MyVibe_Framework](https://github.com/mytechsonamy/MyVibe_Framework)

---

*Not: Bu framework AI-destekli geliştirme için tasarlanmıştır. Kalite ve doğruluk için her faz geçişinde insan gözetimi ve onayı gereklidir.*
