/**
 * Mock for google-client service
 * Used in tests to avoid actual API calls
 */

import { jest } from '@jest/globals';

export const invokeGemini = jest.fn();
export const geminiChallenge = jest.fn();
export const getGoogleClient = jest.fn();
