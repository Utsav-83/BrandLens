import { describe, expect, it } from "vitest";
import { customRuleFindings, matchCustomRule, MAX_RULE_MATCHES, customRuleVersionSnapshot, nextCustomRuleVersion } from "@/lib/custom-rules";

const base = { name: "Rule test", flags: "i", severity: "medium" as const, category: "workspace_rule" };

describe("custom workspace rules", () => {
  it("matches banned phrases case-insensitively and returns exact character spans", () => {
    expect(matchCustomRule({ ...base, type: "banned_phrase", pattern: "guaranteed" }, "A GUARANTEED result")).toEqual([{ start: 2, end: 12, text: "GUARANTEED" }]);
  });

  it("runs safe regex patterns", () => {
    expect(matchCustomRule({ ...base, type: "regex_pattern", pattern: "fee\\s+" }, "The fee is 3%.")).toEqual([{ start: 4, end: 8, text: "fee " }]);
  });

  it("requires a disclaimer only when the trigger occurs and disclaimer is absent", () => {
    const rule = { ...base, type: "required_disclaimer" as const, pattern: "investment", suggestedRewrite: "Capital is at risk." };
    expect(matchCustomRule(rule, "investment returns vary")).toHaveLength(1);
    expect(matchCustomRule(rule, "investment returns vary. Capital is at risk.")).toEqual([]);
    expect(matchCustomRule(rule, "ordinary savings")).toEqual([]);
    expect(() => matchCustomRule({ ...rule, suggestedRewrite: "" }, "investment")).toThrow(/must include the disclaimer/);
  });

  it("flags numeric values outside an allowed range", () => {
    expect(matchCustomRule({ ...base, type: "numeric_threshold", pattern: "0..100" }, "Between 0 and 100, but not 110 or -2.")).toEqual([
      { start: 27, end: 30, text: "110" }, { start: 34, end: 36, text: "-2" },
    ]);
  });

  it("rejects hostile nested and ambiguous repeated-group patterns", () => {
    expect(() => matchCustomRule({ ...base, type: "regex_pattern", pattern: "(a+)+$" }, "a".repeat(30_000) + "!")).toThrow(/Nested quantifiers/);
    expect(() => matchCustomRule({ ...base, type: "regex_pattern", pattern: "(a|aa)+$" }, "a".repeat(30_000) + "!")).toThrow(/alternation/);
  });

  it("limits pattern length, sample length, and matches per rule", () => {
    expect(() => matchCustomRule({ ...base, type: "regex_pattern", pattern: "a".repeat(201) }, "a")).toThrow(/characters/);
    expect(() => matchCustomRule({ ...base, type: "banned_phrase", pattern: "a" }, "x".repeat(100_001))).toThrow(/Sample text/);
    expect(matchCustomRule({ ...base, type: "banned_phrase", pattern: "a" }, "a".repeat(MAX_RULE_MATCHES + 20))).toHaveLength(MAX_RULE_MATCHES);
  });

  it("labels rules without a source reference and never fabricates a source quote", () => {
    const [finding] = customRuleFindings([{ ...base, id: "rule-1", type: "banned_phrase", pattern: "guaranteed" }], "guaranteed returns");
    expect(finding.message).toContain("workspace rule");
    expect(finding).not.toHaveProperty("sourceQuote");
    const [cited] = customRuleFindings([{ ...base, id: "rule-2", type: "banned_phrase", pattern: "guaranteed", sourceReference: "Do not guarantee returns." }], "guaranteed returns");
    expect(cited.sourceQuote).toBe("Do not guarantee returns.");
    expect(cited.confidence).toBe(1);
  });

  it("does not run disabled custom rules", () => {
    expect(customRuleFindings([{ ...base, id: "disabled-1", type: "banned_phrase", pattern: "marker", enabled: false }], "marker")).toEqual([]);
  });

  it("records immutable editor snapshots with monotonically increasing versions", () => {
    const definition = { ...base, type: "banned_phrase" as const, pattern: "guaranteed", suggestedRewrite: "designed to" };
    expect(nextCustomRuleVersion(1)).toBe(2);
    expect(customRuleVersionSnapshot(definition, false)).toEqual({
      name: "Rule test", type: "banned_phrase", pattern: "guaranteed", flags: "i", severity: "medium",
      category: "workspace_rule", suggestedRewrite: "designed to", sourceReference: null, enabled: false,
    });
  });
});
