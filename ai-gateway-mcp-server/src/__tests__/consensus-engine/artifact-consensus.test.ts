/**
 * Unit Tests for Level 3: Artifact Consensus
 * Tests the enhanced artifact review consensus mechanism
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
const { ConsensusLevel, ConsensusOutcome } = await import('../../types/consensus.js');
import type { ArtifactConsensusRequest } from '../../types/consensus.js';

describe('Level 3: Artifact Consensus', () => {
  let consensusEngine: InstanceType<typeof ConsensusEngine>;

  // Helper to create artifact request
  const createArtifactRequest = (overrides?: Partial<ArtifactConsensusRequest>): ArtifactConsensusRequest => ({
    projectId: '123e4567-e89b-12d3-a456-426614174000',
    artifactId: 'artifact-1',
    artifactType: 'requirements',
    content: `
# Requirements Document

## Functional Requirements

### FR-001: User Authentication
Users shall be able to register, login, and logout.

**Acceptance Criteria:**
- Users can register with email and password
- Users can login with valid credentials
- Users can logout from any session

### FR-002: User Profile
Users shall be able to view and edit their profile.

**Acceptance Criteria:**
- Users can view their profile information
- Users can update their name and email
- Profile changes are saved to database

## Non-Functional Requirements

### NFR-001: Performance
- Page load time < 2 seconds
- API response time < 200ms
- Support 1000 concurrent users

### NFR-002: Security
- All passwords hashed with bcrypt
- HTTPS required for all endpoints
- JWT tokens expire after 24 hours
    `,
    version: 1,
    relatedDecisions: [],
    relatedChanges: [],
    reviewFocus: ['completeness', 'clarity', 'feasibility'],
    ...overrides
  });

  // Helper to create review response
  const createArtifactReviewResponse = (
    approved: boolean,
    scores = { completeness: 85, consistency: 80, clarity: 90, feasibility: 85 },
    issues: any[] = [],
    suggestions: any[] = []
  ) => ({
    approved,
    content: JSON.stringify({
      approved,
      scores,
      issues,
      suggestions,
      summary: approved ? 'Artifact meets requirements' : 'Artifact needs revision'
    }),
    feedback: issues.map((i: any) => ({ description: i.description, severity: i.severity })),
    challenges: [],
    tokensUsed: { prompt: 300, completion: 150, total: 450 },
    timestamp: new Date().toISOString()
  });

  beforeEach(async () => {
    jest.clearAllMocks();

    consensusEngine = new ConsensusEngine({
      artifact: {
        requireUnanimity: false,
        maxIterations: 5,
        minOverallScore: 75,
        blockOnCriticalIssues: true
      }
    });
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  describe('Basic Artifact Review', () => {
    it('should approve artifact when all reviewers agree', async () => {
      mockChatGPTReview.mockResolvedValue(createArtifactReviewResponse(true) as any);
      mockGeminiChallenge.mockResolvedValue(createArtifactReviewResponse(true) as any);

      const request = createArtifactRequest();
      const result = await consensusEngine.runArtifactConsensus(request);

      expect(result.level).toBe(ConsensusLevel.ARTIFACT);
      expect(result.outcome).toBe(ConsensusOutcome.APPROVED);
      expect(result.readyForIntegrationReview).toBe(true);
    });

    it('should include reviews from all agents', async () => {
      mockChatGPTReview.mockResolvedValue(createArtifactReviewResponse(true) as any);
      mockGeminiChallenge.mockResolvedValue(createArtifactReviewResponse(true) as any);

      const request = createArtifactRequest();
      const result = await consensusEngine.runArtifactConsensus(request);

      expect(result.reviews.claude).toBeDefined();
      expect(result.reviews.chatgpt).toBeDefined();
      expect(result.reviews.gemini).toBeDefined();
      expect(result.reviews.claude.agentId).toBe('claude');
    });

    it('should approve with majority when 2/3 approve', async () => {
      mockChatGPTReview.mockResolvedValue(createArtifactReviewResponse(true) as any);
      mockGeminiChallenge.mockResolvedValue(createArtifactReviewResponse(false) as any);

      const request = createArtifactRequest();
      const result = await consensusEngine.runArtifactConsensus(request);

      // Claude approves by default, ChatGPT approves, Gemini rejects = 2/3
      expect(result.outcome).toBe(ConsensusOutcome.APPROVED);
    });
  });

  describe('Artifact Types', () => {
    const artifactTypes: ArtifactConsensusRequest['artifactType'][] = [
      'requirements',
      'user_stories',
      'architecture',
      'api_contracts',
      'data_model',
      'epic_breakdown',
      'task_list',
      'test_plan',
      'documentation'
    ];

    artifactTypes.forEach(artifactType => {
      it(`should handle ${artifactType} artifacts`, async () => {
        mockChatGPTReview.mockResolvedValue(createArtifactReviewResponse(true) as any);
        mockGeminiChallenge.mockResolvedValue(createArtifactReviewResponse(true) as any);

        const request = createArtifactRequest({ artifactType });
        const result = await consensusEngine.runArtifactConsensus(request);

        expect(result.outcome).toBe(ConsensusOutcome.APPROVED);
      });
    });
  });

  describe('Issue Detection', () => {
    it('should detect completeness issues', async () => {
      const issue = {
        type: 'incomplete',
        severity: 'high',
        section: 'FR-002',
        description: 'Missing acceptance criteria for profile picture upload',
        suggestedResolution: 'Add acceptance criteria for image upload and validation'
      };

      mockChatGPTReview.mockResolvedValue(createArtifactReviewResponse(false, undefined, [issue]) as any);
      mockGeminiChallenge.mockResolvedValue(createArtifactReviewResponse(true) as any);

      const request = createArtifactRequest();
      const result = await consensusEngine.runArtifactConsensus(request);

      expect(result.consolidatedFeedback.majorIssues.length).toBeGreaterThan(0);
    });

    it('should detect consistency issues', async () => {
      const issue = {
        type: 'inconsistent',
        severity: 'medium',
        section: 'NFR-001',
        description: 'Performance requirements conflict with data model design',
        suggestedResolution: 'Add caching layer to meet performance targets'
      };

      mockChatGPTReview.mockResolvedValue(createArtifactReviewResponse(true, undefined, [issue]) as any);
      mockGeminiChallenge.mockResolvedValue(createArtifactReviewResponse(true) as any);

      const request = createArtifactRequest();
      const result = await consensusEngine.runArtifactConsensus(request);

      expect(result.reviews.chatgpt.issues.length).toBeGreaterThan(0);
    });

    it('should reject on critical issues', async () => {
      const criticalIssue = {
        type: 'security',
        severity: 'critical',
        section: 'NFR-002',
        description: 'No rate limiting specified - vulnerable to brute force attacks',
        suggestedResolution: 'Add rate limiting requirements for authentication endpoints'
      };

      mockChatGPTReview.mockResolvedValue(createArtifactReviewResponse(false, undefined, [criticalIssue]) as any);
      mockGeminiChallenge.mockResolvedValue(createArtifactReviewResponse(false, undefined, [criticalIssue]) as any);

      const request = createArtifactRequest();
      const result = await consensusEngine.runArtifactConsensus(request);

      expect(result.outcome).toBe(ConsensusOutcome.REJECTED);
      expect(result.consolidatedFeedback.criticalIssues.length).toBeGreaterThan(0);
    });
  });

  describe('Consolidated Feedback', () => {
    it('should consolidate feedback from all reviewers', async () => {
      const chatgptIssue = {
        type: 'unclear',
        severity: 'medium',
        section: 'FR-001',
        description: 'Unclear password requirements'
      };
      const geminiIssue = {
        type: 'incomplete',
        severity: 'high',
        section: 'FR-002',
        description: 'Missing data validation rules'
      };

      mockChatGPTReview.mockResolvedValue(createArtifactReviewResponse(false, undefined, [chatgptIssue]) as any);
      mockGeminiChallenge.mockResolvedValue(createArtifactReviewResponse(false, undefined, [geminiIssue]) as any);

      const request = createArtifactRequest();
      const result = await consensusEngine.runArtifactConsensus(request);

      // Should have issues from both reviewers
      const allIssues = [
        ...result.consolidatedFeedback.criticalIssues,
        ...result.consolidatedFeedback.majorIssues,
        ...result.consolidatedFeedback.minorIssues
      ];
      expect(allIssues.length).toBeGreaterThan(1);
    });

    it('should calculate overall score', async () => {
      mockChatGPTReview.mockResolvedValue(createArtifactReviewResponse(true, {
        completeness: 80,
        consistency: 85,
        clarity: 90,
        feasibility: 80
      }) as any);
      mockGeminiChallenge.mockResolvedValue(createArtifactReviewResponse(true) as any);

      const request = createArtifactRequest();
      const result = await consensusEngine.runArtifactConsensus(request);

      expect(result.consolidatedFeedback.overallScore).toBeDefined();
      expect(result.consolidatedFeedback.overallScore).toBeGreaterThan(0);
      expect(result.consolidatedFeedback.overallScore).toBeLessThanOrEqual(100);
    });

    it('should categorize changes by priority', async () => {
      const issues = [
        { type: 'security', severity: 'critical', description: 'Critical security gap' },
        { type: 'incomplete', severity: 'high', description: 'Missing feature' },
        { type: 'style', severity: 'low', description: 'Minor formatting issue' }
      ];

      mockChatGPTReview.mockResolvedValue(createArtifactReviewResponse(false, undefined, issues) as any);
      mockGeminiChallenge.mockResolvedValue(createArtifactReviewResponse(true) as any);

      const request = createArtifactRequest();
      const result = await consensusEngine.runArtifactConsensus(request);

      expect(result.consolidatedFeedback.requiredChanges.length).toBeGreaterThan(0);
      expect(result.consolidatedFeedback.optionalEnhancements.length).toBeGreaterThan(0);
    });
  });

  describe('Version Handling', () => {
    it('should handle artifact versioning', async () => {
      mockChatGPTReview.mockResolvedValue(createArtifactReviewResponse(true) as any);
      mockGeminiChallenge.mockResolvedValue(createArtifactReviewResponse(true) as any);

      const request = createArtifactRequest({ version: 2 });
      const result = await consensusEngine.runArtifactConsensus(request);

      expect(result.artifactId).toBe('artifact-1');
    });

    it('should consider previous feedback', async () => {
      mockChatGPTReview.mockResolvedValue(createArtifactReviewResponse(true) as any);
      mockGeminiChallenge.mockResolvedValue(createArtifactReviewResponse(true) as any);

      const request = createArtifactRequest({
        version: 2,
        previousFeedback: 'Fixed the password requirements and added validation rules'
      });

      const result = await consensusEngine.runArtifactConsensus(request);

      expect(result.outcome).toBe(ConsensusOutcome.APPROVED);
    });
  });

  describe('Related Context', () => {
    it('should consider related decisions', async () => {
      mockChatGPTReview.mockResolvedValue(createArtifactReviewResponse(true) as any);
      mockGeminiChallenge.mockResolvedValue(createArtifactReviewResponse(true) as any);

      const request = createArtifactRequest({
        relatedDecisions: ['ADR-001', 'ADR-002']
      });

      const result = await consensusEngine.runArtifactConsensus(request);

      expect(result.outcome).toBe(ConsensusOutcome.APPROVED);
    });

    it('should consider related changes', async () => {
      mockChatGPTReview.mockResolvedValue(createArtifactReviewResponse(true) as any);
      mockGeminiChallenge.mockResolvedValue(createArtifactReviewResponse(true) as any);

      const request = createArtifactRequest({
        relatedChanges: ['changeset-1', 'changeset-2']
      });

      const result = await consensusEngine.runArtifactConsensus(request);

      expect(result.outcome).toBe(ConsensusOutcome.APPROVED);
    });
  });

  describe('Review Focus', () => {
    it('should respect review focus areas', async () => {
      mockChatGPTReview.mockResolvedValue(createArtifactReviewResponse(true) as any);
      mockGeminiChallenge.mockResolvedValue(createArtifactReviewResponse(true) as any);

      const request = createArtifactRequest({
        reviewFocus: ['security', 'performance', 'scalability']
      });

      const result = await consensusEngine.runArtifactConsensus(request);

      expect(result.outcome).toBe(ConsensusOutcome.APPROVED);
    });
  });

  describe('Unanimity Requirement', () => {
    it('should require unanimity when configured', async () => {
      consensusEngine = new ConsensusEngine({
        artifact: {
          requireUnanimity: true,
          maxIterations: 5,
          minOverallScore: 75,
          blockOnCriticalIssues: true
        }
      });

      mockChatGPTReview.mockResolvedValue(createArtifactReviewResponse(true) as any);
      mockGeminiChallenge.mockResolvedValue(createArtifactReviewResponse(false) as any);

      const request = createArtifactRequest();
      const result = await consensusEngine.runArtifactConsensus(request);

      // With unanimity required, 2/3 is not enough
      expect(result.outcome).toBe(ConsensusOutcome.NEEDS_REVISION);
    });
  });

  describe('Session Management', () => {
    it('should create session for artifact consensus', async () => {
      mockChatGPTReview.mockResolvedValue(createArtifactReviewResponse(true) as any);
      mockGeminiChallenge.mockResolvedValue(createArtifactReviewResponse(true) as any);

      const request = createArtifactRequest();
      await consensusEngine.runArtifactConsensus(request);

      const sessions = consensusEngine.getAllSessions(request.projectId);
      expect(sessions.length).toBeGreaterThan(0);
      expect(sessions[0].level).toBe(ConsensusLevel.ARTIFACT);
    });
  });

  describe('Error Handling', () => {
    it('should handle review service errors', async () => {
      mockChatGPTReview.mockRejectedValue(new Error('Review service unavailable'));
      mockGeminiChallenge.mockResolvedValue(createArtifactReviewResponse(true) as any);

      const request = createArtifactRequest();

      await expect(consensusEngine.runArtifactConsensus(request))
        .rejects.toThrow('Review service unavailable');
    });

    it('should handle malformed review responses', async () => {
      mockChatGPTReview.mockResolvedValue({
        approved: true,
        content: 'Not valid JSON',
        feedback: [],
        challenges: []
      } as any);
      mockGeminiChallenge.mockResolvedValue(createArtifactReviewResponse(true) as any);

      const request = createArtifactRequest();
      const result = await consensusEngine.runArtifactConsensus(request);

      // Should still process with fallback
      expect(result).toBeDefined();
    });
  });
});
