import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  ArrowRight,
  CheckCircle2,
  User,
  AlertTriangle,
  AlertCircle,
  Info,
  Clock,
} from "lucide-react";
import { formatTimeAgo } from "@/lib/utils";
import { EmptyState } from "@/components/EmptyState";

export const runtime = "nodejs";

export default async function ReviewQueuePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  // Only manager, reviewer, and admin should access the review queue
  if (user.role === "creator") {
    redirect("/");
  }

  const submissions = await prisma.submission.findMany({
    where: {
      workspaceId: user.workspaceId,
      status: "in_review",
      ...(user.role === "admin" ? {} : { stages: { some: { status: "pending", stage: { requiredReviewerRole: user.role } } } }),
    },
    include: {
      creator: { select: { id: true, name: true, email: true } },
      findings: {
        where: { decision: "pending", stale: false },
        select: { severity: true },
      },
      stages: { include: { stage: { select: { name: true, order: true, requiredReviewerRole: true } } }, orderBy: { stage: { order: "asc" } } },
    },
    orderBy: { updatedAt: "asc" }, // oldest submissions first for fair FIFO review
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Reviewer Queue
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-100 text-teal-800" aria-label={`${submissions.length} submissions pending review`}>
              {submissions.length} pending
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Marketing copy is routed to its next required approval stage.
          </p>
        </div>

        <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 px-3 py-2 rounded-lg" aria-label="Current user">
          Logged in as <strong>{user.name}</strong> ({user.role})
        </div>
      </div>

      {submissions.length === 0 ? (
        <EmptyState
          icon={
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
          }
          title="Review Queue Clear"
          description="All submitted drafts have been reviewed. When creators submit drafts for review, they will appear here for manager or reviewer sign-off."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden" role="region" aria-label="Review queue table">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm" role="table">
              <thead className="bg-slate-50">
                <tr>
                  <th scope="col" className="px-6 py-3.5 font-semibold text-slate-700">
                    Draft Title
                  </th>
                  <th scope="col" className="px-6 py-3.5 font-semibold text-slate-700">
                    Channel
                  </th>
                  <th scope="col" className="px-6 py-3.5 font-semibold text-slate-700">
                    Creator
                  </th>
                  <th scope="col" className="px-6 py-3.5 font-semibold text-slate-700">
                    Open Findings
                  </th>
                  <th scope="col" className="px-6 py-3.5 font-semibold text-slate-700">Approval progress</th>
                  <th scope="col" className="px-6 py-3.5 font-semibold text-slate-700">
                    Submitted
                  </th>
                  <th scope="col" className="px-6 py-3.5 text-right font-semibold text-slate-700">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {submissions.map((sub) => {
                  const highCount = sub.findings.filter((f) => f.severity === "high").length;
                  const medCount = sub.findings.filter((f) => f.severity === "medium").length;
                  const lowCount = sub.findings.filter((f) => f.severity === "low").length;

                  return (
                    <tr key={sub.id} className="hover:bg-slate-50 transition">
                      <td className="px-6 py-4">
                        <Link
                          href={`/submissions/${sub.id}`}
                          className="font-bold text-slate-900 hover:text-teal-600 block"
                          aria-label={`Open review for ${sub.title}`}
                        >
                          {sub.title}
                        </Link>
                        <span className="text-xs text-slate-600">
                          {sub.currentText.trim().split(/\s+/).length} words
                        </span>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded text-xs font-semibold uppercase bg-slate-100 text-slate-700">
                          {sub.channel}
                        </span>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-700">
                        <div className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                          <span>{sub.creator.name}</span>
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        {sub.findings.length === 0 ? (
                          <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1" aria-label="No open findings">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            All clean
                          </span>
                        ) : (
                          <div className="flex items-center gap-1.5" aria-label={`${sub.findings.length} open findings`}>
                            {highCount > 0 && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-bold bg-red-100 text-red-800" aria-label={`${highCount} high severity findings`}>
                                <AlertTriangle className="w-3 h-3 shrink-0 text-red-700" aria-hidden="true" />
                                {highCount} High
                              </span>
                            )}
                            {medCount > 0 && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-900" aria-label={`${medCount} medium severity findings`}>
                                <AlertCircle className="w-3 h-3 shrink-0 text-amber-700" aria-hidden="true" />
                                {medCount} Med
                              </span>
                            )}
                            {lowCount > 0 && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-900" aria-label={`${lowCount} low severity findings`}>
                                <Info className="w-3 h-3 shrink-0 text-blue-700" aria-hidden="true" />
                                {lowCount} Low
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-6 py-4">
                        <ol className="flex flex-wrap gap-1.5" aria-label={`Approval stages for ${sub.title}`}>
                          {sub.stages.map((item) => (
                            <li key={item.id} className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] text-slate-800">
                              {item.status === "approved" ? <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> : item.status === "changes_requested" ? <AlertTriangle className="h-3 w-3" aria-hidden="true" /> : <Clock className="h-3 w-3" aria-hidden="true" />}
                              {item.stage.name}: {item.status.replaceAll("_", " ")}
                            </li>
                          ))}
                        </ol>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-600">
                        {formatTimeAgo(sub.updatedAt)}
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <Link
                          href={`/submissions/${sub.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded text-xs font-semibold shadow-xs focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-600 transition"
                          aria-label={`Review ${sub.title}`}
                        >
                          Review Draft
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}