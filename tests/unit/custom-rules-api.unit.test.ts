import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ role: "creator" }));
vi.mock("@/lib/guards", async () => {
  const { NextResponse: Response } = await import("next/server");
  return {
    assertSameOrigin: () => null,
    requireRole: async (...roles: string[]) => roles.includes(state.role)
      ? { error: null, user: { id: "user-1", workspaceId: "workspace-1", role: state.role } }
      : { error: Response.json({ error: "Forbidden" }, { status: 403 }), user: null },
  };
});
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/audit", () => ({ appendAudit: vi.fn() }));

import { GET as listRules, POST as createRule } from "@/app/api/rules/route";
import { DELETE, PATCH, PUT } from "@/app/api/rules/[id]/route";
import { POST as testRule } from "@/app/api/rules/test/route";

describe("custom rule route authorization", () => {
  beforeEach(() => { state.role = "creator"; });
  it("returns 403 to non-admin callers for list, create, update, disable, and sandbox APIs", async () => {
    const params = { params: Promise.resolve({ id: "123e4567-e89b-42d3-a456-426614174000" }) };
    const get = await listRules();
    const post = await createRule(new Request("http://localhost/api/rules", { method: "POST", headers: { Origin: "http://localhost", Host: "localhost", "Content-Type": "application/json" }, body: "{}" }));
    const put = await PUT(new Request("http://localhost/api/rules/id", { method: "PUT", headers: { Origin: "http://localhost", Host: "localhost", "Content-Type": "application/json" }, body: "{}" }), params);
    const patch = await PATCH(new Request("http://localhost/api/rules/id", { method: "PATCH", headers: { Origin: "http://localhost", Host: "localhost", "Content-Type": "application/json" }, body: "{}" }), params);
    const del = await DELETE(new Request("http://localhost/api/rules/id", { method: "DELETE", headers: { Origin: "http://localhost", Host: "localhost" } }), params);
    const test = await testRule(new Request("http://localhost/api/rules/test", { method: "POST", headers: { Origin: "http://localhost", Host: "localhost", "Content-Type": "application/json" }, body: "{}" }));
    for (const response of [get, post, put, patch, del, test]) expect(response.status).toBe(403);
  });
});
