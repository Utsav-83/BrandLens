import type { FindingSeverity } from "@/generated/prisma";
import { z } from "zod";

export type CustomRuleType = "banned_phrase" | "regex_pattern" | "required_disclaimer" | "numeric_threshold";
export interface CustomRuleDefinition {
  id?: string;
  name: string;
  type: CustomRuleType;
  pattern: string;
  flags?: string;
  severity: FindingSeverity;
  category: string;
  suggestedRewrite?: string | null;
  sourceReference?: string | null;
  enabled?: boolean;
}
export interface RuleSpan { start: number; end: number; text: string }

export const MAX_RULE_PATTERN_LENGTH = 200;
export const MAX_RULE_MATCHES = 50;
export const MAX_RULE_TEXT_LENGTH = 100_000;

export const customRuleSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  type: z.enum(["banned_phrase", "regex_pattern", "required_disclaimer", "numeric_threshold"]),
  pattern: z.string().trim().min(1).max(MAX_RULE_PATTERN_LENGTH),
  flags: z.string().max(3).default("i"),
  severity: z.enum(["high", "medium", "low"]),
  category: z.string().trim().min(1).max(80),
  suggestedRewrite: z.string().max(1000).nullable().optional(),
  sourceReference: z.string().max(2000).nullable().optional(),
});

export const customRuleUpdateSchema = customRuleSchema;

export function nextCustomRuleVersion(currentVersion: number): number {
  return currentVersion + 1;
}

export function customRuleVersionSnapshot(rule: CustomRuleDefinition, enabled: boolean) {
  return {
    name: rule.name, type: rule.type, pattern: rule.pattern, flags: rule.flags || "i",
    severity: rule.severity, category: rule.category, suggestedRewrite: rule.suggestedRewrite || null,
    sourceReference: rule.sourceReference || null, enabled,
  };
}

function validateRegex(pattern: string, flags = ""): RegExp {
  if (!pattern || pattern.length > MAX_RULE_PATTERN_LENGTH) throw new Error(`Pattern must contain 1-${MAX_RULE_PATTERN_LENGTH} characters.`);
  if (/[gy]/.test(flags) || /[^imu]/.test(flags) || new Set(flags).size !== flags.length) throw new Error("Regex flags may contain i, m, and u only; global matching is applied automatically.");
  // Disallow constructs whose worst-case behavior is hard to bound in the JS engine.
  if (/\\[1-9]|\\k<|\(\?[=!<]/.test(pattern)) throw new Error("Backreferences and lookarounds are not supported in workspace regex rules.");
  if (/\([^)]*[+*{][^)]*\)[+*{]/.test(pattern)) throw new Error("Nested quantifiers are not supported.");
  if (/\([^)]*\|[^)]*\)[+*{]/.test(pattern)) throw new Error("Repeated groups containing alternation are not supported.");
  const quantifierSource = pattern.replace(/\(\?:/g, "(");
  const quantifierMatches = [...quantifierSource.matchAll(/(?<!\\)(?:\*|\+|\?|\{\d+(?:,\d*)?\})/g)];
  if (quantifierMatches.length > 1) throw new Error("Use at most one repetition operator in a regex rule.");
  if (pattern.match(/(?<!\\)\{\d+(?:,\d*)?\}/g)?.some((item) => Math.max(...(item.match(/\d+/g) || ["0"]).map(Number)) > 100)) {
    throw new Error("Bounded repetitions may not exceed 100.");
  }
  try { return new RegExp(pattern, [...new Set([...flags, "g", "u"])].join("")); }
  catch { throw new Error("Pattern is not a valid regular expression."); }
}

function collect(regex: RegExp, text: string): RuleSpan[] {
  const result: RuleSpan[] = [];
  let match: RegExpExecArray | null;
  while (result.length < MAX_RULE_MATCHES && (match = regex.exec(text)) !== null) {
    const start = match.index;
    const value = match[0];
    if (value.length === 0) { regex.lastIndex += 1; continue; }
    result.push({ start, end: start + value.length, text: value });
  }
  return result;
}

export function matchCustomRule(rule: CustomRuleDefinition, text: string): RuleSpan[] {
  if (text.length > MAX_RULE_TEXT_LENGTH) throw new Error(`Sample text must be at most ${MAX_RULE_TEXT_LENGTH} characters.`);
  if (rule.type === "required_disclaimer" && !rule.suggestedRewrite?.trim()) throw new Error("A required disclaimer rule must include the disclaimer text in Suggested rewrite.");
  if (rule.type === "numeric_threshold") {
    const range = rule.pattern.match(/^\s*(-?\d+(?:\.\d+)?)\s*\.\.\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (!range) throw new Error("Numeric threshold must use the format minimum..maximum (for example 0..100).");
    const min = Number(range[1]); const max = Number(range[2]);
    if (!Number.isFinite(min) || !Number.isFinite(max) || min > max) throw new Error("Numeric threshold minimum must not exceed maximum.");
    const numeric = /(?<![\p{L}\p{N}_])-?\d+(?:\.\d+)?%?(?![\p{L}\p{N}_])/gu;
    const spans: RuleSpan[] = [];
    let match: RegExpExecArray | null;
    while (spans.length < MAX_RULE_MATCHES && (match = numeric.exec(text)) !== null) {
      const number = Number(match[0].replace(/%$/, ""));
      if (number < min || number > max) spans.push({ start: match.index, end: match.index + match[0].length, text: match[0] });
    }
    return spans;
  }
  if (rule.type === "banned_phrase") {
    const escaped = rule.pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return collect(new RegExp(escaped, `gu${rule.flags?.includes("i") ? "i" : ""}`), text);
  }
  const regex = validateRegex(rule.pattern, rule.flags || "i");
  const matches = collect(regex, text);
  if (rule.type === "required_disclaimer" && matches.length && rule.suggestedRewrite?.trim()) {
    const disclaimer = rule.suggestedRewrite.trim();
    if (text.toLocaleLowerCase().includes(disclaimer.toLocaleLowerCase())) return [];
  }
  return matches;
}

export function customRuleFindings(rules: CustomRuleDefinition[], text: string) {
  return rules.filter((rule) => rule.enabled !== false).flatMap((rule) => matchCustomRule(rule, text).map((span) => ({
    ruleId: `custom:${rule.id || rule.name}`,
    origin: "rule" as const,
    category: rule.category,
    severity: rule.severity,
    confidence: 1,
    start: span.start,
    end: span.end,
    snippet: span.text,
    message: rule.sourceReference?.trim()
      ? `${rule.name}: ${rule.type === "required_disclaimer" ? `Add the required disclaimer: ${rule.suggestedRewrite || ""}` : `Workspace rule matched: ${span.text}`}`
      : `${rule.name} (workspace rule): ${rule.type === "required_disclaimer" ? `Add the required disclaimer: ${rule.suggestedRewrite || ""}` : `matched '${span.text}'`}`,
    ...(rule.sourceReference?.trim() ? { sourceQuote: rule.sourceReference.trim() } : {}),
    ...(rule.suggestedRewrite?.trim() ? { suggestedFix: rule.suggestedRewrite.trim() } : {}),
    needsHumanReview: false,
  })));
}
