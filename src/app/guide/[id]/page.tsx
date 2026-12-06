import Link from "next/link";
import { notFound } from "next/navigation";
import type { Evidence } from "@/lib/schema";
import { loadGuide } from "@/lib/store";
import { getComposioFacts } from "@/lib/composio";

const KIND: Record<Evidence["kind"], [string, string]> = {
  composio_api: ["Composio API", "bg-mint/10 text-mint"],
  official_docs: ["Official docs", "bg-sky/10 text-sky"],
  probed: ["Tested by agent", "bg-mint/20 text-mint"],
  community: ["Community", "bg-amber/10 text-amber"],
  inferred: ["Inferred", "bg-card-2 text-muted"],
};
const OWNER: Record<string, [string, string]> = {
  composio: ["Composio handles", "border-mint/40 text-mint"],
  agent: ["Agent can prepare", "border-sky/40 text-sky"],
  developer: ["Developer must perform", "border-line-2 text-text"],
  provider: ["Provider approval required", "border-amber/40 text-amber"],
};

function Ev({ items }: { items: Evidence[] }) {
  if (!items.length) return <span className="ml-1.5 rounded-full bg-rose/10 px-2 py-0.5 text-[11px] text-rose">no source</span>;
  return (
    <span className="ml-1.5 inline-flex flex-wrap gap-1 align-middle">
      {items.map((e, i) => {
        const [label, cls] = KIND[e.kind];
        const chip = <span title={e.note} className={`rounded-full px-2 py-0.5 text-[11px] ${cls}`}>{label}</span>;
        return e.url ? <a key={i} href={e.url} target="_blank" rel="noreferrer" className="hover:opacity-80">{chip}</a> : <span key={i}>{chip}</span>;
      })}
    </span>
  );
}

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-4 mt-12 text-xs font-semibold uppercase tracking-[0.15em] text-mint">{children}</h2>;
}

export default async function GuidePage({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  const s = await loadGuide(id);
  if (!s) return <CatalogueGuide slug={id} />;
  const g = s.guide;

  return (
    <div className="relative overflow-x-hidden">
      <div className="glow pointer-events-none absolute inset-x-0 top-0 h-[28rem]" aria-hidden />
      <main className="relative mx-auto max-w-4xl px-4 py-8">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted hover:text-mint">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-mint text-xs font-bold text-mint-ink">L</span>← LaunchPath
        </Link>

        <h1 className="mt-8 text-4xl font-semibold tracking-tight sm:text-5xl">{g.app}</h1>
        <p className="mt-1 text-muted">OAuth app readiness guide</p>
        <p className="glass mint-ring mt-6 rounded-2xl p-5 text-lg leading-relaxed">{g.oneLineVerdict}</p>
        <div className="mt-4 rounded-2xl border border-mint/30 bg-mint/5 p-4 text-sm">
          <span className="font-semibold text-mint">Next action → </span>{g.nextAction}
        </div>
        <p className="mt-3 text-xs text-dim">
          Generated {new Date(s.createdAt).toUTCString()} by {s.model} · {s.probes.length} setup attempts · {s.sources.length} sources seen ·{" "}
          <a className="underline hover:text-mint" href={`/api/guide/${s.id}`}>JSON for agents</a>
        </p>

        <Reliability researched={s.createdAt} />

        <H>Paths</H>
        <div className="grid gap-4 sm:grid-cols-2">
          {g.paths.map((p, i) => (
            <div key={i} className="glass rounded-2xl p-5">
              <div className="font-semibold">{p.name}</div>
              <p className="mt-1 text-sm text-muted">{p.whenToUse}</p>
              <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-bg-2 p-3 text-sm">
                <div><dt className="text-[11px] uppercase tracking-wide text-dim">First connection</dt><dd className="mt-0.5 font-medium text-mint">{p.timeToFirstConnection}</dd></div>
                <div><dt className="text-[11px] uppercase tracking-wide text-dim">Public launch</dt><dd className="mt-0.5 font-medium text-amber">{p.timeToPublicLaunch}</dd></div>
              </dl>
              <ul className="mt-4 space-y-2 text-sm text-text/85">
                {p.limits.map((l, j) => <li key={j} className="flex gap-2"><span className="text-dim">–</span><span>{l.text}<Ev items={l.evidence} /></span></li>)}
              </ul>
            </div>
          ))}
        </div>

        <H>Steps</H>
        <ol className="relative space-y-3 border-l border-line pl-6">
          {g.steps.map((st, i) => {
            const [label, cls] = OWNER[st.owner];
            return (
              <li key={i} className="glass relative rounded-2xl p-4">
                <span className="absolute -left-[37px] top-4 grid h-6 w-6 place-items-center rounded-full border border-line-2 bg-bg font-mono text-[11px] text-muted">{i}</span>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{st.title}</span>
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] ${cls}`}>{label}</span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-text/80">{st.detail}</p>
                <p className="mt-2 text-xs text-muted">
                  Effort <b className="text-text">{st.activeEffort}</b> · Wait <b className="text-amber">{st.waitTime}</b>
                  {st.dependsOn.length > 0 && <> · after step {st.dependsOn.join(", ")}</>}
                  <Ev items={st.evidence} />
                </p>
              </li>
            );
          })}
        </ol>

        <div className="grid gap-4 sm:grid-cols-2">
          <div><H>An agent can prepare</H><List items={g.agentVsHuman.agentCan} dot="bg-sky" /></div>
          <div><H>You must do</H><List items={g.agentVsHuman.youMust} dot="bg-text" /></div>
        </div>

        <H>Blockers to plan for</H>
        <div className="space-y-3">
          {g.blockers.map((b, i) => (
            <div key={i} className="rounded-2xl border border-amber/25 bg-amber/5 p-4 text-sm">
              <div className="font-semibold text-amber">{b.risk}<Ev items={b.evidence} /></div>
              <p className="mt-1.5 text-text/80">{b.whyItMatters}</p>
              <p className="mt-1.5"><span className="text-mint">Mitigation:</span> <span className="text-text/80">{b.mitigation}</span></p>
            </div>
          ))}
        </div>

        <H>Requirements</H>
        <ul className="space-y-2 text-sm text-text/85">{g.requirements.map((r, i) => <li key={i} className="flex gap-2"><span className="text-mint">✓</span><span>{r.text}<Ev items={r.evidence} /></span></li>)}</ul>

        {g.canDoInParallel.length > 0 && (<><H>Do in parallel</H><List items={g.canDoInParallel} dot="bg-mint" /></>)}

        <H>What we could not verify</H>
        <div className="rounded-2xl border border-line bg-card p-4"><List items={g.uncertain} dot="bg-rose" /></div>

        <H>Evidence log</H>
        {s.composio && (
          <details className="glass mb-3 rounded-2xl p-4 text-sm" open>
            <summary className="cursor-pointer font-medium">Composio catalogue · <span className="font-mono text-mint">{s.composio.slug}</span> <span className="text-dim">(fetched {s.composio.fetchedAt.slice(0, 10)})</span></summary>
            <ul className="mt-3 space-y-2">
              {s.composio.schemes.map((sc) => (
                <li key={sc.name}>
                  <span className="font-mono text-xs">{sc.mode}</span> · {sc.composioManaged ? <span className="text-mint">Composio-managed app</span> : <span className="text-amber">bring your own app</span>}
                  {sc.composioManaged && sc.allScopes.length > 0 && <span className="text-muted"> · {sc.managedScopes.length} of {sc.allScopes.length} scopes</span>}
                  {sc.creationFields.length > 0 && <div className="text-xs text-dim">Your app needs: {sc.creationFields.map((f) => f.displayName ?? f.name).join(", ")}</div>}
                </li>
              ))}
            </ul>
          </details>
        )}
        {s.probes.length > 0 && (
          <div className="glass mb-3 rounded-2xl p-4 text-sm">
            <div className="font-medium">Setup attempts by the agent</div>
            <ul className="mt-3 space-y-3">
              {s.probes.map((p, i) => (
                <li key={i}>
                  <div className="text-muted">{p.purpose}</div>
                  <code className="block break-all font-mono text-[11px] text-dim">{p.url}</code>
                  <div className={p.loginWall ? "text-amber" : p.status && p.status < 400 ? "text-mint" : "text-rose"}>→ {p.observation}</div>
                </li>
              ))}
            </ul>
          </div>
        )}
        {s.sources.length > 0 && (
          <details className="glass rounded-2xl p-4 text-sm">
            <summary className="cursor-pointer font-medium">Search results seen ({s.sources.length})</summary>
            <ul className="mt-3 space-y-1">{s.sources.map((x) => <li key={x.url}><a className="break-all text-sky hover:underline" href={x.url} target="_blank" rel="noreferrer">{x.title || x.url}</a></li>)}</ul>
          </details>
        )}
      </main>
    </div>
  );
}

function List({ items, dot }: { items: string[]; dot: string }) {
  return (
    <ul className="space-y-2 text-sm text-text/85">
      {items.map((x, i) => <li key={i} className="flex gap-2.5"><span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />{x}</li>)}
    </ul>
  );
}

function Reliability({ researched }: { researched: string }) {
  const rows: [string, string, string][] = [
    ["Composio API", "bg-mint/10 text-mint", "Read live from Composio's catalogue. Ground truth for what Composio supports."],
    ["Official docs", "bg-sky/10 text-sky", "Quoted from the provider's own documentation."],
    ["Tested by agent", "bg-mint/20 text-mint", "The agent requested the URL itself and recorded what happened."],
    ["Community", "bg-amber/10 text-amber", "Forums or blogs. Never used alone to state a gate as fact."],
    ["Inferred", "bg-card-2 text-muted", "Reasoned from the sources, not stated by them."],
    ["Unverified", "bg-rose/10 text-rose", "Listed under \"What we could not verify\". Treat as open questions."],
  ];
  return (
    <details className="glass mt-6 rounded-2xl p-4 text-sm">
      <summary className="cursor-pointer font-medium">How reliable is this report? <span className="text-dim">· last researched {researched.slice(0, 10)}</span></summary>
      <ul className="mt-3 space-y-2">
        {rows.map(([l, c, d]) => <li key={l} className="flex gap-3"><span className={`h-fit shrink-0 rounded-full px-2 py-0.5 text-[11px] ${c}`}>{l}</span><span className="text-text/80">{d}</span></li>)}
      </ul>
      <p className="mt-3 text-xs text-dim">Provider policies change. Re-run preflight before relying on a gate or a wait time.</p>
    </details>
  );
}

// Catalogue-depth guide: Composio facts only, no research. Honest about what it does not know.
async function CatalogueGuide({ slug }: { slug: string }) {
  if (!/^[a-z0-9_-]+$/i.test(slug)) notFound();
  const f = await getComposioFacts(slug).catch(() => null);
  if (!f) notFound();
  const oauth = f.schemes.filter((x) => x.mode.includes("OAUTH"));
  const managed = oauth.some((x) => x.composioManaged);
  return (
    <div className="relative overflow-x-hidden">
      <div className="glow pointer-events-none absolute inset-x-0 top-0 h-[28rem]" aria-hidden />
      <main className="relative mx-auto max-w-4xl px-4 py-8">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted hover:text-mint">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-mint text-xs font-bold text-mint-ink">L</span>← LaunchPath
        </Link>
        <h1 className="mt-8 text-4xl font-semibold tracking-tight sm:text-5xl">{f.name}</h1>
        <p className="mt-1 text-muted">Catalogue guide · <span className="rounded-full bg-mint/10 px-2 py-0.5 text-xs text-mint">Composio API only</span></p>
        <p className="glass mt-6 rounded-2xl p-5 leading-relaxed">
          {managed
            ? "Composio has a managed OAuth app for this toolkit, so you can connect users without creating your own app. For your own branding or scopes, create an OAuth app with the provider."
            : oauth.length
              ? "Composio has no managed OAuth app here. You need to create your own OAuth app with the provider and enter its credentials in a Composio auth config."
              : "Composio lists no OAuth scheme for this toolkit."}
        </p>
        <div className="mt-4 rounded-2xl border border-amber/30 bg-amber/5 p-4 text-sm">
          <span className="font-semibold text-amber">Approval rules not researched yet. </span>
          A preflight checks the provider&apos;s docs for review, verification or partner gates and saves the result for everyone.
          <Link href={`/?run=${encodeURIComponent(f.name)}`} className="ml-2 inline-block rounded-full bg-mint px-3 py-1 text-xs font-medium text-mint-ink">Run preflight</Link>
        </div>

        <H>Authentication in Composio</H>
        <ul className="space-y-3 text-sm">
          {f.schemes.map((sc) => (
            <li key={sc.mode + sc.name} className="glass rounded-2xl p-4">
              <span className="font-mono text-xs">{sc.mode}</span> · {sc.composioManaged ? <span className="text-mint">Composio-managed app</span> : sc.mode.includes("OAUTH") ? <span className="text-amber">your own OAuth app</span> : <span className="text-muted">each user supplies credentials</span>}
              {sc.creationFields.length > 0 && <div className="mt-2 text-xs text-muted">Auth config fields: {sc.creationFields.map((x) => `${x.displayName ?? x.name}${x.required ? "*" : ""}`).join(", ")}</div>}
              {sc.connectionFields.length > 0 && <div className="mt-1 text-xs text-muted">Per-connection fields: {sc.connectionFields.map((x) => x.displayName ?? x.name).join(", ")}</div>}
              {sc.allScopes.length > 0 && <div className="mt-1 text-xs text-dim">{sc.allScopes.length} scopes listed{sc.composioManaged ? `, ${sc.managedScopes.length} on the managed app` : ""}</div>}
            </li>
          ))}
        </ul>

        <H>Initial setup</H>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-text/85">
          {managed && <li>Start with Composio&apos;s managed OAuth app: create an auth config for <span className="font-mono">{f.slug}</span> with managed credentials.</li>}
          {oauth.some((x) => !x.composioManaged) || !managed ? <li>Create an OAuth app in the provider&apos;s developer console{f.appUrl && <> (<a className="text-sky hover:underline" href={f.appUrl} target="_blank" rel="noreferrer">{f.appUrl}</a>)</>}.</li> : null}
          {oauth.length > 0 && <li>Add Composio&apos;s redirect URI to the app and copy the client ID and secret.</li>}
          {oauth.length > 0 && <li>Create a Composio auth config with those credentials, then connect a test user.</li>}
        </ol>

        <H>Sources</H>
        <ul className="space-y-1 text-sm">
          <li>Composio catalogue, fetched {f.fetchedAt.slice(0, 10)}</li>
          {f.docsUrl && <li><a className="text-sky hover:underline" href={f.docsUrl} target="_blank" rel="noreferrer">Provider / toolkit docs</a></li>}
        </ul>
      </main>
    </div>
  );
}
