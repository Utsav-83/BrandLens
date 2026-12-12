import {
  FindingWithRelations,
  AuditLogEntry,
  UserWithRole,
  SubmissionWithCreator,
  CategoryCount,
  GlossaryTermCount,
  SeverityTimeSeriesPoint,
  FixDecisionSummary,
  FixDecisionByCategory,
  WorkflowStateCounts,
  AvgTimeToApproval,
  OriginBreakdown,
  CreatorSubmissionStats,
  InsightsData,
  TimeRange,
  getDefaultTimeRange,
  formatDate,
  generateDateRange,
} from "./types";

/**
 * Get top 10 finding categories by count
 */
export function getTopCategories(
  findings: FindingWithRelations[],
  limit = 10
): CategoryCount[] {
  const categoryMap = new Map<string, number>();

  for (const finding of findings) {
    const count = categoryMap.get(finding.category) || 0;
    categoryMap.set(finding.category, count + 1);
  }

  return Array.from(categoryMap.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/**
 * Extract glossary terms from findings with terminology/glossary category
 * and count violations per term
 */
export function getTopGlossaryTerms(
  findings: FindingWithRelations[],
  limit = 10
): GlossaryTermCount[] {
  const termMap = new Map<string, number>();

  for (const finding of findings) {
    // Only count terminology/glossary category findings
    if (!["terminology", "glossary"].includes(finding.category.toLowerCase())) {
      continue;
    }

    // Extract the glossary term from snippet or message
    // The snippet typically contains the offending term
    const snippet = finding.snippet.toLowerCase();

    // Common glossary term patterns to extract
    const glossaryTerms = [
      "smart-pay",
      "smart pay",
      "smartpay",
      "cash out",
      "withdraw funds",
      "e-wallet",
      "cyber wallet",
      "fast money",
      "quick cash",
      "chargeback free",
      "zero chargebacks",
      "swipe card",
      "card swipe",
      "customer rep",
      "helpdesk guy",
      "signup fee",
      "joining charge",
      "merchant portal",
      "vendor console",
      "crypto payout",
      "bitcoin rail",
      "recurring charge",
      "auto debit",
      "app crash",
      "glitch",
    ];

    for (const term of glossaryTerms) {
      if (snippet.includes(term.toLowerCase())) {
        const count = termMap.get(term) || 0;
        termMap.set(term, count + 1);
      }
    }

    // Also check ruleId for glossary terms
    if (finding.ruleId && finding.ruleId.startsWith("glossary_")) {
      const term = finding.ruleId.replace("glossary_", "").replace(/_/g, " ");
      const count = termMap.get(term) || 0;
      termMap.set(term, count + 1);
    }
  }

  return Array.from(termMap.entries())
    .map(([term, count]) => ({ term, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/**
 * Get findings by severity over time (last 30 days)
 */
export function getSeverityTimeSeries(
  findings: FindingWithRelations[],
  timeRange: TimeRange = getDefaultTimeRange()
): SeverityTimeSeriesPoint[] {
  const dateRange = generateDateRange(timeRange.start, timeRange.end);
  const dailyCounts = new Map<
    string,
    { high: number; medium: number; low: number }
  >();

  // Initialize all dates with zero counts
  for (const date of dateRange) {
    dailyCounts.set(date, { high: 0, medium: 0, low: 0 });
  }

  // Count findings by date and severity
  for (const finding of findings) {
    const findingDate = formatDate(finding.createdAt);
    if (dailyCounts.has(findingDate)) {
      const counts = dailyCounts.get(findingDate)!;
      if (finding.severity === "high") counts.high++;
      else if (finding.severity === "medium") counts.medium++;
      else if (finding.severity === "low") counts.low++;
    }
  }

  // Convert to array
  return dateRange.map((date) => ({
    date,
    ...dailyCounts.get(date)!,
  }));
}

/**
 * Get fix decisions summary (accepted vs edited vs rejected vs pending)
 */
export function getFixDecisionsOverall(
  findings: FindingWithRelations[]
): FixDecisionSummary {
  const summary: FixDecisionSummary = {
    accepted: 0,
    edited: 0,
    rejected: 0,
    pending: 0,
  };

  for (const finding of findings) {
    if (finding.decision === "accepted") summary.accepted++;
    else if (finding.decision === "edited") summary.edited++;
    else if (finding.decision === "rejected") summary.rejected++;
    else if (finding.decision === "pending") summary.pending++;
  }

  return summary;
}

/**
 * Get fix decisions by category
 */
export function getFixDecisionsByCategory(
  findings: FindingWithRelations[]
): FixDecisionByCategory[] {
  const categoryMap = new Map<string, FixDecisionByCategory>();

  for (const finding of findings) {
    const cat = finding.category;
    if (!categoryMap.has(cat)) {
      categoryMap.set(cat, {
        category: cat,
        accepted: 0,
        edited: 0,
        rejected: 0,
        pending: 0,
      });
    }
    const counts = categoryMap.get(cat)!;
    if (finding.decision === "accepted") counts.accepted++;
    else if (finding.decision === "edited") counts.edited++;
    else if (finding.decision === "rejected") counts.rejected++;
    else if (finding.decision === "pending") counts.pending++;
  }

  return Array.from(categoryMap.values()).sort(
    (a, b) =>
      b.accepted + b.edited + b.rejected + b.pending -
      (a.accepted + a.edited + a.rejected + a.pending)
  );
}

/**
 * Get workflow state counts
 */
export function getWorkflowStates(
  submissions: SubmissionWithCreator[]
): WorkflowStateCounts {
  const counts: WorkflowStateCounts = {
    draft: 0,
    analysed: 0,
    in_review: 0,
    changes_requested: 0,
    approved: 0,
  };

  for (const submission of submissions) {
    const status = submission.status as keyof WorkflowStateCounts;
    if (status in counts) {
      counts[status]++;
    }
  }

  return counts;
}

/**
 * Calculate average and median time from submission to approval
 */
export function getAvgTimeToApproval(
  submissions: SubmissionWithCreator[]
): AvgTimeToApproval {
  const approvedSubmissions = submissions.filter(
    (s) => s.status === "approved" && s.approvedAt
  );

  if (approvedSubmissions.length === 0) {
    return { averageHours: null, medianHours: null, count: 0 };
  }

  const hoursToApproval = approvedSubmissions.map((s) => {
    const created = new Date(s.createdAt).getTime();
    const approved = new Date(s.approvedAt!).getTime();
    return (approved - created) / (1000 * 60 * 60); // hours
  });

  hoursToApproval.sort((a, b) => a - b);

  const sum = hoursToApproval.reduce((a, b) => a + b, 0);
  const average = sum / hoursToApproval.length;

  const mid = Math.floor(hoursToApproval.length / 2);
  const median =
    hoursToApproval.length % 2 === 0
      ? (hoursToApproval[mid - 1] + hoursToApproval[mid]) / 2
      : hoursToApproval[mid];

  return {
    averageHours: Math.round(average * 10) / 10,
    medianHours: Math.round(median * 10) / 10,
    count: approvedSubmissions.length,
  };
}

/**
 * Get origin breakdown: rule vs AI, and AI dropped by validator
 * Note: AI dropped by validator is inferred from audit logs
 */
export function getOriginBreakdown(
  findings: FindingWithRelations[],
  auditLogs: AuditLogEntry[]
): OriginBreakdown {
  let rule = 0;
  let ai = 0;

  for (const finding of findings) {
    if (finding.origin === "rule") rule++;
    else if (finding.origin === "ai") ai++;
  }

  // Count AI findings dropped by citation validator from audit logs
  let aiDroppedByValidator = 0;
  for (const log of auditLogs) {
    if (
      log.action === "finding_dropped" &&
      log.entity === "finding" &&
      log.payload?.origin === "ai" &&
      log.payload?.reason === "citation_validator"
    ) {
      aiDroppedByValidator++;
    }
  }

  return { rule, ai, aiDroppedByValidator };
}

/**
 * Get per-creator submission counts (admin only)
 */
export function getCreatorSubmissionStats(
  submissions: SubmissionWithCreator[],
  users: UserWithRole[]
): CreatorSubmissionStats[] {
  const creatorMap = new Map<string, CreatorSubmissionStats>();

  // Initialize with all creators
  for (const user of users) {
    if (user.role === "creator") {
      creatorMap.set(user.id, {
        creatorId: user.id,
        creatorName: user.name,
        creatorEmail: user.email,
        submissionCount: 0,
        findingCount: 0,
      });
    }
  }

  // Count submissions and findings per creator
  for (const submission of submissions) {
    const creatorId = submission.creatorId;
    if (creatorMap.has(creatorId)) {
      const stats = creatorMap.get(creatorId)!;
      stats.submissionCount++;
      stats.findingCount += submission.findings?.length || 0;
    } else {
      // Creator not in users list (shouldn't happen but handle gracefully)
      creatorMap.set(creatorId, {
        creatorId,
        creatorName: submission.creator.name,
        creatorEmail: submission.creator.email,
        submissionCount: 1,
        findingCount: submission.findings?.length || 0,
      });
    }
  }

  return Array.from(creatorMap.values()).sort(
    (a, b) => b.submissionCount - a.submissionCount
  );
}

/**
 * Main aggregation function that computes all insights
 */
export async function computeInsights(
  findings: FindingWithRelations[],
  submissions: SubmissionWithCreator[],
  auditLogs: AuditLogEntry[],
  users: UserWithRole[],
  timeRange: TimeRange = getDefaultTimeRange()
): Promise<InsightsData> {
  // Filter findings by time range
  const filteredFindings = findings.filter(
    (f) => f.createdAt >= timeRange.start && f.createdAt <= timeRange.end
  );

  // Filter submissions by time range
  const filteredSubmissions = submissions.filter(
    (s) => s.createdAt >= timeRange.start && s.createdAt <= timeRange.end
  );

  // Filter audit logs by time range
  const filteredAuditLogs = auditLogs.filter(
    (a) => a.createdAt >= timeRange.start && a.createdAt <= timeRange.end
  );

  return {
    topCategories: getTopCategories(filteredFindings),
    topGlossaryTerms: getTopGlossaryTerms(filteredFindings),
    severityTimeSeries: getSeverityTimeSeries(filteredFindings, timeRange),
    fixDecisionsOverall: getFixDecisionsOverall(filteredFindings),
    fixDecisionsByCategory: getFixDecisionsByCategory(filteredFindings),
    workflowStates: getWorkflowStates(filteredSubmissions),
    avgTimeToApproval: getAvgTimeToApproval(filteredSubmissions),
    originBreakdown: getOriginBreakdown(filteredFindings, filteredAuditLogs),
    creatorStats: getCreatorSubmissionStats(filteredSubmissions, users),
    dateRange: {
      start: formatDate(timeRange.start),
      end: formatDate(timeRange.end),
    },
  };
}