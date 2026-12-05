import { generateGuide, type AgentEvent } from "@/lib/agent";
import { saveGuide } from "@/lib/store";

export const maxDuration = 300;

// Streams agent progress as NDJSON so the UI can show the investigation live.
export async function POST(req: Request) {
  const { query } = await req.json().catch(() => ({}));
  if (typeof query !== "string" || !query.trim() || query.length > 200) {
    return Response.json({ error: "Send { query: app name or website }" }, { status: 400 });
  }
  const enc = new TextEncoder();
  const body = new ReadableStream({
    async start(ctrl) {
      const emit = (e: AgentEvent) => ctrl.enqueue(enc.encode(JSON.stringify(e) + "\n"));
      try {
        const g = await generateGuide(query.trim(), emit);
        await saveGuide(g);
        emit({ type: "done", guide: g });
      } catch (e) {
        emit({ type: "error", message: (e as Error).message });
      }
      ctrl.close();
    },
  });
  return new Response(body, { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" } });
}
