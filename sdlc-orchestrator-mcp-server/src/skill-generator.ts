/**
 * Skill Generator
 *
 * Automatically generates skill files from architecture and planning artifacts.
 * Analyzes the architecture document to extract services, patterns, tech decisions,
 * and constraints, then produces docs/skills/*.md files that the skill system
 * can load during DEVELOPMENT phase.
 *
 * This runs as part of the PLANNING -> DEVELOPMENT transition.
 */

import * as fs from 'fs';
import * as path from 'path';
import { AgentType, AGENT_REGISTRY } from './agents.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SkillBlueprint {
  name: string;
  agentTypes: AgentType[];
  category: string;
  description: string;
  patterns: string[];
  architectureRef?: string;
  codeExamples: string;
  constraints: string[];
  dependencies?: string[];
}

export interface GenerationResult {
  generated: string[];
  skipped: string[];
  errors: string[];
}

// ---------------------------------------------------------------------------
// Architecture Analyzer
// ---------------------------------------------------------------------------

interface ArchitectureAnalysis {
  services: ServiceInfo[];
  techDecisions: TechDecision[];
  dataPatterns: string[];
  messagingPatterns: string[];
  securityPatterns: string[];
  observabilityPatterns: string[];
  apiPatterns: string[];
}

interface ServiceInfo {
  name: string;
  type: string;  // HTTP, Kafka, gRPC, etc.
  description: string;
}

interface TechDecision {
  technology: string;
  category: string;  // language, db, messaging, cache, etc.
  rationale: string;
}

/**
 * Analyze architecture document to extract key components.
 */
function analyzeArchitecture(content: string): ArchitectureAnalysis {
  const analysis: ArchitectureAnalysis = {
    services: [],
    techDecisions: [],
    dataPatterns: [],
    messagingPatterns: [],
    securityPatterns: [],
    observabilityPatterns: [],
    apiPatterns: [],
  };

  // Extract services from service catalog tables
  const serviceRows = content.match(/│\s*[\w-]+\s*│\s*\w+/g) || [];
  for (const row of serviceRows) {
    const parts = row.split('│').map(p => p.trim()).filter(Boolean);
    if (parts.length >= 2 && parts[0].includes('-')) {
      analysis.services.push({
        name: parts[0],
        type: parts[1],
        description: '',
      });
    }
  }

  // Extract tech decisions from decision tables
  const decisionTableMatch = content.match(/\|\s*\w+[^|]*\|\s*\w+[^|]*\|\s*[^|]+\|/g) || [];
  for (const row of decisionTableMatch) {
    const cells = row.split('|').map(c => c.trim()).filter(Boolean);
    if (cells.length >= 3 && !cells[0].includes('---') && !cells[0].toLowerCase().includes('decision')) {
      analysis.techDecisions.push({
        technology: cells[1],
        category: cells[0].toLowerCase(),
        rationale: cells[2],
      });
    }
  }

  // Detect patterns by keywords
  const lower = content.toLowerCase();

  // Data patterns
  if (lower.includes('rls') || lower.includes('row level security') || lower.includes('row-level security'))
    analysis.dataPatterns.push('Row-Level Security (RLS) for multi-tenant isolation');
  if (lower.includes('transactional outbox') || lower.includes('outbox pattern'))
    analysis.dataPatterns.push('Transactional outbox for atomic DB+messaging writes');
  if (lower.includes('cqrs'))
    analysis.dataPatterns.push('CQRS - separate read/write paths');
  if (lower.includes('event sourcing'))
    analysis.dataPatterns.push('Event Sourcing');
  if (lower.includes('idempoten'))
    analysis.dataPatterns.push('Idempotent consumers/operations');

  // Messaging patterns
  if (lower.includes('kafka'))
    analysis.messagingPatterns.push('Kafka event streaming');
  if (lower.includes('dead letter') || lower.includes('dlq'))
    analysis.messagingPatterns.push('Dead letter queue for failed messages');
  if (lower.includes('backpressure'))
    analysis.messagingPatterns.push('Backpressure control');
  if (lower.includes('event-driven'))
    analysis.messagingPatterns.push('Event-driven architecture');

  // Security patterns
  if (lower.includes('oauth2') || lower.includes('oauth 2'))
    analysis.securityPatterns.push('OAuth2 authentication');
  if (lower.includes('jwt'))
    analysis.securityPatterns.push('JWT token validation');
  if (lower.includes('rbac') || lower.includes('role-based'))
    analysis.securityPatterns.push('Role-based access control (RBAC)');
  if (lower.includes('mfa') || lower.includes('multi-factor'))
    analysis.securityPatterns.push('Multi-factor authentication');

  // Observability patterns
  if (lower.includes('opentelemetry') || lower.includes('otel'))
    analysis.observabilityPatterns.push('OpenTelemetry instrumentation');
  if (lower.includes('prometheus'))
    analysis.observabilityPatterns.push('Prometheus metrics');
  if (lower.includes('grafana'))
    analysis.observabilityPatterns.push('Grafana dashboards');

  // API patterns
  if (lower.includes('openapi') || lower.includes('swagger'))
    analysis.apiPatterns.push('OpenAPI specification');
  if (lower.includes('rest'))
    analysis.apiPatterns.push('REST API');
  if (lower.includes('grpc'))
    analysis.apiPatterns.push('gRPC services');
  if (lower.includes('websocket'))
    analysis.apiPatterns.push('WebSocket real-time communication');

  return analysis;
}

// ---------------------------------------------------------------------------
// Skill Blueprint Generator
// ---------------------------------------------------------------------------

/** Tech stack keyword -> skill generation rules */
const TECH_SKILL_MAP: Record<string, (analysis: ArchitectureAnalysis, content: string) => SkillBlueprint[]> = {

  // NestJS / Node backend
  'nestjs': (analysis, content) => {
    const skills: SkillBlueprint[] = [];

    skills.push({
      name: 'nestjs-service-creation',
      agentTypes: ['BACKEND_NODE' as AgentType],
      category: 'backend',
      description: extractRelevantSection(content, 'service', 'module', 'nestjs') ||
        'Creating NestJS microservices with proper module structure, dependency injection, and health checks.',
      patterns: [
        'Use NestJS module/controller/service pattern with @Injectable() and constructor injection',
        'Every service exposes a health check endpoint at GET /health',
        ...(analysis.dataPatterns.includes('Idempotent consumers/operations')
          ? ['Every Kafka consumer must be idempotent'] : []),
        ...(content.toLowerCase().includes('asynclocalstorage')
          ? ['Use AsyncLocalStorage for tenant context propagation'] : []),
      ],
      architectureRef: findArchitectureSection(content, 'service'),
      codeExamples: extractCodeBlock(content, 'Module', 'Injectable', 'Controller') || '',
      constraints: [
        'All services MUST include OpenTelemetry instrumentation',
        'Never import from other service modules directly (use events/APIs)',
        ...(analysis.dataPatterns.includes('Idempotent consumers/operations')
          ? ['Every Kafka consumer must check processed_events before processing'] : []),
      ],
    });

    return skills;
  },

  // PostgreSQL
  'postgresql': (analysis, content) => {
    const skills: SkillBlueprint[] = [];
    const hasRLS = analysis.dataPatterns.some(p => p.includes('RLS'));

    skills.push({
      name: hasRLS ? 'postgresql-rls-multi-tenant' : 'postgresql-schema-design',
      agentTypes: ['DATABASE' as AgentType, 'BACKEND_NODE' as AgentType],
      category: 'database',
      description: hasRLS
        ? 'PostgreSQL schema design with Row-Level Security for multi-tenant isolation.'
        : 'PostgreSQL schema design with proper indexes, constraints, and migrations.',
      patterns: [
        ...(hasRLS ? [
          'All tenant-scoped tables include merchant_id/tenant_id with RLS',
          'Use RESTRICTIVE RLS policies (not permissive)',
        ] : []),
        ...(analysis.dataPatterns.includes('Transactional outbox for atomic DB+messaging writes')
          ? ['Transactional outbox for atomic DB + Kafka writes'] : []),
        ...(analysis.dataPatterns.includes('Idempotent consumers/operations')
          ? ['Dedicated idempotency table for request dedup'] : []),
      ],
      architectureRef: findArchitectureSection(content, 'data', 'schema', 'database'),
      codeExamples: extractCodeBlock(content, 'CREATE TABLE', 'CREATE POLICY', 'ALTER TABLE') || '',
      constraints: [
        ...(hasRLS ? [
          'NEVER use permissive RLS policies -- always RESTRICTIVE',
          'Every tenant table MUST have RLS enabled',
          'Include tenant_id in composite indexes for RLS efficiency',
        ] : []),
        'Use proper indexes for all frequently queried columns',
      ],
    });

    return skills;
  },

  // Kafka
  'kafka': (analysis, content) => [{
    name: 'kafka-event-pipeline',
    agentTypes: ['BACKEND_NODE' as AgentType],
    category: 'backend',
    description: 'Kafka event pipeline for event-driven architecture.',
    patterns: [
      ...analysis.messagingPatterns,
      ...(content.toLowerCase().includes('partition') ? ['Session-salted partition keys to avoid hot spots'] : []),
    ],
    architectureRef: findArchitectureSection(content, 'kafka', 'event', 'messaging'),
    codeExamples: extractCodeBlock(content, 'kafka', 'producer', 'consumer') || '',
    constraints: [
      ...(analysis.dataPatterns.includes('Idempotent consumers/operations')
        ? ['Every consumer MUST be idempotent (dedup via event_id)'] : []),
      'JSON Schema validation on ALL incoming events',
      ...(analysis.messagingPatterns.includes('Dead letter queue for failed messages')
        ? ['Dead letter queue for failed events after retries'] : []),
    ],
  }],

  // Redis
  'redis': (analysis, content) => [{
    name: 'redis-caching-patterns',
    agentTypes: ['BACKEND_NODE' as AgentType],
    category: 'backend',
    description: 'Redis caching patterns for feature store, counters, and session data.',
    patterns: [
      ...(content.toLowerCase().includes('sorted set') ? ['Redis sorted sets for time-windowed counters'] : []),
      ...(content.toLowerCase().includes('pipeline') || content.toLowerCase().includes('mget')
        ? ['Pipelined MGET for parallel feature retrieval'] : []),
      ...(content.toLowerCase().includes('tenant') ? ['All keys prefixed with tenant ID for isolation'] : []),
      'Set TTL on ALL keys to prevent unbounded growth',
    ],
    architectureRef: findArchitectureSection(content, 'redis', 'cache', 'feature store'),
    codeExamples: extractCodeBlock(content, 'redis', 'zadd', 'mget') || '',
    constraints: [
      'Set TTL on ALL keys -- no unbounded growth',
      'Use pipelined operations for batch reads',
      'Graceful degradation when Redis is unavailable',
    ],
  }],

  // React
  'react': (analysis, content) => [{
    name: 'react-dashboard',
    agentTypes: ['FRONTEND_REACT' as AgentType],
    category: 'frontend',
    description: 'React SPA with component architecture, state management, and accessibility.',
    patterns: [
      ...(analysis.securityPatterns.includes('Role-based access control (RBAC)')
        ? ['RBAC route guards for role-based access'] : []),
      ...(analysis.apiPatterns.includes('WebSocket real-time communication')
        ? ['WebSocket connection for real-time updates'] : []),
      'React Query for server state management',
      'All pages handle loading, error, empty, and degraded states',
    ],
    architectureRef: findArchitectureSection(content, 'dashboard', 'frontend', 'spa'),
    codeExamples: '',
    constraints: [
      'WCAG 2.1 AA compliance',
      ...(analysis.securityPatterns.includes('Role-based access control (RBAC)')
        ? ['RBAC enforced on both routes AND UI elements'] : []),
      'Never store sensitive data in localStorage',
    ],
  }],

  // Docker / Kubernetes
  'docker': (analysis, content) => [{
    name: 'docker-kubernetes',
    agentTypes: ['DEVOPS' as AgentType],
    category: 'infrastructure',
    description: 'Docker containerization and Kubernetes deployment.',
    patterns: [
      'Multi-stage Dockerfile: build -> prune -> production',
      'Docker Compose for local development',
      ...(content.toLowerCase().includes('hpa') ? ['HPA auto-scaling per service'] : []),
      ...(content.toLowerCase().includes('argocd') || content.toLowerCase().includes('gitops')
        ? ['ArgoCD GitOps deployment'] : []),
    ],
    architectureRef: findArchitectureSection(content, 'deployment', 'kubernetes', 'docker'),
    codeExamples: '',
    constraints: [
      'All images MUST run as non-root user',
      'Health probes: liveness and readiness on separate endpoints',
      'NEVER bake secrets into images -- use external secret management',
    ],
  }],

  'kubernetes': (_, content) => [], // covered by docker

  // Testing — Unit
  'jest': (analysis, content) => {
    const skills: SkillBlueprint[] = [];

    skills.push({
      name: 'unit-testing',
      agentTypes: ['UNIT_TEST_ENGINEER' as AgentType, 'BACKEND_NODE' as AgentType],
      category: 'testing',
      description: 'Unit testing patterns with Jest/Vitest for isolated component and function testing.',
      patterns: [
        'Jest/Vitest for unit tests with describe/it blocks',
        'Mocking external dependencies with jest.mock() or vi.mock()',
        'Test data via factories, never hardcoded',
        'AAA pattern: Arrange, Act, Assert',
        ...(analysis.dataPatterns.some(p => p.includes('RLS'))
          ? ['Cross-tenant isolation tests to verify RLS'] : []),
      ],
      architectureRef: findArchitectureSection(content, 'test', 'quality', 'unit'),
      codeExamples: extractCodeBlock(content, 'describe', 'it(', 'expect') || '',
      constraints: [
        'Coverage: >80% lines, >90% branch on critical paths',
        'Parallel test execution with isolated state per suite',
        'Each test must be independent — no shared mutable state',
        'Mock external services, never make real network calls in unit tests',
      ],
    });

    return skills;
  },

  // Testing — Integration
  'supertest': (analysis, content) => [{
    name: 'api-integration-testing',
    agentTypes: ['INTEGRATION_TEST_ENGINEER' as AgentType],
    category: 'testing',
    description: 'API and database integration testing with real service dependencies.',
    patterns: [
      'Supertest for HTTP API integration tests',
      'Testcontainers for database/Redis/Kafka in CI',
      'In-memory SQLite or test-schema PostgreSQL for DB tests',
      'Test lifecycle: setup fixtures → execute → verify → teardown',
      ...(analysis.messagingPatterns.length > 0
        ? ['Message broker integration tests with test consumers'] : []),
    ],
    architectureRef: findArchitectureSection(content, 'integration', 'test', 'api'),
    codeExamples: extractCodeBlock(content, 'supertest', 'request(app)', 'testcontainer') || '',
    constraints: [
      'Each test suite manages its own DB schema/state — no cross-suite contamination',
      'Test timeouts: 30s for integration, 60s for DB-heavy tests',
      'Always clean up test data in afterAll/afterEach hooks',
    ],
  }],

  // Testing — E2E
  'playwright': (analysis, content) => [{
    name: 'playwright-e2e-testing',
    agentTypes: ['E2E_TEST_ENGINEER' as AgentType],
    category: 'testing',
    description: 'End-to-end testing with Playwright for full user flow verification.',
    patterns: [
      'Page Object Model (POM) for reusable page interactions',
      'Visual regression testing with screenshot comparison',
      'Cross-browser testing: Chromium, Firefox, WebKit',
      'Mobile viewport testing for responsive layouts',
      'Network request interception for test isolation',
    ],
    architectureRef: findArchitectureSection(content, 'e2e', 'end-to-end', 'playwright'),
    codeExamples: extractCodeBlock(content, 'playwright', 'page.goto', 'test(') || '',
    constraints: [
      'All E2E tests must use Page Object Model — no raw selectors in test files',
      'Use data-testid attributes for element selection, never CSS classes',
      'Test timeouts: 120s maximum for E2E flows',
      'Each test starts from a clean state (login, seed data)',
      'WCAG 2.1 AA accessibility checks in E2E where applicable',
    ],
  }],

  // Testing — Performance
  'k6': (analysis, content) => [{
    name: 'k6-performance-testing',
    agentTypes: ['PERFORMANCE_TEST_ENGINEER' as AgentType],
    category: 'testing',
    description: 'Performance and load testing with k6 for API throughput and latency verification.',
    patterns: [
      'k6 scenarios: smoke, load, stress, soak, spike',
      'Custom metrics for business-critical endpoints',
      'Threshold-based pass/fail criteria',
      'Ramp-up and ramp-down VU patterns',
      ...(analysis.apiPatterns.includes('WebSocket real-time communication')
        ? ['WebSocket load testing with concurrent connections'] : []),
    ],
    architectureRef: findArchitectureSection(content, 'performance', 'load', 'benchmark'),
    codeExamples: extractCodeBlock(content, 'k6', 'http.get', 'check(') || '',
    constraints: [
      'Define thresholds: p95 latency, error rate, throughput',
      'Smoke test: 1 VU, verify basic functionality under load tooling',
      'Load test: target VU count from architecture SLA requirements',
      'Never run performance tests against production without explicit approval',
    ],
  }],

  // OpenTelemetry / Observability
  'opentelemetry': (analysis, content) => [{
    name: 'opentelemetry-instrumentation',
    agentTypes: ['BACKEND_NODE' as AgentType, 'DEVOPS' as AgentType],
    category: 'observability',
    description: 'OpenTelemetry instrumentation for distributed tracing and metrics.',
    patterns: analysis.observabilityPatterns,
    architectureRef: findArchitectureSection(content, 'monitor', 'observ', 'telemetry'),
    codeExamples: '',
    constraints: [
      'Every service MUST expose /metrics endpoint',
      'Trace ID must propagate through all communication channels',
      'Never log PII -- use hashed identifiers',
    ],
  }],
};

// Aliases for tech stack normalization
const TECH_ALIASES: Record<string, string> = {
  'node': 'nestjs',
  'node.js': 'nestjs',
  'nodejs': 'nestjs',
  'nest': 'nestjs',
  'postgres': 'postgresql',
  'pg': 'postgresql',
  'reactjs': 'react',
  'react.js': 'react',
  'react-native': 'react',
  'k8s': 'kubernetes',
  'eks': 'kubernetes',
  'otel': 'opentelemetry',
  'prometheus': 'opentelemetry',
  'grafana': 'opentelemetry',
  'vitest': 'jest',
  'mocha': 'jest',
  'cypress': 'playwright',
  'selenium': 'playwright',
  'jmeter': 'k6',
  'artillery': 'k6',
  'gatling': 'k6',
  'elasticache': 'redis',
};

/**
 * Generate skill blueprints from architecture analysis and tech stack.
 */
export function generateSkillBlueprints(
  techStack: string[],
  architectureContent: string,
  epicBreakdownContent?: string
): SkillBlueprint[] {
  const analysis = analyzeArchitecture(architectureContent);
  const blueprints: SkillBlueprint[] = [];
  const generatedNames = new Set<string>();

  // Normalize tech stack
  const normalizedStack = new Set<string>();
  for (const tech of techStack) {
    const lower = tech.toLowerCase();
    normalizedStack.add(TECH_ALIASES[lower] || lower);
  }

  // Also detect tech from architecture content
  const archLower = architectureContent.toLowerCase();
  if (archLower.includes('kafka') && !normalizedStack.has('kafka')) normalizedStack.add('kafka');
  if (archLower.includes('redis') && !normalizedStack.has('redis')) normalizedStack.add('redis');
  if ((archLower.includes('opentelemetry') || archLower.includes('prometheus')) && !normalizedStack.has('opentelemetry'))
    normalizedStack.add('opentelemetry');
  if ((archLower.includes('docker') || archLower.includes('kubernetes') || archLower.includes('eks')) && !normalizedStack.has('docker'))
    normalizedStack.add('docker');
  if (archLower.includes('jest') && !normalizedStack.has('jest')) normalizedStack.add('jest');

  // Generate blueprints for each tech
  for (const tech of normalizedStack) {
    const generator = TECH_SKILL_MAP[tech];
    if (!generator) continue;

    const skills = generator(analysis, architectureContent);
    for (const skill of skills) {
      if (!generatedNames.has(skill.name)) {
        blueprints.push(skill);
        generatedNames.add(skill.name);
      }
    }
  }

  // Generate domain-specific skills from epic breakdown
  if (epicBreakdownContent) {
    const domainSkills = generateDomainSkills(epicBreakdownContent, architectureContent, analysis);
    for (const skill of domainSkills) {
      if (!generatedNames.has(skill.name)) {
        blueprints.push(skill);
        generatedNames.add(skill.name);
      }
    }
  }

  // Always generate test skills if not already covered by explicit tech stack
  if (!generatedNames.has('unit-testing')) {
    // Default to jest-based unit testing
    const jestGenerator = TECH_SKILL_MAP['jest'];
    if (jestGenerator) {
      for (const skill of jestGenerator(analysis, architectureContent)) {
        if (!generatedNames.has(skill.name)) {
          blueprints.push(skill);
          generatedNames.add(skill.name);
        }
      }
    }
  }
  if (!generatedNames.has('api-integration-testing')) {
    const supertestGenerator = TECH_SKILL_MAP['supertest'];
    if (supertestGenerator) {
      for (const skill of supertestGenerator(analysis, architectureContent)) {
        if (!generatedNames.has(skill.name)) {
          blueprints.push(skill);
          generatedNames.add(skill.name);
        }
      }
    }
  }
  if (!generatedNames.has('playwright-e2e-testing')) {
    const playwrightGenerator = TECH_SKILL_MAP['playwright'];
    if (playwrightGenerator) {
      for (const skill of playwrightGenerator(analysis, architectureContent)) {
        if (!generatedNames.has(skill.name)) {
          blueprints.push(skill);
          generatedNames.add(skill.name);
        }
      }
    }
  }
  if (!generatedNames.has('k6-performance-testing')) {
    const k6Generator = TECH_SKILL_MAP['k6'];
    if (k6Generator) {
      for (const skill of k6Generator(analysis, architectureContent)) {
        if (!generatedNames.has(skill.name)) {
          blueprints.push(skill);
          generatedNames.add(skill.name);
        }
      }
    }
  }

  // Always generate auth skill if security patterns detected
  if (analysis.securityPatterns.length > 0 && !generatedNames.has('oauth2-auth-service')) {
    blueprints.push({
      name: 'auth-security',
      agentTypes: ['BACKEND_NODE' as AgentType],
      category: 'security',
      description: 'Authentication and authorization patterns.',
      patterns: analysis.securityPatterns,
      architectureRef: findArchitectureSection(architectureContent, 'auth', 'security'),
      codeExamples: extractCodeBlock(architectureContent, 'JWT', 'OAuth', 'auth') || '',
      constraints: [
        'JWT validation must be local (cached JWKS)',
        'Never store plain-text secrets',
      ],
    });
  }

  return blueprints;
}

/**
 * Generate domain-specific skills by analyzing epic breakdown for
 * recurring service/module patterns.
 */
function generateDomainSkills(
  epicContent: string,
  archContent: string,
  analysis: ArchitectureAnalysis
): SkillBlueprint[] {
  const skills: SkillBlueprint[] = [];
  const lower = epicContent.toLowerCase();

  // Detect domain modules from epic names/descriptions
  const domainPatterns: { keyword: string; name: string; description: string }[] = [
    { keyword: 'device', name: 'device-fingerprinting', description: 'Device fingerprint generation, matching, and reputation scoring.' },
    { keyword: 'velocity', name: 'velocity-engine', description: 'Real-time velocity counters and burst detection.' },
    { keyword: 'rule engine', name: 'rule-engine-dsl', description: 'Custom DSL rule engine for domain-specific evaluation.' },
    { keyword: 'decision', name: 'decision-engine', description: 'Decision orchestration with parallel data lookups and score aggregation.' },
    { keyword: 'sdk', name: 'sdk-development', description: 'Client SDK for data collection, event batching, and secure transport.' },
    { keyword: 'signal contract', name: 'signal-contracts', description: 'Typed interfaces shared across modules for type-safe evaluation.' },
    { keyword: 'behavioral', name: 'behavioral-intelligence', description: 'Session behavior analysis and bot detection.' },
    { keyword: 'webhook', name: 'webhook-delivery', description: 'Webhook delivery with HMAC signing and retry logic.' },
    { keyword: 'consent', name: 'consent-management', description: 'User consent tracking and data erasure workflows.' },
  ];

  for (const dp of domainPatterns) {
    if (lower.includes(dp.keyword)) {
      const archRef = findArchitectureSection(archContent, dp.keyword);
      const relevantSection = extractRelevantSection(archContent, dp.keyword);

      skills.push({
        name: dp.name,
        agentTypes: ['BACKEND_NODE' as AgentType],
        category: 'backend',
        description: dp.description,
        patterns: extractPatternsForDomain(archContent, dp.keyword),
        architectureRef: archRef,
        codeExamples: extractCodeBlock(archContent, dp.keyword) || '',
        constraints: extractConstraintsForDomain(archContent, dp.keyword),
      });
    }
  }

  return skills;
}

// ---------------------------------------------------------------------------
// Content Extraction Helpers
// ---------------------------------------------------------------------------

function extractRelevantSection(content: string, ...keywords: string[]): string {
  const lines = content.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].toLowerCase();
    if (keywords.some(kw => line.includes(kw.toLowerCase())) && line.startsWith('#')) {
      // Found a heading with a keyword -- collect until next heading of same or higher level
      const level = (line.match(/^#+/) || [''])[0].length;
      const section: string[] = [];
      for (let j = i + 1; j < lines.length; j++) {
        const nextLevel = (lines[j].match(/^#+/) || [''])[0].length;
        if (nextLevel > 0 && nextLevel <= level) break;
        section.push(lines[j]);
      }
      const text = section.join('\n').trim();
      if (text.length > 50) return text.substring(0, 500);
    }
  }
  return '';
}

function findArchitectureSection(content: string, ...keywords: string[]): string | undefined {
  const lines = content.split('\n');
  for (const line of lines) {
    if (line.startsWith('#') && keywords.some(kw => line.toLowerCase().includes(kw.toLowerCase()))) {
      // Extract section reference like "architecture-v3.md#2-service-architecture"
      const sectionId = line.replace(/^#+\s*/, '').replace(/[^a-zA-Z0-9\s-]/g, '').trim()
        .toLowerCase().replace(/\s+/g, '-');
      return `architecture#${sectionId}`;
    }
  }
  return undefined;
}

function extractCodeBlock(content: string, ...keywords: string[]): string | undefined {
  const blocks = content.match(/```[\s\S]*?```/g) || [];
  for (const block of blocks) {
    if (keywords.some(kw => block.toLowerCase().includes(kw.toLowerCase()))) {
      // Return first matching block, trimmed
      const trimmed = block.length > 800 ? block.substring(0, 800) + '\n// ... (truncated)\n```' : block;
      return trimmed;
    }
  }
  return undefined;
}

function extractPatternsForDomain(content: string, keyword: string): string[] {
  const patterns: string[] = [];
  const lower = content.toLowerCase();
  const idx = lower.indexOf(keyword.toLowerCase());
  if (idx === -1) return patterns;

  // Extract patterns from nearby bullet points
  const nearbyText = content.substring(Math.max(0, idx - 500), Math.min(content.length, idx + 2000));
  const bulletLines = nearbyText.match(/^[-*]\s+.+$/gm) || [];
  for (const line of bulletLines.slice(0, 8)) {
    patterns.push(line.replace(/^[-*]\s+/, '').trim());
  }
  return patterns;
}

function extractConstraintsForDomain(content: string, keyword: string): string[] {
  const constraints: string[] = [];
  const lower = content.toLowerCase();

  // Look for latency/performance requirements
  const latencyMatch = content.match(new RegExp(`${keyword}[^.]*?<\\s*\\d+\\s*ms`, 'i'));
  if (latencyMatch) constraints.push(latencyMatch[0].trim());

  // Look for coverage/threshold requirements
  const thresholdMatch = content.match(new RegExp(`${keyword}[^.]*?>\\s*\\d+%`, 'i'));
  if (thresholdMatch) constraints.push(thresholdMatch[0].trim());

  return constraints;
}

// ---------------------------------------------------------------------------
// File Writer
// ---------------------------------------------------------------------------

/**
 * Convert a SkillBlueprint to markdown format.
 */
function blueprintToMarkdown(bp: SkillBlueprint): string {
  const lines: string[] = [];

  lines.push(`# Skill: ${bp.name}`);
  lines.push('');
  lines.push('## Metadata');
  lines.push('| Key | Value |');
  lines.push('|-----|-------|');
  lines.push(`| **Agent Types** | ${bp.agentTypes.join(', ')} |`);
  lines.push(`| **Category** | ${bp.category} |`);
  lines.push('');
  lines.push('## Description');
  lines.push(bp.description);
  lines.push('');

  if (bp.patterns.length > 0) {
    lines.push('## Patterns');
    for (const p of bp.patterns) {
      lines.push(`- ${p}`);
    }
    lines.push('');
  }

  if (bp.architectureRef) {
    lines.push('## Architecture Reference');
    lines.push(bp.architectureRef);
    lines.push('');
  }

  if (bp.codeExamples) {
    lines.push('## Code Examples');
    lines.push(bp.codeExamples);
    lines.push('');
  }

  if (bp.constraints.length > 0) {
    lines.push('## Constraints');
    for (const c of bp.constraints) {
      lines.push(`- ${c}`);
    }
    lines.push('');
  }

  if (bp.dependencies && bp.dependencies.length > 0) {
    lines.push('## Dependencies');
    for (const d of bp.dependencies) {
      lines.push(`- ${d}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Write skill blueprints as markdown files to docs/skills/.
 */
export function writeSkillFiles(
  workspacePath: string,
  blueprints: SkillBlueprint[],
  overwrite: boolean = false
): GenerationResult {
  const skillsDir = path.join(workspacePath, 'docs', 'skills');
  const result: GenerationResult = { generated: [], skipped: [], errors: [] };

  // Ensure directory exists
  try {
    fs.mkdirSync(skillsDir, { recursive: true });
  } catch (err: any) {
    result.errors.push(`Failed to create skills directory: ${err.message}`);
    return result;
  }

  for (const bp of blueprints) {
    const filePath = path.join(skillsDir, `${bp.name}.md`);

    // Skip if exists and not overwriting
    if (!overwrite && fs.existsSync(filePath)) {
      result.skipped.push(bp.name);
      continue;
    }

    try {
      const markdown = blueprintToMarkdown(bp);
      fs.writeFileSync(filePath, markdown, 'utf-8');
      result.generated.push(bp.name);
    } catch (err: any) {
      result.errors.push(`${bp.name}: ${err.message}`);
    }
  }

  return result;
}
