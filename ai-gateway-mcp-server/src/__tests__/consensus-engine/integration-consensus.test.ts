/**
 * Unit Tests for Level 4: Integration Consensus
 * Tests the cross-component integration validation consensus mechanism
 */

import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';

// Set up mocks BEFORE any imports that use them
const mockInvokeChatGPT = jest.fn();
const mockChatGPTReview = jest.fn();
const mockInvokeGemini = jest.fn();
const mockGeminiChallenge = jest.fn();

jest.unstable_mockModule('../../services/openai-client', () => ({
  invokeChatGPT: mockInvokeChatGPT,
  chatGPTReview: mockChatGPTReview,
  getOpenAIClient: jest.fn()
}));

jest.unstable_mockModule('../../services/google-client', () => ({
  invokeGemini: mockInvokeGemini,
  geminiChallenge: mockGeminiChallenge,
  getGoogleClient: jest.fn()
}));

// Dynamic imports after mocks are set up
const { ConsensusEngine } = await import('../../services/consensus-engine.js');
const { ConsensusLevel, ConsensusOutcome, IntegrationScope } = await import('../../types/consensus.js');
import type { IntegrationReviewRequest } from '../../types/consensus.js';

describe('Level 4: Integration Consensus', () => {
  let consensusEngine: InstanceType<typeof ConsensusEngine>;

  // Helper to create integration component
  const createComponent = (overrides?: any) => ({
    id: 'backend-api',
    name: 'User API',
    type: 'backend' as const,
    provides: ['/api/users', '/api/auth'],
    requires: ['database', 'cache'],
    entryPoints: ['src/api/index.ts'],
    ...overrides
  });

  // Helper to create integration contract
  const createContract = (overrides?: any) => ({
    id: 'user-api-contract',
    name: 'User API Contract',
    type: 'api' as const,
    provider: 'backend-api',
    consumer: 'frontend-app',
    definition: `
openapi: 3.0.0
info:
  title: User API
  version: 1.0.0
paths:
  /api/users:
    get:
      summary: List users
      responses:
        200:
          description: Success
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/User'
    post:
      summary: Create user
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/CreateUser'
      responses:
        201:
          description: Created
components:
  schemas:
    User:
      type: object
      properties:
        id: { type: string }
        email: { type: string }
        name: { type: string }
    CreateUser:
      type: object
      required: [email, password]
      properties:
        email: { type: string }
        password: { type: string }
        name: { type: string }
    `,
    ...overrides
  });

  // Helper to create integration review request
  const createIntegrationRequest = (overrides?: Partial<IntegrationReviewRequest>): IntegrationReviewRequest => ({
    projectId: '123e4567-e89b-12d3-a456-426614174000',
    scope: IntegrationScope.API_CONTRACT,
    components: [
      createComponent({ id: 'backend-api', name: 'Backend API', type: 'backend' }),
      createComponent({
        id: 'frontend-app',
        name: 'Frontend App',
        type: 'frontend',
        provides: ['UserDashboard', 'ProfilePage'],
        requires: ['/api/users', '/api/auth']
      })
    ],
    contracts: [createContract()],
    relatedArtifacts: [],
    ...overrides
  });

  // Helper to create integration review response
  const createIntegrationResponse = (
    compatible: boolean,
    contractValid: boolean,
    crossCuttingIssues: any[] = []
  ) => ({
    content: JSON.stringify({
      componentResults: [
        { componentId: 'backend-api', compatible, issues: [] },
        { componentId: 'frontend-app', compatible, issues: [] }
      ],
      contractResults: [
        {
          contractId: 'user-api-contract',
          valid: contractValid,
          mismatches: contractValid ? [] : [
            { field: 'response.status', expected: '200', actual: '201', breaking: true }
          ]
        }
      ],
      crossCuttingIssues
    }),
    tokensUsed: { prompt: 400, completion: 200, total: 600 },
    timestamp: new Date().toISOString()
  });

  beforeEach(async () => {
    jest.clearAllMocks();

    consensusEngine = new ConsensusEngine({
      integration: {
        requireContractValidation: true,
        requireSecurityAnalysis: true,
        blockOnBreakingChanges: true
      }
    });
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  describe('Basic Integration Review', () => {
    it('should approve when components are compatible and contracts valid', async () => {
      mockInvokeChatGPT.mockResolvedValue(createIntegrationResponse(true, true));
      mockInvokeGemini.mockResolvedValue(createIntegrationResponse(true, true));

      const request = createIntegrationRequest();
      const result = await consensusEngine.runIntegrationConsensus(request);

      expect(result.level).toBe(ConsensusLevel.INTEGRATION);
      expect(result.outcome).toBe(ConsensusOutcome.APPROVED);
      expect(result.scope).toBe(IntegrationScope.API_CONTRACT);
    });

    it('should include component results', async () => {
      mockInvokeChatGPT.mockResolvedValue(createIntegrationResponse(true, true));
      mockInvokeGemini.mockResolvedValue(createIntegrationResponse(true, true));

      const request = createIntegrationRequest();
      const result = await consensusEngine.runIntegrationConsensus(request);

      expect(result.componentResults).toBeDefined();
      expect(result.componentResults.length).toBeGreaterThan(0);
    });

    it('should include contract results', async () => {
      mockInvokeChatGPT.mockResolvedValue(createIntegrationResponse(true, true));
      mockInvokeGemini.mockResolvedValue(createIntegrationResponse(true, true));

      const request = createIntegrationRequest();
      const result = await consensusEngine.runIntegrationConsensus(request);

      expect(result.contractResults).toBeDefined();
      expect(result.contractResults.length).toBeGreaterThan(0);
    });
  });

  describe('Integration Scopes', () => {
    const scopes: (typeof IntegrationScope)[keyof typeof IntegrationScope][] = [
      IntegrationScope.API_CONTRACT,
      IntegrationScope.DATA_FLOW,
      IntegrationScope.SECURITY_BOUNDARY,
      IntegrationScope.EVENT_FLOW,
      IntegrationScope.DEPENDENCY_CHAIN
    ];

    scopes.forEach(scope => {
      it(`should handle ${scope} integration scope`, async () => {
        mockInvokeChatGPT.mockResolvedValue(createIntegrationResponse(true, true));
        mockInvokeGemini.mockResolvedValue(createIntegrationResponse(true, true));

        const request = createIntegrationRequest({ scope });
        const result = await consensusEngine.runIntegrationConsensus(request);

        expect(result.outcome).toBe(ConsensusOutcome.APPROVED);
        expect(result.scope).toBe(scope);
      });
    });
  });

  describe('Component Compatibility', () => {
    it('should detect incompatible components', async () => {
      const incompatibleResponse = {
        content: JSON.stringify({
          componentResults: [
            {
              componentId: 'backend-api',
              compatible: false,
              issues: ['Missing required endpoint: /api/refresh-token']
            },
            { componentId: 'frontend-app', compatible: true, issues: [] }
          ],
          contractResults: [{ contractId: 'user-api-contract', valid: true, mismatches: [] }],
          crossCuttingIssues: []
        }),
        tokensUsed: { prompt: 400, completion: 200, total: 600 }
      };

      mockInvokeChatGPT.mockResolvedValue(incompatibleResponse);
      mockInvokeGemini.mockResolvedValue(incompatibleResponse);

      const request = createIntegrationRequest();
      const result = await consensusEngine.runIntegrationConsensus(request);

      const backendResult = result.componentResults.find(c => c.componentId === 'backend-api');
      expect(backendResult?.compatible).toBe(false);
    });

    it('should merge component results from both reviewers', async () => {
      const chatgptResponse = {
        content: JSON.stringify({
          componentResults: [
            { componentId: 'backend-api', compatible: true, issues: [] },
            { componentId: 'frontend-app', compatible: false, issues: ['Type mismatch'] }
          ],
          contractResults: [],
          crossCuttingIssues: []
        })
      };

      const geminiResponse = {
        content: JSON.stringify({
          componentResults: [
            { componentId: 'backend-api', compatible: false, issues: ['Missing validation'] },
            { componentId: 'frontend-app', compatible: true, issues: [] }
          ],
          contractResults: [],
          crossCuttingIssues: []
        })
      };

      mockInvokeChatGPT.mockResolvedValue(chatgptResponse);
      mockInvokeGemini.mockResolvedValue(geminiResponse);

      const request = createIntegrationRequest();
      const result = await consensusEngine.runIntegrationConsensus(request);

      // Merged results should be conservative (AND logic)
      const backendResult = result.componentResults.find(c => c.componentId === 'backend-api');
      const frontendResult = result.componentResults.find(c => c.componentId === 'frontend-app');

      // One says false, so merged should be false
      expect(backendResult?.compatible).toBe(false);
      expect(frontendResult?.compatible).toBe(false);
    });
  });

  describe('Contract Validation', () => {
    it('should detect contract mismatches', async () => {
      const mismatchResponse = {
        content: JSON.stringify({
          componentResults: [],
          contractResults: [
            {
              contractId: 'user-api-contract',
              valid: false,
              mismatches: [
                { field: 'User.id', expected: 'number', actual: 'string', breaking: true },
                { field: 'CreateUser.email', expected: 'required', actual: 'optional', breaking: false }
              ]
            }
          ],
          crossCuttingIssues: []
        })
      };

      mockInvokeChatGPT.mockResolvedValue(mismatchResponse);
      mockInvokeGemini.mockResolvedValue(mismatchResponse);

      const request = createIntegrationRequest();
      const result = await consensusEngine.runIntegrationConsensus(request);

      const contractResult = result.contractResults.find(c => c.contractId === 'user-api-contract');
      expect(contractResult?.valid).toBe(false);
      expect(contractResult?.mismatches.length).toBeGreaterThan(0);
    });

    it('should reject on breaking contract changes', async () => {
      const breakingResponse = {
        content: JSON.stringify({
          componentResults: [],
          contractResults: [
            {
              contractId: 'user-api-contract',
              valid: false,
              mismatches: [
                { field: 'response.body', expected: 'User[]', actual: 'UserResponse', breaking: true }
              ]
            }
          ],
          crossCuttingIssues: []
        })
      };

      mockInvokeChatGPT.mockResolvedValue(breakingResponse);
      mockInvokeGemini.mockResolvedValue(breakingResponse);

      const request = createIntegrationRequest();
      const result = await consensusEngine.runIntegrationConsensus(request);

      expect(result.outcome).toBe(ConsensusOutcome.REJECTED);
    });
  });

  describe('Cross-Cutting Issues', () => {
    it('should detect security boundary issues', async () => {
      const securityIssue = {
        type: 'security',
        severity: 'critical',
        description: 'Authentication token not validated across service boundary',
        affectedComponents: ['backend-api', 'frontend-app'],
        recommendation: 'Implement token validation middleware'
      };

      mockInvokeChatGPT.mockResolvedValue(createIntegrationResponse(true, true, [securityIssue]));
      mockInvokeGemini.mockResolvedValue(createIntegrationResponse(true, true));

      const request = createIntegrationRequest({ scope: IntegrationScope.SECURITY_BOUNDARY });
      const result = await consensusEngine.runIntegrationConsensus(request);

      expect(result.outcome).toBe(ConsensusOutcome.REJECTED);
      expect(result.crossCuttingIssues.length).toBeGreaterThan(0);
      expect(result.crossCuttingIssues[0].type).toBe('security');
    });

    it('should detect performance issues across components', async () => {
      const perfIssue = {
        type: 'performance',
        severity: 'high',
        description: 'N+1 query pattern between service and database',
        affectedComponents: ['backend-api', 'database'],
        recommendation: 'Use batch queries or data loader pattern'
      };

      mockInvokeChatGPT.mockResolvedValue(createIntegrationResponse(true, true, [perfIssue]));
      mockInvokeGemini.mockResolvedValue(createIntegrationResponse(true, true));

      const request = createIntegrationRequest({ scope: IntegrationScope.DATA_FLOW });
      const result = await consensusEngine.runIntegrationConsensus(request);

      expect(result.outcome).toBe(ConsensusOutcome.NEEDS_REVISION);
      expect(result.crossCuttingIssues.some(i => i.type === 'performance')).toBe(true);
    });

    it('should detect consistency issues', async () => {
      const consistencyIssue = {
        type: 'consistency',
        severity: 'medium',
        description: 'Error response format differs between API endpoints',
        affectedComponents: ['backend-api'],
        recommendation: 'Standardize error response format'
      };

      mockInvokeChatGPT.mockResolvedValue(createIntegrationResponse(true, true, [consistencyIssue]));
      mockInvokeGemini.mockResolvedValue(createIntegrationResponse(true, true, [consistencyIssue]));

      const request = createIntegrationRequest();
      const result = await consensusEngine.runIntegrationConsensus(request);

      expect(result.crossCuttingIssues.length).toBeGreaterThan(0);
    });

    it('should detect error handling issues', async () => {
      const errorHandlingIssue = {
        type: 'error_handling',
        severity: 'high',
        description: 'Unhandled error propagation from backend to frontend',
        affectedComponents: ['backend-api', 'frontend-app'],
        recommendation: 'Implement proper error boundaries and fallbacks'
      };

      mockInvokeChatGPT.mockResolvedValue(createIntegrationResponse(true, true, [errorHandlingIssue]));
      mockInvokeGemini.mockResolvedValue(createIntegrationResponse(true, true));

      const request = createIntegrationRequest();
      const result = await consensusEngine.runIntegrationConsensus(request);

      expect(result.crossCuttingIssues.some(i => i.type === 'error_handling')).toBe(true);
    });
  });

  describe('Recommendations', () => {
    it('should generate recommendations from issues', async () => {
      const issues = [
        {
          type: 'security',
          severity: 'high',
          description: 'Missing CORS configuration',
          affectedComponents: ['backend-api'],
          recommendation: 'Configure CORS with allowed origins'
        },
        {
          type: 'performance',
          severity: 'medium',
          description: 'No response caching',
          affectedComponents: ['backend-api', 'frontend-app'],
          recommendation: 'Implement cache headers and client-side caching'
        }
      ];

      mockInvokeChatGPT.mockResolvedValue(createIntegrationResponse(true, true, issues));
      mockInvokeGemini.mockResolvedValue(createIntegrationResponse(true, true));

      const request = createIntegrationRequest();
      const result = await consensusEngine.runIntegrationConsensus(request);

      expect(result.recommendations).toBeDefined();
      expect(result.recommendations.length).toBeGreaterThan(0);
      expect(result.recommendations[0].suggestedAction).toBeDefined();
    });

    it('should prioritize recommendations by severity', async () => {
      const issues = [
        { type: 'security', severity: 'critical', description: 'Critical issue', affectedComponents: [], recommendation: 'Fix now' },
        { type: 'performance', severity: 'low', description: 'Minor issue', affectedComponents: [], recommendation: 'Optional' }
      ];

      mockInvokeChatGPT.mockResolvedValue(createIntegrationResponse(true, true, issues));
      mockInvokeGemini.mockResolvedValue(createIntegrationResponse(true, true));

      const request = createIntegrationRequest();
      const result = await consensusEngine.runIntegrationConsensus(request);

      expect(result.recommendations[0].priority).toBe('critical');
    });
  });

  describe('Multiple Components', () => {
    it('should handle complex multi-component integrations', async () => {
      mockInvokeChatGPT.mockResolvedValue(createIntegrationResponse(true, true));
      mockInvokeGemini.mockResolvedValue(createIntegrationResponse(true, true));

      const request = createIntegrationRequest({
        components: [
          createComponent({ id: 'frontend', name: 'Frontend', type: 'frontend' }),
          createComponent({ id: 'api-gateway', name: 'API Gateway', type: 'api' }),
          createComponent({ id: 'user-service', name: 'User Service', type: 'service' }),
          createComponent({ id: 'auth-service', name: 'Auth Service', type: 'service' }),
          createComponent({ id: 'database', name: 'PostgreSQL', type: 'database' })
        ],
        contracts: [
          createContract({ id: 'frontend-gateway', provider: 'api-gateway', consumer: 'frontend' }),
          createContract({ id: 'gateway-user', provider: 'user-service', consumer: 'api-gateway' }),
          createContract({ id: 'gateway-auth', provider: 'auth-service', consumer: 'api-gateway' })
        ]
      });

      const result = await consensusEngine.runIntegrationConsensus(request);

      expect(result.outcome).toBe(ConsensusOutcome.APPROVED);
    });
  });

  describe('Event Flow Integration', () => {
    it('should validate event producers and consumers', async () => {
      mockInvokeChatGPT.mockResolvedValue(createIntegrationResponse(true, true));
      mockInvokeGemini.mockResolvedValue(createIntegrationResponse(true, true));

      const request = createIntegrationRequest({
        scope: IntegrationScope.EVENT_FLOW,
        components: [
          createComponent({
            id: 'order-service',
            name: 'Order Service',
            type: 'service',
            provides: ['OrderCreated', 'OrderUpdated']
          }),
          createComponent({
            id: 'notification-service',
            name: 'Notification Service',
            type: 'service',
            requires: ['OrderCreated']
          })
        ],
        contracts: [
          createContract({
            id: 'order-events',
            type: 'event',
            provider: 'order-service',
            consumer: 'notification-service',
            definition: '{ "type": "OrderCreated", "payload": { "orderId": "string" } }'
          })
        ]
      });

      const result = await consensusEngine.runIntegrationConsensus(request);

      expect(result.scope).toBe(IntegrationScope.EVENT_FLOW);
    });
  });

  describe('Session Management', () => {
    it('should create session for integration consensus', async () => {
      mockInvokeChatGPT.mockResolvedValue(createIntegrationResponse(true, true));
      mockInvokeGemini.mockResolvedValue(createIntegrationResponse(true, true));

      const request = createIntegrationRequest();
      await consensusEngine.runIntegrationConsensus(request);

      const sessions = consensusEngine.getAllSessions(request.projectId);
      expect(sessions.length).toBeGreaterThan(0);
      expect(sessions[0].level).toBe(ConsensusLevel.INTEGRATION);
    });
  });

  describe('Error Handling', () => {
    it('should handle AI service failures', async () => {
      mockInvokeChatGPT.mockRejectedValue(new Error('Integration review failed'));
      mockInvokeGemini.mockResolvedValue(createIntegrationResponse(true, true));

      const request = createIntegrationRequest();

      await expect(consensusEngine.runIntegrationConsensus(request))
        .rejects.toThrow('Integration review failed');
    });

    it('should handle malformed responses', async () => {
      mockInvokeChatGPT.mockResolvedValue({
        content: 'Not valid JSON',
        tokensUsed: { prompt: 100, completion: 50, total: 150 }
      });
      mockInvokeGemini.mockResolvedValue(createIntegrationResponse(true, true));

      const request = createIntegrationRequest();
      const result = await consensusEngine.runIntegrationConsensus(request);

      // Should still process with fallback
      expect(result).toBeDefined();
    });
  });
});
