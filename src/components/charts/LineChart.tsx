"use client";

import React from "react";

interface TimeSeriesPoint {
  date: string; // YYYY-MM-DD
  high: number;
  medium: number;
  low: number;
}

interface LineChartProps {
  data: TimeSeriesPoint[];
  title: string;
  height?: number;
  className?: string;
  ariaLabel?: string;
}

/**
 * Stacked area line chart for severity over time
 * Colors + labels, contrast >= 4.5:1
 * Responsive down to 375px
 * Includes data table for accessibility
 */
export function LineChart({
  data,
  title,
  height = 250,
  className = "",
  ariaLabel,
}: LineChartProps) {
  if (data.length === 0) {
    return (
      <div className={`bg-white border border-slate-200 rounded-xl p-6 ${className}`} role="img" aria-label={ariaLabel || `${title} - No data available`}>
        <div className="text-center text-slate-500 py-8">
          <svg className="w-12 h-12 mx-auto text-slate-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
          <p className="text-sm font-medium text-slate-900">No data available</p>
          <p className="text-xs text-slate-500 mt-1">No findings in the selected time range</p>
        </div>
      </div>
    );
  }

  // Calculate max value for scaling
  const maxValue = Math.max(
    1,
    ...data.flatMap((d) => [d.high, d.medium, d.low])
  );

  const points = data.map((d, i) => ({
    x: (i / (data.length - 1 || 1)) * 100,
    highY: 100 - (d.high / maxValue) * 90,
    mediumY: 100 - ((d.high + d.medium) / maxValue) * 90,
    lowY: 100 - ((d.high + d.medium + d.low) / maxValue) * 90,
    date: d.date,
    high: d.high,
    medium: d.medium,
    low: d.low,
  }));

  // Format date for display
  const formatDisplayDate = (dateStr: string) => {
    const date = new Date(dateStr + "T00:00:00");
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  // Generate x-axis labels (show every nth label to avoid crowding)
  const labelStep = Math.max(1, Math.ceil(data.length / 8));
  const xLabels = data
    .filter((_, i) => i % labelStep === 0 || i === data.length - 1)
    .map((d) => formatDisplayDate(d.date));

  // SVG path generators
  const generatePath = (getY: (p: typeof points[0]) => number) => {
    if (points.length < 2) return "";
    return `M${points[0].x},${getY(points[0])} ` +
      points.slice(1).map((p) => `L${p.x},${getY(p)}`).join(" ");
  };

  const highPath = generatePath((p) => p.highY);
  const mediumPath = generatePath((p) => p.mediumY);
  const lowPath = generatePath((p) => p.lowY);

  // Colors with WCAG AA contrast on white
  const HIGH_COLOR = "#dc2626";    // red-600
  const MEDIUM_COLOR = "#ea580c";  // orange-600
  const LOW_COLOR = "#2563eb";     // blue-600

  return (
    <div className={`bg-white border border-slate-200 rounded-xl p-6 ${className}`}>
      <div className="mb-4">
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500 mt-0.5">Stacked area: High (red) + Medium (orange) + Low (blue)</p>
      </div>

      <div className="relative" style={{ height }} role="img" aria-label={ariaLabel || title} aria-describedby={`${title}-desc`}>
        {/* SVG Chart */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="w-full h-full"
          role="img"
          aria-label={`${title} chart`}
        >
          <defs>
            <linearGradient id="high-gradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={HIGH_COLOR} stopOpacity="0.3" />
              <stop offset="100%" stopColor={HIGH_COLOR} stopOpacity="0.05" />
            </linearGradient>
            <linearGradient id="medium-gradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={MEDIUM_COLOR} stopOpacity="0.3" />
              <stop offset="100%" stopColor={MEDIUM_COLOR} stopOpacity="0.05" />
            </linearGradient>
            <linearGradient id="low-gradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={LOW_COLOR} stopOpacity="0.3" />
              <stop offset="100%" stopColor={LOW_COLOR} stopOpacity="0.05" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          <g stroke="#e2e8f0" strokeWidth="0.5" aria-hidden="true">
            {[25, 50, 75].map((y) => (
              <line key={y} x1="0" x2="100" y1={y} y2={y} />
            ))}
            {Array.from({ length: 5 }).map((_, i) => (
              <line key={i} x1={i * 25} x2={i * 25} y1="0" y2="100" />
            ))}
          </g>

          {/* Stacked areas (bottom to top: low, medium, high) */}
          <path
            d={lowPath + ` L${points[points.length - 1].x},100 L${points[0].x},100 Z`}
            fill="url(#low-gradient)"
            stroke={LOW_COLOR}
            strokeWidth="1.5"
            fillOpacity="0.8"
            aria-hidden="true"
          />
          <path
            d={mediumPath + ` L${points[points.length - 1].x},100 L${points[0].x},100 Z`}
            fill="url(#medium-gradient)"
            stroke={MEDIUM_COLOR}
            strokeWidth="1.5"
            fillOpacity="0.8"
            aria-hidden="true"
          />
          <path
            d={highPath + ` L${points[points.length - 1].x},100 L${points[0].x},100 Z`}
            fill="url(#high-gradient)"
            stroke={HIGH_COLOR}
            strokeWidth="1.5"
            fillOpacity="0.8"
            aria-hidden="true"
          />

          {/* Lines on top for clarity */}
          <path d={highPath} stroke={HIGH_COLOR} strokeWidth="2" fill="none" aria-hidden="true" />
          <path d={mediumPath} stroke={MEDIUM_COLOR} strokeWidth="2" fill="none" aria-hidden="true" />
          <path d={lowPath} stroke={LOW_COLOR} strokeWidth="2" fill="none" aria-hidden="true" />

          {/* Data points */}
          {points.map((p, i) => (
            <g key={i} aria-hidden="true">
              <circle cx={p.x} cy={p.highY} r={3} fill={HIGH_COLOR} stroke="white" strokeWidth={1.5} />
              <circle cx={p.x} cy={p.mediumY} r={3} fill={MEDIUM_COLOR} stroke="white" strokeWidth={1.5} />
              <circle cx={p.x} cy={p.lowY} r={3} fill={LOW_COLOR} stroke="white" strokeWidth={1.5} />
            </g>
          ))}
        </svg>

        {/* X-axis labels */}
        <div className="flex justify-between px-2 mt-2 text-xs text-slate-500" aria-hidden="true">
          {xLabels.map((label, i) => (
            <span key={i} style={{ left: `${(i / (xLabels.length - 1 || 1)) * 100}%` }}>
              {label}
            </span>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 mt-4" role="list" aria-label="Severity legend">
        <div className="flex items-center gap-1.5" role="listitem">
          <span className="w-3 h-3 rounded bg-red-600" aria-hidden="true" />
          <span className="text-xs font-medium text-slate-700">High</span>
        </div>
        <div className="flex items-center gap-1.5" role="listitem">
          <span className="w-3 h-3 rounded bg-orange-600" aria-hidden="true" />
          <span className="text-xs font-medium text-slate-700">Medium</span>
        </div>
        <div className="flex items-center gap-1.5" role="listitem">
          <span className="w-3 h-3 rounded bg-blue-600" aria-hidden="true" />
          <span className="text-xs font-medium text-slate-700">Low</span>
        </div>
      </div>

      {/* Data table for accessibility - OUTSIDE the chart container */}
      <details className="mt-4">
        <summary className="text-xs text-slate-500 cursor-pointer hover:text-slate-700 select-none">
          View data table
        </summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[400px] text-xs" role="table" aria-label={`${title} data table`}>
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th scope="col" className="px-3 py-2 text-left font-semibold text-slate-700">Date</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold text-slate-700 text-red-600">High</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold text-slate-700 text-orange-600">Medium</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold text-slate-700 text-blue-600">Low</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold text-slate-700">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((d) => (
                <tr key={d.date}>
                  <td className="px-3 py-2 text-slate-900">{formatDisplayDate(d.date)}</td>
                  <td className="px-3 py-2 text-right font-medium text-red-600">{d.high}</td>
                  <td className="px-3 py-2 text-right font-medium text-orange-600">{d.medium}</td>
                  <td className="px-3 py-2 text-right font-medium text-blue-600">{d.low}</td>
                  <td className="px-3 py-2 text-right font-semibold text-slate-700">{d.high + d.medium + d.low}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      <div id={`${title}-desc`} className="sr-only">
        Stacked area chart showing findings by severity over time. High severity in red, medium in orange, low in blue.
        Data table available for detailed values.
      </div>
    </div>
  );
}

function formatDisplayDate(dateStr: string): string {
  const date = new Date(dateStr + "T00:00:00");
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}