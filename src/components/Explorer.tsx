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
  const byo = toolkits.filter((t) => !t.managedSchemes.some((m) => m.includes("OAUTH"))).length;

  return (
    <div>
      <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">
        {toolkits.length} OAuth toolkits in Composio&apos;s catalogue. <b>{byo}</b> have no Composio-managed OAuth app, so you must create and get your own approved.
      </p>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter apps" aria-label="Filter apps"
          className="flex-1 rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" />
        <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} aria-label="Managed filter"
          className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700">
          <option value="all">All</option>
          <option value="managed">Composio-managed OAuth</option>
          <option value="byo">Bring your own OAuth app</option>
        </select>
      </div>
      <div className="max-h-[28rem] overflow-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-zinc-50 text-left dark:bg-zinc-900">
            <tr><th className="p-2">App</th><th className="p-2">Auth schemes</th><th className="p-2">OAuth app</th><th className="p-2"></th></tr>
          </thead>
          <tbody>
            {rows.map((t) => {
              const managed = t.managedSchemes.some((m) => m.includes("OAUTH"));
              return (
                <tr key={t.slug} className="border-t border-zinc-100 dark:border-zinc-800">
                  <td className="p-2 font-medium">{t.name}</td>
                  <td className="p-2 text-xs text-zinc-500">{t.authSchemes.join(", ")}</td>
                  <td className="p-2">
                    <span className={`rounded px-2 py-0.5 text-xs ${managed ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"}`}>
                      {managed ? "Composio-managed" : "Bring your own"}
                    </span>
                  </td>
                  <td className="p-2 text-right">
                    {guides[t.slug] ? <a href={`/guide/${guides[t.slug]}`} className="text-indigo-600 underline">Guide</a> : null}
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
