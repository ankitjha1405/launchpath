import { z } from "zod";

// Every claim carries how we know it. No green badge without evidence.
export const Evidence = z.object({
  kind: z.enum(["composio_api", "official_docs", "probed", "community", "inferred"]),
  url: z.string().describe("Source URL; empty string for composio_api or inferred"),
  note: z.string().describe("What the source says, one line"),
});

const Claim = z.object({ text: z.string(), evidence: z.array(Evidence) });

export const Step = z.object({
  title: z.string(),
  detail: z.string(),
  owner: z.enum(["composio", "agent", "developer", "provider"]).describe(
    "composio = handled by Composio managed auth; agent = an AI agent can PREPARE it (draft text, gather URLs, fill a config template) but a human still submits secrets and confirms; developer = a human must perform it (login, entering client secrets, company info, payment, legal); provider = waiting on provider approval or review",
  ),
  activeEffort: z.string().describe("Hands-on time, e.g. '15 min'"),
  waitTime: z.string().describe("Calendar wait outside your control, e.g. 'none' or '3-6 weeks'"),
  dependsOn: z.array(z.number()).describe("Indexes of earlier steps that must finish first"),
  evidence: z.array(Evidence),
});

export const Guide = z.object({
  app: z.string(),
  composioSlug: z.string().describe("Empty string if Composio has no toolkit"),
  oneLineVerdict: z.string().describe("Lead with the answer, e.g. 'Works today with Composio managed OAuth; your own app needs Google verification (2-6 weeks) before public launch.'"),
  paths: z.array(
    z.object({
      name: z.string().describe("e.g. 'Composio managed OAuth (prototype)', 'Your own OAuth app (production)'"),
      whenToUse: z.string(),
      timeToFirstConnection: z.string(),
      timeToPublicLaunch: z.string(),
      limits: z.array(Claim),
    }),
  ),
  steps: z.array(Step),
  blockers: z.array(
    z.object({ risk: z.string(), whyItMatters: z.string(), mitigation: z.string(), evidence: z.array(Evidence) }),
  ),
  requirements: z.array(Claim).describe("Things you must have: company domain, privacy policy URL, paid plan, partner status, demo video, security assessment..."),
  canDoInParallel: z.array(z.string()),
  agentVsHuman: z.object({ agentCan: z.array(z.string()), youMust: z.array(z.string()) }),
  uncertain: z.array(z.string()).describe("What we could not verify. Be honest."),
  nextAction: z.string(),
});

export type Guide = z.infer<typeof Guide>;
export type Evidence = z.infer<typeof Evidence>;

export type StoredGuide = {
  id: string;
  query: string;
  createdAt: string;
  model: string;
  composio: import("./composio").ComposioFacts | null;
  probes: import("./probe").ProbeResult[];
  sources: { url: string; title: string }[];
  guide: Guide;
};
