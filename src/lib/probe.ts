// The "attempt setup" part: hit real provider endpoints and record what happens.
// No credentials are used; a probe shows where a human has to take over (login wall, form, 4xx).
export type ProbeResult = {
  url: string;
  purpose: string;
  status: number | null;
  finalUrl: string;
  title: string;
  loginWall: boolean;
  observation: string;
  at: string;
};

const LOGIN_HINT = /(sign[\s-]?in|log[\s-]?in|signin|login|auth|account|sso)/i;

export async function probeUrl(url: string, purpose: string): Promise<ProbeResult> {
  const at = new Date().toISOString();
  try {
    const u = new URL(url);
    if (!["https:", "http:"].includes(u.protocol)) throw new Error("only http(s)");
    const res = await fetch(u, {
      redirect: "follow",
      headers: { "user-agent": "Mozilla/5.0 (LaunchPath readiness probe)" },
      signal: AbortSignal.timeout(12000),
    });
    const body = (await res.text()).slice(0, 200_000);
    const title = (body.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "").trim().slice(0, 140);
    const finalUrl = res.url || url;
    const fu = new URL(finalUrl);
    const isError = /error/i.test(fu.pathname);
    const loginWall = !isError && finalUrl !== url && LOGIN_HINT.test(fu.pathname + fu.hostname);
    // Google encodes the OAuth error as base64 protobuf in ?authError=; printable text holds the message.
    const authErr = fu.searchParams.get("authError");
    const decoded = authErr ? Buffer.from(authErr, "base64").toString("latin1").replace(/[^\x20-\x7e]+/g, " ").trim() : "";
    // OAuth error pages often state the exact problem (e.g. invalid_client); keep a short readable snippet.
    const text = body.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const err = text.match(/(invalid_client|invalid_request|unauthorized_client|redirect_uri[^.]{0,80}|client[_ ]id[^.]{0,80}|error[^.]{0,100})/i)?.[0];
    return {
      url, purpose, status: res.status, finalUrl, title, loginWall, at,
      observation: [
        `HTTP ${res.status}`,
        finalUrl !== url ? `redirected to ${finalUrl.slice(0, 120)}` : "",
        loginWall ? "requires login (human must take over)" : "",
        decoded ? `provider error: "${decoded.slice(0, 160)}"` : err ? `page says: "${err.slice(0, 120)}"` : "",
      ].filter(Boolean).join("; "),
    };
  } catch (e) {
    return { url, purpose, status: null, finalUrl: url, title: "", loginWall: false, at, observation: `unreachable: ${(e as Error).message}` };
  }
}
