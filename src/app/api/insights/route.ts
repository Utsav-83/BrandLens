import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole, AUDIT_READ_ROLES } from "@/lib/guards";
import { computeInsights, getDefaultTimeRange } from "@/lib/insights";
import { FindingOrigin, FindingDecision, Role } from "@/generated/prisma";

export const runtime = "nodejs";

// GET /api/insights: manager, reviewer, and admin only
export async function GET(request: Request) {
  const guard = await requireRole(...AUDIT_READ_ROLES);
  if (guard.error) return guard.error;
  const user = guard.user;

  const { searchParams } = new URL(request.url);
  const days = Math.max(1, Math.min(365, parseInt(searchParams.get("days") || "30", 10)));
  const includeCreatorStats = searchParams.get("includeCreatorStats") === "true";

  const timeRange = getDefaultTimeRange();
  timeRange.start.setDate(timeRange.start.getDate() - (days - 30));

  try {
    // Fetch findings with submission and creator info
    const findings = await db.finding.findMany({
      where: {
        submission: {
          workspaceId: user.workspaceId,
        },
        createdAt: {
          gte: timeRange.start,
          lte: timeRange.end,
        },
      },
      include: {
        submission: {
          include: {
            creator: {
              select: { id: true, name: true, email: true, role: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // Fetch submissions
    const submissions = await db.submission.findMany({
      where: {
        workspaceId: user.workspaceId,
        createdAt: {
          gte: timeRange.start,
          lte: timeRange.end,
        },
      },
      include: {
        creator: {
          select: { id: true, name: true, email: true, role: true },
        },
        findings: true,
      },
      orderBy: { createdAt: "desc" },
    });

    // Fetch audit logs for AI dropped count
    const auditLogs = await db.auditLog.findMany({
      where: {
        workspaceId: user.workspaceId,
        createdAt: {
          gte: timeRange.start,
          lte: timeRange.end,
        },
        action: "finding_dropped",
      },
      orderBy: { createdAt: "desc" },
    });

    // Fetch users for creator stats
    const users = await db.user.findMany({
      where: { workspaceId: user.workspaceId },
      select: { id: true, name: true, email: true, role: true, workspaceId: true },
    });

    // Compute insights
    const insights = await computeInsights(
      findings as any,
      submissions as any,
      auditLogs as any,
      users as any,
      timeRange
    );

    // Only include creator stats if requested and user is admin
    if (!includeCreatorStats || user.role !== "admin") {
      insights.creatorStats = [];
    }

    return NextResponse.json(insights);
  } catch (error) {
    console.error("Error fetching insights:", error);
    return NextResponse.json(
      { error: "Failed to fetch insights data." },
      { status: 500 }
    );
  }
}