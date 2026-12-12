import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { appendAudit } from "@/lib/audit";
import { assertSameOrigin, requireRole } from "@/lib/guards";
import { customRuleSchema, matchCustomRule, customRuleVersionSnapshot } from "@/lib/custom-rules";
import { z } from "zod";
import { formatZodError } from "@/lib/zod-utils";

export const runtime = "nodejs";

function validateDefinition(body: unknown) {
  const parsed = customRuleSchema.safeParse(body);
  if (!parsed.success) return { error: NextResponse.json({ error: "Validation failed", details: formatZodError(parsed.error) }, { status: 400 }) };
  try { matchCustomRule(parsed.data, ""); }
  catch (error) { return { error: NextResponse.json({ error: error instanceof Error ? error.message : "Invalid rule pattern." }, { status: 400 }) }; }
  return { data: parsed.data };
}

export async function GET() {
  const guard = await requireRole("admin"); if (guard.error) return guard.error;
  const rules = await db.customRule.findMany({
    where: { workspaceId: guard.user.workspaceId },
    orderBy: { name: "asc" },
    include: {
      versions: { include: { editor: { select: { id: true, name: true, email: true } } }, orderBy: { version: "desc" } },
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });
  return NextResponse.json({ rules });
}

export async function POST(request: Request) {
  const originError = assertSameOrigin(request); if (originError) return originError;
  const guard = await requireRole("admin"); if (guard.error) return guard.error;
  let raw: unknown; try { raw = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const createSchema = customRuleSchema.extend({ enabled: z.boolean().default(true) }).strict();
  const createParsed = createSchema.safeParse(raw);
  if (!createParsed.success) return NextResponse.json({ error: "Validation failed", details: formatZodError(createParsed.error) }, { status: 400 });
  const { enabled, ...definition } = createParsed.data;
  const parsed = validateDefinition(definition); if (parsed.error) return parsed.error;
  const rule = await db.$transaction(async (tx) => {
    const created = await tx.customRule.create({ data: { workspaceId: guard.user.workspaceId, createdById: guard.user.id, ...parsed.data, enabled, version: 1 } });
    const snapshot = customRuleVersionSnapshot(parsed.data, enabled);
    await tx.ruleVersion.create({ data: { ruleId: created.id, workspaceId: guard.user.workspaceId, version: 1, snapshot, editorId: guard.user.id } });
    await appendAudit(tx, { workspaceId: guard.user.workspaceId, actorId: guard.user.id, action: "create_custom_rule", entity: "custom_rule", entityId: created.id, payload: { ruleId: created.id, version: 1, enabled: created.enabled } });
    return created;
  });
  return NextResponse.json({ rule }, { status: 201 });
}
