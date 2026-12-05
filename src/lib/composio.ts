// Ground truth from Composio's catalogue API. The LLM never invents these fields.
const BASE = "https://backend.composio.dev/api/v3";

function headers(): Record<string, string> {
  const key = process.env.COMPOSIO_API_KEY;
  if (key?.startsWith("ak_")) return { "x-api-key": key };
  if (process.env.COMPOSIO_USER_API_KEY) return { "x-user-api-key": process.env.COMPOSIO_USER_API_KEY };
  throw new Error("Set COMPOSIO_API_KEY (ak_...) or COMPOSIO_USER_API_KEY");
}

async function get(path: string) {
  const res = await fetch(BASE + path, { headers: headers(), next: { revalidate: 3600 } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Composio ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

export type ToolkitSummary = {
  slug: string;
  name: string;
  logo?: string;
  categories: string[];
  authSchemes: string[];
  managedSchemes: string[];
};

type RawToolkit = {
  slug: string;
  name: string;
  auth_schemes?: string[];
  composio_managed_auth_schemes?: string[];
  meta?: { logo?: string; categories?: { name: string }[]; description?: string; app_url?: string };
};

const summarize = (t: RawToolkit): ToolkitSummary => ({
  slug: t.slug,
  name: t.name,
  logo: t.meta?.logo,
  categories: (t.meta?.categories ?? []).map((c) => c.name),
  authSchemes: t.auth_schemes ?? [],
  managedSchemes: t.composio_managed_auth_schemes ?? [],
});

/** All OAuth-capable toolkits (paginates the catalogue). */
export async function listOAuthToolkits(): Promise<ToolkitSummary[]> {
  const out: ToolkitSummary[] = [];
  let cursor = "";
  for (let page = 0; page < 5; page++) {
    const d = await get(`/toolkits?limit=1000${cursor ? `&cursor=${cursor}` : ""}`);
    for (const t of d.items as RawToolkit[]) {
      if ((t.auth_schemes ?? []).some((s) => s.includes("OAUTH"))) out.push(summarize(t));
    }
    if (!d.next_cursor) break;
    cursor = d.next_cursor;
  }
  return out;
}

export async function searchToolkits(q: string): Promise<ToolkitSummary[]> {
  const d = await get(`/toolkits?search=${encodeURIComponent(q)}&limit=5`);
  return ((d?.items ?? []) as RawToolkit[]).map(summarize);
}

type Field = { name: string; displayName?: string; description?: string; default?: string; required?: boolean };

export type ComposioFacts = {
  source: "composio-api";
  fetchedAt: string;
  slug: string;
  name: string;
  appUrl?: string;
  docsUrl?: string;
  description?: string;
  schemes: {
    name: string;
    mode: string;
    composioManaged: boolean;
    managedScopes: string[];
    allScopes: string[];
    creationFields: Field[];
    connectionFields: Field[];
    authorizationUrl?: string;
    tokenUrl?: string;
  }[];
};

/** Normalized auth facts for one toolkit, or null if Composio has no such toolkit. */
export async function getComposioFacts(slug: string): Promise<ComposioFacts | null> {
  const t = await get(`/toolkits/${encodeURIComponent(slug)}`);
  if (!t) return null;
  const managedModes: string[] = t.composio_managed_auth_schemes ?? [];
  const managedScopes: Record<string, string[]> = {};
  for (const m of t.composio_managed_auth ?? []) managedScopes[m.mode] = m.scopes?.available ?? [];
  const pick = (f: { required?: Field[]; optional?: Field[] } | undefined) =>
    [...(f?.required ?? []).map((x) => ({ ...x, required: true })), ...(f?.optional ?? [])].map(
      ({ name, displayName, description, default: d, required }) => ({ name, displayName, description, default: d, required }),
    );
  return {
    source: "composio-api",
    fetchedAt: new Date().toISOString(),
    slug: t.slug,
    name: t.name,
    appUrl: t.meta?.app_url,
    docsUrl: t.docs_url ?? undefined,
    description: t.meta?.description,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    schemes: (t.auth_config_details ?? []).map((a: any) => ({
      name: a.name,
      mode: a.mode,
      composioManaged: managedModes.includes(a.mode),
      managedScopes: managedScopes[a.mode] ?? [],
      allScopes: a.all_scopes ?? [],
      creationFields: pick(a.fields?.auth_config_creation),
      connectionFields: pick(a.fields?.connected_account_initiation),
      authorizationUrl: a.deprecated_auth_provider_details?.authorization_url,
      tokenUrl: a.deprecated_auth_provider_details?.token_url,
    })),
  };
}
