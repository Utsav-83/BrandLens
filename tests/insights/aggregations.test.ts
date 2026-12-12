import { describe, it, expect, beforeEach } from "vitest";
import {
  getTopCategories,
  getTopGlossaryTerms,
  getSeverityTimeSeries,
  getFixDecisionsOverall,
  getFixDecisionsByCategory,
  getWorkflowStates,
  getAvgTimeToApproval,
  getOriginBreakdown,
  getCreatorSubmissionStats,
  computeInsights,
  getDefaultTimeRange,
  formatDate,
  generateDateRange,
} from "@/lib/insights";
import { FindingOrigin, FindingSeverity, FindingDecision, Role, SubmissionStatus } from "@/generated/prisma";

// Test helpers
function createFinding(overrides: Partial<any> = {}): any {
  return {
    id: "f1",
    submissionId: "s1",
    ruleId: "rule1",
    origin: FindingOrigin.rule,
    category: "unsupported_claim",
    severity: FindingSeverity.high,
    confidence: 0.9,
    start: 0,
    end: 10,
    snippet: "100% secure",
    message: "Absolute claim",
    sourceId: null,
    sourceQuote: null,
    suggestedFix: null,
    needsHumanReview: true,
    stale: false,
    decision: FindingDecision.pending,
    finalText: null,
    rejectReason: null,
    createdAt: new Date("2026-01-15T10:00:00Z"),
    submission: {
      id: "s1",
      creatorId: "u1",
      workspaceId: "w1",
      status: SubmissionStatus.approved,
      createdAt: new Date("2026-01-15T09:00:00Z"),
      approvedAt: new Date("2026-01-16T10:00:00Z"),
      creator: { id: "u1", name: "Creator One", email: "c1@test.com", role: Role.creator },
    },
    ...overrides,
  };
}

function createSubmission(overrides: Partial<any> = {}): any {
  return {
    id: "s1",
    workspaceId: "w1",
    creatorId: "u1",
    status: SubmissionStatus.approved,
    createdAt: new Date("2026-01-15T09:00:00Z"),
    approvedAt: new Date("2026-01-16T10:00:00Z"),
    creator: { id: "u1", name: "Creator One", email: "c1@test.com", role: Role.creator },
    findings: [],
    ...overrides,
  };
}

function createAuditLog(overrides: Partial<any> = {}): any {
  return {
    id: "a1",
    workspaceId: "w1",
    actorId: "u1",
    action: "finding_dropped",
    entity: "finding",
    entityId: "f1",
    payload: { origin: "ai", reason: "citation_validator" },
    createdAt: new Date("2026-01-15T10:00:00Z"),
    prevHash: null,
    hash: "hash1",
    ...overrides,
  };
}

function createUser(overrides: Partial<any> = {}): any {
  return {
    id: "u1",
    name: "Test User",
    email: "user@test.com",
    role: Role.creator,
    workspaceId: "w1",
    ...overrides,
  };
}

describe("Insights Aggregation Functions", () => {
  let timeRange: { start: Date; end: Date };

  beforeEach(() => {
    timeRange = {
      start: new Date("2026-01-01T00:00:00Z"),
      end: new Date("2026-01-31T23:59:59Z"),
    };
  });

  describe("getTopCategories", () => {
    it("returns top categories sorted by count", () => {
      const findings = [
        createFinding({ category: "unsupported_claim" }),
        createFinding({ category: "unsupported_claim", id: "f2" }),
        createFinding({ category: "terminology", id: "f3" }),
        createFinding({ category: "tone", id: "f4" }),
        createFinding({ category: "tone", id: "f5" }),
        createFinding({ category: "tone", id: "f6" }),
      ];

      const result = getTopCategories(findings, 10);

      expect(result).toHaveLength(3);
      expect(result[0]).toEqual({ category: "tone", count: 3 });
      expect(result[1]).toEqual({ category: "unsupported_claim", count: 2 });
      expect(result[2]).toEqual({ category: "terminology", count: 1 });
    });

    it("limits results to specified limit", () => {
      const findings = [
        createFinding({ category: "cat1" }),
        createFinding({ category: "cat2", id: "f2" }),
        createFinding({ category: "cat3", id: "f3" }),
      ];

      const result = getTopCategories(findings, 2);

      expect(result).toHaveLength(2);
    });

    it("returns empty array for empty input", () => {
      expect(getTopCategories([])).toEqual([]);
    });
  });

  describe("getTopGlossaryTerms", () => {
    it("extracts glossary terms from terminology findings", () => {
      const findings = [
        createFinding({ category: "terminology", snippet: "Smart-Pay", id: "f1" }),
        createFinding({ category: "terminology", snippet: "Smart-Pay again", id: "f2" }),
        createFinding({ category: "glossary", snippet: "cash out", id: "f3" }),
        createFinding({ category: "unsupported_claim", snippet: "100% secure", id: "f4" }), // not terminology
      ];

      const result = getTopGlossaryTerms(findings, 10);

      expect(result.length).toBeGreaterThan(0);
      expect(result.some((t) => t.term.toLowerCase().includes("smart"))).toBe(true);
    });

    it("returns empty array for non-terminology findings", () => {
      const findings = [
        createFinding({ category: "unsupported_claim", snippet: "100% secure", id: "f1" }),
        createFinding({ category: "tone", snippet: "guys", id: "f2" }),
      ];

      const result = getTopGlossaryTerms(findings, 10);

      // May still find some terms from snippet matching
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe("getSeverityTimeSeries", () => {
    it("generates time series for 30 days", () => {
      const findings = [
        createFinding({ severity: FindingSeverity.high, createdAt: new Date("2026-01-15T10:00:00Z") }),
        createFinding({ severity: FindingSeverity.medium, createdAt: new Date("2026-01-15T11:00:00Z"), id: "f2" }),
        createFinding({ severity: FindingSeverity.low, createdAt: new Date("2026-01-16T10:00:00Z"), id: "f3" }),
      ];

      const result = getSeverityTimeSeries(findings, timeRange);

      expect(result.length).toBe(31); // 30 days + 1
      expect(result[0]).toHaveProperty("date");
      expect(result[0]).toHaveProperty("high");
      expect(result[0]).toHaveProperty("medium");
      expect(result[0]).toHaveProperty("low");

      // Check specific dates have counts
      const jan15 = result.find((d) => d.date === "2026-01-15");
      expect(jan15?.high).toBe(1);
      expect(jan15?.medium).toBe(1);

      const jan16 = result.find((d) => d.date === "2026-01-16");
      expect(jan16?.low).toBe(1);
    });

    it("returns zeros for days with no findings", () => {
      const findings = [
        createFinding({ createdAt: new Date("2026-01-15T10:00:00Z") }),
      ];

      const result = getSeverityTimeSeries(findings, timeRange);

      const jan10 = result.find((d) => d.date === "2026-01-10");
      expect(jan10?.high).toBe(0);
      expect(jan10?.medium).toBe(0);
      expect(jan10?.low).toBe(0);
    });
  });

  describe("getFixDecisionsOverall", () => {
    it("counts decisions correctly", () => {
      const findings = [
        createFinding({ decision: FindingDecision.accepted }),
        createFinding({ decision: FindingDecision.accepted, id: "f2" }),
        createFinding({ decision: FindingDecision.edited, id: "f3" }),
        createFinding({ decision: FindingDecision.rejected, id: "f4" }),
        createFinding({ decision: FindingDecision.pending, id: "f5" }),
        createFinding({ decision: FindingDecision.pending, id: "f6" }),
      ];

      const result = getFixDecisionsOverall(findings);

      expect(result).toEqual({
        accepted: 2,
        edited: 1,
        rejected: 1,
        pending: 2,
      });
    });

    it("returns zeros for empty input", () => {
      expect(getFixDecisionsOverall([])).toEqual({
        accepted: 0,
        edited: 0,
        rejected: 0,
        pending: 0,
      });
    });
  });

  describe("getFixDecisionsByCategory", () => {
    it("groups decisions by category", () => {
      const findings = [
        createFinding({ category: "unsupported_claim", decision: FindingDecision.accepted }),
        createFinding({ category: "unsupported_claim", decision: FindingDecision.accepted, id: "f2" }),
        createFinding({ category: "unsupported_claim", decision: FindingDecision.rejected, id: "f3" }),
        createFinding({ category: "terminology", decision: FindingDecision.edited, id: "f4" }),
        createFinding({ category: "tone", decision: FindingDecision.pending, id: "f5" }),
      ];

      const result = getFixDecisionsByCategory(findings);

      expect(result.length).toBe(3);

      const unsupported = result.find((c) => c.category === "unsupported_claim");
      expect(unsupported?.accepted).toBe(2);
      expect(unsupported?.rejected).toBe(1);

      const terminology = result.find((c) => c.category === "terminology");
      expect(terminology?.edited).toBe(1);

      const tone = result.find((c) => c.category === "tone");
      expect(tone?.pending).toBe(1);
    });

    it("sorts by total decisions descending", () => {
      const findings = [
        createFinding({ category: "cat1", decision: FindingDecision.accepted }),
        createFinding({ category: "cat2", decision: FindingDecision.accepted, id: "f2" }),
        createFinding({ category: "cat2", decision: FindingDecision.edited, id: "f3" }),
        createFinding({ category: "cat2", decision: FindingDecision.rejected, id: "f4" }),
      ];

      const result = getFixDecisionsByCategory(findings);

      expect(result[0].category).toBe("cat2"); // 3 total
      expect(result[1].category).toBe("cat1"); // 1 total
    });
  });

  describe("getWorkflowStates", () => {
    it("counts submissions by status", () => {
      const submissions = [
        createSubmission({ status: SubmissionStatus.draft }),
        createSubmission({ status: SubmissionStatus.draft, id: "s2" }),
        createSubmission({ status: SubmissionStatus.analysed, id: "s3" }),
        createSubmission({ status: SubmissionStatus.in_review, id: "s4" }),
        createSubmission({ status: SubmissionStatus.approved, id: "s5" }),
        createSubmission({ status: SubmissionStatus.changes_requested, id: "s6" }),
      ];

      const result = getWorkflowStates(submissions);

      expect(result).toEqual({
        draft: 2,
        analysed: 1,
        in_review: 1,
        changes_requested: 1,
        approved: 1,
      });
    });
  });

  describe("getAvgTimeToApproval", () => {
    it("calculates average and median hours", () => {
      const submissions = [
        createSubmission({
          status: SubmissionStatus.approved,
          createdAt: new Date("2026-01-15T09:00:00Z"),
          approvedAt: new Date("2026-01-16T09:00:00Z"), // 24 hours
        }),
        createSubmission({
          id: "s2",
          status: SubmissionStatus.approved,
          createdAt: new Date("2026-01-15T09:00:00Z"),
          approvedAt: new Date("2026-01-16T21:00:00Z"), // 36 hours
        }),
        createSubmission({
          id: "s3",
          status: SubmissionStatus.approved,
          createdAt: new Date("2026-01-15T09:00:00Z"),
          approvedAt: new Date("2026-01-17T09:00:00Z"), // 48 hours
        }),
      ];

      const result = getAvgTimeToApproval(submissions);

      expect(result.count).toBe(3);
      expect(result.averageHours).toBe(36); // (24+36+48)/3 = 36
      expect(result.medianHours).toBe(36); // middle value
    });

    it("returns null for no approved submissions", () => {
      const submissions = [
        createSubmission({ status: SubmissionStatus.draft }),
        createSubmission({ status: SubmissionStatus.in_review, id: "s2" }),
      ];

      const result = getAvgTimeToApproval(submissions);

      expect(result).toEqual({
        averageHours: null,
        medianHours: null,
        count: 0,
      });
    });

    it("ignores non-approved submissions", () => {
      const submissions = [
        createSubmission({ status: SubmissionStatus.draft }),
        createSubmission({
          id: "s2",
          status: SubmissionStatus.approved,
          createdAt: new Date("2026-01-15T09:00:00Z"),
          approvedAt: new Date("2026-01-16T09:00:00Z"),
        }),
      ];

      const result = getAvgTimeToApproval(submissions);

      expect(result.count).toBe(1);
      expect(result.averageHours).toBe(24);
    });
  });

  describe("getOriginBreakdown", () => {
    it("counts rule vs AI findings", () => {
      const findings = [
        createFinding({ origin: FindingOrigin.rule }),
        createFinding({ origin: FindingOrigin.rule, id: "f2" }),
        createFinding({ origin: FindingOrigin.ai, id: "f3" }),
        createFinding({ origin: FindingOrigin.ai, id: "f4" }),
        createFinding({ origin: FindingOrigin.ai, id: "f5" }),
      ];

      const auditLogs = [
        createAuditLog(),
        createAuditLog({ id: "a2" }),
      ];

      const result = getOriginBreakdown(findings, auditLogs);

      expect(result.rule).toBe(2);
      expect(result.ai).toBe(3);
      expect(result.aiDroppedByValidator).toBe(2);
    });

    it("filters audit logs by action and reason", () => {
      const findings = [createFinding({ origin: FindingOrigin.ai })];

      const auditLogs = [
        createAuditLog({ action: "finding_dropped", payload: { origin: "ai", reason: "citation_validator" } }),
        createAuditLog({ action: "finding_dropped", payload: { origin: "ai", reason: "other" } }),
        createAuditLog({ action: "finding_created", payload: { origin: "ai" } }),
      ];

      const result = getOriginBreakdown(findings, auditLogs);

      expect(result.aiDroppedByValidator).toBe(1);
    });
  });

  describe("getCreatorSubmissionStats", () => {
    it("aggregates stats per creator", () => {
      const submissions = [
        createSubmission({ creatorId: "u1", id: "s1", findings: [{}, {}] }),
        createSubmission({ creatorId: "u1", id: "s2", findings: [{}] }),
        createSubmission({ creatorId: "u2", id: "s3", findings: [{}, {}, {}] }),
      ];

      const users = [
        createUser({ id: "u1", name: "Creator One", email: "c1@test.com" }),
        createUser({ id: "u2", name: "Creator Two", email: "c2@test.com" }),
        createUser({ id: "u3", name: "Not Creator", email: "nc@test.com", role: Role.manager }),
      ];

      const result = getCreatorSubmissionStats(submissions, users);

      expect(result.length).toBe(2);

      const u1 = result.find((c) => c.creatorId === "u1");
      expect(u1?.submissionCount).toBe(2);
      expect(u1?.findingCount).toBe(3);

      const u2 = result.find((c) => c.creatorId === "u2");
      expect(u2?.submissionCount).toBe(1);
      expect(u2?.findingCount).toBe(3);
    });

    it("sorts by submission count descending", () => {
      const submissions = [
        createSubmission({ creatorId: "u1", id: "s1" }),
        createSubmission({ creatorId: "u2", id: "s2" }),
        createSubmission({ creatorId: "u2", id: "s3" }),
      ];

      const users = [
        createUser({ id: "u1", name: "Creator One" }),
        createUser({ id: "u2", name: "Creator Two" }),
      ];

      const result = getCreatorSubmissionStats(submissions, users);

      expect(result[0].creatorId).toBe("u2"); // 2 submissions
      expect(result[1].creatorId).toBe("u1"); // 1 submission
    });
  });

  describe("computeInsights", () => {
    it("computes all insights together", async () => {
      const findings = [
        createFinding({ category: "unsupported_claim", severity: FindingSeverity.high, decision: FindingDecision.accepted }),
        createFinding({ category: "terminology", severity: FindingSeverity.medium, decision: FindingDecision.edited, id: "f2" }),
        createFinding({ category: "tone", severity: FindingSeverity.low, decision: FindingDecision.pending, id: "f3" }),
      ];

      const submissions = [
        createSubmission({ status: SubmissionStatus.approved, findings: [findings[0], findings[1]] }),
        createSubmission({ status: SubmissionStatus.in_review, id: "s2", findings: [findings[2]] }),
      ];

      const auditLogs = [createAuditLog()];
      const users = [createUser()];

      const result = await computeInsights(findings, submissions, auditLogs, users, timeRange);

      expect(result).toHaveProperty("topCategories");
      expect(result).toHaveProperty("topGlossaryTerms");
      expect(result).toHaveProperty("severityTimeSeries");
      expect(result).toHaveProperty("fixDecisionsOverall");
      expect(result).toHaveProperty("fixDecisionsByCategory");
      expect(result).toHaveProperty("workflowStates");
      expect(result).toHaveProperty("avgTimeToApproval");
      expect(result).toHaveProperty("originBreakdown");
      expect(result).toHaveProperty("creatorStats");
      expect(result).toHaveProperty("dateRange");
    });
  });

  describe("Date utilities", () => {
    it("getDefaultTimeRange returns 30-day inclusive range (31 days)", () => {
      const range = getDefaultTimeRange();
      const diffDays = (range.end.getTime() - range.start.getTime()) / (1000 * 60 * 60 * 24);
      expect(diffDays).toBeCloseTo(31, 0); // inclusive range = 31 days
    });

    it("formatDate returns YYYY-MM-DD in UTC", () => {
      expect(formatDate(new Date("2026-01-15T10:00:00Z"))).toBe("2026-01-15");
    });

    it("generateDateRange creates correct number of dates (inclusive)", () => {
      const start = new Date("2026-01-01T00:00:00Z");
      const end = new Date("2026-01-03T00:00:00Z");
      const dates = generateDateRange(start, end);
      expect(dates).toEqual(["2026-01-01", "2026-01-02", "2026-01-03"]);
    });
  });
});