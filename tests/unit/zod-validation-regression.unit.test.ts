import { describe, it, expect } from "vitest";
import { z } from "zod";
import {
  idParamSchema,
  demoRoleSchema,
} from "@/lib/validation";
import { stageDecisionBodySchema } from "@/lib/approval-matrix";
import { customRuleSchema } from "@/lib/custom-rules";

describe("Zod Validation Regression Tests - Invalid Input Returns 400", () => {
  describe("idParamSchema (UUID validation)", () => {
    it("accepts valid UUIDs", () => {
      const validUuids = [
        "123e4567-e89b-12d3-a456-426614174000",
        "550e8400-e29b-41d4-a716-446655440000",
        "00000000-0000-0000-0000-000000000000",
        "ffffffff-ffff-ffff-ffff-ffffffffffff",
      ];
      for (const uuid of validUuids) {
        const result = idParamSchema.safeParse(uuid);
        expect(result.success).toBe(true);
      }
    });

    it("rejects invalid UUIDs with clear error", () => {
      const invalidIds = [
        "123",
        "not-a-uuid",
        "undefined",
        "../../etc/passwd",
        "123e4567-e89b-12d3-a456-42661417400", // too short
        "123e4567-e89b-12d3-a456-4266141740000", // too long
        "gggggggg-gggg-gggg-gggg-gggggggggggg", // invalid hex
        "", // empty
        " ", // whitespace
      ];
      for (const id of invalidIds) {
        const result = idParamSchema.safeParse(id);
        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.error.issues.length).toBeGreaterThan(0);
          expect(result.error.issues[0].message).toContain("Invalid ID format");
        }
      }
    });
  });

  describe("demoRoleSchema (demo auth role validation)", () => {
    it("accepts valid roles", () => {
      const validRoles = ["creator", "manager", "reviewer", "legal_reviewer", "admin"];
      for (const role of validRoles) {
        const result = demoRoleSchema.safeParse(role);
        expect(result.success).toBe(true);
        expect(result.data).toBe(role);
      }
    });

    it("rejects invalid roles with clear error", () => {
      const invalidRoles = [
        "superadmin",
        "hacker",
        "root",
        "creator1",
        "",
        "CREATOR", // case sensitive
        "manager ",
      ];
      for (const role of invalidRoles) {
        const result = demoRoleSchema.safeParse(role);
        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.error.issues.length).toBeGreaterThan(0);
        }
      }
    });
  });

  describe("stageDecisionBodySchema (approval stage decision)", () => {
    it("accepts valid comment", () => {
      const result = stageDecisionBodySchema.safeParse({ comment: "Approved with minor changes" });
      expect(result.success).toBe(true);
    });

    it("accepts empty object (comment is optional)", () => {
      const result = stageDecisionBodySchema.safeParse({});
      expect(result.success).toBe(true);
    });

    it("rejects comment exceeding max length", () => {
      const longComment = "x".repeat(2001);
      const result = stageDecisionBodySchema.safeParse({ comment: longComment });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain("2000");
      }
    });

    it("rejects non-object input", () => {
      const result = stageDecisionBodySchema.safeParse("not an object");
      expect(result.success).toBe(false);
    });

    it("rejects unknown fields (strict)", () => {
      const result = stageDecisionBodySchema.safeParse({ comment: "test", unknownField: "hack" });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].code).toBe("unrecognized_keys");
      }
    });
  });

  describe("customRuleSchema (custom workspace rules)", () => {
    const validBaseRule = {
      name: "Test Rule",
      type: "banned_phrase" as const,
      pattern: "badword",
      flags: "i",
      severity: "medium" as const,
      category: "terminology",
      suggestedRewrite: null,
      sourceReference: null,
    };

    it("accepts valid banned_phrase rule", () => {
      const result = customRuleSchema.safeParse(validBaseRule);
      expect(result.success).toBe(true);
    });

    it("accepts valid regex_pattern rule", () => {
      const result = customRuleSchema.safeParse({
        ...validBaseRule,
        type: "regex_pattern",
        pattern: "\\b[A-Z]{2,}\\b",
      });
      expect(result.success).toBe(true);
    });

    it("accepts valid required_disclaimer rule", () => {
      const result = customRuleSchema.safeParse({
        ...validBaseRule,
        type: "required_disclaimer",
        pattern: "disclaimer text here",
        suggestedRewrite: "Required disclaimer text",
      });
      expect(result.success).toBe(true);
    });

    it("accepts valid numeric_threshold rule", () => {
      const result = customRuleSchema.safeParse({
        ...validBaseRule,
        type: "numeric_threshold",
        pattern: "0..100",
      });
      expect(result.success).toBe(true);
    });

    it("rejects empty name", () => {
      const result = customRuleSchema.safeParse({ ...validBaseRule, name: "" });
      expect(result.success).toBe(false);
    });

    it("rejects name exceeding max length", () => {
      const result = customRuleSchema.safeParse({ ...validBaseRule, name: "x".repeat(81) });
      expect(result.success).toBe(false);
    });

    it("rejects invalid type", () => {
      const result = customRuleSchema.safeParse({ ...validBaseRule, type: "invalid_type" });
      expect(result.success).toBe(false);
    });

    it("rejects pattern exceeding max length", () => {
      const result = customRuleSchema.safeParse({ ...validBaseRule, pattern: "x".repeat(201) });
      expect(result.success).toBe(false);
    });

    it("rejects empty pattern", () => {
      const result = customRuleSchema.safeParse({ ...validBaseRule, pattern: "" });
      expect(result.success).toBe(false);
    });

    it("rejects invalid severity", () => {
      const result = customRuleSchema.safeParse({ ...validBaseRule, severity: "critical" });
      expect(result.success).toBe(false);
    });

    it("rejects empty category", () => {
      const result = customRuleSchema.safeParse({ ...validBaseRule, category: "" });
      expect(result.success).toBe(false);
    });

    it("rejects suggestedRewrite exceeding max length", () => {
      const result = customRuleSchema.safeParse({ ...validBaseRule, suggestedRewrite: "x".repeat(1001) });
      expect(result.success).toBe(false);
    });

    it("rejects sourceReference exceeding max length", () => {
      const result = customRuleSchema.safeParse({ ...validBaseRule, sourceReference: "x".repeat(2001) });
      expect(result.success).toBe(false);
    });

    it("rejects unknown fields (strict)", () => {
      const result = customRuleSchema.safeParse({ ...validBaseRule, unknownField: "hack" });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].code).toBe("unrecognized_keys");
      }
    });
  });

  describe("loginSchema (auth login)", () => {
    const loginSchema = z.object({
      email: z.email("Invalid email address"),
      password: z.string().min(1, "Password is required"),
    });

    it("accepts valid email and password", () => {
      const result = loginSchema.safeParse({ email: "user@example.com", password: "secret123" });
      expect(result.success).toBe(true);
    });

    it("rejects invalid email format", () => {
      const invalidEmails = ["not-an-email", "user@", "@example.com", "user@", "user@.com", ""];
      for (const email of invalidEmails) {
        const result = loginSchema.safeParse({ email, password: "secret123" });
        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.error.issues.some((i) => i.message.includes("Invalid email"))).toBe(true);
        }
      }
    });

    it("rejects empty password", () => {
      const result = loginSchema.safeParse({ email: "user@example.com", password: "" });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe("Password is required");
      }
    });

    it("rejects missing fields", () => {
      const result = loginSchema.safeParse({});
      expect(result.success).toBe(false);
      expect(result.error.issues.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe("createSubmissionSchema (submissions POST)", () => {
    const createSubmissionSchema = z
      .object({
        title: z.string().min(1, "Title is required").max(200),
        channel: z.enum(["social", "web", "email", "print", "deck"]).optional().default("web"),
        text: z.string().min(1, "Text content is required").optional(),
        content: z.string().optional(),
        body: z.string().optional(),
        originalText: z.string().optional(),
      })
      .transform((data) => ({
        title: data.title,
        channel: data.channel ?? "web",
        text: (data.text || data.content || data.body || data.originalText || "").trim(),
      }))
      .refine((data) => data.text.length > 0, {
        message: "Text content is required",
        path: ["text"],
      });

    it("accepts valid submission with title and text", () => {
      const result = createSubmissionSchema.safeParse({ title: "Test Draft", text: "Content here" });
      expect(result.success).toBe(true);
    });

    it("accepts valid submission with content field", () => {
      const result = createSubmissionSchema.safeParse({ title: "Test Draft", content: "Content here" });
      expect(result.success).toBe(true);
    });

    it("rejects empty title", () => {
      const result = createSubmissionSchema.safeParse({ title: "", text: "Content" });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((i) => i.message.includes("Title is required"))).toBe(true);
      }
    });

    it("rejects title exceeding max length", () => {
      const result = createSubmissionSchema.safeParse({ title: "x".repeat(201), text: "Content" });
      expect(result.success).toBe(false);
    });

    it("rejects empty text content", () => {
      const result = createSubmissionSchema.safeParse({ title: "Test", text: "" });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((i) => i.message.includes("Text content is required"))).toBe(true);
      }
    });

    it("rejects invalid channel", () => {
      const result = createSubmissionSchema.safeParse({ title: "Test", text: "Content", channel: "invalid" });
      expect(result.success).toBe(false);
    });

    it("rejects missing title", () => {
      const result = createSubmissionSchema.safeParse({ text: "Content" });
      expect(result.success).toBe(false);
    });
  });

  describe("createSourceSchema (sources POST)", () => {
    const createSourceSchema = z.object({
      type: z.enum(["guide", "glossary", "fact", "claims"]),
      title: z.string().min(1, "Title is required").max(200),
      owner: z.string().min(1, "Owner is required").max(200),
      content: z.string().min(1, "Content is required"),
      expiresAt: z.string().datetime().nullable().optional(),
    });

    it("accepts valid source", () => {
      const result = createSourceSchema.safeParse({
        type: "glossary",
        title: "Terms",
        owner: "Brand Team",
        content: "AVOID: old -> USE: new",
      });
      expect(result.success).toBe(true);
    });

    it("rejects invalid type", () => {
      const result = createSourceSchema.safeParse({
        type: "invalid",
        title: "Terms",
        owner: "Brand",
        content: "content",
      });
      expect(result.success).toBe(false);
    });

    it("rejects empty title", () => {
      const result = createSourceSchema.safeParse({
        type: "glossary",
        title: "",
        owner: "Brand",
        content: "content",
      });
      expect(result.success).toBe(false);
    });

    it("rejects empty owner", () => {
      const result = createSourceSchema.safeParse({
        type: "glossary",
        title: "Terms",
        owner: "",
        content: "content",
      });
      expect(result.success).toBe(false);
    });

    it("rejects empty content", () => {
      const result = createSourceSchema.safeParse({
        type: "glossary",
        title: "Terms",
        owner: "Brand",
        content: "",
      });
      expect(result.success).toBe(false);
    });

    it("rejects invalid datetime format for expiresAt", () => {
      const result = createSourceSchema.safeParse({
        type: "glossary",
        title: "Terms",
        owner: "Brand",
        content: "content",
        expiresAt: "not-a-date",
      });
      expect(result.success).toBe(false);
    });

    it("accepts valid ISO datetime for expiresAt", () => {
      const result = createSourceSchema.safeParse({
        type: "glossary",
        title: "Terms",
        owner: "Brand",
        content: "content",
        expiresAt: "2026-12-31T23:59:59.000Z",
      });
      expect(result.success).toBe(true);
    });

    it("accepts null expiresAt", () => {
      const result = createSourceSchema.safeParse({
        type: "glossary",
        title: "Terms",
        owner: "Brand",
        content: "content",
        expiresAt: null,
      });
      expect(result.success).toBe(true);
    });
  });

  describe("updateSourceSchema (sources PUT)", () => {
    const updateSourceSchema = z.object({
      title: z.string().min(1).max(200).optional(),
      owner: z.string().min(1).max(200).optional(),
      content: z.string().min(1, "Content is required"),
      expiresAt: z.string().datetime().nullable().optional(),
    });

    it("accepts valid partial update", () => {
      const result = updateSourceSchema.safeParse({ content: "Updated content" });
      expect(result.success).toBe(true);
    });

    it("rejects empty content", () => {
      const result = updateSourceSchema.safeParse({ content: "" });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe("Content is required");
      }
    });

    it("rejects title exceeding max length", () => {
      const result = updateSourceSchema.safeParse({ content: "content", title: "x".repeat(201) });
      expect(result.success).toBe(false);
    });
  });

  describe("editFindingSchema (findings edit)", () => {
    const editFindingSchema = z.object({
      text: z.string().min(1, "Replacement text is required"),
    });

    it("accepts valid replacement text", () => {
      const result = editFindingSchema.safeParse({ text: "Fixed text" });
      expect(result.success).toBe(true);
    });

    it("rejects empty text", () => {
      const result = editFindingSchema.safeParse({ text: "" });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe("Replacement text is required");
      }
    });

    it("rejects missing text field", () => {
      const result = editFindingSchema.safeParse({});
      expect(result.success).toBe(false);
    });
  });

  describe("rejectFindingSchema (findings reject)", () => {
    const rejectFindingSchema = z.object({
      reason: z.string().min(1, "A reason for rejection is required"),
    });

    it("accepts valid reason", () => {
      const result = rejectFindingSchema.safeParse({ reason: "Approved by legal" });
      expect(result.success).toBe(true);
    });

    it("rejects empty reason", () => {
      const result = rejectFindingSchema.safeParse({ reason: "" });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe("A reason for rejection is required");
      }
    });

    it("rejects missing reason field", () => {
      const result = rejectFindingSchema.safeParse({});
      expect(result.success).toBe(false);
    });
  });

  describe("patchTextSchema (submission text PATCH)", () => {
    const patchTextSchema = z.object({
      text: z.string().min(1).optional(),
      currentText: z.string().min(1).optional(),
    }).refine((data) => !!(data.text || data.currentText), {
      message: "Text content is required in 'text' or 'currentText'",
    });

    it("accepts valid text field", () => {
      const result = patchTextSchema.safeParse({ text: "Updated draft" });
      expect(result.success).toBe(true);
    });

    it("accepts valid currentText field", () => {
      const result = patchTextSchema.safeParse({ currentText: "Updated draft" });
      expect(result.success).toBe(true);
    });

    it("rejects both fields empty", () => {
      const result = patchTextSchema.safeParse({ text: "", currentText: "" });
      expect(result.success).toBe(false);
      if (!result.success) {
        // The individual string.min(1) validations fail first before the refine
        expect(result.error.issues[0].message).toContain("1 characters");
      }
    });

    it("rejects missing both fields", () => {
      const result = patchTextSchema.safeParse({});
      expect(result.success).toBe(false);
    });
  });

  describe("addCommentSchema (submission comments)", () => {
    const addCommentSchema = z.object({
      body: z.string().min(1, "Comment body is required"),
    });

    it("accepts valid comment body", () => {
      const result = addCommentSchema.safeParse({ body: "This needs review" });
      expect(result.success).toBe(true);
    });

    it("rejects empty body", () => {
      const result = addCommentSchema.safeParse({ body: "" });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe("Comment body is required");
      }
    });

    it("rejects missing body field", () => {
      const result = addCommentSchema.safeParse({});
      expect(result.success).toBe(false);
    });
  });

  describe("approvalMatrixSchema (approval matrix)", () => {
    const roleSchema = z.enum(["manager", "reviewer", "legal_reviewer"]);
    const schema = z.object({
      stages: z.array(z.object({ name: z.string().trim().min(1).max(60), order: z.number().int().min(1), requiredReviewerRole: roleSchema })).min(1).max(10),
      rules: z.array(z.object({ category: z.string().trim().min(1).max(80), minimumSeverity: z.enum(["low", "medium", "high"]), stageName: z.string().min(1) })).max(100),
    }).strict().superRefine((value, ctx) => {
      if (new Set(value.stages.map((stage) => stage.name)).size !== value.stages.length) ctx.addIssue({ code: "custom", message: "Stage names must be unique." });
      if (new Set(value.stages.map((stage) => stage.order)).size !== value.stages.length) ctx.addIssue({ code: "custom", message: "Stage order values must be unique." });
      for (const rule of value.rules) if (!value.stages.some((stage) => stage.name === rule.stageName)) ctx.addIssue({ code: "custom", message: `Rule references unknown stage '${rule.stageName}'.` });
    });

    it("accepts valid matrix", () => {
      const result = schema.safeParse({
        stages: [
          { name: "Brand", order: 1, requiredReviewerRole: "reviewer" },
          { name: "Legal", order: 2, requiredReviewerRole: "legal_reviewer" },
        ],
        rules: [
          { category: "tone", minimumSeverity: "medium", stageName: "Brand" },
        ],
      });
      expect(result.success).toBe(true);
    });

    it("rejects duplicate stage names", () => {
      const result = schema.safeParse({
        stages: [
          { name: "Brand", order: 1, requiredReviewerRole: "reviewer" },
          { name: "Brand", order: 2, requiredReviewerRole: "legal_reviewer" },
        ],
        rules: [],
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((i) => i.message.includes("Stage names must be unique"))).toBe(true);
      }
    });

    it("rejects duplicate stage orders", () => {
      const result = schema.safeParse({
        stages: [
          { name: "Brand", order: 1, requiredReviewerRole: "reviewer" },
          { name: "Legal", order: 1, requiredReviewerRole: "legal_reviewer" },
        ],
        rules: [],
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((i) => i.message.includes("Stage order values must be unique"))).toBe(true);
      }
    });

    it("rejects rule referencing unknown stage", () => {
      const result = schema.safeParse({
        stages: [
          { name: "Brand", order: 1, requiredReviewerRole: "reviewer" },
        ],
        rules: [
          { category: "tone", minimumSeverity: "medium", stageName: "Unknown" },
        ],
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((i) => i.message.includes("Rule references unknown stage"))).toBe(true);
      }
    });

    it("rejects unknown fields (strict)", () => {
      const result = schema.safeParse({
        stages: [{ name: "Brand", order: 1, requiredReviewerRole: "reviewer" }],
        rules: [],
        unknownField: "hack",
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].code).toBe("unrecognized_keys");
      }
    });
  });

  describe("ZodError formatting with treeifyError", () => {
    it("produces structured error output for object schemas", () => {
      const schema = z.object({ email: z.email(), age: z.number().min(18) });
      const result = schema.safeParse({ email: "invalid", age: 15 });
      expect(result.success).toBe(false);
      if (!result.success) {
        const treeified = z.treeifyError(result.error);
        expect(treeified).toBeDefined();
        expect(typeof treeified).toBe("object");
      }
    });

    it("produces structured error output for enum schemas", () => {
      const schema = z.enum(["creator", "manager", "reviewer"]);
      const result = schema.safeParse("hacker");
      expect(result.success).toBe(false);
      if (!result.success) {
        const treeified = z.treeifyError(result.error);
        expect(treeified).toBeDefined();
      }
    });
  });
});