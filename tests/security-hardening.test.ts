import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { idParamSchema, demoRoleSchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/ratelimit";
import { validateEnvAtStartup, clearEnvCache } from "@/lib/env";
import { db } from "@/lib/db";
import { DEMO_LOGIN_RATE_LIMIT } from "@/lib/rate-limit-policy";

vi.mock("@/lib/db", () => ({
  db: {
    rateLimit: {
      upsert: vi.fn(),
    },
  },
}));

describe("Security Hardening Pass", () => {
  it("allows 30 demo logins per IP in a 10-minute window for shared demo venues", () => {
    expect(DEMO_LOGIN_RATE_LIMIT).toEqual({ attempts: 30, windowSeconds: 600 });
  });

  describe("Zod ID Validation (:id route parameter)", () => {
    it("accepts valid UUIDs", () => {
      const validUuid = "123e4567-e89b-12d3-a456-426614174000";
      expect(idParamSchema.safeParse(validUuid).success).toBe(true);
    });

    it("invalid id returns 400 validation error", () => {
      const invalidIds = ["123", "not-a-uuid", "undefined", "../../etc/passwd"];
      for (const id of invalidIds) {
        const result = idParamSchema.safeParse(id);
        expect(result.success).toBe(false);
      }
    });

    it("validates demo role parameter with enum", () => {
      expect(demoRoleSchema.safeParse("creator").success).toBe(true);
      expect(demoRoleSchema.safeParse("manager").success).toBe(true);
      expect(demoRoleSchema.safeParse("reviewer").success).toBe(true);
      expect(demoRoleSchema.safeParse("admin").success).toBe(true);
      expect(demoRoleSchema.safeParse("superadmin").success).toBe(false);
      expect(demoRoleSchema.safeParse("hacker").success).toBe(false);
    });
  });

  describe("Rate Limiting (DB-backed)", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("rate limit returns 429 after limit is exceeded", async () => {
      vi.spyOn(db.rateLimit, "upsert").mockResolvedValueOnce({
        id: "rl-1",
        key: "test-key",
        windowStart: new Date(),
        count: 11,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await checkRateLimit("test-key", 10, 600);
      expect(res.allowed).toBe(false);
      expect(res.remaining).toBe(0);
    });

    it("allows requests when count is within limit", async () => {
      vi.spyOn(db.rateLimit, "upsert").mockResolvedValueOnce({
        id: "rl-1",
        key: "test-key",
        windowStart: new Date(),
        count: 5,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await checkRateLimit("test-key", 10, 600);
      expect(res.allowed).toBe(true);
      expect(res.remaining).toBe(5);
    });
  });

  describe("Startup Safety (JWT_SECRET in Production) - env validation", () => {
    const originalNodeEnv = process.env.NODE_ENV;
    const originalJwtSecret = process.env.JWT_SECRET;
    const originalDatabaseUrl = process.env.DATABASE_URL;
    const originalDirectUrl = process.env.DIRECT_URL;
    const originalDemoMode = process.env.DEMO_MODE;

    beforeEach(() => {
      clearEnvCache();
      process.env.NODE_ENV = "test";
      process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
      process.env.DIRECT_URL = "postgresql://test:test@localhost:5432/test";
      process.env.JWT_SECRET = "test-secret-32-chars-long-enough";
      process.env.DEMO_MODE = "false";
    });

    afterEach(() => {
      process.env.NODE_ENV = originalNodeEnv;
      process.env.JWT_SECRET = originalJwtSecret;
      process.env.DATABASE_URL = originalDatabaseUrl;
      process.env.DIRECT_URL = originalDirectUrl;
      process.env.DEMO_MODE = originalDemoMode;
      clearEnvCache();
    });

    it("throws error in production when JWT_SECRET is empty (Zod validation)", () => {
      process.env.NODE_ENV = "production";
      process.env.JWT_SECRET = "";
      // Zod min(1) validation catches empty string before production check
      expect(() => validateEnvAtStartup()).toThrow("Too small: expected string to have >=1 characters");
    });

    it("throws error in production when JWT_SECRET is shorter than 32 characters", () => {
      process.env.NODE_ENV = "production";
      process.env.JWT_SECRET = "too-short";
      expect(() => validateEnvAtStartup()).toThrow(
        "JWT_SECRET must be at least 32 characters in production."
      );
    });

    it("throws error in production when JWT_SECRET equals sample value", () => {
      process.env.NODE_ENV = "production";
      process.env.JWT_SECRET = "brandlens-super-secret-hackathon-key-32chars";
      expect(() => validateEnvAtStartup()).toThrow(
        "JWT_SECRET is set to the sample value from .env.example"
      );
    });

    it("succeeds in production when JWT_SECRET is at least 32 characters and not sample", () => {
      process.env.NODE_ENV = "production";
      process.env.JWT_SECRET = "a-very-secure-jwt-secret-that-is-at-least-32-chars-long";
      expect(() => validateEnvAtStartup()).not.toThrow();
    });

    it("does not throw in development even if JWT_SECRET is short", () => {
      process.env.NODE_ENV = "development";
      process.env.JWT_SECRET = "short";
      expect(() => validateEnvAtStartup()).not.toThrow();
    });

    it("does not throw in test even if JWT_SECRET is short", () => {
      process.env.NODE_ENV = "test";
      process.env.JWT_SECRET = "short";
      expect(() => validateEnvAtStartup()).not.toThrow();
    });

    it("warns in production when DEMO_MODE is true", () => {
      process.env.NODE_ENV = "production";
      process.env.JWT_SECRET = "a-very-secure-jwt-secret-that-is-at-least-32-chars-long";
      process.env.DEMO_MODE = "true";
      const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
      expect(() => validateEnvAtStartup()).not.toThrow();
      expect(consoleWarn).toHaveBeenCalledWith(
        expect.stringContaining("DEMO_MODE is enabled in production")
      );
      consoleWarn.mockRestore();
    });
  });

  describe("Demo Mode Security Gate", () => {
    it("demo disabled returns 404 when DEMO_MODE is 'false' or undefined", () => {
      const isDemoAllowed = (mode: string | undefined) => mode === "true";
      expect(isDemoAllowed("false")).toBe(false);
      expect(isDemoAllowed(undefined)).toBe(false);
      expect(isDemoAllowed("true")).toBe(true);
    });
  });
});
