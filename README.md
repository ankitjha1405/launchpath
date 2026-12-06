# LaunchPath

**Know what it takes to get an OAuth app approved before you build.**

A developer building an AI agent wants their users to connect an app. Before launch they may need their own OAuth app with the provider, sometimes reviewed for weeks. LaunchPath answers, per app: *can I start today, what needs my own OAuth app, what needs provider approval, how long is the hands-on work vs the wait, and what is still unknown*, with evidence on every claim.

## How it works

![Floorplan of LaunchPath: the home page and guide pages call the preflight and guide APIs, which use the engine (agent, Composio catalogue, setup probes, storage), which calls the Composio API, the Claude API and provider sites](docs/floorplan.svg)

- **Pages:** `/` has the preflight box, guide library and explorer; `/guide/[id]` is the shareable guide.
- **API:** `POST /api/preflight` streams the agent's progress and saves the guide; `/api/guide/[id]` returns it as JSON.
- **Engine:** `agent.ts` runs the research loop and writes a typed guide; `composio.ts` reads the catalogue; `probe.ts` tries setup URLs.
- **External:** Composio API (ground truth), Claude API (web search/fetch), provider consoles and OAuth endpoints.

Flow: type an app → Composio facts → research + probes → guide at a shareable URL.

<sub>Map updated 2026-12-05 from the code. Source: docs/floorplan.json</sub>

## What it does

1. **Integration explorer**: every OAuth-capable toolkit in Composio's live catalogue (filtered by its actual auth schemes), marked *Composio-managed* or *own OAuth app needed*. At the time of writing that is 688 OAuth-capable Composio toolkits, **549 of which have no managed OAuth app**: the long tail is where developers get stuck.
2. **Preflight (live agent)**: type any app name or website. The agent:
   - pulls **ground truth from the Composio API** (auth schemes, managed availability, managed scopes vs all scopes, the fields your own app needs);
   - researches **official provider docs** (web search + fetch) for review, verification, partner programs, quotas, user caps;
   - **tries the setup entry points** (`probe_url`): opens the developer console / app-creation page and calls the OAuth authorize URL with a dummy client id, and records what happened (login wall, `invalid_client`, etc.). That's where the agent stops and you take over;
   - writes a schema-validated guide and saves it at a shareable URL (`/guide/<id>`, plus `/api/guide/<id>` JSON so a coding agent can read the same plan).
3. **Guide library**, at two depths:
   - **Researched guides** (5 in the repo, plus any generated live): agent research, probes, evidence per claim.
   - **Catalogue guides** for every one of the 688 toolkits at `/guide/{slug}`: Composio auth availability, auth config and connection fields, scope counts, docs link, first setup steps, and approval requirements marked **unknown** with a one-click preflight. Built only from the Composio API, so nothing in them is generated. The depth is labelled on each page.

Each guide leads with a one-line verdict, then: paths (managed vs own app, time to first connection vs time to public launch), dependency-ordered steps tagged *Composio handles / Agent can prepare / Developer must perform / Provider approval required* (no step claims the agent executes anything; that needs an implemented, tested operation) with effort and wait separated, blockers with mitigations, requirements, what can run in parallel, **what we could not verify**, and an evidence log.

## Key decisions

- **Composio data is never generated.** Managed availability, scopes and required fields come from `GET /api/v3/toolkits/{slug}`. The model receives them as fixed facts and is told not to contradict them.
- **Evidence labels, not a difficulty score.** Every claim is tagged `Composio API`, `Official docs`, `Tested by agent`, `Community report` or `Inferred`; a claim without a source is shown in red. "Unknown" is a valid answer.
- **Effort ≠ wait.** "15 minutes of work, then 2–6 weeks of review" is the thing developers can't currently see. Steps carry both.
- **Probes over pretending.** The agent can't (and shouldn't) log in to provider consoles with real accounts. Probing the public entry points still proves where a human must take over and catches real error behaviour.
- **One agent loop + one structured-output call.** The research loop (web search, web fetch, probe tool) produces notes; a second call turns them into a typed guide. Simple, debuggable, no multi-agent orchestration.
- **Scope:** depth over breadth. A few well-evidenced guides plus live generation for any app, rather than 100 shallow guides. Scaling to 100 is a batch run of `scripts/gen.mts`.

## Verification

See [VERIFICATION.md](VERIFICATION.md): a sample of generated claims checked by hand against provider docs, with what was right, corrected, or unverifiable.

## Run it

```bash
npm install
cp .env.example .env.local   # fill in keys (see below)
npm run dev                  # http://localhost:3000
# regenerate library guides
npx tsx --env-file=.env.local scripts/gen.mts "Google Calendar" "Slack"
```

Environment:
- `ANTHROPIC_API_KEY`: Claude API (model `claude-opus-5-5`, server web search/fetch).
- `COMPOSIO_API_KEY` (project key, `ak_...`) **or** `COMPOSIO_USER_API_KEY` (from `composio login`, read-only catalogue use).
- `BLOB_READ_WRITE_TOKEN` (optional, Vercel Blob): stores live-generated guides in production. Locally they go to `data/guides/`.

## Limitations

- Wait-time estimates come from docs and community reports, and can be stale. Each is labelled with its source.
- Probes are unauthenticated HTTP requests; they show entry points and error behaviour, not a completed app registration.
- Composio search is fuzzy; preflight only uses a toolkit on a confident name match, otherwise it researches the provider directly and says so.
- A live preflight takes 2–4 minutes and costs a few cents to a dollar in API usage. The endpoint caps request size (1 KB), concurrent runs (3) and runs per IP (5 per hour). The limits live in instance memory, so they reset on cold start and don't span instances; a shared store (KV) is the upgrade if traffic grows. There is no auth.
- No credentials are stored or committed.
