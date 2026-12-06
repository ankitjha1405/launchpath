import { generateGuide, type AgentEvent } from "@/lib/agent";
import { revalidatePath } from "next/cache";
import { saveGuide } from "@/lib/store";

export const maxDuration = 300;

// shortcut: per-instance memory, so limits reset on cold start and don't span instances; move to Upstash/KV if traffic grows.
const MAX_CONCURRENT = 3, PER_IP_PER_HOUR = 5;
let running = 0;
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now(), recent = (hits.get(ip) ?? []).filter((t) => now - t < 3600_000);
  if (recent.length >= PER_IP_PER_HOUR) return true;
  hits.set(ip, [...recent, now]);
  return false;
}

// Streams agent progress as NDJSON so the UI can show the investigation live.
export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > 1024) return Response.json({ error: "Request too large" }, { status: 413 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  if (running >= MAX_CONCURRENT) return Response.json({ error: "Busy: too many preflights running. Try again in a minute." }, { status: 429 });
  if (limited(ip)) return Response.json({ error: `Limit is ${PER_IP_PER_HOUR} preflights per hour. Library and catalogue guides stay open.` }, { status: 429 });
  const { query } = await req.json().catch(() => ({}));
  if (typeof query !== "string" || !query.trim() || query.length > 200) {
    return Response.json({ error: "Send { query: app name or website }" }, { status: 400 });
  }
  const enc = new TextEncoder();
  const body = new ReadableStream({
    async start(ctrl) {
      running++;
      const emit = (e: AgentEvent) => ctrl.enqueue(enc.encode(JSON.stringify(e) + "\n"));
      try {
        const g = await generateGuide(query.trim(), emit);
        await saveGuide(g);
        revalidatePath("/"); // explorer shows the new guide to the next visitor
        emit({ type: "done", guide: g });
      } catch (e) {
        try { emit({ type: "error", message: (e as Error).message }); } catch {} // client may have left
      } finally {
        running--;
        try { ctrl.close(); } catch {}
      }
    },
  });
  return new Response(body, { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" } });
}
