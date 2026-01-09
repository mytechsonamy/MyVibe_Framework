/**
 * Unit Tests for Level 2: Change Consensus
 * Tests the code review consensus mechanism for file changes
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
const { ConsensusLevel, ConsensusOutcome, ChangeType } = await import('../../types/consensus.js');
import type { ChangeSet, FileChange } from '../../types/consensus.js';

describe('Level 2: Change Consensus', () => {
  let consensusEngine: InstanceType<typeof ConsensusEngine>;

  // Helper to create a file change
  const createFileChange = (overrides?: Partial<FileChange>): FileChange => ({
    id: 'file-1',
    path: 'src/services/auth.ts',
    changeType: ChangeType.MODIFIED,
    oldContent: 'const auth = () => {};',
    newContent: 'const auth = (user: User) => { return user.isValid; };',
    diff: `
-const auth = () => {};
+const auth = (user: User) => { return user.isValid; };
    `,
    linesAdded: 1,
    linesRemoved: 1,
    reviews: [],
    consensusStatus: undefined,
    ...overrides
  });

  // Helper to create a change set
  const createChangeSet = (overrides?: Partial<ChangeSet>): ChangeSet => ({
    id: 'changeset-1',
    projectId: '123e4567-e89b-12d3-a456-426614174000',
    taskId: 'task-1',
    title: 'Add user authentication',
    description: 'Implement user validation in auth service',
    files: [createFileChange()],
    impactedModules: ['auth', 'user'],
    impactedTests: ['auth.test.ts'],
    riskLevel: 'medium' as const,
    status: 'reviewing' as const,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides
  });

  // Helper to create code review response
  const createCodeReviewResponse = (
    approved: boolean,
    scores = { codeQuality: 85, security: 90, maintainability: 80 },
    concerns: any[] = [],
    suggestions: any[] = []
  ) => ({
    content: JSON.stringify({
      approved,
      codeQualityScore: scores.codeQuality,
      securityScore: scores.security,
      maintainabilityScore: scores.maintainability,
      concerns,
      suggestions,
      summary: approved ? 'Code looks good' : 'Code needs improvements'
    }),
    tokensUsed: { prompt: 200, completion: 100, total: 300 },
    timestamp: new Date().toISOString()
  });

  beforeEach(async () => {
    jest.clearAllMocks();

    consensusEngine = new ConsensusEngine({
      change: {
        requireAllFilesApproved: true,
        blockOnCriticalIssues: true,
        autoFixEnabled: true,
        minCodeQualityScore: 70
      }
    });
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  describe('Single File Changes', () => {
    it('should approve changes when both reviewers agree', async () => {
      mockInvokeChatGPT.mockResolvedValue(createCodeReviewResponse(true));
      mockInvokeGemini.mockResolvedValue(createCodeReviewResponse(true));

      const changeSet = createChangeSet();
      const result = await consensusEngine.runChangeConsensus(changeSet);

      expect(result.level).toBe(ConsensusLevel.CHANGE);
      expect(result.outcome).toBe(ConsensusOutcome.APPROVED);
      expect(result.fileResults).toHaveLength(1);
      expect(result.fileResults[0].outcome).toBe(ConsensusOutcome.APPROVED);
    });

    it('should include aggregate scores', async () => {
      mockInvokeChatGPT.mockResolvedValue(createCodeReviewResponse(true));
      mockInvokeGemini.mockResolvedValue(createCodeReviewResponse(true));

      const changeSet = createChangeSet();
      const result = await consensusEngine.runChangeConsensus(changeSet);

      expect(result.aggregateScores).toBeDefined();
      expect(result.aggregateScores.codeQuality).toBeDefined();
      expect(result.aggregateScores.security).toBeDefined();
      expect(result.aggregateScores.maintainability).toBeDefined();
    });
  });

  describe('Multiple File Changes', () => {
    it('should review all files in a changeset', async () => {
      mockInvokeChatGPT.mockResolvedValue(createCodeReviewResponse(true));
      mockInvokeGemini.mockResolvedValue(createCodeReviewResponse(true));

      const changeSet = createChangeSet({
        files: [
          createFileChange({ id: 'file-1', path: 'src/auth.ts' }),
          createFileChange({ id: 'file-2', path: 'src/user.ts' }),
          createFileChange({ id: 'file-3', path: 'src/index.ts' })
        ]
      });

      const result = await consensusEngine.runChangeConsensus(changeSet);

      expect(result.fileResults).toHaveLength(3);
      expect(result.fileResults.every(f => f.outcome === ConsensusOutcome.APPROVED)).toBe(true);
    });

    it('should reject changeset if any file has critical issues', async () => {
      const criticalConcern = {
        type: 'security',
        severity: 'critical',
        startLine: 10,
        endLine: 15,
        description: 'SQL injection vulnerability',
        suggestedFix: 'Use parameterized queries'
      };

      // First file has critical issue, second is fine
      mockInvokeChatGPT
        .mockResolvedValueOnce(createCodeReviewResponse(false, undefined, [criticalConcern]))
        .mockResolvedValueOnce(createCodeReviewResponse(true));
      mockInvokeGemini
        .mockResolvedValueOnce(createCodeReviewResponse(false, undefined, [criticalConcern]))
        .mockResolvedValueOnce(createCodeReviewResponse(true));

      const changeSet = createChangeSet({
        files: [
          createFileChange({ id: 'file-1', path: 'src/db.ts' }),
          createFileChange({ id: 'file-2', path: 'src/util.ts' })
        ]
      });

      const result = await consensusEngine.runChangeConsensus(changeSet);

      expect(result.outcome).toBe(ConsensusOutcome.REJECTED);
      expect(result.blockingIssues.length).toBeGreaterThan(0);
    });
  });

  describe('Concern Detection', () => {
    it('should detect security vulnerabilities', async () => {
      const securityConcern = {
        type: 'security',
        severity: 'high',
        startLine: 5,
        endLine: 10,
        description: 'Potential XSS vulnerability',
        suggestedFix: 'Sanitize user input'
      };

      mockInvokeChatGPT.mockResolvedValue(createCodeReviewResponse(false, undefined, [securityConcern]));
      mockInvokeGemini.mockResolvedValue(createCodeReviewResponse(true));

      const changeSet = createChangeSet();
      const result = await consensusEngine.runChangeConsensus(changeSet);

      expect(result.mustFix.length).toBeGreaterThan(0);
      expect(result.mustFix[0].type).toBe('security');
    });

    it('should detect performance issues', async () => {
      const perfConcern = {
        type: 'performance',
        severity: 'high', // Use 'high' severity as blockers only include critical/high
        startLine: 20,
        endLine: 25,
        description: 'O(n²) complexity in loop',
        suggestedFix: 'Use a Map for O(1) lookups'
      };

      mockInvokeChatGPT.mockResolvedValue(createCodeReviewResponse(true, undefined, [perfConcern]));
      mockInvokeGemini.mockResolvedValue(createCodeReviewResponse(true));

      const changeSet = createChangeSet();
      const result = await consensusEngine.runChangeConsensus(changeSet);

      // Performance issues with high severity end up in mustFix (blockers with high severity)
      expect(result.mustFix.length).toBeGreaterThan(0);
    });

    it('should detect bugs and logic errors', async () => {
      const bugConcern = {
        type: 'bug',
        severity: 'critical',
        startLine: 15,
        description: 'Off-by-one error in loop condition',
        suggestedFix: 'Change <= to <'
      };

      mockInvokeChatGPT.mockResolvedValue(createCodeReviewResponse(false, undefined, [bugConcern]));
      mockInvokeGemini.mockResolvedValue(createCodeReviewResponse(false, undefined, [bugConcern]));

      const changeSet = createChangeSet();
      const result = await consensusEngine.runChangeConsensus(changeSet);

      expect(result.outcome).toBe(ConsensusOutcome.REJECTED);
      expect(result.blockingIssues).toContainEqual(
        expect.objectContaining({ type: 'bug' })
      );
    });
  });

  describe('Code Suggestions', () => {
    it('should collect improvement suggestions', async () => {
      const suggestion = {
        type: 'best_practice',
        priority: 'medium',
        startLine: 30,
        description: 'Consider adding error handling',
        suggestedCode: 'try { ... } catch (e) { ... }'
      };

      mockInvokeChatGPT.mockResolvedValue(createCodeReviewResponse(true, undefined, [], [suggestion]));
      mockInvokeGemini.mockResolvedValue(createCodeReviewResponse(true));

      const changeSet = createChangeSet();
      const result = await consensusEngine.runChangeConsensus(changeSet);

      expect(result.fileResults[0].suggestions.length).toBeGreaterThan(0);
    });

    it('should deduplicate similar suggestions from both reviewers', async () => {
      const suggestion = {
        type: 'refactor',
        priority: 'low',
        startLine: 10,
        description: 'Extract method for reusability',
        suggestedCode: 'function extracted() { ... }'
      };

      // Both reviewers give same suggestion
      mockInvokeChatGPT.mockResolvedValue(createCodeReviewResponse(true, undefined, [], [suggestion]));
      mockInvokeGemini.mockResolvedValue(createCodeReviewResponse(true, undefined, [], [suggestion]));

      const changeSet = createChangeSet();
      const result = await consensusEngine.runChangeConsensus(changeSet);

      // Should be deduplicated
      const fileResult = result.fileResults[0];
      expect(fileResult.suggestions.length).toBe(1);
    });
  });

  describe('Auto-Fix Identification', () => {
    it('should identify auto-fixable style issues', async () => {
      // Note: autoFixable only looks at blockers (critical/high severity)
      // Style issues that need auto-fix should be high severity to be considered
      const styleConcern = {
        type: 'style',
        severity: 'high',
        startLine: 5,
        description: 'Inconsistent indentation',
        suggestedFix: '  const x = 1;'
      };

      mockInvokeChatGPT.mockResolvedValue(createCodeReviewResponse(true, undefined, [styleConcern]));
      mockInvokeGemini.mockResolvedValue(createCodeReviewResponse(true));

      const changeSet = createChangeSet();
      const result = await consensusEngine.runChangeConsensus(changeSet);

      expect(result.autoFixable).toBeDefined();
      expect(result.autoFixable.length).toBeGreaterThan(0);
    });

    it('should identify auto-fixable naming issues', async () => {
      // Note: autoFixable only looks at blockers (critical/high severity)
      const namingConcern = {
        type: 'naming',
        severity: 'high',
        startLine: 8,
        description: 'Variable name should be camelCase',
        suggestedFix: 'const userName = ...'
      };

      mockInvokeChatGPT.mockResolvedValue(createCodeReviewResponse(true, undefined, [namingConcern]));
      mockInvokeGemini.mockResolvedValue(createCodeReviewResponse(true));

      const changeSet = createChangeSet();
      const result = await consensusEngine.runChangeConsensus(changeSet);

      expect(result.autoFixable.some(f => f.concern.type === 'naming')).toBe(true);
    });
  });

  describe('Change Types', () => {
    const changeTypes: (typeof ChangeType)[keyof typeof ChangeType][] = [
      ChangeType.NEW_FILE,
      ChangeType.MODIFIED,
      ChangeType.DELETED,
      ChangeType.RENAMED,
      ChangeType.REFACTORED
    ];

    changeTypes.forEach(changeType => {
      it(`should handle ${changeType} changes`, async () => {
        mockInvokeChatGPT.mockResolvedValue(createCodeReviewResponse(true));
        mockInvokeGemini.mockResolvedValue(createCodeReviewResponse(true));

        const changeSet = createChangeSet({
          files: [createFileChange({ changeType })]
        });

        const result = await consensusEngine.runChangeConsensus(changeSet);

        expect(result.outcome).toBe(ConsensusOutcome.APPROVED);
      });
    });
  });

  describe('Risk Levels', () => {
    it('should handle high-risk changesets more carefully', async () => {
      const highRiskConcern = {
        type: 'security',
        severity: 'high',
        startLine: 1,
        description: 'Changes to critical authentication module',
        suggestedFix: 'Add additional security review'
      };

      mockInvokeChatGPT.mockResolvedValue(createCodeReviewResponse(false, undefined, [highRiskConcern]));
      mockInvokeGemini.mockResolvedValue(createCodeReviewResponse(false, undefined, [highRiskConcern]));

      const changeSet = createChangeSet({
        riskLevel: 'critical'
      });

      const result = await consensusEngine.runChangeConsensus(changeSet);

      expect(result.outcome).toBe(ConsensusOutcome.NEEDS_REVISION);
    });
  });

  describe('Session Tracking', () => {
    it('should create session for change consensus', async () => {
      mockInvokeChatGPT.mockResolvedValue(createCodeReviewResponse(true));
      mockInvokeGemini.mockResolvedValue(createCodeReviewResponse(true));

      const changeSet = createChangeSet();
      await consensusEngine.runChangeConsensus(changeSet);

      const sessions = consensusEngine.getAllSessions(changeSet.projectId);
      expect(sessions.length).toBeGreaterThan(0);
      expect(sessions[0].level).toBe(ConsensusLevel.CHANGE);
    });
  });

  describe('Error Handling', () => {
    it('should handle AI service failures', async () => {
      mockInvokeChatGPT.mockRejectedValue(new Error('Service unavailable'));
      mockInvokeGemini.mockResolvedValue(createCodeReviewResponse(true));

      const changeSet = createChangeSet();

      await expect(consensusEngine.runChangeConsensus(changeSet))
        .rejects.toThrow('Service unavailable');
    });

    it('should handle malformed responses gracefully', async () => {
      mockInvokeChatGPT.mockResolvedValue({
        content: 'Invalid JSON response',
        tokensUsed: { prompt: 100, completion: 50, total: 150 }
      });
      mockInvokeGemini.mockResolvedValue(createCodeReviewResponse(true));

      const changeSet = createChangeSet();
      const result = await consensusEngine.runChangeConsensus(changeSet);

      // Should still process with fallback
      expect(result).toBeDefined();
    });
  });
});
