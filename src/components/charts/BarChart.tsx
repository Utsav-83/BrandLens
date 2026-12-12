"use client";

import React from "react";

interface BarChartData {
  label: string;
  value: number;
  color?: string;
}

interface BarChartProps {
  data: BarChartData[];
  title: string;
  xAxisLabel?: string;
  yAxisLabel?: string;
  maxValue?: number;
  height?: number;
  showValues?: boolean;
  className?: string;
  // Accessibility
  ariaLabel?: string;
}

/**
 * Horizontal bar chart with data table for accessibility
 * Colors + labels, contrast >= 4.5:1
 * Responsive down to 375px
 */
export function BarChart({
  data,
  title,
  xAxisLabel,
  yAxisLabel,
  maxValue,
  height = 300,
  showValues = true,
  className = "",
  ariaLabel,
}: BarChartProps) {
  if (data.length === 0) {
    return (
      <div className={`bg-white border border-slate-200 rounded-xl p-6 ${className}`} role="img" aria-label={ariaLabel || `${title} - No data available`}>
        <div className="text-center text-slate-500 py-8">
          <svg className="w-12 h-12 mx-auto text-slate-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
          <p className="text-sm font-medium text-slate-900">No data available</p>
          <p className="text-xs text-slate-500 mt-1">No findings match the current filters</p>
        </div>
      </div>
    );
  }

  const computedMaxValue = maxValue || Math.max(...data.map((d) => d.value), 1);
  const barHeight = Math.max(28, Math.min(44, (height - 60) / data.length));
  const chartWidth = 400; // Base width for calculations

  // Color palette with good contrast (WCAG AA 4.5:1 on white)
  const defaultColors = [
    "#0d9488", // teal-600
    "#2563eb", // blue-600
    "#7c3aed", // violet-600
    "#db2777", // pink-600
    "#ea580c", // orange-600
    "#16a34a", // green-600
    "#dc2626", // red-600
    "#0891b2", // cyan-600
    "#9333ea", // purple-600
    "#ca8a04", // yellow-600 (darker for contrast)
  ];

  const sortedData = [...data].sort((a, b) => b.value - a.value);

  return (
    <div className={`bg-white border border-slate-200 rounded-xl p-6 ${className}`}>
      <div className="mb-4">
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
        {xAxisLabel && <p className="text-xs text-slate-500 mt-0.5">{xAxisLabel}</p>}
      </div>

      <div className="overflow-x-auto" style={{ maxHeight: height }} role="img" aria-label={ariaLabel || title}>
        <table className="w-full min-w-[400px]" role="table" aria-label={title}>
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-slate-700 uppercase tracking-wider">
                {yAxisLabel || "Category"}
              </th>
              <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-slate-700 uppercase tracking-wider w-[60%]">
                Count
              </th>
              {showValues && (
                <th scope="col" className="px-4 py-2.5 text-right text-xs font-semibold text-slate-700 uppercase tracking-wider w-20">
                  Value
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sortedData.map((item, index) => {
              const color = item.color || defaultColors[index % defaultColors.length];
              const percentage = (item.value / computedMaxValue) * 100;
              return (
                <tr key={item.label} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-2.5 text-sm font-medium text-slate-900 truncate max-w-[200px]" title={item.label}>
                    {item.label}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="relative h-6" role="progressbar" aria-valuenow={item.value} aria-valuemin={0} aria-valuemax={computedMaxValue} aria-label={`${item.label}: ${item.value}`}>
                      <div
                        className="absolute inset-0 bg-slate-100 rounded"
                        aria-hidden="true"
                      />
                      <div
                        className="absolute left-0 top-0 bottom-0 rounded"
                        style={{ width: `${percentage}%`, backgroundColor: color }}
                        aria-hidden="true"
                      />
                    </div>
                  </td>
                  {showValues && (
                    <td className="px-4 py-2.5 text-right text-sm font-semibold text-slate-700 w-20">
                      {item.value.toLocaleString()}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Data summary for screen readers and fallback - OUTSIDE the chart container */}
      <details className="mt-4">
        <summary className="text-xs text-slate-500 cursor-pointer hover:text-slate-700 select-none">
          View data table
        </summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[400px] text-xs" role="table" aria-label={`${title} data table`}>
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th scope="col" className="px-3 py-2 text-left font-semibold text-slate-700">{yAxisLabel || "Category"}</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold text-slate-700">Count</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedData.map((item) => (
                <tr key={item.label}>
                  <td className="px-3 py-2 text-slate-900">{item.label}</td>
                  <td className="px-3 py-2 text-right font-medium text-slate-700">{item.value.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}