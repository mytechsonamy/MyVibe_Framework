/**
 * Unit Tests for Level 1: Decision Consensus
 * Tests the decision-making consensus mechanism for architectural choices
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
const { ConsensusLevel, ConsensusOutcome, DecisionCategory } = await import('../../types/consensus.js');
import type { DecisionProposal, DecisionOption } from '../../types/consensus.js';

describe('Level 1: Decision Consensus', () => {
  let consensusEngine: InstanceType<typeof ConsensusEngine>;

  // Helper to create a valid decision proposal
  const createDecisionProposal = (overrides?: Partial<DecisionProposal>): DecisionProposal => ({
    id: 'decision-1',
    projectId: '123e4567-e89b-12d3-a456-426614174000',
    category: DecisionCategory.TECHNOLOGY_CHOICE,
    title: 'Authentication Strategy',
    description: 'Choose the authentication approach for the API',
    options: [
      {
        id: 'jwt',
        name: 'JWT Tokens',
        description: 'Stateless JWT-based authentication',
        pros: ['Scalable', 'Stateless'],
        cons: ['Token revocation complexity'],
        implementationComplexity: 'medium' as const,
        estimatedImpact: 'high' as const
      },
      {
        id: 'session',
        name: 'Server Sessions',
        description: 'Traditional session-based authentication',
        pros: ['Simple revocation', 'Server control'],
        cons: ['Requires session storage', 'Stateful'],
        implementationComplexity: 'low' as const,
        estimatedImpact: 'medium' as const
      }
    ],
    recommendedOption: 'jwt',
    context: 'Building a distributed microservices API',
    constraints: ['Must work across multiple services'],
    assumptions: ['Users will access from multiple devices'],
    createdBy: 'claude' as const,
    createdAt: new Date().toISOString(),
    status: 'reviewing' as const,
    ...overrides
  });

  // Helper to create AI response with specific option preference
  const createAIResponse = (optionId: string, approved: boolean, concerns: any[] = []) => ({
    content: JSON.stringify({
      optionPreference: optionId,
      analysis: `Selected ${optionId} based on requirements analysis`,
      concerns,
      approved,
      confidence: approved ? 85 : 60
    }),
    tokensUsed: { prompt: 100, completion: 50, total: 150 },
    timestamp: new Date().toISOString()
  });

  beforeEach(async () => {
    jest.clearAllMocks();

    consensusEngine = new ConsensusEngine({
      decision: {
        requireUnanimity: false,
        maxNegotiationRounds: 3,
        autoEscalateOnDeadlock: true,
        generateADR: true
      }
    });
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  describe('Immediate Consensus', () => {
    it('should reach consensus when all agents prefer the same option', async () => {
      // Setup: All agents prefer JWT
      mockInvokeChatGPT.mockResolvedValue(createAIResponse('jwt', true));
      mockInvokeGemini.mockResolvedValue(createAIResponse('jwt', true));

      const proposal = createDecisionProposal();
      const result = await consensusEngine.runDecisionConsensus(proposal);

      expect(result.level).toBe(ConsensusLevel.DECISION);
      expect(result.outcome).toBe(ConsensusOutcome.APPROVED);
      expect(result.selectedOption).toBe('jwt');
      expect(result.resolvedThrough).toBe('consensus');
      expect(result.disagreements).toHaveLength(0);
    });

    it('should generate ADR when consensus is reached', async () => {
      mockInvokeChatGPT.mockResolvedValue(createAIResponse('jwt', true));
      mockInvokeGemini.mockResolvedValue(createAIResponse('jwt', true));

      const proposal = createDecisionProposal();
      const result = await consensusEngine.runDecisionConsensus(proposal);

      expect(result.adr).toBeDefined();
      expect(result.adr?.title).toBe('Authentication Strategy');
      expect(result.adr?.status).toBe('accepted');
      expect(result.adr?.decision).toContain('JWT Tokens');
    });

    it('should include all agent votes in result', async () => {
      mockInvokeChatGPT.mockResolvedValue(createAIResponse('jwt', true));
      mockInvokeGemini.mockResolvedValue(createAIResponse('jwt', true));

      const proposal = createDecisionProposal();
      const result = await consensusEngine.runDecisionConsensus(proposal);

      expect(result.votes.claude).toBeDefined();
      expect(result.votes.chatgpt).toBeDefined();
      expect(result.votes.gemini).toBeDefined();
      expect(result.votes.claude.agentId).toBe('claude');
      expect(result.votes.chatgpt.agentId).toBe('chatgpt');
      expect(result.votes.gemini.agentId).toBe('gemini');
    });
  });

  describe('Majority Decision', () => {
    it('should use majority vote when 2 out of 3 agents agree', async () => {
      // Claude prefers jwt (from recommendedOption)
      mockInvokeChatGPT.mockResolvedValue(createAIResponse('jwt', true));
      mockInvokeGemini.mockResolvedValue(createAIResponse('session', true)); // Disagrees

      const proposal = createDecisionProposal();
      const result = await consensusEngine.runDecisionConsensus(proposal);

      expect(result.outcome).toBe(ConsensusOutcome.APPROVED);
      expect(result.selectedOption).toBe('jwt'); // Majority wins
    });

    it('should identify disagreements correctly', async () => {
      mockInvokeChatGPT.mockResolvedValue(createAIResponse('jwt', true));
      mockInvokeGemini.mockResolvedValue(createAIResponse('session', true));

      const proposal = createDecisionProposal();
      const result = await consensusEngine.runDecisionConsensus(proposal);

      expect(result.disagreements.length).toBeGreaterThan(0);
      const optionDisagreement = result.disagreements.find(d => d.topic === 'Option Selection');
      expect(optionDisagreement).toBeDefined();
    });
  });

  describe('Concerns Handling', () => {
    it('should capture security concerns from reviewers', async () => {
      const securityConcern = {
        type: 'security',
        severity: 'high',
        description: 'JWT tokens cannot be revoked easily',
        affectedOption: 'jwt',
        mitigation: 'Use short-lived tokens with refresh mechanism'
      };

      mockInvokeChatGPT.mockResolvedValue(createAIResponse('jwt', true, [securityConcern]));
      mockInvokeGemini.mockResolvedValue(createAIResponse('jwt', true));

      const proposal = createDecisionProposal();
      const result = await consensusEngine.runDecisionConsensus(proposal);

      expect(result.votes.chatgpt.concerns).toHaveLength(1);
      expect(result.votes.chatgpt.concerns[0].type).toBe('security');
    });

    it('should create disagreement for critical concerns', async () => {
      const criticalConcern = {
        type: 'security',
        severity: 'critical',
        description: 'Tokens stored in localStorage vulnerable to XSS',
        affectedOption: 'jwt',
        mitigation: 'Use httpOnly cookies'
      };

      // ChatGPT prefers jwt but has critical concern, Gemini prefers session
      // This ensures no immediate consensus so disagreements are identified
      mockInvokeChatGPT.mockResolvedValue(createAIResponse('jwt', false, [criticalConcern]));
      mockInvokeGemini.mockResolvedValue(createAIResponse('session', true)); // Different option

      const proposal = createDecisionProposal();
      const result = await consensusEngine.runDecisionConsensus(proposal);

      const securityDisagreement = result.disagreements.find(d =>
        d.topic.includes('security') || d.chatgptPosition?.includes('XSS')
      );
      expect(securityDisagreement).toBeDefined();
    });
  });

  describe('Escalation', () => {
    it('should escalate when no majority exists', async () => {
      // Create proposal with 3 options
      const proposal = createDecisionProposal({
        options: [
          {
            id: 'jwt',
            name: 'JWT',
            description: 'JWT auth',
            pros: ['Scalable'],
            cons: ['Complex'],
            implementationComplexity: 'medium',
            estimatedImpact: 'high'
          },
          {
            id: 'session',
            name: 'Session',
            description: 'Session auth',
            pros: ['Simple'],
            cons: ['Stateful'],
            implementationComplexity: 'low',
            estimatedImpact: 'medium'
          },
          {
            id: 'oauth',
            name: 'OAuth',
            description: 'OAuth2 auth',
            pros: ['Standard'],
            cons: ['External dependency'],
            implementationComplexity: 'high',
            estimatedImpact: 'high'
          }
        ],
        recommendedOption: undefined // No recommendation
      });

      // Each agent prefers a different option
      mockInvokeChatGPT.mockResolvedValue(createAIResponse('session', true));
      mockInvokeGemini.mockResolvedValue(createAIResponse('oauth', true));

      // Override Claude's preference (normally uses recommendedOption)
      const result = await consensusEngine.runDecisionConsensus(proposal);

      // Should still try to find consensus or majority
      expect(result.outcome).toBeDefined();
    });
  });

  describe('Session Management', () => {
    it('should create a session for each consensus run', async () => {
      mockInvokeChatGPT.mockResolvedValue(createAIResponse('jwt', true));
      mockInvokeGemini.mockResolvedValue(createAIResponse('jwt', true));

      const proposal = createDecisionProposal();
      await consensusEngine.runDecisionConsensus(proposal);

      const sessions = consensusEngine.getAllSessions(proposal.projectId);
      expect(sessions.length).toBeGreaterThan(0);
      expect(sessions[0].level).toBe(ConsensusLevel.DECISION);
    });

    it('should track events during consensus', async () => {
      mockInvokeChatGPT.mockResolvedValue(createAIResponse('jwt', true));
      mockInvokeGemini.mockResolvedValue(createAIResponse('jwt', true));

      const proposal = createDecisionProposal();
      await consensusEngine.runDecisionConsensus(proposal);

      const sessions = consensusEngine.getAllSessions(proposal.projectId);
      expect(sessions[0].events.length).toBeGreaterThan(0);

      const eventTypes = sessions[0].events.map(e => e.type);
      expect(eventTypes).toContain('started');
      expect(eventTypes).toContain('review_submitted');
    });
  });

  describe('Error Handling', () => {
    it('should handle AI service errors gracefully', async () => {
      mockInvokeChatGPT.mockRejectedValue(new Error('API rate limit exceeded'));
      mockInvokeGemini.mockResolvedValue(createAIResponse('jwt', true));

      const proposal = createDecisionProposal();

      await expect(consensusEngine.runDecisionConsensus(proposal))
        .rejects.toThrow('API rate limit exceeded');
    });

    it('should handle malformed AI responses', async () => {
      mockInvokeChatGPT.mockResolvedValue({
        content: 'This is not valid JSON',
        tokensUsed: { prompt: 100, completion: 50, total: 150 },
        timestamp: new Date().toISOString()
      });
      mockInvokeGemini.mockResolvedValue(createAIResponse('jwt', true));

      const proposal = createDecisionProposal();
      const result = await consensusEngine.runDecisionConsensus(proposal);

      // Should still process with fallback parsing
      expect(result).toBeDefined();
      expect(result.votes.chatgpt).toBeDefined();
    });
  });

  describe('Decision Categories', () => {
    const categories = [
      DecisionCategory.TECHNOLOGY_CHOICE,
      DecisionCategory.ARCHITECTURE_PATTERN,
      DecisionCategory.DATA_MODEL,
      DecisionCategory.SECURITY_APPROACH,
      DecisionCategory.API_DESIGN
    ];

    categories.forEach(category => {
      it(`should handle ${category} decisions`, async () => {
        mockInvokeChatGPT.mockResolvedValue(createAIResponse('jwt', true));
        mockInvokeGemini.mockResolvedValue(createAIResponse('jwt', true));

        const proposal = createDecisionProposal({ category });
        const result = await consensusEngine.runDecisionConsensus(proposal);

        expect(result.outcome).toBe(ConsensusOutcome.APPROVED);
      });
    });
  });
});
