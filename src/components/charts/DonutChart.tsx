"use client";

import React from "react";

interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  segments: DonutSegment[];
  title: string;
  size?: number;
  className?: string;
  ariaLabel?: string;
  showTotal?: boolean;
  totalLabel?: string;
}

/**
 * Donut chart with data table for accessibility
 * Colors + labels, contrast >= 4.5:1
 * Responsive down to 375px
 */
export function DonutChart({
  segments,
  title,
  size = 200,
  className = "",
  ariaLabel,
  showTotal = true,
  totalLabel = "Total",
}: DonutChartProps) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);

  if (total === 0 || segments.length === 0) {
    return (
      <div className={`bg-white border border-slate-200 rounded-xl p-6 ${className}`} role="img" aria-label={ariaLabel || `${title} - No data available`}>
        <div className="text-center text-slate-500 py-8">
          <svg className="w-12 h-12 mx-auto text-slate-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
          <p className="text-sm font-medium text-slate-900">No data available</p>
          <p className="text-xs text-slate-500 mt-1">No decisions recorded in the selected time range</p>
        </div>
      </div>
    );
  }

  // Calculate path data for each segment
  let currentAngle = -90; // Start at top
  const paths = segments.map((segment) => {
    const percentage = segment.value / total;
    const angle = percentage * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + angle;
    currentAngle = endAngle;

    const startRad = (startAngle * Math.PI) / 180;
    const endRad = (endAngle * Math.PI) / 180;

    const x1 = 50 + 40 * Math.cos(startRad);
    const y1 = 50 + 40 * Math.sin(startRad);
    const x2 = 50 + 40 * Math.cos(endRad);
    const y2 = 50 + 40 * Math.sin(endRad);

    const largeArcFlag = angle > 180 ? 1 : 0;

    const path = `M50,50 L${x1},${y1} A40,40 0 ${largeArcFlag},1 ${x2},${y2} Z`;

    return { path, percentage, startAngle, endAngle };
  });

  return (
    <div className={`bg-white border border-slate-200 rounded-xl p-6 ${className}`}>
      <div className="mb-4">
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
      </div>

      <div className="flex flex-col md:flex-row items-center justify-center gap-6">
        {/* Donut SVG */}
        <div className="relative" style={{ width: size, height: size }} role="img" aria-label={ariaLabel || title} aria-describedby={`${title}-desc`}>
          <svg
            viewBox="0 0 100 100"
            className="w-full h-full"
            role="img"
            aria-label={`${title} donut chart`}
          >
            {paths.map(({ path, percentage }, i) => (
              <path
                key={i}
                d={path}
                fill={segments[i].color}
                stroke="white"
                strokeWidth="2"
                aria-hidden="true"
              />
            ))}

            {/* Center circle for donut effect */}
            <circle cx="50" cy="50" r="28" fill="white" aria-hidden="true" />

            {/* Total in center */}
            {showTotal && (
              <text
                x="50"
                y="48"
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="16"
                fontWeight="bold"
                fill="#1e293b"
                aria-hidden="true"
              >
                {total.toLocaleString()}
              </text>
            )}
          </svg>

          {showTotal && (
            <div
              className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"
              aria-hidden="true"
            >
              <span className="text-xs text-slate-500 font-medium">{totalLabel}</span>
            </div>
          )}
        </div>

        {/* Legend + Data Table */}
        <div className="w-full md:w-1/2 min-w-[200px]">
          <div className="space-y-2" role="list" aria-label={`${title} legend`}>
            {segments.map((segment, i) => (
              <div
                key={i}
                className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-slate-50 transition-colors"
                role="listitem"
              >
                <span
                  className="w-3 h-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: segment.color }}
                  aria-hidden="true"
                />
                <span className="text-sm font-medium text-slate-900 truncate flex-1" title={segment.label}>
                  {segment.label}
                </span>
                <span className="text-sm font-semibold text-slate-700 whitespace-nowrap">
                  {segment.value.toLocaleString()}
                </span>
                <span className="text-xs text-slate-500 whitespace-nowrap">
                  {((segment.value / total) * 100).toFixed(1)}%
                </span>
              </div>
            ))}
          </div>

          {/* Summary stats */}
          <div className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-2 gap-2 text-xs">
            <div>
              <div className="text-slate-500">{totalLabel}</div>
              <div className="font-semibold text-slate-900">{total.toLocaleString()}</div>
            </div>
            <div>
              <div className="text-slate-500">Categories</div>
              <div className="font-semibold text-slate-900">{segments.length}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Data table for accessibility - OUTSIDE the chart container */}
      <details className="mt-4">
        <summary className="text-xs text-slate-500 cursor-pointer hover:text-slate-700 select-none">
          View data table
        </summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[300px] text-xs" role="table" aria-label={`${title} data table`}>
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th scope="col" className="px-3 py-2 text-left font-semibold text-slate-700">Category</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold text-slate-700">Count</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold text-slate-700">Percentage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {segments.map((segment, i) => (
                <tr key={i} style={{ borderLeft: `3px solid ${segment.color}` }}>
                  <td className="px-3 py-2 text-slate-900">{segment.label}</td>
                  <td className="px-3 py-2 text-right font-medium text-slate-700">{segment.value.toLocaleString()}</td>
                  <td className="px-3 py-2 text-right font-medium text-slate-700">{((segment.value / total) * 100).toFixed(1)}%</td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-semibold">
                <td className="px-3 py-2 text-slate-900">Total</td>
                <td className="px-3 py-2 text-right text-slate-700">{total.toLocaleString()}</td>
                <td className="px-3 py-2 text-right text-slate-700">100%</td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>

      <div id={`${title}-desc`} className="sr-only">
        Donut chart showing {title.toLowerCase()}. {segments.map(s => `${s.label}: ${s.value} (${((s.value/total)*100).toFixed(1)}%)`).join(', ')}. Total: ${total}. Data table available for detailed values.
      </div>
    </div>
  );
}