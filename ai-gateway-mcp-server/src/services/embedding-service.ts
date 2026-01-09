/**
 * Embedding Service for Vector Store Operations
 *
 * Provides semantic search capabilities through:
 * - Embedding generation via OpenAI text-embedding-3-small
 * - Vector storage and retrieval via pgvector
 * - Similarity search for decisions, artifacts, and patterns
 */

import { createHash } from 'crypto';
import { getOpenAIClient } from './openai-client.js';
import { getLogger } from './logger.js';
import {
  EMBEDDING_MODEL,
  EMBEDDING_DIMENSIONS,
  DEFAULT_SIMILARITY_THRESHOLD,
  DEFAULT_SEARCH_LIMIT,
  DEFAULT_DECISION_LIMIT,
  MAX_EMBEDDING_TOKENS,
  CHARS_PER_TOKEN
} from '../constants/embedding.js';

const logger = getLogger('embedding-service');

// Embedding types matching database enum
export type EmbeddingType = 'DECISION' | 'ARTIFACT' | 'CODE_PATTERN' | 'CONTEXT';

// Interfaces
export interface EmbeddingMetadata {
  category?: string;
  tags?: string[];
  phase?: string;
  keywords?: string[];
  [key: string]: unknown;
}

export interface EmbeddingRecord {
  id: string;
  projectId: string;
  type: EmbeddingType;
  sourceId: string;
  sourceType: string;
  content: string;
  contentHash: string;
  vector?: number[];
  metadata?: EmbeddingMetadata;
  model: string;
  dimensions: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface SimilarityResult {
  id: string;
  sourceId: string;
  sourceType: string;
  content: string;
  metadata?: EmbeddingMetadata;
  similarity: number;
}

export interface SimilarDecision {
  decisionId: string;
  title: string;
  category: string;
  status: string;
  similarity: number;
}

export interface GenerateEmbeddingResult {
  embedding: number[];
  model: string;
  dimensions: number;
  tokensUsed: number;
}

export interface StoreEmbeddingRequest {
  projectId: string;
  type: EmbeddingType;
  sourceId: string;
  sourceType: string;
  content: string;
  metadata?: EmbeddingMetadata;
}

export interface SearchEmbeddingsRequest {
  query: string;
  type: EmbeddingType;
  projectId?: string;
  limit?: number;
  similarityThreshold?: number;
}

export interface FindSimilarDecisionsRequest {
  query: string;
  projectId?: string;
  limit?: number;
}

/**
 * Embedding Service Class
 *
 * Handles all vector operations for semantic search
 */
export class EmbeddingService {
  private databaseUrl: string;

  constructor(databaseUrl?: string) {
    this.databaseUrl = databaseUrl || process.env.DATABASE_URL || '';
  }

  /**
   * Generate embedding vector for given text
   */
  async generateEmbedding(text: string): Promise<GenerateEmbeddingResult> {
    const client = getOpenAIClient();

    try {
      const response = await client.embeddings.create({
        model: EMBEDDING_MODEL,
        input: text,
        dimensions: EMBEDDING_DIMENSIONS,
      });

      const embedding = response.data[0].embedding;

      // Log token usage
      logger.logTokenUsage(
        'system',
        'embedding-service',
        'chatgpt', // OpenAI embeddings
        'EMBEDDING',
        'generate_embedding',
        {
          promptTokens: response.usage?.prompt_tokens || 0,
          completionTokens: 0,
          totalTokens: response.usage?.total_tokens || 0,
        }
      );

      return {
        embedding,
        model: EMBEDDING_MODEL,
        dimensions: EMBEDDING_DIMENSIONS,
        tokensUsed: response.usage?.total_tokens || 0,
      };
    } catch (error) {
      logger.error('error', {
        project_id: 'system',
        project_name: 'embedding-service',
        phase: 'EMBEDDING',
        message: error instanceof Error ? error.message : 'Unknown embedding error',
      });
      throw error;
    }
  }

  /**
   * Generate content hash for deduplication
   */
  generateContentHash(content: string): string {
    return createHash('md5').update(content).digest('hex');
  }

  /**
   * Store embedding in database
   *
   * Note: This method generates SQL for the caller to execute
   * since the AI Gateway doesn't have direct DB access
   */
  async prepareStoreEmbedding(request: StoreEmbeddingRequest): Promise<{
    embedding: number[];
    contentHash: string;
    sql: string;
    params: unknown[];
  }> {
    const { projectId, type, sourceId, sourceType, content, metadata } = request;

    // Generate embedding
    const { embedding } = await this.generateEmbedding(content);

    // Generate content hash
    const contentHash = this.generateContentHash(content);

    // Generate UUID
    const id = crypto.randomUUID();

    // Prepare SQL using the upsert function
    const sql = `
      SELECT upsert_embedding(
        $1::TEXT,           -- id
        $2::TEXT,           -- projectId
        $3::"EmbeddingType", -- type
        $4::TEXT,           -- sourceId
        $5::TEXT,           -- sourceType
        $6::TEXT,           -- content
        $7::TEXT,           -- contentHash
        $8::vector(${EMBEDDING_DIMENSIONS}),   -- vector
        $9::JSONB,          -- metadata
        $10::TEXT,          -- model
        $11::INTEGER        -- dimensions
      ) AS embedding_id;
    `;

    const params = [
      id,
      projectId,
      type,
      sourceId,
      sourceType,
      content,
      contentHash,
      `[${embedding.join(',')}]`,
      metadata ? JSON.stringify(metadata) : null,
      EMBEDDING_MODEL,
      EMBEDDING_DIMENSIONS,
    ];

    return { embedding, contentHash, sql, params };
  }

  /**
   * Prepare similarity search query
   */
  async prepareSearchQuery(request: SearchEmbeddingsRequest): Promise<{
    queryEmbedding: number[];
    sql: string;
    params: unknown[];
  }> {
    const {
      query,
      type,
      projectId,
      limit = DEFAULT_SEARCH_LIMIT,
      similarityThreshold = DEFAULT_SIMILARITY_THRESHOLD,
    } = request;

    // Generate query embedding
    const { embedding: queryEmbedding } = await this.generateEmbedding(query);

    // Prepare SQL using the search function
    // Note: PostgreSQL function signature has hardcoded dimension
    const sql = `
      SELECT * FROM search_similar_embeddings(
        $1::vector(${EMBEDDING_DIMENSIONS}),    -- query_vector
        $2::"EmbeddingType", -- embedding_type
        $3::TEXT,            -- project_id (nullable)
        $4::INTEGER,         -- limit_count
        $5::FLOAT            -- similarity_threshold
      );
    `;

    const params = [
      `[${queryEmbedding.join(',')}]`,
      type,
      projectId || null,
      limit,
      similarityThreshold,
    ];

    return { queryEmbedding, sql, params };
  }

  /**
   * Prepare similar decisions search query
   */
  async prepareFindSimilarDecisions(request: FindSimilarDecisionsRequest): Promise<{
    queryEmbedding: number[];
    sql: string;
    params: unknown[];
  }> {
    const { query, projectId, limit = DEFAULT_DECISION_LIMIT } = request;

    // Generate query embedding
    const { embedding: queryEmbedding } = await this.generateEmbedding(query);

    // Prepare SQL using the find_similar_decisions function
    // Note: vector(1536) is hardcoded in PostgreSQL function signature
    const sql = `
      SELECT * FROM find_similar_decisions(
        $1::vector(${EMBEDDING_DIMENSIONS}),  -- query_vector
        $2::TEXT,          -- project_id (nullable)
        $3::INTEGER        -- limit_count
      );
    `;

    const params = [
      `[${queryEmbedding.join(',')}]`,
      projectId || null,
      limit,
    ];

    return { queryEmbedding, sql, params };
  }

  /**
   * Calculate cosine similarity between two vectors
   */
  calculateCosineSimilarity(vecA: number[], vecB: number[]): number {
    if (vecA.length !== vecB.length) {
      throw new Error('Vectors must have the same dimensions');
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }

    normA = Math.sqrt(normA);
    normB = Math.sqrt(normB);

    if (normA === 0 || normB === 0) {
      return 0;
    }

    return dotProduct / (normA * normB);
  }

  /**
   * Batch generate embeddings for multiple texts
   */
  async generateBatchEmbeddings(texts: string[]): Promise<GenerateEmbeddingResult[]> {
    const client = getOpenAIClient();

    try {
      const response = await client.embeddings.create({
        model: EMBEDDING_MODEL,
        input: texts,
        dimensions: EMBEDDING_DIMENSIONS,
      });

      // Log token usage
      logger.logTokenUsage(
        'system',
        'embedding-service',
        'chatgpt',
        'EMBEDDING',
        'generate_batch_embeddings',
        {
          promptTokens: response.usage?.prompt_tokens || 0,
          completionTokens: 0,
          totalTokens: response.usage?.total_tokens || 0,
        }
      );

      return response.data.map((item) => ({
        embedding: item.embedding,
        model: EMBEDDING_MODEL,
        dimensions: EMBEDDING_DIMENSIONS,
        tokensUsed: Math.floor((response.usage?.total_tokens || 0) / texts.length),
      }));
    } catch (error) {
      logger.error('error', {
        project_id: 'system',
        project_name: 'embedding-service',
        phase: 'EMBEDDING',
        message: error instanceof Error ? error.message : 'Unknown embedding error',
      });
      throw error;
    }
  }

  /**
   * Prepare text for embedding by cleaning and truncating
   */
  prepareTextForEmbedding(text: string, maxTokens: number = MAX_EMBEDDING_TOKENS): string {
    // Remove excessive whitespace
    let cleaned = text.replace(/\s+/g, ' ').trim();

    // Truncate if too long (rough estimate based on CHARS_PER_TOKEN)
    const maxChars = maxTokens * CHARS_PER_TOKEN;
    if (cleaned.length > maxChars) {
      cleaned = cleaned.substring(0, maxChars) + '...';
    }

    return cleaned;
  }

  /**
   * Extract key content from a decision for embedding
   */
  extractDecisionContent(decision: {
    title: string;
    description?: string;
    context?: string;
    selectedOption?: string;
    rationale?: string;
  }): string {
    const parts = [
      `Title: ${decision.title}`,
      decision.description ? `Description: ${decision.description}` : '',
      decision.context ? `Context: ${decision.context}` : '',
      decision.selectedOption ? `Decision: ${decision.selectedOption}` : '',
      decision.rationale ? `Rationale: ${decision.rationale}` : '',
    ].filter(Boolean);

    return this.prepareTextForEmbedding(parts.join('\n'));
  }

  /**
   * Extract key content from an artifact for embedding
   */
  extractArtifactContent(artifact: {
    title: string;
    type: string;
    content: string;
  }): string {
    const summary = `${artifact.type}: ${artifact.title}\n\n${artifact.content}`;
    return this.prepareTextForEmbedding(summary);
  }
}

// Singleton instance
let embeddingServiceInstance: EmbeddingService | null = null;

export function getEmbeddingService(databaseUrl?: string): EmbeddingService {
  if (!embeddingServiceInstance) {
    embeddingServiceInstance = new EmbeddingService(databaseUrl);
  }
  return embeddingServiceInstance;
}

export default EmbeddingService;
