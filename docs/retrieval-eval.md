# BrandLens Hybrid Retrieval Evaluation Report

> **Local-hashing baseline only (`local-eval` / `eval-local-dense`).** This is not a real-provider measurement. A real-provider run is pending a configured provider in `.env` and a successful connection to Neon. Do not present the values below as results from Gemini or OpenAI.

## Real-provider run

**Status: not run.** `npm run embed:backfill` found no configured embedding provider in `.env` (the variables appear only in `.env.example`). The database is also unreachable from this environment (`P1001`). No real-provider ranks or metrics are available to report. After configuring a provider and restoring database access, run `npm run embed:backfill`, confirm it reports zero active chunks missing the configured model, then run `npm run eval:retrieval`.

## Local-hashing run (historical baseline)

This historical run used `local-eval` / `eval-local-dense`, with RRF `k=60`, candidate list size 10, and equal list weights. Its per-query ranks are retained below as a separate baseline.

**Date**: 2026-10-26T18:13:57.726Z
**Workspace**: Aurora Pay
**Embedding Provider**: local-eval
**Embedding Model**: `eval-local-dense`
**Fusion Algorithm**: Reciprocal Rank Fusion (RRF, $k=60$)
**Evaluated Queries**: 28 queries (14 lexical, 14 paraphrased)

## 1. Executive Summary

This report benchmarks pure BM25 keyword retrieval against Hybrid Retrieval (dense vector similarity + BM25 combined via Reciprocal Rank Fusion) against the seeded Aurora Pay knowledge base.

| Query Subset | Count | BM25 Recall@3 | Hybrid Recall@3 | Delta (R@3) | BM25 MRR | Hybrid MRR | Delta (MRR) |
|:---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| **Overall** | 28 | 75.0% | 71.4% | -3.6% | 0.732 | 0.732 | 0.000 |
| **Lexical** | 14 | 100.0% | 100.0% | 0.0% | 1.000 | 1.000 | 0.000 |
| **Paraphrased** | 14 | 50.0% | 42.9% | -7.1% | 0.464 | 0.464 | 0.000 |

## 2. Key Insights

- **Lexical Queries**: On queries containing exact keywords (e.g. "1.8%", "TLS 1.2+"), BM25 is strong due to exact token matches. In this local-hashing run, both methods reached 100% Recall@3.
- **Paraphrased Queries**: In this local-hashing run, hybrid retrieval did not improve paraphrased Recall@3 (42.9% vs. BM25's 50.0%). These results do not establish the performance of a real embedding provider.
- **Fail-Safe BM25 Fallback**: If the embedding provider experiences downtime, timeout (>10s), or is disabled (`EMBEDDING_PROVIDER=none`), the system safely degrades to BM25-only with zero runtime exceptions.

## 3. Detailed Per-Query Results

| ID | Type | Query | Expected Match | BM25 Rank | Hybrid Rank | R@3 Winner |
|:---|:---|:---|:---|:---:|:---:|:---:|
| q-01 | lexical | "SmartPay card transaction fee 1.8%" | `1.8%` | #1 | #1 | Tie |
| q-02 | lexical | "encryption TLS 1.2+ and AES-256 at rest" | `TLS 1.2+` | #1 | #1 | Tie |
| q-03 | lexical | "payment settlement within 2 business days" | `2 business days` | #1 | #1 | Tie |
| q-04 | lexical | "Reserve Bank of India licensed Payment Aggregator" | `Reserve Bank of India` | #1 | #1 | Tie |
| q-05 | lexical | "customer support hours 9am-6pm IST Monday to Saturday" | `9am-6pm IST` | #1 | #1 | Tie |
| q-06 | lexical | "retail merchants count across 140 cities" | `50,000 retail merchants` | #1 | #1 | Tie |
| q-07 | lexical | "international card transactions processing fee 2.9%" | `2.9%` | #1 | #1 | Tie |
| q-08 | lexical | "merchant payout batches scheduled times 10:00 AM 2:00 PM" | `10:00 AM` | #1 | #1 | Tie |
| q-09 | lexical | "avoid guys gonna wanna super easy awesome" | `super easy` | #1 | #1 | Tie |
| q-10 | lexical | "prohibited absolute claims 100% secure zero risk guaranteed" | `100% secure` | #1 | #1 | Tie |
| q-11 | lexical | "WCAG AA color contrast ratio 4.5:1 accessibility" | `4.5:1` | #1 | #1 | Tie |
| q-12 | lexical | "AVOID Smart-Pay USE SmartPay" | `SmartPay` | #1 | #1 | Tie |
| q-13 | lexical | "instant settlement approved only for add-on feature" | `Aurora Instant Payout` | #1 | #1 | Tie |
| q-14 | lexical | "claims register fastest is not approved benchmark" | `Fastest` | #1 | #1 | Tie |
| q-15 | paraphrase | "How long does a seller wait for their funds to deposit into their bank account?" | `2 business days` | Miss (>10) | Miss (>10) | Tie |
| q-16 | paraphrase | "What cryptography protocols safeguard information traveling over public networks?" | `TLS 1.2+` | Miss (>10) | Miss (>10) | Tie |
| q-17 | paraphrase | "What cut or percentage is deducted from each successful checkout swipe?" | `1.8%` | #2 | #1 | Hybrid (rank) |
| q-18 | paraphrase | "Which national monetary authority granted our regulatory authorization?" | `Reserve Bank of India` | Miss (>10) | Miss (>10) | Tie |
| q-19 | paraphrase | "When is the live helpline staffed to assist store operators with issues?" | `9am-6pm IST` | Miss (>10) | #8 | Hybrid (rank) |
| q-20 | paraphrase | "How vast is our commercial footprint across domestic urban centers?" | `50,000 retail merchants` | #1 | #4 | **BM25** |
| q-21 | paraphrase | "What tariff applies when foreign visitors shop using cross-border plastic?" | `2.9%` | Miss (>10) | Miss (>10) | Tie |
| q-22 | paraphrase | "How often and at what intervals are daily revenue disbursements cleared?" | `10:00 AM` | #1 | #1 | Tie |
| q-23 | paraphrase | "Can marketing copy address business proprietors using casual bro jargon?" | `super easy` | #1 | #1 | Tie |
| q-24 | paraphrase | "Is the sales team permitted to promise complete invulnerability against hacks?" | `100% secure` | #1 | #1 | Tie |
| q-25 | paraphrase | "What rules govern visual contrast palettes and image tags for disabled users?" | `4.5:1` | #1 | #1 | Tie |
| q-26 | paraphrase | "Can promotional banners declare our app has superior transaction velocity to all rivals?" | `Fastest` | Miss (>10) | #8 | Hybrid (rank) |
| q-27 | paraphrase | "Can we tout having no potential downside or financial liability for shops?" | `Zero risk` | #1 | #1 | Tie |
| q-28 | paraphrase | "What is the proper brand naming style for our primary payment product?" | `SmartPay` | Miss (>10) | Miss (>10) | Tie |

---
*Report automatically generated by `npm run eval:retrieval`.*
