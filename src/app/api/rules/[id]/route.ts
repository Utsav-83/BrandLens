import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { appendAudit } from "@/lib/audit";
import { assertSameOrigin, requireRole } from "@/lib/guards";
import { customRuleSchema, matchCustomRule, customRuleVersionSnapshot, nextCustomRuleVersion } from "@/lib/custom-rules";
import { idParamSchema } from "@/lib/validation";
import { formatZodError } from "@/lib/zod-utils";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

async function loadRule(id: string, workspaceId: string) {
  return db.customRule.findFirst({ where: { id, workspaceId } });
}

export async function PUT(request: Request, { params }: Context) {
  const originError = assertSameOrigin(request); if (originError) return originError;
  const guard = await requireRole("admin"); if (guard.error) return guard.error;
  const { id } = await params;
  if (!idParamSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid ID parameter." }, { status: 400 });
  let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const parsed = customRuleSchema.extend({ enabled: z.boolean() }).strict().safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Validation failed", details: formatZodError(parsed.error) }, { status: 400 });
  const { enabled, ...definition } = parsed.data;
  try { matchCustomRule(definition, ""); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid rule pattern." }, { status: 400 }); }
  const current = await loadRule(id, guard.user.workspaceId);
  if (!current) return NextResponse.json({ error: "Rule not found." }, { status: 404 });
  const rule = await db.$transaction(async (tx) => {
    const version = nextCustomRuleVersion(current.version);
    const updated = await tx.customRule.update({ where: { id }, data: { ...definition, enabled, version } });
    const snapshot = customRuleVersionSnapshot(definition, enabled);
    await tx.ruleVersion.create({ data: { ruleId: id, workspaceId: guard.user.workspaceId, version, snapshot, editorId: guard.user.id } });
    await appendAudit(tx, { workspaceId: guard.user.workspaceId, actorId: guard.user.id, action: "update_custom_rule", entity: "custom_rule", entityId: id, payload: { ruleId: id, version, enabled } });
    return updated;
  });
  return NextResponse.json({ rule });
}

export async function PATCH(request: Request, { params }: Context) {
  const originError = assertSameOrigin(request); if (originError) return originError;
  const guard = await requireRole("admin"); if (guard.error) return guard.error;
  const { id } = await params;
  if (!idParamSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid ID parameter." }, { status: 400 });
  let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const parsed = z.object({ enabled: z.boolean() }).strict().safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Validation failed", details: formatZodError(parsed.error) }, { status: 400 });
  const current = await loadRule(id, guard.user.workspaceId);
  if (!current) return NextResponse.json({ error: "Rule not found." }, { status: 404 });
  const rule = await db.$transaction(async (tx) => {
    const version = nextCustomRuleVersion(current.version);
    const updated = await tx.customRule.update({ where: { id }, data: { enabled: parsed.data.enabled, version } });
    const snapshot = customRuleVersionSnapshot(updated, parsed.data.enabled);
    await tx.ruleVersion.create({ data: { ruleId: id, workspaceId: guard.user.workspaceId, version, snapshot, editorId: guard.user.id } });
    await appendAudit(tx, { workspaceId: guard.user.workspaceId, actorId: guard.user.id, action: parsed.data.enabled ? "enable_custom_rule" : "disable_custom_rule", entity: "custom_rule", entityId: id, payload: { ruleId: id, version, enabled: parsed.data.enabled } });
    return updated;
  });
  return NextResponse.json({ rule });
}

export async function DELETE(request: Request, context: Context) {
  let id: string;
  try { ({ id } = await context.params); }
  catch { return NextResponse.json({ error: "Invalid ID parameter." }, { status: 400 }); }
  // Disable is expressed as an enabled=false version update; records and history are retained.
  return PATCH(new Request(request.url, { method: "PATCH", headers: request.headers, body: JSON.stringify({ enabled: false }) }), { params: Promise.resolve({ id }) });
}
