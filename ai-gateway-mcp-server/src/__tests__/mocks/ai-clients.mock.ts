/**
 * Mock AI Clients for Testing
 * Simulates ChatGPT and Gemini responses without actual API calls
 */

import { jest } from '@jest/globals';

// Mock response generators
export const mockChatGPTResponse = (approved: boolean, optionPreference?: string) => ({
  content: JSON.stringify({
    optionPreference: optionPreference || 'option-1',
    analysis: 'This is a mock ChatGPT analysis',
    concerns: approved ? [] : [
      {
        type: 'security',
        severity: 'medium',
        description: 'Mock security concern',
        mitigation: 'Mock mitigation'
      }
    ],
    approved,
    confidence: approved ? 85 : 60
  }),
  approved,
  feedback: [],
  tokensUsed: { prompt: 100, completion: 50, total: 150 },
  timestamp: new Date().toISOString()
});

export const mockGeminiResponse = (approved: boolean, optionPreference?: string) => ({
  content: JSON.stringify({
    optionPreference: optionPreference || 'option-1',
    analysis: 'This is a mock Gemini analysis',
    concerns: approved ? [] : [
      {
        type: 'scalability',
        severity: 'high',
        description: 'Mock scalability concern',
        mitigation: 'Mock mitigation'
      }
    ],
    approved,
    confidence: approved ? 80 : 55
  }),
  approved,
  challenges: [],
  tokensUsed: { prompt: 100, completion: 50, total: 150 },
  timestamp: new Date().toISOString()
});

export const mockCodeReviewResponse = (approved: boolean) => ({
  content: JSON.stringify({
    approved,
    codeQualityScore: approved ? 85 : 60,
    securityScore: approved ? 90 : 50,
    maintainabilityScore: approved ? 80 : 55,
    concerns: approved ? [] : [
      {
        type: 'security',
        severity: 'high',
        startLine: 10,
        endLine: 15,
        description: 'Potential SQL injection vulnerability',
        suggestedFix: 'Use parameterized queries'
      }
    ],
    suggestions: [
      {
        type: 'best_practice',
        priority: 'medium',
        startLine: 20,
        description: 'Consider adding error handling',
        suggestedCode: 'try { ... } catch (e) { ... }'
      }
    ],
    summary: approved ? 'Code looks good' : 'Code needs improvements'
  }),
  approved,
  tokensUsed: { prompt: 200, completion: 100, total: 300 },
  timestamp: new Date().toISOString()
});

export const mockArtifactReviewResponse = (approved: boolean) => ({
  content: JSON.stringify({
    approved,
    completeness: approved ? 90 : 60,
    consistency: approved ? 85 : 55,
    clarity: approved ? 88 : 65,
    feasibility: approved ? 85 : 50,
    issues: approved ? [] : [
      {
        type: 'incomplete',
        severity: 'high',
        section: 'Requirements',
        description: 'Missing acceptance criteria for Feature A',
        suggestedResolution: 'Add specific acceptance criteria'
      }
    ],
    suggestions: [
      {
        type: 'enhancement',
        priority: 'medium',
        section: 'Overview',
        description: 'Consider adding a system diagram'
      }
    ],
    summary: approved ? 'Artifact meets requirements' : 'Artifact needs revision'
  }),
  approved,
  feedback: approved ? [] : [{ description: 'Needs more detail', severity: 'medium' }],
  challenges: approved ? [] : [{ description: 'Edge case not covered', impact: 'high' }],
  tokensUsed: { prompt: 300, completion: 150, total: 450 },
  timestamp: new Date().toISOString()
});

export const mockIntegrationReviewResponse = () => ({
  content: JSON.stringify({
    componentResults: [
      { componentId: 'backend', compatible: true, issues: [] },
      { componentId: 'frontend', compatible: true, issues: [] }
    ],
    contractResults: [
      { contractId: 'user-api', valid: true, mismatches: [] }
    ],
    crossCuttingIssues: []
  }),
  tokensUsed: { prompt: 400, completion: 200, total: 600 },
  timestamp: new Date().toISOString()
});

// Create mock functions
export const createMockInvokeChatGPT = (defaultApproved = true) => {
  return jest.fn().mockImplementation(async () => mockChatGPTResponse(defaultApproved));
};

export const createMockInvokeGemini = (defaultApproved = true) => {
  return jest.fn().mockImplementation(async () => mockGeminiResponse(defaultApproved));
};

export const createMockChatGPTReview = (defaultApproved = true) => {
  return jest.fn().mockImplementation(async () => mockArtifactReviewResponse(defaultApproved));
};

export const createMockGeminiChallenge = (defaultApproved = true) => {
  return jest.fn().mockImplementation(async () => mockArtifactReviewResponse(defaultApproved));
};

// Mock module factory
export const createAIMocks = (allApproved = true) => ({
  invokeChatGPT: createMockInvokeChatGPT(allApproved),
  invokeGemini: createMockInvokeGemini(allApproved),
  chatGPTReview: createMockChatGPTReview(allApproved),
  geminiChallenge: createMockGeminiChallenge(allApproved)
});
