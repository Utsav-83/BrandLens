import { describe, it, expect } from "vitest";
import { runAllRules, RuleContext } from "@/lib/review/rules";
import { 
  GLOSSARY_TERMS, 
  APPROVED_FACTS, 
  EXPIRED_FACTS, 
  BRAND_VOICE_GUIDE, 
  CLAIMS_REGISTER 
} from "@/lib/seed";
import dataset from "../../eval/dataset.json";

// Baseline F1 score from the evaluation harness (measured on 2026-11-22)
// If rules-only F1 falls below baseline - 0.03, this test will fail
const BASELINE_F1 = 0.7778;
const REGRESSION_THRESHOLD = 0.03;
const MIN_ACCEPTABLE_F1 = BASELINE_F1 - REGRESSION_THRESHOLD; // 0.7478

// Build test rule context from seeded guidelines
function buildTestRuleContext(): RuleContext {
  const glossaryLines = GLOSSARY_TERMS.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  const currentFacts = APPROVED_FACTS.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((t) => ({
    id: "fact-current",
    text: t,
    isExpired: false,
    expiresAt: null,
  }));
  const expiredFacts = EXPIRED_FACTS.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((t) => ({
    id: "fact-expired",
    text: t,
    isExpired: true,
    expiresAt: new Date("2025-06-30T23:59:59Z"),
  }));
  const claimsRegisterLines = CLAIMS_REGISTER.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const brandGuidePassages = BRAND_VOICE_GUIDE.split(/\n\n+/).map((p) => p.trim()).filter(Boolean);

  return {
    glossaryLines,
    approvedFacts: [...currentFacts, ...expiredFacts],
    claimsRegisterLines,
    brandGuidePassages,
  } satisfies RuleContext;
}

// Check if two findings match by category and span overlap
function findingsMatch(expected: { category: string; span: string; severity: string; ruleId: string }, actual: any): boolean {
  if (expected.category !== actual.category) return false;
  if (expected.ruleId && expected.ruleId !== actual.ruleId) return false;
  if (expected.severity !== actual.severity) return false;
  // Check span overlap
  const expectedSpan = expected.span.toLowerCase();
  const actualSpan = actual.snippet.toLowerCase();
  return actualSpan.includes(expectedSpan) || expectedSpan.includes(actualSpan);
}

describe("Evaluation Regression Test", () => {
  it("rules-only F1 should not regress below baseline - 0.03", () => {
    const context = buildTestRuleContext();
    let totalTp = 0, totalFp = 0, totalFn = 0;

    for (const item of dataset) {
      const findings = runAllRules(item.text, context);
      
      const matchedActual = new Set<number>();

      // Count true positives
      for (let i = 0; i < item.expectedFindings.length; i++) {
        const expected = item.expectedFindings[i];
        let matched = false;
        for (let j = 0; j < findings.length; j++) {
          if (matchedActual.has(j)) continue;
          if (findingsMatch(expected, findings[j])) {
            matched = true;
            matchedActual.add(j);
            totalTp++;
            break;
          }
        }
        if (!matched) {
          totalFn++;
        }
      }

      // Count false positives
      for (let j = 0; j < findings.length; j++) {
        if (!matchedActual.has(j)) {
          totalFp++;
        }
      }
    }

    const precision = totalTp + totalFp > 0 ? totalTp / (totalTp + totalFp) : 0;
    const recall = totalTp + totalFn > 0 ? totalTp / (totalTp + totalFn) : 0;
    const f1 = precision + recall > 0 ? 2 * precision * recall / (precision + recall) : 0;

    console.log(`\n📊 Regression Test Results:`);
    console.log(`   TP=${totalTp} FP=${totalFp} FN=${totalFn}`);
    console.log(`   Precision=${precision.toFixed(4)} Recall=${recall.toFixed(4)} F1=${f1.toFixed(4)}`);
    console.log(`   Baseline F1=${BASELINE_F1.toFixed(4)} Min Acceptable=${MIN_ACCEPTABLE_F1.toFixed(4)}`);

    expect(f1).toBeGreaterThanOrEqual(MIN_ACCEPTABLE_F1);
  });
});