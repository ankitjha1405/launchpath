"use client";
import { useMemo, useState } from "react";
import type { ToolkitSummary } from "@/lib/composio";

export default function Explorer({ toolkits, guides }: { toolkits: ToolkitSummary[]; guides: Record<string, string> }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "managed" | "byo">("all");
  const rows = useMemo(() => {
    const s = q.toLowerCase();
    return toolkits.filter((t) => {
      const managed = t.managedSchemes.some((m) => m.includes("OAUTH"));
      if (filter === "managed" && !managed) return false;
      if (filter === "byo" && managed) return false;
      return !s || t.name.toLowerCase().includes(s) || t.slug.includes(s);
    });
  }, [q, filter, toolkits]);

  const tabs = [["all", "All"], ["managed", "Composio-managed"], ["byo", "Own OAuth app"]] as const;

  return (
    <div className="glass rounded-2xl p-4">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter apps…" aria-label="Filter apps"
          className="min-w-0 flex-1 rounded-xl border border-line bg-bg-2 px-4 py-2.5 placeholder:text-dim outline-none focus:border-mint" />
        <div role="tablist" className="flex rounded-xl border border-line bg-bg-2 p-1 text-sm">
          {tabs.map(([v, label]) => (
            <button key={v} role="tab" aria-selected={filter === v} onClick={() => setFilter(v)}
              className={`rounded-lg px-3 py-1.5 ${filter === v ? "bg-mint text-mint-ink" : "text-muted hover:text-text"}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="mb-2 px-1 text-xs text-dim">{rows.length} apps</p>
      <div className="max-h-[30rem] overflow-auto rounded-xl border border-line">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-card text-left text-xs uppercase tracking-wide text-dim">
            <tr><th className="p-3">App</th><th className="hidden p-3 sm:table-cell">Auth schemes</th><th className="p-3">OAuth app</th><th className="p-3" /></tr>
          </thead>
          <tbody>
            {rows.map((t) => {
              const managed = t.managedSchemes.some((m) => m.includes("OAUTH"));
              return (
                <tr key={t.slug} className="border-t border-line hover:bg-card-2">
                  <td className="p-3 font-medium">{t.name}</td>
                  <td className="hidden p-3 font-mono text-[11px] text-dim sm:table-cell">{t.authSchemes.join(", ")}</td>
                  <td className="p-3">
                    <span className={`rounded-full px-2.5 py-1 text-xs ${managed ? "bg-mint/10 text-mint" : "bg-amber/10 text-amber"}`}>
                      {managed ? "Composio-managed" : "Own OAuth app needed"}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    {guides[t.slug] ? (
                      <span className="flex flex-wrap justify-end gap-x-3 whitespace-nowrap">
                        <a href={`/guide/${t.slug}`} className="text-muted hover:text-mint hover:underline">Catalogue guide</a>
                        <a href={`/guide/${guides[t.slug]}`} className="text-mint hover:underline">Research guide →</a>
                      </span>
                    ) : (
                      <a href={`/?run=${encodeURIComponent(t.name)}`} className="whitespace-nowrap rounded-full bg-mint px-3 py-1 text-xs font-medium text-mint-ink hover:opacity-90">Run preflight</a>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
