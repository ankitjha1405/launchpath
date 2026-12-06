import { promises as fs } from "fs";
import path from "path";
import type { StoredGuide } from "./schema";

// Library guides ship in the repo (data/guides). Live guides go to Vercel Blob when configured, else local disk.
const DIR = path.join(process.cwd(), "data", "guides");
const hasBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN;

export async function saveGuide(g: StoredGuide) {
  if (hasBlob()) {
    const { put } = await import("@vercel/blob");
    await put(`guides/${g.id}.json`, JSON.stringify(g), { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json" });
    return;
  }
  await fs.mkdir(DIR, { recursive: true });
  await fs.writeFile(path.join(DIR, `${g.id}.json`), JSON.stringify(g, null, 2));
}

export async function loadGuide(id: string): Promise<StoredGuide | null> {
  if (!/^[a-z0-9_-]+$/i.test(id)) return null;
  try {
    return JSON.parse(await fs.readFile(path.join(DIR, `${id}.json`), "utf8"));
  } catch {}
  if (hasBlob()) {
    const { get } = await import("@vercel/blob");
    try {
      const r = await get(`guides/${id}.json`, { access: "private" });
      if (r?.statusCode === 200) return new Response(r.stream).json();
    } catch {}
  }
  return null;
}

export async function listLibrary(): Promise<StoredGuide[]> {
  try {
    const files = (await fs.readdir(DIR)).filter((f) => f.endsWith(".json"));
    return Promise.all(files.map(async (f) => JSON.parse(await fs.readFile(path.join(DIR, f), "utf8"))));
  } catch {
    return [];
  }
}

/** Composio slug -> newest live-generated guide id in Blob (ids are "<slug>-<base36 time>"). */
export async function listLiveGuides(): Promise<Record<string, string>> {
  if (!hasBlob()) return {};
  const { list } = await import("@vercel/blob");
  const out: Record<string, [string, number]> = {};
  try {
    let cursor: string | undefined;
    do {
      const r = await list({ prefix: "guides/", cursor });
      for (const b of r.blobs) {
        const id = b.pathname.slice(7, -5), slug = id.replace(/-[a-z0-9]+$/, ""), t = +new Date(b.uploadedAt);
        if (!out[slug] || out[slug][1] < t) out[slug] = [id, t];
      }
      cursor = r.cursor;
    } while (cursor);
  } catch {}
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v[0]]));
}
