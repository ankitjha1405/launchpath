import Anthropic from "@anthropic-ai/sdk";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { getComposioFacts, searchToolkits, type ComposioFacts } from "./composio";
import { probeUrl, type ProbeResult } from "./probe";
import { Guide, type StoredGuide } from "./schema";

const MODEL = "claude-opus-5-5";
const client = new Anthropic();

export type AgentEvent =
  | { type: "status"; message: string }
  | { type: "composio"; facts: ComposioFacts | null }
  | { type: "search"; query: string }
  | { type: "fetch"; url: string }
  | { type: "results"; count: number; items: { url: string; title: string }[] }
  | { type: "read"; url: string; title: string }
  | { type: "probing"; url: string; purpose: string }
  | { type: "probe"; result: ProbeResult }
  | { type: "note"; text: string }
  | { type: "done"; guide: StoredGuide }
  | { type: "error"; message: string };

const SYSTEM = `You research what it takes for a developer to get a provider OAuth app ready for an AI agent product.

Context: Composio lets agent builders connect their users' apps. For some apps Composio offers a managed OAuth app (works instantly, Composio branding, limited scopes). Otherwise, or for production branding/scopes/limits, the developer must create their own OAuth app with the provider and often get it reviewed.

Rules:
- The COMPOSIO FACTS block is ground truth from Composio's API. Never contradict it or invent Composio data.
- Use web_search and web_fetch on OFFICIAL provider docs first (developer portal, app review/verification, scopes, rate limits, partner programs). Community posts only for real-world wait times, labelled as such.
- Use probe_url to actually try the setup entry points: the developer console / app-creation page, and the OAuth authorization URL with a dummy client_id. Report what happened (login wall, error text). This is your evidence of where a human must take over.
- Look for gates: app review, security assessment, partner program, paid plan, business verification, user caps for unverified apps, sandbox vs production.
- Separate hands-on effort from calendar wait time.
- For every gate or limit, quote the exact sentence from the official page and note its scope (who it applies to, since when). Over-broad claims are wrong claims.
- If a community post disagrees with official docs, the official docs win; mention the disagreement as uncertain.
- If you can't confirm something, say so. "Unknown" is an acceptable answer.
Finish with concise research notes: every claim followed by its source URL (or "composio_api" / "probe").`;

/** Resolve free text ("Google Calendar", "https://calendly.com") to a Composio toolkit if one exists. */
async function resolve(query: string): Promise<ComposioFacts | null> {
  const q = query.trim().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/.]/)[0];
  const direct = await getComposioFacts(q.toLowerCase().replace(/[^a-z0-9_]/g, ""));
  if (direct) return direct;
  const hits = await searchToolkits(q);
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  // Only accept a confident match; Composio search is fuzzy (e.g. "calendly" returns Google Calendar).
  const hit = hits.find((h) => norm(h.name) === norm(q) || norm(h.slug) === norm(q) || norm(h.name).startsWith(norm(q)));
  return hit ? getComposioFacts(hit.slug) : null;
}

export async function generateGuide(query: string, emit: (e: AgentEvent) => void): Promise<StoredGuide> {
  emit({ type: "status", message: "Checking Composio catalogue" });
  const composio = await resolve(query);
  emit({ type: "composio", facts: composio });

  const probes: ProbeResult[] = [];
  const probeTool = betaZodTool({
    name: "probe_url",
    description: "HTTP GET a provider URL (developer console, app creation page, OAuth authorize URL with dummy client_id) and report status, redirects, login walls and error text. No credentials are sent.",
    inputSchema: z.object({ url: z.string(), purpose: z.string().describe("What you're testing, one line") }),
    run: async ({ url, purpose }) => {
      const r = await probeUrl(url, purpose);
      probes.push(r);
      emit({ type: "probe", result: r });
      return JSON.stringify(r);
    },
  });

  const facts = composio
    ? JSON.stringify(composio, null, 1).slice(0, 30000)
    : "No Composio toolkit matched this query. The developer would need a custom integration; research the provider directly.";

  emit({ type: "status", message: "Researching provider docs" });
  const runner = client.beta.messages.toolRunner({
    model: MODEL,
    max_tokens: 32000,
    max_iterations: 12,
    stream: true,
    output_config: { effort: "medium" },
    system: SYSTEM,
    tools: [
      { type: "web_search_20260209", name: "web_search", max_uses: 6 },
      { type: "web_fetch_20260209", name: "web_fetch", max_uses: 6 },
      probeTool,
    ],
    messages: [
      { role: "user", content: `App the developer wants to integrate: ${query}\n\nCOMPOSIO FACTS:\n${facts}` },
    ],
  });

  const sources = new Map<string, string>();
  let notes = "";
  for await (const stream of runner) {
    // Emit each block as soon as it completes, so the UI shows the agent working in real time.
    stream.on("contentBlock", (b) => {
      if (b.type === "server_tool_use") {
        const input = b.input as { query?: string; url?: string };
        if (b.name === "web_search" && input.query) emit({ type: "search", query: input.query });
        if (b.name === "web_fetch" && input.url) emit({ type: "fetch", url: input.url });
      }
      if (b.type === "web_search_tool_result" && Array.isArray(b.content)) {
        const hits = b.content.filter((r) => r.type === "web_search_result");
        for (const r of hits) sources.set(r.url, r.title);
        emit({ type: "results", items: hits.slice(0, 4).map((r) => ({ url: r.url, title: r.title })), count: hits.length });
      }
      if (b.type === "web_fetch_tool_result") {
        const c = b.content as { type: string; url?: string; content?: { title?: string } };
        if (c.type === "web_fetch_result") emit({ type: "read", url: c.url ?? "", title: c.content?.title ?? "" });
      }
      if (b.type === "tool_use" && b.name === "probe_url") {
        const input = b.input as { url?: string; purpose?: string };
        emit({ type: "probing", url: input.url ?? "", purpose: input.purpose ?? "" });
      }
      if (b.type === "text" && b.text.trim()) {
        notes += b.text + "\n";
        emit({ type: "note", text: b.text.trim().slice(0, 400) });
      }
    });
    const message = await stream.finalMessage();
    if (message.stop_reason === "refusal") throw new Error("Model declined this request");
  }

  emit({ type: "status", message: "Writing guide" });
  const parsed = await client.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: "low", format: zodOutputFormat(Guide) },
    messages: [
      {
        role: "user",
        content: `Turn this research into a readiness guide. Only state what the notes, probes or Composio facts support; put everything else in "uncertain". Evidence kind "probed" only for probe results below. Evidence "note" should quote the source sentence where the notes have one. Never state a gate that only community posts support as fact; put it under uncertain. If a requirement depends on something you could not confirm (e.g. scope classification), phrase it as "may be required depending on X" in the verdict and paths, never as certain. Owner "agent" means the agent can only prepare; anything involving secrets the user has not provided, or submitting/testing, is "developer". Order steps so the developer can start now (Composio managed path first if available).

APP: ${query}
COMPOSIO FACTS (ground truth):\n${facts}
PROBES:\n${JSON.stringify(probes, null, 1)}
RESEARCH NOTES:\n${notes}`,
      },
    ],
  });
  if (!parsed.parsed_output) throw new Error(`Guide generation failed (${parsed.stop_reason})`);

  const id = (composio?.slug ?? query.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")).slice(0, 40) + "-" + Date.now().toString(36);
  return {
    id,
    query,
    createdAt: new Date().toISOString(),
    model: MODEL,
    composio,
    probes,
    sources: [...sources].map(([url, title]) => ({ url, title })),
    guide: parsed.parsed_output,
  };
}
