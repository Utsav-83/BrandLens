import { FindingSeverity, FindingOrigin, FindingDecision, Role } from "@/generated/prisma";

/**
 * Input types for aggregation functions
 */

export interface FindingWithRelations {
  id: string;
  submissionId: string;
  ruleId: string | null;
  origin: FindingOrigin;
  category: string;
  severity: FindingSeverity;
  confidence: number;
  start: number | null;
  end: number | null;
  snippet: string;
  message: string;
  sourceId: string | null;
  sourceQuote: string | null;
  suggestedFix: string | null;
  needsHumanReview: boolean;
  stale: boolean;
  decision: FindingDecision;
  finalText: string | null;
  rejectReason: string | null;
  createdAt: Date;
  submission?: {
    id: string;
    creatorId: string;
    workspaceId: string;
    status: string;
    createdAt: Date;
    approvedAt: Date | null;
    creator?: {
      id: string;
      name: string;
      email: string;
      role: Role;
    };
  };
}

export interface AuditLogEntry {
  id: string;
  workspaceId: string;
  actorId: string;
  action: string;
  entity: string;
  entityId: string;
  payload: Record<string, unknown>;
  createdAt: Date;
  prevHash: string | null;
  hash: string;
}

export interface UserWithRole {
  id: string;
  name: string;
  email: string;
  role: Role;
  workspaceId: string;
}

export interface SubmissionWithCreator {
  id: string;
  workspaceId: string;
  creatorId: string;
  status: string;
  createdAt: Date;
  approvedAt: Date | null;
  creator: {
    id: string;
    name: string;
    email: string;
    role: Role;
  };
  findings?: Array<{ id: string }>;
}

/**
 * Output types for insights
 */

export interface CategoryCount {
  category: string;
  count: number;
}

export interface GlossaryTermCount {
  term: string;
  count: number;
}

export interface SeverityTimeSeriesPoint {
  date: string; // YYYY-MM-DD
  high: number;
  medium: number;
  low: number;
}

export interface FixDecisionSummary {
  accepted: number;
  edited: number;
  rejected: number;
  pending: number;
}

export interface FixDecisionByCategory {
  category: string;
  accepted: number;
  edited: number;
  rejected: number;
  pending: number;
}

export interface WorkflowStateCounts {
  draft: number;
  analysed: number;
  in_review: number;
  changes_requested: number;
  approved: number;
}

export interface AvgTimeToApproval {
  averageHours: number | null;
  medianHours: number | null;
  count: number;
}

export interface OriginBreakdown {
  rule: number;
  ai: number;
  aiDroppedByValidator: number;
}

export interface CreatorSubmissionStats {
  creatorId: string;
  creatorName: string;
  creatorEmail: string;
  submissionCount: number;
  findingCount: number;
}

export interface InsightsData {
  topCategories: CategoryCount[];
  topGlossaryTerms: GlossaryTermCount[];
  severityTimeSeries: SeverityTimeSeriesPoint[];
  fixDecisionsOverall: FixDecisionSummary;
  fixDecisionsByCategory: FixDecisionByCategory[];
  workflowStates: WorkflowStateCounts;
  avgTimeToApproval: AvgTimeToApproval;
  originBreakdown: OriginBreakdown;
  creatorStats: CreatorSubmissionStats[];
  dateRange: {
    start: string;
    end: string;
  };
}

export interface TimeRange {
  start: Date;
  end: Date;
}

/**
 * Default time range: last 30 days (inclusive)
 */
export function getDefaultTimeRange(): TimeRange {
  const end = new Date();
  end.setUTCHours(23, 59, 59, 999);
  const start = new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
  start.setUTCHours(0, 0, 0, 0);
  return { start, end };
}

/**
 * Format date as YYYY-MM-DD
 */
export function formatDate(date: Date): string {
  // Use UTC date components for consistency
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Generate array of date strings for the last N days
 */
export function generateDateRange(start: Date, end: Date): string[] {
  const dates: string[] = [];
  const current = new Date(start);
  current.setUTCHours(0, 0, 0, 0);
  const endDate = new Date(end);
  endDate.setUTCHours(0, 0, 0, 0);

  while (current <= endDate) {
    dates.push(formatDate(current));
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return dates;
}