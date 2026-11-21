"use client";

import React from "react";
import Link from "next/link";

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: {
    label: string;
    href: string;
    variant?: "primary" | "secondary";
  };
  className?: string;
}

export function EmptyState({ icon, title, description, action, className = "" }: EmptyStateProps) {
  return (
    <div className={`bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4 ${className}`}>
      <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-400">
        {icon}
      </div>
      <h3 className="text-base font-bold text-slate-900">{title}</h3>
      <p className="text-xs text-slate-600 max-w-md mx-auto">{description}</p>
      {action && (
        <div className="pt-2">
          <Link
            href={action.href}
            className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg shadow-xs transition ${
              action.variant === "primary"
                ? "bg-teal-600 hover:bg-teal-700 text-white"
                : "bg-white hover:bg-slate-50 text-slate-700 border border-slate-300"
            }`}
          >
            {action.label}
          </Link>
        </div>
      )}
    </div>
  );
}

interface ErrorStateProps {
  title: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({ title, message, onRetry, retryLabel = "Try again", className = "" }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={`p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3 text-red-900 text-sm ${className}`}
    >
      <div className="flex items-center gap-2">
        <svg className="w-5 h-5 text-red-600 shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.707 1.707a1 1 0 001.414 1.414L10 11.414l1.707 1.707a1 1 0 001.414-1.414L11.414 10l1.707-1.707a1 1 0 00-1.414-1.414L10 8.586 8.293 6.893a1 1 0 00-1.414 1.414L8.586 10 6.893 11.707a1 1 0 001.414 1.414z" clipRule="evenodd" />
        </svg>
        <div>
          <div className="font-semibold">{title}</div>
          <div className="text-xs text-red-800 mt-0.5">{message}</div>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-2.5 py-1 bg-red-100 hover:bg-red-200 text-red-900 rounded font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-red-600 transition flex-shrink-0 mt-0.5"
        >
          {retryLabel}
        </button>
      )}
    </div>
  );
}