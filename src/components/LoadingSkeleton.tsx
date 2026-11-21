"use client";

import React from "react";

export function LoadingSkeleton({ className = "", count = 3 }: { className?: string; count?: number }) {
  return (
    <div className={`space-y-4 ${className}`} aria-busy="true" aria-label="Loading content">
      {[...Array(count)].map((_, i) => (
        <div key={i} className="animate-pulse space-y-2">
          <div className="h-4 bg-slate-200 rounded w-3/4" />
          <div className="h-4 bg-slate-200 rounded w-1/2" />
          <div className="h-4 bg-slate-200 rounded w-1/3" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ columns = 6, rows = 5 }: { columns?: number; rows?: number }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden" aria-busy="true" aria-label="Loading table data">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50">
            <tr>
              {[...Array(columns)].map((_, i) => (
                <th key={i} scope="col" className="px-6 py-3.5 font-semibold text-slate-700">
                  <div className="h-4 bg-slate-200 rounded w-3/4 animate-pulse" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {[...Array(rows)].map((_, rowIdx) => (
              <tr key={rowIdx} className="animate-pulse">
                {[...Array(columns)].map((_, colIdx) => (
                  <td key={colIdx} className="px-6 py-4">
                    <div className="h-4 bg-slate-200 rounded w-3/4" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CardSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 ${count === 1 ? '' : ''}`} aria-busy="true" aria-label="Loading cards">
      {[...Array(count)].map((_, i) => (
        <div key={i} className="animate-pulse bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col justify-between transition">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="h-5 bg-slate-200 rounded w-1/4" />
              <div className="h-4 bg-slate-200 rounded w-1/6" />
            </div>
            <div>
              <div className="h-5 bg-slate-200 rounded w-3/4" />
              <div className="h-3 bg-slate-200 rounded w-1/2 mt-0.5" />
            </div>
            <div className="h-20 bg-slate-200 rounded border border-slate-200" />
          </div>
          <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
            <div className="h-3 bg-slate-200 rounded w-1/3" />
            <div className="flex items-center justify-between">
              <div className="h-6 bg-slate-200 rounded w-1/4" />
              <div className="h-6 bg-slate-200 rounded w-1/3" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden" aria-busy="true" aria-label="Loading list">
      {[...Array(count)].map((_, i) => (
        <div key={i} className="animate-pulse border-b border-slate-200 px-6 py-4 flex items-center gap-4">
          <div className="h-8 w-8 rounded-full bg-slate-200" />
          <div className="flex-1 space-y-2">
            <div className="h-4 bg-slate-200 rounded w-3/4" />
            <div className="h-3 bg-slate-200 rounded w-1/2" />
          </div>
          <div className="h-6 w-20 bg-slate-200 rounded" />
        </div>
      ))}
    </div>
  );
}