import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { GET as insightsGET } from "@/app/api/insights/route";
import { getCurrentUser } from "@/lib/auth";
import { requireRole, AUDIT_READ_ROLES } from "@/lib/guards";

// Mock dependencies
vi.mock("@/lib/db", () => ({
  db: {
    finding: {
      findMany: vi.fn(),
    },
    submission: {
      findMany: vi.fn(),
    },
    auditLog: {
      findMany: vi.fn(),
    },
    user: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock("@/lib/auth", () => ({
  getCurrentUser: vi.fn(),
}));

// Don't mock guards - use real implementation with mocked getCurrentUser
vi.mock("@/lib/insights", () => ({
  computeInsights: vi.fn(),
  getDefaultTimeRange: vi.fn(),
}));

import { db } from "@/lib/db";
import { computeInsights, getDefaultTimeRange } from "@/lib/insights";

describe("Insights API Authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDefaultTimeRange).mockReturnValue({
      start: new Date("2026-01-01T00:00:00Z"),
      end: new Date("2026-01-31T23:59:59Z"),
    });
    vi.mocked(computeInsights).mockResolvedValue({
      topCategories: [],
      topGlossaryTerms: [],
      severityTimeSeries: [],
      fixDecisionsOverall: { accepted: 0, edited: 0, rejected: 0, pending: 0 },
      fixDecisionsByCategory: [],
      workflowStates: { draft: 0, analysed: 0, in_review: 0, changes_requested: 0, approved: 0 },
      avgTimeToApproval: { averageHours: null, medianHours: null, count: 0 },
      originBreakdown: { rule: 0, ai: 0, aiDroppedByValidator: 0 },
      creatorStats: [],
      dateRange: { start: "2026-01-01", end: "2026-01-31" },
    });
    // Default mock DB responses
    vi.mocked(db.finding.findMany).mockResolvedValue([]);
    vi.mocked(db.submission.findMany).mockResolvedValue([]);
    vi.mocked(db.auditLog.findMany).mockResolvedValue([]);
    vi.mocked(db.user.findMany).mockResolvedValue([]);
  });

  it("returns 401 for unauthenticated user", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);

    const request = new NextRequest(new URL("/api/insights", "http://localhost"));
    const response = await insightsGET(request);

    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body.error).toBe("Authentication required");
  });

  it("returns 403 for creator role", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      id: "u1",
      email: "creator@test.com",
      name: "Creator",
      role: "creator",
      workspaceId: "w1",
    });

    const request = new NextRequest(new URL("/api/insights", "http://localhost"));
    const response = await insightsGET(request);

    expect(response.status).toBe(403);
  });

  it("allows manager role", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      id: "u1",
      email: "manager@test.com",
      name: "Manager",
      role: "manager",
      workspaceId: "w1",
    });

    const request = new NextRequest(new URL("/api/insights", "http://localhost"));
    const response = await insightsGET(request);

    expect(response.status).toBe(200);
  });

  it("allows reviewer role", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      id: "u1",
      email: "reviewer@test.com",
      name: "Reviewer",
      role: "reviewer",
      workspaceId: "w1",
    });

    const request = new NextRequest(new URL("/api/insights", "http://localhost"));
    const response = await insightsGET(request);

    expect(response.status).toBe(200);
  });

  it("denies legal_reviewer role (only manager, reviewer, admin allowed)", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      id: "u1",
      email: "legal@test.com",
      name: "Legal Reviewer",
      role: "legal_reviewer",
      workspaceId: "w1",
    });

    const request = new NextRequest(new URL("/api/insights", "http://localhost"));
    const response = await insightsGET(request);

    expect(response.status).toBe(403);
  });

  it("allows admin role", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      id: "u1",
      email: "admin@test.com",
      name: "Admin",
      role: "admin",
      workspaceId: "w1",
    });

    const request = new NextRequest(new URL("/api/insights", "http://localhost"));
    const response = await insightsGET(request);

    expect(response.status).toBe(200);
  });

  it("includes creator stats only for admin with includeCreatorStats=true", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      id: "u1",
      email: "admin@test.com",
      name: "Admin",
      role: "admin",
      workspaceId: "w1",
    });

    const request = new NextRequest(new URL("/api/insights?includeCreatorStats=true", "http://localhost"));
    const response = await insightsGET(request);

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toHaveProperty("creatorStats");
  });

  it("excludes creator stats for non-admin even with includeCreatorStats=true", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      id: "u1",
      email: "manager@test.com",
      name: "Manager",
      role: "manager",
      workspaceId: "w1",
    });

    const request = new NextRequest(new URL("/api/insights?includeCreatorStats=true", "http://localhost"));
    const response = await insightsGET(request);

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.creatorStats).toEqual([]);
  });
});

describe("requireRole Guard Function", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects creator role", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      id: "u1",
      email: "creator@test.com",
      name: "Creator",
      role: "creator",
      workspaceId: "w1",
    });

    const result = await requireRole(...AUDIT_READ_ROLES);
    expect(result.error).not.toBeNull();
    expect(result.error?.status).toBe(403);
  });

  it("rejects null user", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);

    const result = await requireRole(...AUDIT_READ_ROLES);
    expect(result.error).not.toBeNull();
    expect(result.error?.status).toBe(401);
  });

  it("accepts manager role", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      id: "u1",
      email: "manager@test.com",
      name: "Manager",
      role: "manager",
      workspaceId: "w1",
    });

    const result = await requireRole(...AUDIT_READ_ROLES);
    expect(result.error).toBeNull();
    expect(result.user?.role).toBe("manager");
  });

  it("accepts reviewer role", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      id: "u1",
      email: "reviewer@test.com",
      name: "Reviewer",
      role: "reviewer",
      workspaceId: "w1",
    });

    const result = await requireRole(...AUDIT_READ_ROLES);
    expect(result.error).toBeNull();
    expect(result.user?.role).toBe("reviewer");
  });

  it("accepts admin role", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      id: "u1",
      email: "admin@test.com",
      name: "Admin",
      role: "admin",
      workspaceId: "w1",
    });

    const result = await requireRole(...AUDIT_READ_ROLES);
    expect(result.error).toBeNull();
    expect(result.user?.role).toBe("admin");
  });
});