/**
 * Jest Test Setup
 * Configures mocks and global test utilities
 */

import { jest } from '@jest/globals';

// Set test environment variables
process.env.OPENAI_API_KEY = 'test-openai-key';
process.env.GOOGLE_API_KEY = 'test-google-key';

// Increase timeout for AI-related tests
jest.setTimeout(30000);

// Mock console.error to prevent noise in test output
const originalError = console.error;
beforeAll(() => {
  console.error = jest.fn();
});

afterAll(() => {
  console.error = originalError;
});

// Global test utilities
export const createMockAIResponse = (approved: boolean, content: string) => ({
  provider: 'chatgpt',
  role: 'reviewer',
  content,
  approved,
  feedback: [],
  challenges: [],
  tokensUsed: { prompt: 100, completion: 50, total: 150 },
  timestamp: new Date().toISOString()
});

export const createMockDecisionProposal = (overrides = {}) => ({
  id: 'test-decision-1',
  projectId: '123e4567-e89b-12d3-a456-426614174000',
  category: 'technology_choice' as const,
  title: 'Test Decision',
  description: 'Test decision description',
  options: [
    {
      id: 'option-1',
      name: 'Option 1',
      description: 'First option',
      pros: ['Pro 1'],
      cons: ['Con 1'],
      implementationComplexity: 'low' as const,
      estimatedImpact: 'medium' as const
    },
    {
      id: 'option-2',
      name: 'Option 2',
      description: 'Second option',
      pros: ['Pro 2'],
      cons: ['Con 2'],
      implementationComplexity: 'medium' as const,
      estimatedImpact: 'high' as const
    }
  ],
  context: 'Test context',
  createdBy: 'claude' as const,
  createdAt: new Date().toISOString(),
  status: 'reviewing' as const,
  ...overrides
});

export const createMockChangeSet = (overrides = {}) => ({
  id: 'test-changeset-1',
  projectId: '123e4567-e89b-12d3-a456-426614174000',
  title: 'Test Changeset',
  description: 'Test changeset description',
  files: [
    {
      id: 'file-1',
      path: 'src/test.ts',
      changeType: 'modified' as const,
      newContent: 'const x = 1;',
      linesAdded: 1,
      linesRemoved: 0,
      reviews: [],
      consensusStatus: undefined
    }
  ],
  impactedModules: ['test'],
  impactedTests: [],
  riskLevel: 'low' as const,
  status: 'reviewing' as const,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  ...overrides
});

export const createMockArtifactRequest = (overrides = {}) => ({
  projectId: '123e4567-e89b-12d3-a456-426614174000',
  artifactId: 'artifact-1',
  artifactType: 'requirements' as const,
  content: '# Requirements\n\n1. Feature A\n2. Feature B',
  version: 1,
  ...overrides
});

export const createMockIntegrationRequest = (overrides = {}) => ({
  projectId: '123e4567-e89b-12d3-a456-426614174000',
  scope: 'api_contract' as const,
  components: [
    {
      id: 'backend',
      name: 'User API',
      type: 'backend' as const,
      provides: ['/api/users'],
      requires: ['database'],
      entryPoints: ['src/api/users.ts']
    },
    {
      id: 'frontend',
      name: 'User Dashboard',
      type: 'frontend' as const,
      provides: ['UserDashboard'],
      requires: ['/api/users'],
      entryPoints: ['src/pages/dashboard.tsx']
    }
  ],
  contracts: [
    {
      id: 'user-api',
      name: 'User API Contract',
      type: 'api' as const,
      provider: 'backend',
      consumer: 'frontend',
      definition: 'openapi: 3.0.0\npaths:\n  /api/users:\n    get:\n      responses:\n        200:\n          description: OK'
    }
  ],
  relatedArtifacts: [],
  ...overrides
});
