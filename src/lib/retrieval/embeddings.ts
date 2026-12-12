/**
 * Provider-agnostic Embedding Client for dense semantic retrieval.
 * Supports OpenAI, Gemini, and None (fallback to BM25).
 * Enforces 10s timeout, never throws, and never logs keys or text.
 */

export interface EmbeddingClient {
  embedText(text: string): Promise<number[] | null>;
  embedBatch(texts: string[]): Promise<Array<number[] | null>>;
  isAvailable(): boolean;
  getModelName(): string;
  getProviderName(): string;
}

export class ProviderNeutralEmbeddingClient implements EmbeddingClient {
  private provider: string;
  private model: string;
  private apiKey: string;
  private timeoutMs: number;

  constructor(options?: {
    provider?: string;
    model?: string;
    apiKey?: string;
    timeoutMs?: number;
  }) {
    this.provider = (options?.provider ?? process.env.EMBEDDING_PROVIDER ?? "none").toLowerCase().trim();
    this.model = options?.model ?? process.env.EMBEDDING_MODEL ?? "";
    this.apiKey = options?.apiKey ?? process.env.EMBEDDING_API_KEY ?? "";
    this.timeoutMs = options?.timeoutMs ?? 10000; // 10s strict timeout
  }

  isAvailable(): boolean {
    const validProviders = ["gemini", "openai"];
    if (!validProviders.includes(this.provider)) return false;
    if (!this.apiKey || !this.apiKey.trim()) return false;
    if (!this.model || !this.model.trim()) return false;
    return true;
  }

  getModelName(): string {
    return this.model;
  }

  getProviderName(): string {
    return this.provider;
  }

  async embedText(text: string): Promise<number[] | null> {
    const results = await this.embedBatch([text]);
    return results[0] ?? null;
  }

  async embedBatch(texts: string[]): Promise<Array<number[] | null>> {
    if (!this.isAvailable() || texts.length === 0) {
      return texts.map(() => null);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      if (this.provider === "openai") {
        return await this.callOpenAI(texts, controller.signal);
      } else if (this.provider === "gemini") {
        return await this.callGemini(texts, controller.signal);
      }
      return texts.map(() => null);
    } catch {
      // Never throw, never log keys or text
      return texts.map(() => null);
    } finally {
      clearTimeout(timer);
    }
  }

  private async callOpenAI(texts: string[], signal: AbortSignal): Promise<Array<number[] | null>> {
    const res = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      signal,
      body: JSON.stringify({
        model: this.model,
        input: texts,
      }),
    });

    if (!res.ok) {
      return texts.map(() => null);
    }

    const json = (await res.json()) as {
      data?: Array<{ embedding: number[]; index: number }>;
    };

    if (!json.data || !Array.isArray(json.data)) {
      return texts.map(() => null);
    }

    const results: Array<number[] | null> = new Array(texts.length).fill(null);
    for (const item of json.data) {
      if (typeof item.index === "number" && Array.isArray(item.embedding)) {
        results[item.index] = item.embedding;
      }
    }
    return results;
  }

  private async callGemini(texts: string[], signal: AbortSignal): Promise<Array<number[] | null>> {
    const model = this.model.replace(/^models\//, "");
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:batchEmbedContents?key=${this.apiKey}`;

    const requests = texts.map((t) => ({
      model: `models/${model}`,
      content: { parts: [{ text: t }] },
    }));

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({ requests }),
    });

    if (!res.ok) {
      return texts.map(() => null);
    }

    const json = (await res.json()) as {
      embeddings?: Array<{ values: number[] }>;
    };

    if (!json.embeddings || !Array.isArray(json.embeddings)) {
      return texts.map(() => null);
    }

    return json.embeddings.map((e) => (Array.isArray(e.values) ? e.values : null));
  }
}

export const defaultEmbeddingClient = new ProviderNeutralEmbeddingClient();
