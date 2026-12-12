"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Circle, Plus, Save, ShieldAlert } from "lucide-react";

type RuleType = "banned_phrase" | "regex_pattern" | "required_disclaimer" | "numeric_threshold";
type Severity = "high" | "medium" | "low";
type RuleForm = { name: string; type: RuleType; pattern: string; flags: string; severity: Severity; category: string; suggestedRewrite: string; sourceReference: string; enabled: boolean };
type RuleVersion = { version: number; snapshot: RuleForm; createdAt: string; editor: { name: string; email: string } };
type RuleRecord = RuleForm & { id: string; version: number; versions: RuleVersion[] };
type MatchSpan = { start: number; end: number };

const emptyRule: RuleForm = { name: "", type: "banned_phrase", pattern: "", flags: "i", severity: "medium", category: "workspace_rule", suggestedRewrite: "", sourceReference: "", enabled: true };
const severityIcon: Record<Severity, typeof AlertTriangle> = { high: AlertTriangle, medium: ShieldAlert, low: Circle };

export function RulesEditor() {
  const [rules, setRules] = useState<RuleRecord[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [form, setForm] = useState<RuleForm>(emptyRule);
  const [sample, setSample] = useState("");
  const [matches, setMatches] = useState<MatchSpan[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  async function loadRules() {
    const response = await fetch("/api/rules");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Unable to load rules.");
    setRules(data.rules);
  }
  useEffect(() => { loadRules().catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Unable to load rules.")).finally(() => setLoading(false)); }, []);

  const selected = rules.find((rule) => rule.id === selectedId);
  const ActiveSeverityIcon = severityIcon[form.severity];
  function selectRule(rule: RuleRecord) {
    setSelectedId(rule.id);
    const values: RuleForm = { name: rule.name, type: rule.type, pattern: rule.pattern, flags: rule.flags, severity: rule.severity, category: rule.category, suggestedRewrite: rule.suggestedRewrite, sourceReference: rule.sourceReference, enabled: rule.enabled };
    setForm({ ...values, suggestedRewrite: values.suggestedRewrite || "", sourceReference: values.sourceReference || "" });
    setMatches([]); setMessage("");
  }
  function update<K extends keyof RuleForm>(key: K, value: RuleForm[K]) { setForm((current) => ({ ...current, [key]: value })); }

  async function testRule() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/rules/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rule: { ...form, suggestedRewrite: form.suggestedRewrite || null, sourceReference: form.sourceReference || null }, sampleText: sample }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to test rule.");
      setMatches(data.matches); setMessage(`${data.matches.length} matching span${data.matches.length === 1 ? "" : "s"}. This sandbox did not save the rule or create findings.`);
    } catch (error) { setMatches([]); setMessage(error instanceof Error ? error.message : "Unable to test rule."); }
    finally { setBusy(false); }
  }

  async function saveRule() {
    setBusy(true); setMessage("");
    try {
      const editing = Boolean(selectedId);
      const response = await fetch(editing ? `/api/rules/${selectedId}` : "/api/rules", { method: editing ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, suggestedRewrite: form.suggestedRewrite || null, sourceReference: form.sourceReference || null }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to save rule.");
      await loadRules(); setSelectedId(data.rule.id); setMessage(editing ? `Saved version ${data.rule.version}.` : "Rule created.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to save rule."); }
    finally { setBusy(false); }
  }

  async function toggleEnabled(rule: RuleRecord) {
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/rules/${rule.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: !rule.enabled }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to update rule.");
      await loadRules();
      if (selectedId === rule.id) setForm((current) => ({ ...current, enabled: data.rule.enabled }));
      setMessage(data.rule.enabled ? "Rule enabled." : "Rule disabled; future analyses will no longer produce this finding.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to update rule."); }
    finally { setBusy(false); }
  }

  const highlighted = useMemo(() => {
    const spans = [...matches].sort((a, b) => a.start - b.start).filter((span, index, all) => span.start >= 0 && span.end <= sample.length && (!index || span.start >= all[index - 1].end));
    const parts: Array<{ text: string; matched: boolean }> = [];
    let cursor = 0;
    for (const span of spans) { if (span.start > cursor) parts.push({ text: sample.slice(cursor, span.start), matched: false }); parts.push({ text: sample.slice(span.start, span.end), matched: true }); cursor = span.end; }
    if (cursor < sample.length) parts.push({ text: sample.slice(cursor), matched: false });
    return parts;
  }, [matches, sample]);

  return <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,.8fr)]">
    <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm" aria-label="Custom rule editor">
      <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">Rule builder</h2><button type="button" onClick={() => { setSelectedId(""); setForm(emptyRule); setMatches([]); setMessage(""); }} className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium"><Plus aria-hidden="true" size={16} />New rule</button></div>
      <label className="block text-sm font-semibold">Existing rules<select aria-label="Existing rules" className="mt-1 block w-full rounded-md border border-slate-300 p-2 font-normal" value={selectedId} onChange={(event) => { const item = rules.find((rule) => rule.id === event.target.value); if (item) selectRule(item); else { setSelectedId(""); setForm(emptyRule); } }}><option value="">Create a new rule</option>{rules.map((rule) => <option key={rule.id} value={rule.id}>{rule.enabled ? "Enabled" : "Disabled"} · {rule.name} · v{rule.version}</option>)}</select></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">Rule name<input value={form.name} onChange={(e) => update("name", e.target.value)} maxLength={80} className="mt-1 block w-full rounded-md border border-slate-300 p-2" /></label>
        <label className="block text-sm font-medium">Rule type<select value={form.type} onChange={(e) => update("type", e.target.value as RuleType)} className="mt-1 block w-full rounded-md border border-slate-300 p-2"><option value="banned_phrase">Banned phrase</option><option value="regex_pattern">Regex pattern</option><option value="required_disclaimer">Required disclaimer when trigger appears</option><option value="numeric_threshold">Numeric value outside range</option></select></label>
        <label className="block text-sm font-medium sm:col-span-2">{form.type === "numeric_threshold" ? "Allowed numeric range (minimum..maximum)" : form.type === "required_disclaimer" ? "Trigger pattern" : "Phrase or pattern"}<input value={form.pattern} onChange={(e) => update("pattern", e.target.value)} maxLength={200} placeholder={form.type === "numeric_threshold" ? "0..100" : "Enter a phrase or expression"} className="mt-1 block w-full rounded-md border border-slate-300 p-2 font-mono" /></label>
        {(form.type === "regex_pattern" || form.type === "required_disclaimer") && <label className="block text-sm font-medium">Regex flags<input value={form.flags} onChange={(e) => update("flags", e.target.value)} placeholder="i" className="mt-1 block w-full rounded-md border border-slate-300 p-2" /><span className="text-xs text-slate-600">Supported: i, m, u. Global matching is automatic.</span></label>}
        <label className="block text-sm font-medium">Severity<select value={form.severity} onChange={(e) => update("severity", e.target.value as Severity)} className="mt-1 block w-full rounded-md border border-slate-300 p-2">{(["high", "medium", "low"] as const).map((severity) => <option key={severity} value={severity}>{severity === "high" ? "▲ High" : severity === "medium" ? "◆ Medium" : "○ Low"}</option>)}</select><span className="mt-1 inline-flex items-center gap-1 text-xs text-slate-700"><ActiveSeverityIcon aria-hidden="true" size={14} />{form.severity} severity</span></label>
        <label className="block text-sm font-medium">Finding category<input value={form.category} onChange={(e) => update("category", e.target.value)} maxLength={80} className="mt-1 block w-full rounded-md border border-slate-300 p-2" /></label>
        <label className="block text-sm font-medium sm:col-span-2">Suggested rewrite / required disclaimer<textarea value={form.suggestedRewrite} onChange={(e) => update("suggestedRewrite", e.target.value)} rows={2} maxLength={1000} className="mt-1 block w-full rounded-md border border-slate-300 p-2" /></label>
        <label className="block text-sm font-medium sm:col-span-2">Source reference text (optional)<textarea value={form.sourceReference} onChange={(e) => update("sourceReference", e.target.value)} rows={2} maxLength={2000} className="mt-1 block w-full rounded-md border border-slate-300 p-2" /><span className="text-xs text-slate-600">Without this, the finding is labelled as a workspace rule and no source quote is shown.</span></label>
        <label className="inline-flex items-center gap-2 text-sm font-medium sm:col-span-2"><input type="checkbox" checked={form.enabled} onChange={(e) => update("enabled", e.target.checked)} />Enabled for analysis</label>
      </div>
      <div className="flex flex-wrap gap-3"><button type="button" onClick={testRule} disabled={busy} className="rounded-md border border-teal-700 px-4 py-2 text-sm font-semibold text-teal-800 disabled:opacity-50">{busy ? "Working…" : "Test in sandbox"}</button><button type="button" onClick={saveRule} disabled={busy} className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"><Save aria-hidden="true" size={16} />{selectedId ? "Save new version" : "Save rule"}</button>{selected && <button type="button" onClick={() => toggleEnabled(selected)} disabled={busy} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold">{selected.enabled ? "Disable rule" : "Enable rule"}</button>}</div>
      {message && <p role="status" className="text-sm text-slate-800">{message}</p>}
      {selected && <section className="border-t border-slate-200 pt-4"><h3 className="mb-2 font-semibold">Version history</h3>{selected.versions.length ? <ol className="space-y-2">{selected.versions.map((version) => <li key={version.version} className="rounded-md bg-slate-50 p-3 text-sm"><div className="flex justify-between"><strong>Version {version.version}</strong><time dateTime={version.createdAt}>{new Date(version.createdAt).toLocaleString()}</time></div><p className="text-slate-600">Edited by {version.editor.name}</p><details className="mt-1"><summary className="cursor-pointer">View saved version details</summary><pre className="mt-2 overflow-auto whitespace-pre-wrap text-xs">{JSON.stringify(version.snapshot, null, 2)}</pre></details></li>)}</ol> : <p className="text-sm text-slate-600">No saved history yet.</p>}</section>}
      {!loading && rules.length === 0 && <p className="text-sm text-slate-600">No custom rules yet.</p>}
    </section>
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm" aria-label="Rule sandbox"><div><h2 className="text-lg font-semibold">Test sandbox</h2><p className="mt-1 text-sm text-slate-600">Matches are previewed here. Testing does not save the rule or create findings.</p></div><label className="block text-sm font-medium">Sample text<textarea value={sample} onChange={(e) => { setSample(e.target.value); setMatches([]); }} rows={10} maxLength={100000} className="mt-1 block w-full rounded-md border border-slate-300 p-3" /></label><div><h3 className="text-sm font-semibold">Preview</h3><p className="mt-2 min-h-24 whitespace-pre-wrap rounded-md border border-slate-200 bg-slate-50 p-3 text-sm">{highlighted.map((part, index) => part.matched ? <mark key={index} className="rounded bg-amber-200 px-0.5 underline decoration-amber-800">{part.text}</mark> : <span key={index}>{part.text}</span>)}</p></div><div className="space-y-1 text-sm text-slate-700" aria-label="Severity key"><p><AlertTriangle className="mr-1 inline" size={15} aria-hidden="true" />High severity</p><p><ShieldAlert className="mr-1 inline" size={15} aria-hidden="true" />Medium severity</p><p><CheckCircle2 className="mr-1 inline" size={15} aria-hidden="true" />Low severity</p></div></section>
  </div>;
}
