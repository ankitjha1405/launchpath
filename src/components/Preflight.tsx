"use client";
import { useEffect, useRef, useState } from "react";
import type { AgentEvent } from "@/lib/agent";
import type { StoredGuide } from "@/lib/schema";

const EXAMPLES = ["Rippling", "Cal.com", "Notion", "QuickBooks", "miro.com"];

type Lane = "catalogue" | "research" | "probe" | "writer";
type LaneState = "waiting" | "working" | "done";
type Item = { id: number; lane: Lane; kind: "info" | "search" | "read" | "note" | "probe-run" | "ok" | "warn" | "bad"; title: string; sub?: string; href?: string };

const LANES: { id: Lane; name: string; role: string; icon: string }[] = [
  { id: "catalogue", name: "Catalogue agent", role: "Reads Composio's live toolkit data", icon: "◎" },
  { id: "research", name: "Research agent", role: "Searches and reads official provider docs", icon: "⌕" },
  { id: "probe", name: "Setup prober", role: "Tries the developer console and OAuth URL", icon: "⚡" },
  { id: "writer", name: "Guide writer", role: "Turns evidence into a typed guide", icon: "✎" },
];

const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

export default function Preflight() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [lanes, setLanes] = useState<Record<Lane, LaneState>>({ catalogue: "waiting", research: "waiting", probe: "waiting", writer: "waiting" });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<StoredGuide | null>(null);
  const [error, setError] = useState("");
  const [started, setStarted] = useState(0);
  const [now, setNow] = useState(0);
  const counter = useRef(0);

  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [busy]);

  // ?run=App starts a preflight on load: handy for demos and shareable "watch it investigate" links.
  useEffect(() => {
    const r = new URLSearchParams(location.search).get("run");
    if (r) { setQ(r); run(r); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const add = (it: Omit<Item, "id">) => setItems((x) => [...x, { ...it, id: counter.current++ }]);
  const lane = (l: Lane, s: LaneState) => setLanes((x) => ({ ...x, [l]: s }));

  function handle(e: AgentEvent) {
    switch (e.type) {
      case "status":
        if (e.message.startsWith("Checking")) lane("catalogue", "working");
        if (e.message.startsWith("Researching")) lane("research", "working");
        if (e.message.startsWith("Writing")) {
          lane("research", "done");
          setLanes((x) => ({ ...x, probe: x.probe === "waiting" ? "waiting" : "done", writer: "working" }));
          add({ lane: "writer", kind: "info", title: "Cross-checking claims against sources", sub: "Unsupported claims go to “could not verify”" });
        }
        break;
      case "composio":
        lane("catalogue", "done");
        if (!e.facts) { add({ lane: "catalogue", kind: "warn", title: "No Composio toolkit matched", sub: "Researching the provider directly" }); break; }
        add({ lane: "catalogue", kind: "ok", title: `Found toolkit “${e.facts.slug}”`, sub: e.facts.name });
        for (const s of e.facts.schemes) {
          add({
            lane: "catalogue",
            kind: s.composioManaged ? "ok" : "warn",
            title: `${s.mode}: ${s.composioManaged ? "Composio-managed app available" : s.mode.includes("OAUTH") ? "bring your own OAuth app" : "each user supplies credentials"}`,
            sub: s.composioManaged
              ? s.allScopes.length ? `${s.managedScopes.length} of ${s.allScopes.length} scopes covered by the managed app` : "Composio lists no scope data for this app"
              : s.creationFields.length ? `You'll need: ${s.creationFields.map((f) => f.displayName ?? f.name).join(", ")}` : undefined,
          });
        }
        break;
      case "search":
        add({ lane: "research", kind: "search", title: e.query });
        break;
      case "results":
        add({ lane: "research", kind: "info", title: `${e.count} results`, sub: [...new Set(e.items.map((i) => host(i.url)))].join(" · ") });
        break;
      case "fetch":
        add({ lane: "research", kind: "read", title: `Reading ${host(e.url)}`, sub: e.url, href: e.url });
        break;
      case "read":
        if (e.title) add({ lane: "research", kind: "ok", title: e.title, sub: host(e.url), href: e.url });
        break;
      case "note":
        add({ lane: "research", kind: "note", title: e.text.replace(/[#*`>|]+/g, " ").replace(/\s+/g, " ").trim() });
        break;
      case "probing":
        lane("probe", "working");
        add({ lane: "probe", kind: "probe-run", title: e.purpose || "Trying URL", sub: e.url });
        break;
      case "probe": {
        const r = e.result;
        const kind = r.status === null ? "bad" : r.loginWall ? "warn" : r.status >= 400 ? "bad" : "ok";
        const rest = r.observation.split("; ").slice(1).join("; ");
        add({ lane: "probe", kind, title: `${host(r.url)} → ${r.loginWall ? "login wall: a human takes over here" : r.status ? `HTTP ${r.status}` : "unreachable"}`, sub: rest || r.observation });
        break;
      }
      case "done":
        setLanes({ catalogue: "done", research: "done", probe: "done", writer: "done" });
        add({ lane: "writer", kind: "ok", title: "Guide ready", sub: `${e.guide.guide.steps.length} steps · ${e.guide.guide.blockers.length} blockers · ${e.guide.guide.uncertain.length} unverified` });
        setResult(e.guide);
        break;
      case "error":
        setError(e.message);
        break;
    }
  }

  async function run(input: string) {
    setBusy(true); setItems([]); setResult(null); setError(""); setQuery(input);
    setLanes({ catalogue: "waiting", research: "waiting", probe: "waiting", writer: "waiting" });
    setStarted(Date.now()); setNow(Date.now());
    try {
      const res = await fetch("/api/preflight", { method: "POST", body: JSON.stringify({ query: input }) });
      if (!res.ok || !res.body) throw new Error((await res.json().catch(() => null))?.error ?? `HTTP ${res.status}`);
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        const parts = buf.split("\n");
        buf = parts.pop() ?? "";
        for (const p of parts) if (p.trim()) handle(JSON.parse(p));
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const count = (k: Item["kind"]) => items.filter((i) => i.kind === k).length;
  const secs = Math.max(0, Math.round(((busy ? now : now || started) - started) / 1000));
  const active = busy || items.length > 0;

  return (
    <div>
      <form
        onSubmit={(e) => { e.preventDefault(); if (q.trim() && !busy) run(q.trim()); }}
        className="glass mint-ring flex flex-col gap-2 rounded-2xl p-2 sm:flex-row"
      >
        <label htmlFor="q" className="sr-only">App name or website</label>
        <input
          id="q" value={q} onChange={(e) => setQ(e.target.value)} disabled={busy}
          placeholder="Which app do your users need to connect?  e.g. Rippling or miro.com"
          className="min-w-0 flex-1 rounded-xl bg-transparent px-4 py-3 text-text placeholder:text-dim outline-none"
        />
        <button
          disabled={busy || !q.trim()}
          className="rounded-xl bg-mint px-6 py-3 font-semibold text-mint-ink transition hover:brightness-110 disabled:opacity-40"
        >
          {busy ? "Agents working…" : "Run preflight →"}
        </button>
      </form>
      {!active && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted">
          <span>Try</span>
          {EXAMPLES.map((x) => (
            <button key={x} onClick={() => { setQ(x); run(x); }}
              className="rounded-full border border-line-2 px-3 py-1 text-text/80 transition hover:border-mint hover:text-mint">
              {x}
            </button>
          ))}
        </div>
      )}

      {active && (
        <section aria-label="Live agent activity" className="mt-6">
          <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <div className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${busy ? "live-dot bg-mint" : error ? "bg-rose" : "bg-mint"}`} />
              <span className="font-medium">{busy ? "Investigating" : error ? "Stopped" : "Finished"} <span className="text-mint">{query}</span></span>
            </div>
            <Stat label="elapsed" value={`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`} />
            <Stat label="searches" value={count("search")} />
            <Stat label="pages read" value={count("read")} />
            <Stat label="setup attempts" value={count("probe-run")} />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {LANES.map((l) => (
              <AgentCard key={l.id} lane={l} state={lanes[l.id]} items={items.filter((i) => i.lane === l.id)} />
            ))}
          </div>

          {error && (
            <div role="alert" className="mt-4 rounded-2xl border border-rose/40 bg-rose/10 p-4 text-sm text-rose">{error}</div>
          )}

          {result && (
            <div className="slide-in glass mint-ring mt-6 rounded-2xl p-6">
              <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-mint/10 px-3 py-1 text-xs font-medium text-mint">
                ● Guide ready in {Math.floor(secs / 60)}m {secs % 60}s
              </div>
              <h3 className="text-xl font-semibold">{result.guide.app}</h3>
              <p className="mt-2 text-lg text-text/90">{result.guide.oneLineVerdict}</p>
              <p className="mt-3 text-sm text-muted"><b className="text-text">Next:</b> {result.guide.nextAction}</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <a href={`/guide/${result.id}`} className="rounded-full bg-text px-5 py-2.5 font-semibold text-bg hover:bg-mint">Open full guide</a>
                <button onClick={() => navigator.clipboard?.writeText(`${location.origin}/guide/${result.id}`)}
                  className="rounded-full border border-line-2 px-5 py-2.5 hover:border-mint hover:text-mint">Copy share link</button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return <div className="text-muted"><span className="font-mono text-text">{value}</span> {label}</div>;
}

const DOT: Record<Item["kind"], string> = {
  info: "bg-dim", search: "bg-sky", read: "bg-sky", note: "bg-line-2", "probe-run": "bg-amber", ok: "bg-mint", warn: "bg-amber", bad: "bg-rose",
};

function AgentCard({ lane, state, items }: { lane: (typeof LANES)[number]; state: LaneState; items: Item[] }) {
  const box = useRef<HTMLDivElement>(null);
  // Scroll only the feed, never the page.
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [items.length]);
  const working = state === "working";

  return (
    <div className={`glass relative flex h-80 flex-col overflow-hidden rounded-2xl ${working ? "mint-ring" : ""}`}>
      {working && <div className="scan pointer-events-none absolute inset-x-0 top-0 h-px overflow-hidden" />}
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        <span className={`grid h-9 w-9 place-items-center rounded-xl text-lg ${state === "waiting" ? "bg-card-2 text-dim" : "bg-mint/15 text-mint"}`} aria-hidden>{lane.icon}</span>
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{lane.name}</div>
          <div className="truncate text-xs text-muted">{lane.role}</div>
        </div>
        <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ${
          working ? "bg-mint/15 text-mint" : state === "done" ? "bg-card-2 text-text/80" : "bg-card-2 text-dim"}`}>
          {working && <span className="live-dot h-1.5 w-1.5 rounded-full bg-mint" />}
          {working ? "Working" : state === "done" ? "Done ✓" : "Waiting"}
        </span>
      </header>
      <div ref={box} className="flex-1 space-y-2.5 overflow-y-auto scroll-smooth px-4 py-3 text-sm">
        {items.length === 0 && <p className="text-dim">{state === "waiting" ? "Waiting for its turn…" : "Starting…"}</p>}
        {items.map((it) => (
          <div key={it.id} className="slide-in flex gap-2.5">
            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${DOT[it.kind]} ${it.kind === "probe-run" && working ? "live-dot" : ""}`} />
            <div className="min-w-0">
              <div className={it.kind === "note" ? "italic text-muted" : "text-text/90"}>
                {it.kind === "search" && <span className="mr-1 text-sky">Searching</span>}
                {it.href ? <a href={it.href} target="_blank" rel="noreferrer" className="hover:text-mint">{it.title}</a> : it.title}
              </div>
              {it.sub && <div className="truncate font-mono text-[11px] text-dim" title={it.sub}>{it.sub}</div>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
