"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AgentEvent } from "@/lib/agent";

const EXAMPLES = ["Calendly", "Zoom", "linear.app", "QuickBooks"];

function line(e: AgentEvent): string | null {
  switch (e.type) {
    case "status": return `→ ${e.message}`;
    case "composio": return e.facts
      ? `✓ Composio toolkit "${e.facts.slug}": ${e.facts.schemes.map((s) => `${s.mode}${s.composioManaged ? " (managed)" : " (bring your own app)"}`).join(", ")}`
      : "✗ No Composio toolkit found: researching the provider directly";
    case "search": return `🔎 search: ${e.query}`;
    case "fetch": return `📄 read: ${e.url}`;
    case "probe": return `🧪 tried ${e.result.url.slice(0, 90)}: ${e.result.observation}`;
    case "error": return `⚠ ${e.message}`;
    default: return null;
  }
}

export default function Preflight() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function run(query: string) {
    setBusy(true);
    setLog([]);
    try {
      const res = await fetch("/api/preflight", { method: "POST", body: JSON.stringify({ query }) });
      if (!res.body) throw new Error(`HTTP ${res.status}`);
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        const parts = buf.split("\n");
        buf = parts.pop() ?? "";
        for (const p of parts.filter(Boolean)) {
          const e = JSON.parse(p) as AgentEvent;
          if (e.type === "done") return router.push(`/guide/${e.guide.id}`);
          const l = line(e);
          if (l) setLog((x) => [...x, l]);
        }
      }
    } catch (err) {
      setLog((x) => [...x, `⚠ ${(err as Error).message}`]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <form onSubmit={(e) => { e.preventDefault(); if (q.trim()) run(q.trim()); }} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="q" className="sr-only">App name or website</label>
        <input
          id="q" value={q} onChange={(e) => setQ(e.target.value)} disabled={busy}
          placeholder="Any app name or website, e.g. Calendly or hubspot.com"
          className="flex-1 rounded-lg border border-zinc-300 bg-transparent px-4 py-3 outline-none focus:border-indigo-500 dark:border-zinc-700"
        />
        <button disabled={busy || !q.trim()} className="rounded-lg bg-indigo-600 px-5 py-3 font-medium text-white disabled:opacity-50">
          {busy ? "Investigating…" : "Run preflight"}
        </button>
      </form>
      {!busy && !log.length && (
        <p className="mt-3 text-sm text-zinc-500">
          Try: {EXAMPLES.map((x) => (
            <button key={x} onClick={() => { setQ(x); run(x); }} className="mr-2 underline decoration-dotted">{x}</button>
          ))}
        </p>
      )}
      {log.length > 0 && (
        <ol aria-live="polite" className="mt-4 max-h-80 space-y-1 overflow-auto rounded-lg bg-zinc-950 p-4 font-mono text-xs text-zinc-200">
          {log.map((l, i) => <li key={i} className="break-all">{l}</li>)}
          {busy && <li className="animate-pulse text-zinc-500">agent working (usually 2–4 min)…</li>}
        </ol>
      )}
    </div>
  );
}
