import Link from "next/link";
import Explorer from "@/components/Explorer";
import Preflight from "@/components/Preflight";
import { listOAuthToolkits, type ToolkitSummary } from "@/lib/composio";
import { listLibrary, listLiveGuides } from "@/lib/store";

export const revalidate = 3600;

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-mint/30 bg-mint/10 px-3 py-1 text-xs font-medium text-mint">
      <span className="h-1.5 w-1.5 rounded-full bg-mint" />{children}
    </span>
  );
}

export default async function Home() {
  const [library, live, toolkits] = await Promise.all([
    listLibrary(),
    listLiveGuides(),
    listOAuthToolkits().catch(() => [] as ToolkitSummary[]),
  ]);
  const guides = { ...live, ...Object.fromEntries(library.filter((g) => g.composio).map((g) => [g.composio!.slug, g.id])) };
  const byo = toolkits.filter((t) => !t.managedSchemes.some((m) => m.includes("OAUTH"))).length;

  return (
    <div className="relative overflow-x-hidden">
      <div className="glow pointer-events-none absolute inset-x-0 top-0 h-[44rem]" aria-hidden />
      <div className="dots pointer-events-none absolute inset-x-0 top-0 h-[44rem] opacity-60" aria-hidden />

      <nav className="relative mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-mint font-bold text-mint-ink">L</span>LaunchPath
        </Link>
        <div className="flex items-center gap-5 text-sm text-muted">
          <a href="#library" className="hidden hover:text-text sm:inline">Library</a>
          <a href="#explorer" className="hidden hover:text-text sm:inline">Explorer</a>
          <a href="https://github.com/ankitjha1405/launchpath" className="rounded-full bg-text px-4 py-2 font-medium text-bg hover:bg-mint">GitHub</a>
        </div>
      </nav>

      <main className="relative mx-auto max-w-6xl px-4">
        <section className="pb-14 pt-10 sm:pt-16">
          <Badge>Live Composio data · {toolkits.length || "600+"} OAuth-capable toolkits</Badge>
          <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-[1.08] tracking-tight sm:text-6xl">
            Know what it takes to ship an OAuth integration <span className="text-mint">before you build it</span>
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-muted">
            Agents check Composio&apos;s catalogue, read the provider&apos;s official docs and try the setup themselves. You get a shareable plan: what works today, what needs your own OAuth app, what needs approval and how long it really takes.
          </p>
          <div className="mt-8 max-w-4xl">
            <Preflight />
          </div>
        </section>

        {toolkits.length > 0 && (
          <section className="grid gap-4 border-y border-line py-10 sm:grid-cols-3">
            <Fact n={toolkits.length} label="OAuth-capable Composio toolkits (filtered by auth scheme)" />
            <Fact n={toolkits.length - byo} label="have a Composio-managed OAuth app (start in minutes)" />
            <Fact n={byo} label="have no managed OAuth app: you create your own" accent />
          </section>
        )}

        <section id="library" className="py-16">
          <div className="text-center">
            <Badge>Guide library</Badge>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Different apps, different kinds of hard</h2>
            <p className="mx-auto mt-3 max-w-xl text-muted">Every claim is labelled with its source. Anything we couldn&apos;t verify is listed, not hidden.</p>
            <p className="mx-auto mt-2 max-w-xl text-sm text-dim">These {library.length} are researched in depth. Every one of the {toolkits.length || "600+"} toolkits in the explorer below can be researched with one click: the result is saved, so the next visitor gets it instantly.</p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {library.map((g) => {
              const managed = g.composio?.schemes.some((s) => s.composioManaged);
              return (
                <a key={g.id} href={`/guide/${g.id}`} className="glass group rounded-2xl p-6 transition hover:border-mint/50">
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-semibold">{g.guide.app}</span>
                    <span className={`rounded-full px-2.5 py-1 text-xs ${managed ? "bg-mint/10 text-mint" : "bg-amber/10 text-amber"}`}>
                      {managed ? "Composio-managed" : "Own OAuth app needed"}
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-muted">{g.guide.oneLineVerdict}</p>
                  <div className="mt-4 flex gap-4 text-xs text-dim">
                    <span>{g.guide.steps.length} steps</span><span>{g.guide.blockers.length} blockers</span><span>{g.probes.length} setup attempts</span>
                    <span className="ml-auto text-mint opacity-0 transition group-hover:opacity-100">Open →</span>
                  </div>
                </a>
              );
            })}
          </div>
        </section>

        <section id="explorer" className="pb-24">
          <div className="text-center">
            <Badge>Integration explorer</Badge>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Every OAuth-capable toolkit, each with a guide</h2>
          </div>
          <div className="mt-10">
            {toolkits.length ? <Explorer toolkits={toolkits} guides={guides} /> : <p className="text-center text-muted">Composio catalogue unavailable right now.</p>}
          </div>
        </section>
      </main>
    </div>
  );
}

function Fact({ n, label, accent }: { n: number; label: string; accent?: boolean }) {
  return (
    <div className="text-center sm:text-left">
      <div className={`text-4xl font-semibold ${accent ? "text-amber" : "text-mint"}`}>{n}</div>
      <div className="mt-1 text-sm text-muted">{label}</div>
    </div>
  );
}
