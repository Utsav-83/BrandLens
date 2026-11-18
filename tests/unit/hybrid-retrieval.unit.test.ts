import { afterEach, describe, expect, it, vi } from "vitest";
import {
  reciprocalRankFusion,
  queryVectorChunks,
  embedAndStoreChunks,
  retrieve,
  findExpiredMatches,
  RankedItem,
} from "@/lib/retrieval";
import {
  ProviderNeutralEmbeddingClient,
  EmbeddingClient,
} from "@/lib/retrieval/embeddings";

vi.mock("@/lib/db", () => ({
  db: {
    chunk: {
      findMany: vi.fn(),
    },
    $queryRawUnsafe: vi.fn(),
    $executeRawUnsafe: vi.fn(),
  },
}));

import { db } from "@/lib/db";

describe("Hybrid Retrieval & Dense Embeddings Engine", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  describe("1. RRF Math with Fixed Rankings (k = 60)", () => {
    it("computes exact reciprocal rank scores and produces correct fused ordering", () => {
      // System 1 (BM25) ranking: A (rank 1), B (rank 2), C (rank 3)
      const list1: RankedItem[] = [
        { chunkId: "chunk-A", sourceId: "s1", sourceTitle: "Doc 1", text: "Text A" },
        { chunkId: "chunk-B", sourceId: "s1", sourceTitle: "Doc 1", text: "Text B" },
        { chunkId: "chunk-C", sourceId: "s1", sourceTitle: "Doc 1", text: "Text C" },
      ];

      // System 2 (Vector) ranking: B (rank 1), D (rank 2), A (rank 3)
      const list2: RankedItem[] = [
        { chunkId: "chunk-B", sourceId: "s1", sourceTitle: "Doc 1", text: "Text B" },
        { chunkId: "chunk-D", sourceId: "s1", sourceTitle: "Doc 1", text: "Text D" },
        { chunkId: "chunk-A", sourceId: "s1", sourceTitle: "Doc 1", text: "Text A" },
      ];

      // Expected RRF Scores (with k = 60):
      // Score(A) = 1/(60 + 1) + 1/(60 + 3) = 1/61 + 1/63 = 0.01639344 + 0.01587302 = 0.032266
      // Score(B) = 1/(60 + 2) + 1/(60 + 1) = 1/62 + 1/61 = 0.01612903 + 0.01639344 = 0.032522
      // Score(C) = 1/(60 + 3) = 1/63 = 0.015873
      // Score(D) = 1/(60 + 2) = 1/62 = 0.016129
      const fused = reciprocalRankFusion([list1, list2], 60);

      expect(fused).toHaveLength(4);

      // Verify rank ordering: B > A > D > C
      expect(fused[0].chunkId).toBe("chunk-B");
      expect(fused[1].chunkId).toBe("chunk-A");
      expect(fused[2].chunkId).toBe("chunk-D");
      expect(fused[3].chunkId).toBe("chunk-C");

      // Verify exact calculated scores to 6 decimal places
      expect(fused[0].score).toBeCloseTo(1 / 62 + 1 / 61, 5);
      expect(fused[1].score).toBeCloseTo(1 / 61 + 1 / 63, 5);
      expect(fused[2].score).toBeCloseTo(1 / 62, 5);
      expect(fused[3].score).toBeCloseTo(1 / 63, 5);
    });

    it("handles single ranking list correctly", () => {
      const list: RankedItem[] = [
        { chunkId: "chunk-X", sourceId: "s1", sourceTitle: "T", text: "X" },
        { chunkId: "chunk-Y", sourceId: "s1", sourceTitle: "T", text: "Y" },
      ];

      const fused = reciprocalRankFusion([list], 60);
      expect(fused).toHaveLength(2);
      expect(fused[0].chunkId).toBe("chunk-X");
      expect(fused[0].score).toBeCloseTo(1 / 61, 5);
      expect(fused[1].chunkId).toBe("chunk-Y");
      expect(fused[1].score).toBeCloseTo(1 / 62, 5);
    });

    it("handles empty lists gracefully without throwing", () => {
      expect(reciprocalRankFusion([], 60)).toEqual([]);
      expect(reciprocalRankFusion([[], []], 60)).toEqual([]);
    });
  });

  describe("2. Fallback when Embeddings Fail or are Unconfigured", () => {
    it("falls back to BM25-only when provider is none and includes visible notice", async () => {
      vi.mocked(db.chunk.findMany).mockResolvedValue([
        {
          id: "chunk-1",
          text: "SmartPay payments settle within 2 business days.",
          source: { id: "s1", title: "Approved Facts", type: "fact" },
        },
      ] as never);

      const unconfiguredClient: EmbeddingClient = {
        isAvailable: () => false,
        getModelName: () => "",
        getProviderName: () => "none",
        embedText: vi.fn(),
        embedBatch: vi.fn(),
      };

      const result = await retrieve("workspace-123", "settle 2 business days", {
        embeddingClient: unconfiguredClient,
      });

      expect(result.length).toBeGreaterThan(0);
      expect(result[0].chunkId).toBe("chunk-1");
      expect(result.mode).toBe("keyword");
      expect(result.notice).toBe("Semantic search unavailable, keyword search only");
      expect(unconfiguredClient.embedText).not.toHaveBeenCalled();
    });

    it("falls back silently to BM25-only when embedding call throws or rejects", async () => {
      vi.mocked(db.chunk.findMany).mockResolvedValue([
        {
          id: "chunk-1",
          text: "SmartPay payments settle within 2 business days.",
          source: { id: "s1", title: "Approved Facts", type: "fact" },
        },
      ] as never);

      const failingClient: EmbeddingClient = {
        isAvailable: () => true,
        getModelName: () => "test-embed-model",
        getProviderName: () => "openai",
        embedText: vi.fn().mockRejectedValue(new Error("Network timeout / Aborted")),
        embedBatch: vi.fn(),
      };

      const result = await retrieve("workspace-123", "settle 2 business days", {
        embeddingClient: failingClient,
      });

      // Must not throw, must return BM25 results with keyword notice
      expect(result.length).toBeGreaterThan(0);
      expect(result.mode).toBe("keyword");
      expect(result.notice).toBe("Semantic search unavailable, keyword search only");
    });

    it("falls back to BM25-only when embedText returns null", async () => {
      vi.mocked(db.chunk.findMany).mockResolvedValue([
        {
          id: "chunk-1",
          text: "SmartPay payments settle within 2 business days.",
          source: { id: "s1", title: "Approved Facts", type: "fact" },
        },
      ] as never);

      const nullClient: EmbeddingClient = {
        isAvailable: () => true,
        getModelName: () => "test-embed-model",
        getProviderName: () => "gemini",
        embedText: vi.fn().mockResolvedValue(null),
        embedBatch: vi.fn(),
      };

      const result = await retrieve("workspace-123", "settle 2 business days", {
        embeddingClient: nullClient,
      });

      expect(result.length).toBeGreaterThan(0);
      expect(result.mode).toBe("keyword");
      expect(result.notice).toBe("Semantic search unavailable, keyword search only");
    });
  });

  describe("3. No Mixing of Embedding Models", () => {
    it("enforces embeddingModel filter in pgvector SQL query to prevent comparing disparate vector spaces", async () => {
      const mockQueryRaw = vi.mocked(db.$queryRawUnsafe);
      mockQueryRaw.mockResolvedValue([
        {
          chunkId: "c-100",
          sourceId: "s-1",
          sourceTitle: "Facts",
          sourceType: "fact",
          text: "Matching chunk text",
          similarity: 0.95,
        },
      ]);

      const testVector = [0.1, 0.2, 0.3];
      const modelA = "text-embedding-3-small";

      const results = await queryVectorChunks("workspace-1", testVector, modelA, 5);

      expect(results).toHaveLength(1);
      expect(results[0].chunkId).toBe("c-100");

      // Verify raw SQL query string contains strict embeddingModel filter
      const sqlCall = mockQueryRaw.mock.calls[0];
      const sqlString = sqlCall[0] as string;
      expect(sqlString).toContain('c."embeddingModel" = $4');

      // Verify the 4th parameter passed to queryRawUnsafe is the exact model name
      expect(sqlCall[4]).toBe(modelA);
    });

    it("embedAndStoreChunks writes embeddingModel along with vector", async () => {
      const mockExecuteRaw = vi.mocked(db.$executeRawUnsafe);
      mockExecuteRaw.mockResolvedValue(1);

      const client: EmbeddingClient = {
        isAvailable: () => true,
        getModelName: () => "gemini-embedding-001",
        getProviderName: () => "gemini",
        embedText: vi.fn(),
        embedBatch: vi.fn().mockResolvedValue([[0.05, 0.15, 0.25]]),
      };

      const updated = await embedAndStoreChunks(
        [{ id: "chunk-abc", text: "Aurora Pay" }],
        client
      );

      expect(updated).toBe(1);
      expect(mockExecuteRaw).toHaveBeenCalledTimes(1);

      const executeCall = mockExecuteRaw.mock.calls[0];
      const sql = executeCall[0] as string;
      expect(sql).toContain('UPDATE chunks SET embedding = $1::vector, "embeddingModel" = $2 WHERE id = $3');
      expect(executeCall[1]).toBe("[0.05,0.15,0.25]");
      expect(executeCall[2]).toBe("gemini-embedding-001");
      expect(executeCall[3]).toBe("chunk-abc");
    });
  });

  describe("4. Expired Facts Separation", () => {
    it("retrieve excludes expired sources and queries only active sources with valid expiresAt", async () => {
      const mockFindMany = vi.mocked(db.chunk.findMany);
      mockFindMany.mockResolvedValue([]);

      const client: EmbeddingClient = {
        isAvailable: () => false,
        getModelName: () => "",
        getProviderName: () => "none",
        embedText: vi.fn(),
        embedBatch: vi.fn(),
      };

      await retrieve("ws-1", "introductory fee 0.5%", { embeddingClient: client });

      expect(mockFindMany).toHaveBeenCalledTimes(1);
      const queryArgs = mockFindMany.mock.calls[0][0] as {
        where: {
          source: {
            workspaceId?: string;
            status?: string;
            OR?: Array<{ expiresAt: null | { gt: unknown } }>;
            expiresAt?: { lte: Date };
          };
        };
      };

      // Verify workspace and active status filter
      expect(queryArgs.where.source.workspaceId).toBe("ws-1");
      expect(queryArgs.where.source.status).toBe("active");

      // Verify active source filter includes unexpired check
      expect(queryArgs.where.source.OR).toEqual([
        { expiresAt: null },
        { expiresAt: { gt: expect.any(Date) } },
      ]);
    });

    it("queryVectorChunks SQL enforces that expired sources are filtered out", async () => {
      const mockQueryRaw = vi.mocked(db.$queryRawUnsafe);
      mockQueryRaw.mockResolvedValue([]);

      await queryVectorChunks("ws-1", [0.1, 0.2], "model-xyz", 10);

      const sql = mockQueryRaw.mock.calls[0][0] as string;
      expect(sql).toContain("s.status = 'active'");
      expect(sql).toContain('(s."expiresAt" IS NULL OR s."expiresAt" > $3)');
    });

    it("findExpiredMatches exclusively queries expired sources in its separate pool", async () => {
      const mockFindMany = vi.mocked(db.chunk.findMany);
      mockFindMany.mockResolvedValue([
        {
          id: "expired-chunk-1",
          text: "Promotional introductory transaction fee of 0.5% applies in Q1 2025.",
          source: { id: "s-exp", title: "Expired Promos", type: "fact" },
        },
      ] as never);

      const expiredMatches = await findExpiredMatches("ws-1", "introductory fee 0.5%");

      expect(mockFindMany).toHaveBeenCalledTimes(1);
      const queryArgs = mockFindMany.mock.calls[0][0] as {
        where: {
          source: {
            workspaceId?: string;
            status?: string;
            OR?: Array<{ expiresAt: null | { gt: unknown } }>;
            expiresAt?: { lte: Date };
          };
        };
      };

      // Verify query is strictly for expired sources (expiresAt <= NOW)
      expect(queryArgs.where.source.expiresAt.lte).toBeInstanceOf(Date);
      expect(expiredMatches).toHaveLength(1);
      expect(expiredMatches[0].chunkId).toBe("expired-chunk-1");
    });
  });

  describe("5. Embedding API Client Mocking & Timeout Safety", () => {
    it("correctly calls OpenAI embeddings endpoint and parses embeddings response", async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: [
            { embedding: [0.1, 0.2, 0.3], index: 0 },
            { embedding: [0.4, 0.5, 0.6], index: 1 },
          ],
        }),
      });
      vi.stubGlobal("fetch", mockFetch);

      const client = new ProviderNeutralEmbeddingClient({
        provider: "openai",
        model: "text-embedding-3-small",
        apiKey: "sk-mock-key-123",
      });

      expect(client.isAvailable()).toBe(true);
      const vectors = await client.embedBatch(["first chunk", "second chunk"]);

      expect(vectors).toEqual([
        [0.1, 0.2, 0.3],
        [0.4, 0.5, 0.6],
      ]);
      expect(mockFetch).toHaveBeenCalledTimes(1);

      const [url, init] = mockFetch.mock.calls[0];
      expect(url).toBe("https://api.openai.com/v1/embeddings");
      expect(init.headers["Authorization"]).toBe("Bearer sk-mock-key-123");
      const body = JSON.parse(init.body);
      expect(body.model).toBe("text-embedding-3-small");
      expect(body.input).toEqual(["first chunk", "second chunk"]);
    });

    it("correctly calls Gemini embeddings endpoint and parses batch response", async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          embeddings: [
            { values: [0.7, 0.8, 0.9] },
          ],
        }),
      });
      vi.stubGlobal("fetch", mockFetch);

      const client = new ProviderNeutralEmbeddingClient({
        provider: "gemini",
        model: "text-embedding-004",
        apiKey: "gemini-mock-key-456",
      });

      expect(client.isAvailable()).toBe(true);
      const vectors = await client.embedBatch(["test gemini passage"]);

      expect(vectors).toEqual([[0.7, 0.8, 0.9]]);
      expect(mockFetch).toHaveBeenCalledTimes(1);

      const [url] = mockFetch.mock.calls[0];
      expect(url).toContain("generativelanguage.googleapis.com");
      expect(url).toContain("text-embedding-004:batchEmbedContents");
      expect(url).toContain("key=gemini-mock-key-456");
    });

    it("silently returns null array when API call returns 500 error without throwing", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 500,
          statusText: "Internal Server Error",
        })
      );

      const client = new ProviderNeutralEmbeddingClient({
        provider: "openai",
        model: "text-embedding-3-small",
        apiKey: "sk-mock-key-123",
      });

      const vectors = await client.embedBatch(["chunk 1", "chunk 2"]);
      expect(vectors).toEqual([null, null]);
    });

    it("silently returns null array on network timeout / abort without throwing", async () => {
      vi.useFakeTimers();
      vi.stubGlobal(
        "fetch",
        vi.fn((_url: string, init?: RequestInit) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () =>
              reject(new DOMException("The operation was aborted", "AbortError"))
            );
          })
        )
      );

      const client = new ProviderNeutralEmbeddingClient({
        provider: "openai",
        model: "text-embedding-3-small",
        apiKey: "sk-mock-key-123",
        timeoutMs: 50,
      });

      const pending = client.embedBatch(["hanging request"]);
      await vi.advanceTimersByTimeAsync(60);
      const result = await pending;

      expect(result).toEqual([null]);
    });
  });
});
