import Link from "next/link";
import { notFound } from "next/navigation";
import type { Evidence } from "@/lib/schema";
import { loadGuide } from "@/lib/store";

const KIND: Record<Evidence["kind"], [string, string]> = {
  composio_api: ["Composio API", "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300"],
  official_docs: ["Official docs", "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"],
  probed: ["Tested by agent", "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300"],
  community: ["Community report", "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"],
  inferred: ["Inferred", "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"],
};
const OWNER: Record<string, string> = { composio: "Composio handles", agent: "Agent can do", developer: "You do", provider: "Provider wait" };

function Ev({ items }: { items: Evidence[] }) {
  if (!items.length) return <span className="ml-1 rounded bg-rose-100 px-1.5 text-[11px] text-rose-800 dark:bg-rose-950 dark:text-rose-300">no source</span>;
  return (
    <span className="ml-1 inline-flex flex-wrap gap-1 align-middle">
      {items.map((e, i) => {
        const [label, cls] = KIND[e.kind];
        const chip = <span title={e.note} className={`rounded px-1.5 text-[11px] ${cls}`}>{label}</span>;
        return e.url ? <a key={i} href={e.url} target="_blank" rel="noreferrer">{chip}</a> : <span key={i}>{chip}</span>;
      })}
    </span>
  );
}

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-3 mt-10 text-sm font-semibold uppercase tracking-wide text-zinc-500">{children}</h2>;
}

export default async function GuidePage({ params }: { params: Promise<{ id: string }> }) {
  const s = await loadGuide((await params).id);
  if (!s) notFound();
  const g = s.guide;

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <Link href="/" className="text-sm text-indigo-600">← LaunchPath</Link>
      <h1 className="mt-3 text-3xl font-bold">{g.app}: OAuth readiness</h1>
      <p className="mt-3 rounded-xl border-l-4 border-indigo-500 bg-indigo-50 p-4 text-lg dark:bg-indigo-950/40">{g.oneLineVerdict}</p>
      <p className="mt-2 text-xs text-zinc-500">
        Generated {new Date(s.createdAt).toUTCString()} by {s.model}. <a className="underline" href={`/api/guide/${s.id}`}>JSON for agents</a>
      </p>

      <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm dark:border-sky-900 dark:bg-sky-950/40">
        <b>Next action:</b> {g.nextAction}
      </div>

      <H>Paths</H>
      <div className="grid gap-3 sm:grid-cols-2">
        {g.paths.map((p, i) => (
          <div key={i} className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
            <div className="font-semibold">{p.name}</div>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{p.whenToUse}</p>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div><dt className="text-xs text-zinc-500">First connection</dt><dd className="font-medium">{p.timeToFirstConnection}</dd></div>
              <div><dt className="text-xs text-zinc-500">Public launch</dt><dd className="font-medium">{p.timeToPublicLaunch}</dd></div>
            </dl>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
              {p.limits.map((l, j) => <li key={j}>{l.text}<Ev items={l.evidence} /></li>)}
            </ul>
          </div>
        ))}
      </div>

      <H>Steps</H>
      <ol className="space-y-3">
        {g.steps.map((st, i) => (
          <li key={i} className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-zinc-400">{i}</span>
              <span className="font-semibold">{st.title}</span>
              <span className="rounded-full border border-zinc-300 px-2 text-xs dark:border-zinc-700">{OWNER[st.owner]}</span>
            </div>
            <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">{st.detail}</p>
            <p className="mt-2 text-xs text-zinc-500">
              Effort: <b>{st.activeEffort}</b> · Wait: <b>{st.waitTime}</b>
              {st.dependsOn.length > 0 && <> · After step {st.dependsOn.join(", ")}</>}
              <Ev items={st.evidence} />
            </p>
          </li>
        ))}
      </ol>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <H>Agent can do</H>
          <ul className="list-disc space-y-1 pl-5 text-sm">{g.agentVsHuman.agentCan.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
        <div>
          <H>You must do</H>
          <ul className="list-disc space-y-1 pl-5 text-sm">{g.agentVsHuman.youMust.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
      </div>

      <H>Blockers to plan for</H>
      <div className="space-y-3">
        {g.blockers.map((b, i) => (
          <div key={i} className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm dark:border-amber-900 dark:bg-amber-950/30">
            <div className="font-semibold">{b.risk}<Ev items={b.evidence} /></div>
            <p className="mt-1">{b.whyItMatters}</p>
            <p className="mt-1"><b>Mitigation:</b> {b.mitigation}</p>
          </div>
        ))}
      </div>

      <H>Requirements</H>
      <ul className="list-disc space-y-1 pl-5 text-sm">{g.requirements.map((r, i) => <li key={i}>{r.text}<Ev items={r.evidence} /></li>)}</ul>

      {g.canDoInParallel.length > 0 && (<><H>Do in parallel</H><ul className="list-disc space-y-1 pl-5 text-sm">{g.canDoInParallel.map((x, i) => <li key={i}>{x}</li>)}</ul></>)}

      <H>What we could not verify</H>
      <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-700 dark:text-zinc-300">{g.uncertain.map((x, i) => <li key={i}>{x}</li>)}</ul>

      <H>Evidence log</H>
      {s.composio && (
        <details className="mb-3 rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
          <summary className="cursor-pointer font-medium">Composio catalogue data ({s.composio.slug}, fetched {s.composio.fetchedAt.slice(0, 10)})</summary>
          <ul className="mt-2 space-y-2">
            {s.composio.schemes.map((sc) => (
              <li key={sc.name}>
                <b>{sc.mode}</b> {sc.composioManaged ? "· Composio-managed app available" : "· bring your own app"}
                {sc.composioManaged && <> · managed scopes: {sc.managedScopes.length} of {sc.allScopes.length}</>}
                {sc.creationFields.length > 0 && <div className="text-xs text-zinc-500">Your app needs: {sc.creationFields.map((f) => f.displayName ?? f.name).join(", ")}</div>}
              </li>
            ))}
          </ul>
        </details>
      )}
      {s.probes.length > 0 && (
        <div className="mb-3 rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
          <div className="font-medium">Setup attempts by the agent</div>
          <ul className="mt-2 space-y-2">
            {s.probes.map((p, i) => (
              <li key={i}><span className="text-zinc-500">{p.purpose}:</span> <code className="break-all text-xs">{p.url}</code><br />→ {p.observation}</li>
            ))}
          </ul>
        </div>
      )}
      {s.sources.length > 0 && (
        <details className="rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
          <summary className="cursor-pointer font-medium">Search results seen ({s.sources.length})</summary>
          <ul className="mt-2 space-y-1">{s.sources.map((x) => <li key={x.url}><a className="break-all text-indigo-600 underline" href={x.url} target="_blank" rel="noreferrer">{x.title || x.url}</a></li>)}</ul>
        </details>
      )}
    </main>
  );
}
