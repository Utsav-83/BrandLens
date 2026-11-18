import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, requireRole } from "@/lib/guards";
import { customRuleSchema, matchCustomRule } from "@/lib/custom-rules";
import { formatZodError } from "@/lib/zod-utils";

export const runtime = "nodejs";
const testSchema = z.object({ rule: customRuleSchema.extend({ enabled: z.boolean().optional() }), sampleText: z.string().max(100_000) }).strict();

export async function POST(request: Request) {
  const originError = assertSameOrigin(request); if (originError) return originError;
  const guard = await requireRole("admin"); if (guard.error) return guard.error;
  let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const parsed = testSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Validation failed", details: formatZodError(parsed.error) }, { status: 400 });
  try {
    const matches = matchCustomRule(parsed.data.rule, parsed.data.sampleText).map(({ start, end }) => ({ start, end }));
    return NextResponse.json({ matches });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid rule pattern." }, { status: 400 });
  }
}
