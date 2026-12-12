#!/usr/bin/env tsx
/**
 * BrandLens Evaluation Harness
 * 
 * Runs the deterministic rules engine over the evaluation dataset
 * and computes per-category and overall precision, recall and F1.
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { execSync } from "child_process";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import { runAllRules, RuleContext } from "../src/lib/review/rules";
import { 
  GLOSSARY_TERMS, 
  APPROVED_FACTS, 
  EXPIRED_FACTS, 
  BRAND_VOICE_GUIDE, 
  CLAIMS_REGISTER 
} from "../src/lib/seed";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

interface PerCategoryMetrics {
  tp: number;
  fp: number;
  fn: number;
  precision: number;
  recall: number;
  f1: number;
}

// Load dataset
function loadDataset(): { items: any[] } {
  const datasetPath = resolve(__dirname, "..", "eval", "dataset.json");
  const data = JSON.parse(readFileSync(datasetPath, "utf-8"));
  return { items: data };
}

// Build rule context from seeded guidelines
function buildTestRuleContext() {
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
  } as RuleContext;
}

// Match findings with span overlap
function findingsMatchSpan(expected: { category: string; span: string; severity: string; ruleId: string }, actual: { ruleId: string; category: string; span: string; severity: string; start: number; end: number }): boolean {
  if (expected.category !== actual.category) return false;
  if (expected.ruleId && expected.ruleId !== actual.ruleId) return false;
  if (expected.severity !== actual.severity) return false;
  // Check span overlap
  const expectedSpan = expected.span.toLowerCase();
  const actualSpan = actual.span.toLowerCase();
  return actualSpan.includes(expectedSpan) || expectedSpan.includes(actualSpan);
}

// Passages map for citation validator
const passagesMap = new Map([
  ["P1", { passageId: "P1", chunkId: "c1", sourceId: "s1", sourceTitle: "Approved Facts", text: "SmartPay payments settle within 2 business days." }]
]);

// Main evaluation function
async function main() {
  const args = process.argv.slice(2);
  const useAI = args.includes("--ai");
  
  console.log("📊 BrandLens Evaluation Harness");
  console.log("================================\n");

  const dataset = loadDataset();
  const context = buildTestRuleContext();
  
  console.log(`Loaded ${dataset.items.length} evaluation items\n`);

  let totalTp = 0, totalFp = 0, totalFn = 0;
  const allPerCategory: Record<string, { tp: number; fp: number; fn: number }> = {};
  let cleanTotal = 0;
  let cleanFalsePositives = 0;

  for (const item of dataset.items) {
    const findings = runAllRules(item.text, context);
    
    // Match expected vs actual
    const actualFindings = findings.map((f: any) => ({
      ruleId: f.ruleId || "",
      category: f.category,
      span: f.snippet,
      severity: f.severity,
      start: f.start,
      end: f.end,
    }));
    
    const matchedActual = new Set<number>();
    let tp = 0, fp = 0, fn = 0;
    const perCategory: Record<string, { tp: number; fp: number; fn: number }> = {};

    for (let i = 0; i < item.expectedFindings.length; i++) {
      const expected = item.expectedFindings[i];
      let matched = false;
      for (let j = 0; j < actualFindings.length; j++) {
        if (matchedActual.has(j)) continue;
        if (findingsMatchSpan(expected, actualFindings[j])) {
          matched = true;
          matchedActual.add(j);
          tp++;
          if (!perCategory[expected.category]) {
            perCategory[expected.category] = { tp: 0, fp: 0, fn: 0 };
          }
          perCategory[expected.category].tp++;
          break;
        }
      }
      if (!matched) {
        fn++;
        if (!perCategory[expected.category]) {
          perCategory[expected.category] = { tp: 0, fp: 0, fn: 0 };
        }
        perCategory[expected.category].fn++;
      }
    }

    // False positives: actual findings that didn't match any expected
    for (let j = 0; j < actualFindings.length; j++) {
      if (!matchedActual.has(j)) {
        fp++;
        const cat = actualFindings[j].category;
        if (!perCategory[cat]) {
          perCategory[cat] = { tp: 0, fp: 0, fn: 0 };
        }
        perCategory[cat].fp++;
      }
    }

    // Aggregate
    totalTp += tp;
    totalFp += fp;
    totalFn += fn;
    for (const [cat, metrics] of Object.entries(perCategory)) {
      if (!allPerCategory[cat]) allPerCategory[cat] = { tp: 0, fp: 0, fn: 0 };
      allPerCategory[cat].tp += metrics.tp;
      allPerCategory[cat].fp += metrics.fp;
      allPerCategory[cat].fn += metrics.fn;
    }

    // Track clean drafts
    if (item.tags.includes("clean")) {
      cleanTotal++;
      if (fp > 0) cleanFalsePositives++;
    }

    // Log progress
    const status = fp === 0 && fn === 0 ? "✅" : "❌";
    console.log(`  ${status} ${item.id} (tags: ${item.tags.join(", ")}) TP=${tp} FP=${fp} FN=${fn}`);
  }

  // Compute aggregate metrics
  const precision = totalTp + totalFp > 0 ? totalTp / (totalTp + totalFp) : 0;
  const recall = totalTp + totalFn > 0 ? totalTp / (totalTp + totalFn) : 0;
  const f1 = precision + recall > 0 ? 2 * precision * recall / (precision + recall) : 0;
  const falsePositiveRateOnClean = cleanTotal > 0 ? cleanFalsePositives / cleanTotal : 0;

  // Per-category metrics
  const perCategoryMetrics: Record<string, { tp: number; fp: number; fn: number; precision: number; recall: number; f1: number }> = {};
  for (const [cat, metrics] of Object.entries(allPerCategory)) {
    const p = metrics.tp + metrics.fp > 0 ? metrics.tp / (metrics.tp + metrics.fp) : 0;
    const r = metrics.tp + metrics.fn > 0 ? metrics.tp / (metrics.tp + metrics.fn) : 0;
    const f = p + r > 0 ? 2 * p * r / (p + r) : 0;
    perCategoryMetrics[cat] = { ...metrics, precision: p, recall: r, f1: f };
  }

  const aggregate = {
    overall: {
      tp: totalTp,
      fp: totalFp,
      fn: totalFn,
      precision,
      recall,
      f1,
      falsePositiveRateOnClean,
    },
    perCategory: perCategoryMetrics,
    cleanDrafts: {
      total: cleanTotal,
      falsePositives: cleanFalsePositives,
      falsePositiveRate: falsePositiveRateOnClean,
    },
  };

  // Print results
  console.log("\n📊 AGGREGATE RESULTS");
  console.log("=====================");
  console.log(`Overall:     Precision=${precision.toFixed(4)}  Recall=${recall.toFixed(4)}  F1=${f1.toFixed(4)}`);
  console.log(`Clean drafts: ${cleanTotal} total, ${cleanFalsePositives} false positives (FPR=${falsePositiveRateOnClean.toFixed(4)})`);
  console.log(`\nPer-Category:`);
  for (const [cat, m] of Object.entries(perCategoryMetrics).sort()) {
    console.log(`  ${cat}: P=${m.precision.toFixed(4)} R=${m.recall.toFixed(4)} F1=${m.f1.toFixed(4)} (TP=${m.tp} FP=${m.fp} FN=${m.fn})`);
  }

  // Write results
  const resultsDir = resolve(__dirname, "..", "eval");
  if (!existsSync(resultsDir)) mkdirSync(resultsDir, { recursive: true });

  const commitHash = execSync("git rev-parse --short HEAD", { encoding: "utf-8" }).trim();
  const date = new Date().toISOString().split("T")[0];

  const resultsPath = resolve(__dirname, "..", "eval", "RESULTS.md");
  const md = generateMarkdownReport(aggregate, dataset.items.length, commitHash, date);
  writeFileSync(resolve(__dirname, "..", "eval", "RESULTS.md"), md);
  console.log(`\n📝 Results written to ${resultsPath}`);

  // Citation validator stress test
  console.log("\n🔍 Citation Validator Stress Test");
  console.log("==================================");
  await runCitationValidatorStressTest();
}

interface PerCategoryMetrics {
  tp: number;
  fp: number;
  fn: number;
  precision: number;
  recall: number;
  f1: number;
}

function generateMarkdownReport(
  aggregate: { 
    overall: any; 
    perCategory: Record<string, PerCategoryMetrics>; 
    cleanDrafts: any 
  }, 
  datasetSize: number, 
  commitHash: string, 
  date: string
): string {
  const { overall, perCategory, cleanDrafts } = aggregate;

  let md = `# BrandLens Evaluation Results\n\n`;
  md += `**Date**: ${date}\n`;
  md += `**Commit**: ${commitHash}\n`;
  md += `**Dataset Size**: ${datasetSize} items\n\n`;

  md += `## Aggregate Results\n\n`;
  md += `| Metric | Value |\n|--------|-------|\n`;
  md += `| Precision | ${overall.precision.toFixed(4)} |\n`;
  md += `| Recall | ${overall.recall.toFixed(4)} |\n`;
  md += `| F1 Score | ${overall.f1.toFixed(4)} |\n`;
  md += `| False Positive Rate (Clean) | ${overall.falsePositiveRateOnClean.toFixed(4)} |\n`;
  md += `| Clean Drafts Total | ${cleanDrafts.total} |\n`;
  md += `| Clean Draft False Positives | ${cleanDrafts.falsePositives} |\n\n`;

  md += `## Per-Category Metrics\n\n`;
  md += `| Category | Precision | Recall | F1 | TP | FP | FN |\n|----------|-----------|--------|-----|----|----|----|\n`;
  for (const [cat, m] of Object.entries(perCategory).sort()) {
    md += `| ${cat} | ${m.precision.toFixed(4)} | ${m.recall.toFixed(4)} | ${m.f1.toFixed(4)} | ${m.tp} | ${m.fp} | ${m.fn} |\n`;
  }
  md += `\n`;

  md += `---\n*Generated on ${new Date().toISOString()} from commit ${commitHash}*\n`;

  return md;
}

async function runCitationValidatorStressTest() {
  const { validateAIFinding } = await import("../src/lib/review/validate");
  
  const draft = "SmartPay processes transactions quickly.";
  const passagesMap = new Map([
    ["P1", { passageId: "P1", chunkId: "c1", sourceId: "s1", sourceTitle: "Approved Facts", text: "SmartPay payments settle within 2 business days." }]
  ]);

  // Load fabricated AI outputs
  const fabricatedPath = resolve(__dirname, "..", "eval", "fabricated-ai-outputs.json");
  const fabricatedOutputs = JSON.parse(readFileSync(fabricatedPath, "utf-8"));

  let dropped = 0;
  let kept = 0;
  let keptWithFixStripped = 0;

  for (const item of fabricatedOutputs) {
    const result = validateAIFinding(item as any, draft, passagesMap);
    if (!result) {
      dropped++;
    } else {
      kept++;
      if (item.suggestedFix && !result.suggestedFix) {
        keptWithFixStripped++;
      }
    }
  }

  const dropRate = fabricatedOutputs.length > 0 ? (dropped / fabricatedOutputs.length * 100).toFixed(1) : 0;
  const keepRate = fabricatedOutputs.length > 0 ? (kept / fabricatedOutputs.length * 100).toFixed(1) : 0;
  const fixStrippedRate = kept > 0 ? (keptWithFixStripped / kept * 100).toFixed(1) : 0;

  console.log(`Total fabricated findings: ${fabricatedOutputs.length}`);
  console.log(`Dropped (correctly rejected): ${dropped} (${dropRate}%)`);
  console.log(`Kept: ${kept} (${keepRate}%)`);
  console.log(`  Of which had fix stripped: ${keptWithFixStripped} (${fixStrippedRate}%)`);

  // Also test genuine quotes that must be kept
  const genuineFindings = [
    {
      snippet: "processes transactions",
      category: "tone" as const,
      severity: "medium" as const,
      confidence: 0.8,
      message: "Tone check.",
      passageId: "P1",
      sourceQuote: "SmartPay payments settle within 2 business days.",
      suggestedFix: "processes transactions efficiently",
    }
  ];

  let genuineKept = 0;
  for (const item of genuineFindings) {
    const result = await validateAIFinding(item as any, draft, passagesMap);
    if (result !== null) genuineKept++;
  }
  console.log(`\nGenuine quotes kept: ${genuineKept}/${genuineFindings.length}`);
}

// Run
main().catch((err) => {
  console.error("❌ Evaluation failed:", err);
  process.exit(1);
});