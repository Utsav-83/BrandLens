import { describe, it, expect } from "vitest";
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
} from "@/lib/insights";
import { FindingOrigin, FindingSeverity, FindingDecision, Role, SubmissionStatus } from "@/generated/prisma";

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

describe("Empty Data Handling", () => {
  // Use a fixed time range for consistent tests
  const fixedTimeRange = {
    start: new Date("2026-01-01T00:00:00Z"),
    end: new Date("2026-01-31T23:59:59Z"),
  };

  it("getTopCategories returns empty array for empty input", () => {
    expect(getTopCategories([])).toEqual([]);
  });

  it("getTopGlossaryTerms returns empty array for empty input", () => {
    expect(getTopGlossaryTerms([])).toEqual([]);
  });

  it("getSeverityTimeSeries returns 31 days of zeros for empty input", () => {
    const result = getSeverityTimeSeries([], fixedTimeRange);
    expect(result.length).toBe(31);
    expect(result.every((d) => d.high === 0 && d.medium === 0 && d.low === 0)).toBe(true);
  });

  it("getFixDecisionsOverall returns all zeros for empty input", () => {
    expect(getFixDecisionsOverall([])).toEqual({
      accepted: 0,
      edited: 0,
      rejected: 0,
      pending: 0,
    });
  });

  it("getFixDecisionsByCategory returns empty array for empty input", () => {
    expect(getFixDecisionsByCategory([])).toEqual([]);
  });

  it("getWorkflowStates returns all zeros for empty input", () => {
    expect(getWorkflowStates([])).toEqual({
      draft: 0,
      analysed: 0,
      in_review: 0,
      changes_requested: 0,
      approved: 0,
    });
  });

  it("getAvgTimeToApproval returns nulls for empty input", () => {
    expect(getAvgTimeToApproval([])).toEqual({
      averageHours: null,
      medianHours: null,
      count: 0,
    });
  });

  it("getOriginBreakdown returns zeros for empty input", () => {
    expect(getOriginBreakdown([], [])).toEqual({
      rule: 0,
      ai: 0,
      aiDroppedByValidator: 0,
    });
  });

  it("getCreatorSubmissionStats returns empty array for empty input", () => {
    expect(getCreatorSubmissionStats([], [])).toEqual([]);
  });

  it("getCreatorSubmissionStats handles creators with no submissions", () => {
    const users = [
      createUser({ id: "u1", name: "Creator One", role: Role.creator }),
      createUser({ id: "u2", name: "Creator Two", role: Role.creator }),
      createUser({ id: "u3", name: "Manager", role: Role.manager }),
    ];
    const result = getCreatorSubmissionStats([], users);
    expect(result.length).toBe(2); // only creators
    expect(result.every((c) => c.submissionCount === 0 && c.findingCount === 0)).toBe(true);
  });

  it("computeInsights handles all empty inputs gracefully", async () => {
    const result = await computeInsights([], [], [], [], fixedTimeRange);

    expect(result.topCategories).toEqual([]);
    expect(result.topGlossaryTerms).toEqual([]);
    expect(result.severityTimeSeries.length).toBe(31);
    expect(result.fixDecisionsOverall).toEqual({ accepted: 0, edited: 0, rejected: 0, pending: 0 });
    expect(result.fixDecisionsByCategory).toEqual([]);
    expect(result.workflowStates).toEqual({ draft: 0, analysed: 0, in_review: 0, changes_requested: 0, approved: 0 });
    expect(result.avgTimeToApproval).toEqual({ averageHours: null, medianHours: null, count: 0 });
    expect(result.originBreakdown).toEqual({ rule: 0, ai: 0, aiDroppedByValidator: 0 });
    expect(result.creatorStats).toEqual([]);
    // dateRange should match the input timeRange
    expect(result.dateRange).toEqual({
      start: "2026-01-01",
      end: "2026-01-31",
    });
  });

  it("computeInsights handles findings outside time range", async () => {
    const oldFinding = createFinding({
      createdAt: new Date("2025-01-15T10:00:00Z"), // Outside range
    });
    const recentFinding = createFinding({
      id: "f2",
      createdAt: new Date("2026-01-15T10:00:00Z"), // Inside range
    });

    const result = await computeInsights([oldFinding, recentFinding], [], [], [], fixedTimeRange);

    // Only recent finding should be counted
    expect(result.topCategories.length).toBe(1);
    expect(result.topCategories[0].count).toBe(1);
  });

  it("getSeverityTimeSeries handles findings at boundary dates", () => {
    const startFinding = createFinding({
      createdAt: new Date(fixedTimeRange.start.getTime()),
    });
    const endFinding = createFinding({
      id: "f2",
      createdAt: new Date(fixedTimeRange.end.getTime()),
    });

    const result = getSeverityTimeSeries([startFinding, endFinding], fixedTimeRange);

    const startDateStr = formatDate(fixedTimeRange.start);
    const endDateStr = formatDate(fixedTimeRange.end);

    const startDate = result.find((d) => d.date === startDateStr);
    const endDate = result.find((d) => d.date === endDateStr);

    expect(startDate?.high).toBe(1);
    expect(endDate?.high).toBe(1);
  });
});