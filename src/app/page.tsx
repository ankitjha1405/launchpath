import Explorer from "@/components/Explorer";
import Preflight from "@/components/Preflight";
import { listOAuthToolkits, type ToolkitSummary } from "@/lib/composio";
import { listLibrary } from "@/lib/store";

export const revalidate = 3600;

export default async function Home() {
  const [library, toolkits] = await Promise.all([
    listLibrary(),
    listOAuthToolkits().catch(() => [] as ToolkitSummary[]),
  ]);
  const guides = Object.fromEntries(library.filter((g) => g.composio).map((g) => [g.composio!.slug, g.id]));

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">LaunchPath</h1>
      <p className="mt-2 max-w-2xl text-lg text-zinc-600 dark:text-zinc-400">
        Know what it takes to get an OAuth app approved before you build. Real Composio auth data, provider docs and live setup probes, with evidence on every claim.
      </p>

      <section className="mt-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">Preflight any app</h2>
        <Preflight />
      </section>

      <section className="mt-10">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">Guide library</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {library.map((g) => (
            <a key={g.id} href={`/guide/${g.id}`} className="rounded-xl border border-zinc-200 p-4 hover:border-indigo-400 dark:border-zinc-800">
              <div className="font-semibold">{g.guide.app}</div>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{g.guide.oneLineVerdict}</p>
            </a>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">Integration explorer</h2>
        {toolkits.length ? <Explorer toolkits={toolkits} guides={guides} /> : <p className="text-sm text-zinc-500">Composio catalogue unavailable right now.</p>}
      </section>
    </main>
  );
}
