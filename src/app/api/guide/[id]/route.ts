import { loadGuide } from "@/lib/store";

// Machine-readable guide, so a coding agent can read the same plan a human does.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await loadGuide((await params).id);
  return g ? Response.json(g) : Response.json({ error: "not found" }, { status: 404 });
}
