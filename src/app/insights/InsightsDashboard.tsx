"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  BarChart,
  LineChart,
  DonutChart,
  MetricCard,
  MetricGrid,
  DataTable,
} from "@/components/charts";
import { LoadingSkeleton } from "../../components/LoadingSkeleton";
import { ErrorState, EmptyState } from "../../components/EmptyState";
import {
  InsightsData,
} from "@/lib/insights";

interface InsightsDashboardProps {
  userRole: string;
}

// Color constants for severity
const SEVERITY_COLORS = {
  high: "#dc2626",    // red-600
  medium: "#ea580c",  // orange-600
  low: "#2563eb",     // blue-600
};

const DECISION_COLORS = {
  accepted: "#16a34a",  // green-600
  edited: "#2563eb",    // blue-600
  rejected: "#dc2626",  // red-600
  pending: "#ca8a04",   // yellow-600 (darker)
};

const ORIGIN_COLORS = {
  rule: "#0d9488",      // teal-600
  ai: "#7c3aed",        // violet-600
};

function formatNumber(n: number): string {
  return n.toLocaleString();
}

function formatHours(h: number | null): string {
  if (h === null) return "N/A";
  if (h < 1) return `${Math.round(h * 60)} min`;
  if (h < 24) return `${h.toFixed(1)} hrs`;
  return `${(h / 24).toFixed(1)} days`;
}

function formatDateRange(start: string, end: string): string {
  const startDate = new Date(start + "T00:00:00");
  const endDate = new Date(end + "T00:00:00");
  return `${startDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} – ${endDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
}

export function InsightsDashboard({ userRole }: InsightsDashboardProps) {
  const [data, setData] = useState<InsightsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [timeRange, setTimeRange] = useState(30);

  const fetchInsights = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        days: timeRange.toString(),
        includeCreatorStats: (userRole === "admin").toString(),
      });
      const response = await fetch(`/api/insights?${params}`);
      if (!response.ok) {
        if (response.status === 401) {
          window.location.href = `/login?redirect=/insights`;
          return;
        }
        if (response.status === 403) {
          throw new Error("You don't have permission to view insights");
        }
        throw new Error("Failed to fetch insights");
      }
      const result = await response.json();
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  }, [timeRange, userRole]);

  useEffect(() => {
    fetchInsights();
  }, [fetchInsights]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Governance Insights</h1>
            <p className="text-sm text-slate-500 mt-0.5">Analytics dashboard for review quality and workflow metrics</p>
          </div>
        </div>
        <LoadingSkeleton count={6} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Governance Insights</h1>
            <p className="text-sm text-slate-500 mt-0.5">Analytics dashboard for review quality and workflow metrics</p>
          </div>
        </div>
        <ErrorState
          title="Failed to load insights"
          message={error}
          onRetry={fetchInsights}
          retryLabel="Try again"
        />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Governance Insights</h1>
            <p className="text-sm text-slate-500 mt-0.5">Analytics dashboard for review quality and workflow metrics</p>
          </div>
        </div>
        <EmptyState
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          }
          title="No insights data"
          description="No findings or submissions found for the selected time range."
        />
      </div>
    );
  }

  // Transform data for charts
  const topCategoriesData = data.topCategories.map((c) => ({
    label: c.category.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()),
    value: c.count,
  }));

  const topGlossaryTermsData = data.topGlossaryTerms.map((t) => ({
    label: t.term,
    value: t.count,
  }));

  const fixDecisionsOverall = data.fixDecisionsOverall;
  const totalDecisions = fixDecisionsOverall.accepted + fixDecisionsOverall.edited + fixDecisionsOverall.rejected + fixDecisionsOverall.pending;

  const fixDecisionsSegments = [
    { label: "Accepted", value: fixDecisionsOverall.accepted, color: DECISION_COLORS.accepted },
    { label: "Edited", value: fixDecisionsOverall.edited, color: DECISION_COLORS.edited },
    { label: "Rejected", value: fixDecisionsOverall.rejected, color: DECISION_COLORS.rejected },
    { label: "Pending", value: fixDecisionsOverall.pending, color: DECISION_COLORS.pending },
  ].filter((s) => s.value > 0);

  const originSegments = [
    { label: "Rules Engine", value: data.originBreakdown.rule, color: ORIGIN_COLORS.rule },
    { label: "AI Judge", value: data.originBreakdown.ai, color: ORIGIN_COLORS.ai },
  ].filter((s) => s.value > 0);

  const fixDecisionsByCategoryData = data.fixDecisionsByCategory.map((c, index) => ({
    id: `cat-${index}`,
    category: c.category.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()),
    accepted: c.accepted,
    edited: c.edited,
    rejected: c.rejected,
    pending: c.pending,
    total: c.accepted + c.edited + c.rejected + c.pending,
    acceptRate: c.accepted + c.edited + c.rejected + c.pending > 0
      ? ((c.accepted / (c.accepted + c.edited + c.rejected + c.pending)) * 100).toFixed(1)
      : "0.0",
  }));

  const workflowStates = data.workflowStates;
  const totalSubmissions = workflowStates.draft + workflowStates.analysed + workflowStates.in_review + workflowStates.changes_requested + workflowStates.approved;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Governance Insights</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Analytics dashboard for review quality and workflow metrics
            {data.dateRange && (
              <span className="ml-2 px-2 py-0.5 bg-slate-100 text-slate-600 text-xs rounded">
                {formatDateRange(data.dateRange.start, data.dateRange.end)}
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <label htmlFor="time-range" className="text-sm font-medium text-slate-700">
            Time range:
          </label>
          <select
            id="time-range"
            value={timeRange}
            onChange={(e) => setTimeRange(Number(e.target.value))}
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            aria-label="Select time range"
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
          <button
            onClick={fetchInsights}
            disabled={loading}
            className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:opacity-50"
          >
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>
      </div>

      {/* Key Metrics Row */}
      <MetricGrid>
        <MetricCard
          label="Total Findings"
          value={formatNumber(topCategoriesData.reduce((sum, c) => sum + c.value, 0))}
          description="Across all categories"
          icon={
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          }
        />
        <MetricCard
          label="Fix Decision Rate"
          value={totalDecisions > 0 ? `${((fixDecisionsOverall.accepted + fixDecisionsOverall.edited) / totalDecisions * 100).toFixed(1)}%` : "N/A"}
          description="Accepted + Edited / Total"
          icon={
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
        />
        <MetricCard
          label="Avg Time to Approval"
          value={formatHours(data.avgTimeToApproval.averageHours)}
          description={data.avgTimeToApproval.count > 0 ? `Median: ${formatHours(data.avgTimeToApproval.medianHours)} • ${data.avgTimeToApproval.count} approvals` : "No approvals yet"}
          icon={
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
        />
        <MetricCard
          label="AI Findings Dropped"
          value={formatNumber(data.originBreakdown.aiDroppedByValidator)}
          description="By citation validator"
          icon={
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          }
        />
      </MetricGrid>

      {/* Row 1: Top Categories + Top Glossary Terms */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <BarChart
          data={topCategoriesData}
          title="Top 10 Finding Categories"
          yAxisLabel="Category"
          xAxisLabel="Number of findings"
          height={350}
          ariaLabel="Horizontal bar chart showing top 10 finding categories by count"
        />
        <BarChart
          data={topGlossaryTermsData}
          title="Top 10 Violated Glossary Terms"
          yAxisLabel="Term"
          xAxisLabel="Violation count"
          height={350}
          ariaLabel="Horizontal bar chart showing top 10 violated glossary terms by count"
        />
      </div>

      {/* Row 2: Severity Time Series */}
      <LineChart
        data={data.severityTimeSeries}
        title="Findings by Severity (Last 30 Days)"
        height={300}
        ariaLabel="Stacked area chart showing high, medium, and low severity findings over time"
      />

      {/* Row 3: Fix Decisions Overall + Origin Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DonutChart
          segments={fixDecisionsSegments}
          title="Fix Decisions: Accepted vs Edited vs Rejected"
          size={220}
          ariaLabel="Donut chart showing fix decision distribution"
        />
        <DonutChart
          segments={originSegments}
          title="Finding Origin: Rules vs AI"
          size={220}
          ariaLabel="Donut chart showing finding origin distribution"
        />
      </div>

      {/* Row 4: AI Dropped Note */}
      {data.originBreakdown.aiDroppedByValidator > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4" role="status" aria-live="polite">
          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.765 1.36-.185 2.866-1.595 2.866H4.272c-1.41 0-2.36-1.506-1.595-2.866l5.58-9.92zM10 13a.75.75 0 01.75.75v2.25a.75.75 0 01-1.5 0v-2.25A.75.75 0 0110 13zM10 7a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 7z" clipRule="evenodd" />
            </svg>
            <div>
              <p className="font-medium text-amber-900">AI Findings Dropped by Citation Validator</p>
              <p className="text-sm text-amber-800 mt-0.5">
                {data.originBreakdown.aiDroppedByValidator} AI-generated finding{data.originBreakdown.aiDroppedByValidator !== 1 ? "s" : ""} 
                {data.originBreakdown.aiDroppedByValidator === 1 ? "was" : "were"} automatically dropped because the citation validator could not verify the source quotes. 
                This helps prevent hallucinated or unverifiable findings from entering the review workflow.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Row 5: Fix Decisions by Category */}
      <DataTable
        data={fixDecisionsByCategoryData}
        title="Fix Decisions by Category"
        columns={[
          { key: "category", header: "Category", className: "font-medium" },
          { key: "accepted", header: "Accepted", className: "text-right text-green-600 font-medium" },
          { key: "edited", header: "Edited", className: "text-right text-blue-600 font-medium" },
          { key: "rejected", header: "Rejected", className: "text-right text-red-600 font-medium" },
          { key: "pending", header: "Pending", className: "text-right text-amber-600 font-medium" },
          { key: "total", header: "Total", className: "text-right font-semibold" },
          { key: "acceptRate", header: "Accept Rate", className: "text-right font-medium text-slate-700", render: (r) => `${r.acceptRate}%` },
        ]}
        ariaLabel="Fix decisions by category table"
      />

      {/* Row 6: Workflow States */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: "Draft", value: workflowStates.draft, color: "#94a3b8" },
          { label: "Analysed", value: workflowStates.analysed, color: "#3b82f6" },
          { label: "In Review", value: workflowStates.in_review, color: "#f59e0b" },
          { label: "Changes Requested", value: workflowStates.changes_requested, color: "#ef4444" },
          { label: "Approved", value: workflowStates.approved, color: "#10b981" },
        ].map((state) => (
          <MetricCard
            key={state.label}
            label={state.label}
            value={formatNumber(state.value)}
            description={totalSubmissions > 0 ? `${((state.value / totalSubmissions) * 100).toFixed(1)}% of total` : "0%"}
            className="border-l-4"
            style={{ borderLeftColor: state.color } as React.CSSProperties}
          />
        ))}
      </div>

      {/* Row 7: Creator Stats (Admin only) */}
      {userRole === "admin" && data.creatorStats.length > 0 && (
        <DataTable
          data={data.creatorStats.map((c, index) => ({ ...c, id: `creator-${c.creatorId}` }))}
          title="Per-Creator Submission Counts (Admin Only)"
          columns={[
            { key: "creatorName", header: "Creator", className: "font-medium" },
            { key: "creatorEmail", header: "Email", className: "text-slate-500" },
            { key: "submissionCount", header: "Submissions", className: "text-right font-semibold" },
            { key: "findingCount", header: "Findings", className: "text-right text-slate-700" },
          ]}
          ariaLabel="Creator submission counts table"
        />
      )}

      {userRole === "admin" && data.creatorStats.length === 0 && (
        <EmptyState
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          }
          title="No creator data"
          description="No creator submissions found in the selected time range."
        />
      )}
    </div>
  );
}