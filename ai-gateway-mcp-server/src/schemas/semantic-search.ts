/**
 * Zod Schemas for Semantic Search Tools
 *
 * Defines validation schemas for vector store operations
 */

import { z } from 'zod';

// Embedding types enum
export const EmbeddingTypeSchema = z.enum([
  'DECISION',
  'ARTIFACT',
  'CODE_PATTERN',
  'CONTEXT',
]);

// Store embedding request
export const StoreEmbeddingSchema = z.object({
  projectId: z.string().uuid().describe('Project UUID'),
  type: EmbeddingTypeSchema.describe('Type of content being embedded'),
  sourceId: z.string().describe('ID of the source record (decision ID, artifact ID, etc.)'),
  sourceType: z.string().describe('Source table name (architecture_decisions, artifacts, etc.)'),
  content: z.string().min(1).describe('Content to embed'),
  metadata: z
    .object({
      category: z.string().optional(),
      tags: z.array(z.string()).optional(),
      phase: z.string().optional(),
      keywords: z.array(z.string()).optional(),
    })
    .passthrough()
    .optional()
    .describe('Additional metadata for filtering'),
});

// Search embeddings request
export const SearchEmbeddingsSchema = z.object({
  query: z.string().min(1).describe('Search query text'),
  type: EmbeddingTypeSchema.describe('Type of embeddings to search'),
  projectId: z.string().uuid().optional().describe('Optional project UUID to filter results'),
  limit: z.number().int().min(1).max(100).default(10).describe('Maximum results to return'),
  similarityThreshold: z
    .number()
    .min(0)
    .max(1)
    .default(0.7)
    .describe('Minimum similarity score (0-1)'),
});

// Find similar decisions request
export const FindSimilarDecisionsSchema = z.object({
  query: z.string().min(1).describe('Description of the decision you need to make'),
  projectId: z.string().uuid().optional().describe('Optional project UUID to filter results'),
  limit: z.number().int().min(1).max(20).default(5).describe('Maximum decisions to return'),
});

// Embed decision request
export const EmbedDecisionSchema = z.object({
  projectId: z.string().uuid().describe('Project UUID'),
  decisionId: z.string().uuid().describe('Architecture decision UUID'),
  title: z.string().describe('Decision title'),
  description: z.string().optional().describe('Decision description'),
  context: z.string().optional().describe('Decision context'),
  selectedOption: z.string().optional().describe('Selected option'),
  rationale: z.string().optional().describe('Decision rationale'),
  category: z.string().optional().describe('Decision category'),
});

// Embed artifact request
export const EmbedArtifactSchema = z.object({
  projectId: z.string().uuid().describe('Project UUID'),
  artifactId: z.string().uuid().describe('Artifact UUID'),
  title: z.string().describe('Artifact title'),
  type: z.string().describe('Artifact type'),
  content: z.string().describe('Artifact content'),
  phase: z.string().optional().describe('SDLC phase'),
});

// Batch embed request
export const BatchEmbedSchema = z.object({
  projectId: z.string().uuid().describe('Project UUID'),
  items: z
    .array(
      z.object({
        type: EmbeddingTypeSchema,
        sourceId: z.string(),
        sourceType: z.string(),
        content: z.string(),
        metadata: z.record(z.unknown()).optional(),
      })
    )
    .min(1)
    .max(100)
    .describe('Items to embed'),
});

// Response schemas
export const EmbeddingResultSchema = z.object({
  id: z.string(),
  sourceId: z.string(),
  sourceType: z.string(),
  contentHash: z.string(),
  success: z.boolean(),
  error: z.string().optional(),
});

export const SimilarityResultSchema = z.object({
  id: z.string(),
  sourceId: z.string(),
  sourceType: z.string(),
  content: z.string(),
  metadata: z.record(z.unknown()).optional(),
  similarity: z.number(),
});

export const SimilarDecisionSchema = z.object({
  decisionId: z.string(),
  title: z.string(),
  category: z.string(),
  status: z.string(),
  similarity: z.number(),
});

export const SearchResultsSchema = z.object({
  query: z.string(),
  type: EmbeddingTypeSchema,
  results: z.array(SimilarityResultSchema),
  totalFound: z.number(),
  searchTime: z.number(),
});

export const SimilarDecisionsResultSchema = z.object({
  query: z.string(),
  results: z.array(SimilarDecisionSchema),
  totalFound: z.number(),
  searchTime: z.number(),
  recommendations: z.array(z.string()).optional(),
});

// Export types
export type EmbeddingType = z.infer<typeof EmbeddingTypeSchema>;
export type StoreEmbeddingRequest = z.infer<typeof StoreEmbeddingSchema>;
export type SearchEmbeddingsRequest = z.infer<typeof SearchEmbeddingsSchema>;
export type FindSimilarDecisionsRequest = z.infer<typeof FindSimilarDecisionsSchema>;
export type EmbedDecisionRequest = z.infer<typeof EmbedDecisionSchema>;
export type EmbedArtifactRequest = z.infer<typeof EmbedArtifactSchema>;
export type BatchEmbedRequest = z.infer<typeof BatchEmbedSchema>;
export type EmbeddingResult = z.infer<typeof EmbeddingResultSchema>;
export type SimilarityResult = z.infer<typeof SimilarityResultSchema>;
export type SimilarDecision = z.infer<typeof SimilarDecisionSchema>;
export type SearchResults = z.infer<typeof SearchResultsSchema>;
export type SimilarDecisionsResult = z.infer<typeof SimilarDecisionsResultSchema>;
