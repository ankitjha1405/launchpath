import { promises as fs } from "fs";
import path from "path";
import type { StoredGuide } from "./schema";

// Library guides ship in the repo (data/guides). Live guides go to Vercel Blob when configured, else local disk.
const DIR = path.join(process.cwd(), "data", "guides");
const hasBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN;

export async function saveGuide(g: StoredGuide) {
  if (hasBlob()) {
    const { put } = await import("@vercel/blob");
    await put(`guides/${g.id}.json`, JSON.stringify(g), { access: "public", addRandomSuffix: false, contentType: "application/json" });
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
    const { head } = await import("@vercel/blob");
    try {
      const meta = await head(`guides/${id}.json`);
      return (await fetch(meta.url)).json();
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
