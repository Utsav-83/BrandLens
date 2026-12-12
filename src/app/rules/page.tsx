import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { requireRole } from "@/lib/guards";
import { RulesEditor } from "./RulesEditor";

export const runtime = "nodejs";

export default async function RulesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const guard = await requireRole("admin");
  if (guard.error) redirect("/");
  return <main className="mx-auto max-w-6xl space-y-6 px-4 py-8"><header><h1 className="text-2xl font-bold text-slate-900">Workspace rules</h1><p className="mt-1 text-sm text-slate-600">Build deterministic checks and test them against sample copy before saving.</p></header><RulesEditor /></main>;
}
