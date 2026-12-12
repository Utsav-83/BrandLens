import { db } from "../db";
import {
  EmbeddingClient,
  defaultEmbeddingClient,
} from "./embeddings";

export interface IndexedChunk {
  chunkId: string;
  sourceId: string;
  sourceTitle: string;
  sourceType?: string;
  text: string;
  isExpired?: boolean;
}

export interface ScoredResult {
  chunkId: string;
  sourceId: string;
  sourceTitle: string;
  sourceType?: string;
  text: string;
  score: number;
}

export interface RankedItem {
  chunkId: string;
  sourceId: string;
  sourceTitle: string;
  sourceType?: string;
  text: string;
  score?: number;
}

export type ScoredResultsWithDiagnostics = ScoredResult[] & {
  mode: "hybrid" | "keyword";
  notice?: string;
};

export const STOP_WORDS = new Set([
  "a", "about", "above", "after", "again", "against", "all", "am", "an", "and", "any", "are", "aren't",
  "as", "at", "be", "because", "been", "before", "being", "below", "between", "both", "but", "by",
  "can", "can't", "cannot", "could", "couldn't", "did", "didn't", "do", "does", "doesn't", "doing",
  "don't", "down", "during", "each", "few", "for", "from", "further", "had", "hadn't", "has", "hasn't",
  "have", "haven't", "having", "he", "he'd", "he'll", "he's", "her", "here", "here's", "hers", "herself",
  "him", "himself", "his", "how", "how's", "i", "i'd", "i'll", "i'm", "i've", "if", "in", "into", "is",
  "isn't", "it", "it's", "its", "itself", "let's", "me", "more", "most", "mustn't", "my", "myself", "no",
  "nor", "not", "of", "off", "on", "once", "only", "or", "other", "ought", "our", "ours", "ourselves",
  "out", "over", "own", "same", "shan't", "she", "she'd", "she'll", "she's", "should", "shouldn't", "so",
  "some", "such", "than", "that", "that's", "the", "their", "theirs", "them", "themselves", "then", "there",
  "there's", "these", "they", "they'd", "they'll", "they're", "they've", "this", "those", "through", "to",
  "too", "under", "until", "up", "very", "was", "wasn't", "we", "we'd", "we'll", "we're", "we've", "were",
  "weren't", "what", "what's", "when", "when's", "where", "where's", "which", "while", "who", "who's",
  "whom", "why", "why's", "with", "within", "without", "won't", "would", "wouldn't", "you", "you'd", "you'll", "you're", "you've",
  "your", "yours", "yourself", "yourselves",
]);

/**
 * Tokenizes text into lowercase tokens, strips non-alphanumeric (preserving %, #, numbers),
 * and removes English stop words.
 */
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s%#.-]/g, " ")
    .split(/\s+/)
    .map((token) => token.replace(/^[.-]+|[.-]+$/g, "")) // trim boundary punctuation
    .filter((token) => token.length > 0 && !STOP_WORDS.has(token));
}

/**
 * Pure BM25 scoring implementation over an array of in-memory chunks.
 */
export function scoreChunks(
  chunks: IndexedChunk[],
  query: string,
  options: { k?: number; minScore?: number } = {}
): ScoredResult[] {
  const k = options.k ?? 5;
  const minScore = options.minScore ?? 0.001;

  if (chunks.length === 0) return [];

  const queryTokens = tokenize(query);
  if (queryTokens.length === 0) return [];

  const N = chunks.length;
  const k1 = 1.2;
  const b = 0.75;

  // Pre-tokenize chunks
  const docTokensList = chunks.map((c) => tokenize(c.text));
  const docLengths = docTokensList.map((tokens) => tokens.length);
  const avgdl = docLengths.reduce((sum, len) => sum + len, 0) / (N || 1);

  // Document frequencies for query terms
  const docFreqs: Record<string, number> = {};
  for (const qToken of queryTokens) {
    let df = 0;
    for (const docTokens of docTokensList) {
      if (docTokens.includes(qToken)) {
        df++;
      }
    }
    docFreqs[qToken] = df;
  }

  // Calculate scores
  const scored: ScoredResult[] = [];

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const docTokens = docTokensList[i];
    const docLen = docLengths[i];

    // Term frequencies in this document
    const termFreqs: Record<string, number> = {};
    for (const token of docTokens) {
      termFreqs[token] = (termFreqs[token] || 0) + 1;
    }

    let score = 0;
    for (const qToken of queryTokens) {
      const tf = termFreqs[qToken] || 0;
      if (tf === 0) continue;

      const df = docFreqs[qToken] || 0;
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      const numerator = tf * (k1 + 1);
      const denominator = tf + k1 * (1 - b + b * (docLen / (avgdl || 1)));

      score += idf * (numerator / denominator);
    }

    // Substring bonus: exact phrase or normalized phrase boost
    const normChunkText = chunk.text.toLowerCase();
    const normQuery = query.toLowerCase().trim();
    if (normQuery.length > 3 && normChunkText.includes(normQuery)) {
      score += 2.0;
    }

    if (score >= minScore) {
      scored.push({
        chunkId: chunk.chunkId,
        sourceId: chunk.sourceId,
        sourceTitle: chunk.sourceTitle,
        sourceType: chunk.sourceType,
        text: chunk.text,
        score: Number(score.toFixed(4)),
      });
    }
  }

  // Sort descending by score
  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, k);
}

/**
 * Pure Reciprocal Rank Fusion (RRF) implementation.
 * Formula: RRF_score(d) = sum_{m in systems} 1 / (k + rank_m(d))
 * where rank_m is 1-based (1, 2, ...).
 * Default constant k = 60.
 */
export function reciprocalRankFusion(
  rankingLists: RankedItem[][],
  k = 60
): ScoredResult[] {
  const map = new Map<string, { item: RankedItem; rrfScore: number }>();

  for (const list of rankingLists) {
    list.forEach((item, index) => {
      const rank = index + 1; // 1-based rank
      const contribution = 1 / (k + rank);

      const existing = map.get(item.chunkId);
      if (existing) {
        existing.rrfScore += contribution;
      } else {
        map.set(item.chunkId, {
          item,
          rrfScore: contribution,
        });
      }
    });
  }

  const results: ScoredResult[] = Array.from(map.values())
    .map(({ item, rrfScore }) => ({
      chunkId: item.chunkId,
      sourceId: item.sourceId,
      sourceTitle: item.sourceTitle,
      sourceType: item.sourceType,
      text: item.text,
      score: Number(rrfScore.toFixed(6)),
    }))
    .sort((a, b) => b.score - a.score);

  return results;
}

/**
 * Vector nearest neighbor query using pgvector cosine distance (<=>).
 * Enforces:
 * - Active sources only
 * - Non-expired sources only
 * - Workspace isolation
 * - Strict embedding model matching (no mixing of models!)
 */
export async function queryVectorChunks(
  workspaceId: string,
  queryVector: number[],
  embeddingModel: string,
  k = 10
): Promise<RankedItem[]> {
  const vectorStr = `[${queryVector.join(",")}]`;
  const now = new Date();

  const rows = (await db.$queryRawUnsafe(
    `SELECT
      c.id as "chunkId",
      c."sourceId",
      c.text,
      s.title as "sourceTitle",
      s.type as "sourceType",
      1 - (c.embedding <=> $1::vector) as similarity
    FROM chunks c
    JOIN sources s ON c."sourceId" = s.id
    WHERE s."workspaceId" = $2
      AND s.status = 'active'
      AND (s."expiresAt" IS NULL OR s."expiresAt" > $3)
      AND c.embedding IS NOT NULL
      AND c."embeddingModel" = $4
    ORDER BY c.embedding <=> $1::vector ASC
    LIMIT $5;`,
    vectorStr,
    workspaceId,
    now,
    embeddingModel,
    k
  )) as Array<{
    chunkId: string;
    sourceId: string;
    sourceTitle: string;
    sourceType: string;
    text: string;
    similarity: number | string;
  }>;

  return rows.map((r) => ({
    chunkId: r.chunkId,
    sourceId: r.sourceId,
    sourceTitle: r.sourceTitle,
    sourceType: r.sourceType,
    text: r.text,
    score: typeof r.similarity === "number" ? r.similarity : parseFloat(String(r.similarity)),
  }));
}

/**
 * Embeds chunk texts in batches and stores embedding vectors in Postgres.
 */
export async function embedAndStoreChunks(
  chunkIdsWithText: Array<{ id: string; text: string }>,
  embeddingClient: EmbeddingClient = defaultEmbeddingClient
): Promise<number> {
  if (!embeddingClient.isAvailable() || chunkIdsWithText.length === 0) {
    return 0;
  }

  const modelName = embeddingClient.getModelName();
  const texts = chunkIdsWithText.map((c) => c.text);
  const embeddings = await embeddingClient.embedBatch(texts);

  let updatedCount = 0;
  for (let i = 0; i < chunkIdsWithText.length; i++) {
    const vec = embeddings[i];
    if (vec && Array.isArray(vec) && vec.length > 0) {
      const vectorStr = `[${vec.join(",")}]`;
      await db.$executeRawUnsafe(
        `UPDATE chunks SET embedding = $1::vector, "embeddingModel" = $2 WHERE id = $3`,
        vectorStr,
        modelName,
        chunkIdsWithText[i].id
      );
      updatedCount++;
    }
  }

  return updatedCount;
}

export interface RetrieveOptions {
  k?: number;
  minScore?: number;
  embeddingClient?: EmbeddingClient;
  mode?: "hybrid" | "bm25_only";
}

/**
 * Retrieves top-k supporting chunks using Hybrid Retrieval (BM25 + Dense Embeddings with RRF).
 * Falls back silently to BM25 if embeddings are unavailable, timed out, or unconfigured.
 */
export async function retrieve(
  workspaceId: string,
  query: string,
  options: RetrieveOptions = {}
): Promise<ScoredResultsWithDiagnostics> {
  const k = options.k ?? 5;
  const embeddingClient = options.embeddingClient ?? defaultEmbeddingClient;
  const now = new Date();

  // 1. Fetch active, non-expired chunks for BM25
  const chunks = await db.chunk.findMany({
    where: {
      source: {
        workspaceId,
        status: "active",
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
    },
    include: {
      source: {
        select: {
          id: true,
          title: true,
          type: true,
        },
      },
    },
  });

  const indexedChunks: IndexedChunk[] = chunks.map((c) => ({
    chunkId: c.id,
    sourceId: c.source.id,
    sourceTitle: c.source.title,
    sourceType: c.source.type,
    text: c.text,
  }));

  // Run BM25
  const bm25Results = scoreChunks(indexedChunks, query, { k: Math.max(k, 10), minScore: options.minScore ?? 0.001 });

  // 2. Determine if dense retrieval can be run
  const forceBm25 = options.mode === "bm25_only";
  let vectorResults: RankedItem[] = [];
  let isHybridSuccessful = false;

  if (!forceBm25 && embeddingClient.isAvailable()) {
    try {
      const queryVector = await embeddingClient.embedText(query);
      if (queryVector && queryVector.length > 0) {
        vectorResults = await queryVectorChunks(
          workspaceId,
          queryVector,
          embeddingClient.getModelName(),
          Math.max(k, 10)
        );
        if (vectorResults.length > 0) {
          isHybridSuccessful = true;
        }
      }
    } catch {
      // Fallback silently without throwing or logging query text
      isHybridSuccessful = false;
    }
  }

  let finalResults: ScoredResult[];
  let mode: "hybrid" | "keyword";
  let notice: string | undefined;

  if (isHybridSuccessful) {
    const fused = reciprocalRankFusion([bm25Results, vectorResults], 60);
    finalResults = fused.slice(0, k);
    mode = "hybrid";
  } else {
    finalResults = bm25Results.slice(0, k);
    mode = "keyword";
    notice = "Semantic search unavailable, keyword search only";
  }

  Object.defineProperties(finalResults, {
    mode: {
      value: mode,
      enumerable: false,
      writable: true,
      configurable: true,
    },
    notice: {
      value: notice,
      enumerable: false,
      writable: true,
      configurable: true,
    },
  });

  return finalResults as ScoredResultsWithDiagnostics;
}

/**
 * Searches exclusively within expired sources to detect outdated facts.
 * Kept strictly in a separate pool so expired facts are never returned as active evidence.
 */
export async function findExpiredMatches(
  workspaceId: string,
  query: string,
  options: { k?: number; minScore?: number } = {}
): Promise<ScoredResult[]> {
  const now = new Date();

  const chunks = await db.chunk.findMany({
    where: {
      source: {
        workspaceId,
        status: "active",
        expiresAt: {
          lte: now,
        },
      },
    },
    include: {
      source: {
        select: {
          id: true,
          title: true,
          type: true,
        },
      },
    },
  });

  const indexedChunks: IndexedChunk[] = chunks.map((c) => ({
    chunkId: c.id,
    sourceId: c.source.id,
    sourceTitle: c.source.title,
    sourceType: c.source.type,
    text: c.text,
    isExpired: true,
  }));

  return scoreChunks(indexedChunks, query, {
    k: options.k ?? 3,
    minScore: options.minScore ?? 0.1,
  });
}
