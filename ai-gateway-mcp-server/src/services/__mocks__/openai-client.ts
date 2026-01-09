/**
 * Mock for openai-client service
 * Used in tests to avoid actual API calls
 */

import { jest } from '@jest/globals';

export const invokeChatGPT = jest.fn();
export const chatGPTReview = jest.fn();
export const getOpenAIClient = jest.fn();
