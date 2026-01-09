/**
 * Embedding Configuration Constants
 *
 * SINGLE SOURCE OF TRUTH for all embedding-related configuration.
 * Used consistently across:
 * - embedding-service.ts
 * - semantic-search.ts schemas
 * - MCP tool definitions
 *
 * Note: SQL migrations and Prisma schema use hardcoded values
 * that must match these constants. If changing dimensions,
 * a database migration is required.
 */

// =============================================================================
// EMBEDDING MODEL CONFIGURATION
// =============================================================================

/**
 * OpenAI embedding model identifier
 * text-embedding-3-small: Best balance of cost/performance for most use cases
 * text-embedding-3-large: Higher accuracy, 3072 dimensions, 5x cost
 */
export const EMBEDDING_MODEL = 'text-embedding-3-small';

/**
 * Embedding vector dimensions
 * CRITICAL: This must match:
 * - Prisma schema default value
 * - SQL migration vector(1536) declarations
 * - PostgreSQL function signatures
 *
 * Changing this requires a database migration!
 */
export const EMBEDDING_DIMENSIONS = 1536;

// =============================================================================
// SIMILARITY SEARCH DEFAULTS
// =============================================================================

/**
 * Default similarity threshold for semantic search
 * Range: 0.0 - 1.0 (cosine similarity)
 *
 * 0.9+ : Very similar (near duplicates)
 * 0.8  : Highly relevant
 * 0.7  : Good match (default)
 * 0.6  : Moderately relevant
 * <0.5 : Likely not relevant
 */
export const DEFAULT_SIMILARITY_THRESHOLD = 0.7;

/**
 * Default result limit for similarity searches
 */
export const DEFAULT_SEARCH_LIMIT = 10;

/**
 * Default result limit for similar decisions
 * Typically fewer needed than general search
 */
export const DEFAULT_DECISION_LIMIT = 5;

// =============================================================================
// TOKEN LIMITS
// =============================================================================

/**
 * Maximum tokens for embedding input
 * text-embedding-3-small has 8191 token limit
 * We use 8000 to leave safety margin
 */
export const MAX_EMBEDDING_TOKENS = 8000;

/**
 * Approximate characters per token
 * Used for rough truncation estimates
 */
export const CHARS_PER_TOKEN = 4;

// =============================================================================
// CACHE CONFIGURATION
// =============================================================================

/**
 * Similarity cache TTL in minutes
 */
export const SIMILARITY_CACHE_TTL_MINUTES = 30;

// =============================================================================
// PGVECTOR CONFIGURATION
// =============================================================================

/**
 * Vector index type used in PostgreSQL
 * IVFFlat: Good for medium datasets, faster index creation
 * HNSW: Better for large datasets, slower index creation but faster queries
 */
export const VECTOR_INDEX_TYPE = 'ivfflat';

/**
 * Number of lists for IVFFlat index
 * Rule of thumb: sqrt(rows) for datasets < 1M rows
 */
export const IVFFLAT_LISTS = 100;

/**
 * Distance operator used for similarity
 * <=> : Cosine distance (1 - cosine_similarity)
 * <-> : L2 distance (Euclidean)
 * <#> : Inner product (negative for similarity)
 *
 * We use cosine distance (<=>), which is safer without explicit normalization.
 * Our index uses vector_cosine_ops to match.
 */
export const VECTOR_DISTANCE_OPERATOR = '<=>';
