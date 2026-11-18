import { z } from "zod";

/**
 * Validated environment configuration.
 * Fails fast at startup in production if required secrets are missing or weak.
 * Never logs secret values.
 */
const EnvSchema = z.object({
  // Database
  DATABASE_URL: z.string().url(),
  DIRECT_URL: z.string().url(),
  TEST_DATABASE_URL: z.string().url().optional().or(z.literal("")),

  // Auth
  JWT_SECRET: z.string().min(1), // min(1) here; production enforces min(32) and no-sample-value
  DEMO_MODE: z.enum(["true", "false"]).default("false"),

  // LLM (optional - falls back to rules-only mode)
  LLM_PROVIDER: z.enum(["gemini", "openai", "anthropic", "groq", "none"]).default("none"),
  LLM_MODEL: z.string().optional(),
  LLM_API_KEY: z.string().optional(),

  // Embeddings (optional - falls back to BM25)
  EMBEDDING_PROVIDER: z.enum(["gemini", "openai", "none"]).default("none"),
  EMBEDDING_MODEL: z.string().optional(),
  EMBEDDING_API_KEY: z.string().optional(),

  // Node environment
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
});

// Known weak sample value from .env.example - reject in production
const WEAK_JWT_SECRET_SAMPLE = "brandlens-super-secret-hackathon-key-32chars";

let cachedEnv: z.infer<typeof EnvSchema> | null = null;

/**
 * Check if we're running in a Next.js build context (static generation).
 * During build, NODE_ENV=production but we shouldn't enforce production secrets validation.
 */
function isBuildTime(): boolean {
  // NEXT_PHASE is set by Next.js during different phases
  // "phase-production-build" = next build
  // "phase-production-server" = next start
  // "phase-development-server" = next dev
  const phase = process.env.NEXT_PHASE;
  return phase === "phase-production-build";
}

/**
 * Get validated environment config.
 * Throws on invalid config (especially in production).
 * Caches result for subsequent calls.
 */
export function getEnv(): z.infer<typeof EnvSchema> {
  if (cachedEnv) return cachedEnv;

  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  const env = parsed.data;

  // Production-specific validation: reject known weak sample secret
  // Skip during build time (static generation)
  if (env.NODE_ENV === "production" && !isBuildTime()) {
    if (env.JWT_SECRET === WEAK_JWT_SECRET_SAMPLE) {
      throw new Error("JWT_SECRET is set to the sample value from .env.example. Generate a strong random secret for production.");
    }
    if (env.JWT_SECRET.length < 32) {
      throw new Error("JWT_SECRET must be at least 32 characters in production.");
    }
    if (env.DEMO_MODE === "true") {
      // Allow but warn - demo mode in production is a conscious choice
      console.warn("DEMO_MODE is enabled in production. Demo login endpoints are accessible.");
    }
  }

  cachedEnv = env;
  return env;
}

/**
 * Get JWT secret key (validates env first).
 * In test environment, allows shorter secrets for testing.
 */
export function getJwtSecretKey(): Uint8Array {
  const env = getEnv();
  return new TextEncoder().encode(env.JWT_SECRET);
}

/**
 * Call at application startup (e.g., in a layout or middleware) to fail fast.
 * Safe to call multiple times.
 * During build (when NODE_ENV is not set to production), skips strict validation.
 */
export function validateEnvAtStartup(): void {
  // Clear cache to pick up env changes (useful for tests)
  cachedEnv = null;

  // During build time, NODE_ENV may not be set to production yet.
  // Only enforce strict validation in actual production runtime.
  const nodeEnv = process.env.NODE_ENV;
  if (nodeEnv === "production" && !isBuildTime()) {
    getEnv();
  } else {
    // In development/test/build, do lenient validation (allow optional fields to be missing)
    const parsed = EnvSchema.safeParse(process.env);
    if (!parsed.success) {
      // Only throw for critical missing values in non-production
      const issues = parsed.error.issues
        .filter((i) => ["DATABASE_URL", "DIRECT_URL", "JWT_SECRET"].includes(i.path[0] as string))
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ");
      if (issues) {
        throw new Error(`Invalid environment configuration: ${issues}`);
      }
      // Warn for other missing optional values
      console.warn("Environment validation warnings (non-production):", parsed.error.issues.map((i) => i.message).join("; "));
    }
    // parsed.data is undefined on failure, but we only reach here if success or non-critical failure
    cachedEnv = parsed.data ?? null;
  }
}

/**
 * Clear the cached env (for testing).
 */
export function clearEnvCache(): void {
  cachedEnv = null;
}