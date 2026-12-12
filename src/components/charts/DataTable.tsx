"use client";

import React from "react";

interface Column<T> {
  key: string;
  header: string;
  render?: (item: T, index: number) => React.ReactNode;
  className?: string;
  headerClassName?: string;
}

interface DataTableProps<T extends { id?: string | number }> {
  data: T[];
  columns: Column<T>[];
  title?: string;
  emptyMessage?: string;
  className?: string;
  ariaLabel?: string;
  striped?: boolean;
  hoverable?: boolean;
}

/**
 * Accessible data table with sorting and responsive design
 * Includes mobile card view fallback
 */
export function DataTable<T extends { id?: string | number }>({
  data,
  columns,
  title,
  emptyMessage = "No data available",
  className = "",
  ariaLabel,
  striped = true,
  hoverable = true,
}: DataTableProps<T>) {
  if (data.length === 0) {
    return (
      <div className={`bg-white border border-slate-200 rounded-xl p-6 ${className}`} role="region" aria-label={ariaLabel || title}>
        <div className="text-center text-slate-500 py-8">
          <svg className="w-12 h-12 mx-auto text-slate-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <p className="text-sm font-medium text-slate-900">No data available</p>
          <p className="text-xs text-slate-500 mt-1">{emptyMessage}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-white border border-slate-200 rounded-xl overflow-hidden ${className}`} role="region" aria-label={ariaLabel || title}>
      {title && (
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50">
          <h3 className="text-base font-bold text-slate-900">{title}</h3>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px]" role="table">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={`px-4 py-3 text-left text-xs font-semibold text-slate-700 uppercase tracking-wider ${col.headerClassName || ""}`}
                  style={{ minWidth: col.className?.includes("w-") ? undefined : "120px" }}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {data.map((item, rowIndex) => (
              <tr
                key={String(item.id) || rowIndex}
                className={`${hoverable ? "hover:bg-slate-50 transition-colors" : ""} ${striped && rowIndex % 2 === 1 ? "bg-slate-50" : ""}`}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`px-4 py-3 text-sm text-slate-900 ${col.className || ""}`}
                  >
                    {col.render ? col.render(item, rowIndex) : String((item as Record<string, unknown>)[col.key] ?? "")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile card view */}
      <div className="lg:hidden divide-y divide-slate-100 p-4">
        {data.map((item, rowIndex) => (
          <div key={String(item.id) || rowIndex} className="space-y-2 pb-4 last:pb-0">
            {columns.map((col) => (
              <div key={col.key} className="flex items-baseline gap-2">
                <span className="text-xs font-medium text-slate-500 w-32 flex-shrink-0 truncate">
                  {col.header}
                </span>
                <span className="text-sm font-medium text-slate-900 flex-1">
                  {col.render ? col.render(item, rowIndex) : String((item as Record<string, unknown>)[col.key] ?? "")}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Summary row component for totals
 */
export function SummaryRow({
  label,
  value,
  className = "",
}: {
  label: string;
  value: string | number;
  className?: string;
}) {
  return (
    <div className={`flex items-center justify-between px-4 py-3 bg-slate-50 border-t border-slate-200 font-semibold text-slate-900 ${className}`}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}