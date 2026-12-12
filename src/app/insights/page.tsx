import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { InsightsDashboard } from "./InsightsDashboard";

export const runtime = "nodejs";

export default async function InsightsPage() {
  const user = await getCurrentUser();

  // Check authentication
  if (!user) {
    redirect("/login?redirect=/insights");
  }

  // Check authorization - only manager, reviewer, legal_reviewer, admin
  const allowedRoles: string[] = ["manager", "reviewer", "legal_reviewer", "admin"];
  if (!allowedRoles.includes(user.role)) {
    redirect("/queue");
  }

  return <InsightsDashboard userRole={user.role} />;
}