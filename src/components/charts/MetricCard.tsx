"use client";

import React from "react";

interface MetricCardProps {
  label: string;
  value: string | number;
  description?: string;
  trend?: {
    value: number;
    label: string;
    positive?: boolean;
  };
  icon?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Metric card for displaying key numbers
 * Responsive, accessible
 */
export function MetricCard({
  label,
  value,
  description,
  trend,
  icon,
  className = "",
}: MetricCardProps) {
  return (
    <div
      className={`bg-white border border-slate-200 rounded-xl p-5 shadow-xs ${className}`}
      role="region"
      aria-label={label}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
            {label}
          </p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums">{value}</p>
          {description && (
            <p className="text-xs text-slate-500 mt-1">{description}</p>
          )}
        </div>
        {icon && (
          <div className="w-10 h-10 bg-slate-100 rounded-lg flex items-center justify-center text-slate-400 flex-shrink-0" aria-hidden="true">
            {icon}
          </div>
        )}
      </div>

      {trend && (
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2">
          <span
            className={`text-xs font-semibold flex items-center gap-1 ${
              trend.positive
                ? "text-green-600"
                : "text-red-600"
            }`}
          >
            {trend.positive ? (
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
              </svg>
            ) : (
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
              </svg>
            )}
            {trend.value > 0 ? "+" : ""}{trend.value.toFixed(1)}%
            <span className="text-slate-500">{trend.label}</span>
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * Grid of metric cards
 */
export function MetricGrid({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 ${className}`}
      role="list"
      aria-label="Key metrics"
    >
      {children}
    </div>
  );
}