# Verification log

How much should you trust a generated guide? I took six gating claims from the first batch of guides (2026-12-05) and had a separate checker read each cited page with no other context. It rated each claim strictly: supported, partly supported, or contradicted.

| # | App | Claim in guide | Cited source | Result | What the source actually says |
|---|-----|----------------|--------------|--------|-------------------------------|
| 1 | Google Calendar | A Google policy affects AI agents from 1 Feb 2027 | [Calendar API quotas](https://developers.google.com/workspace/calendar/api/guides/quotas) | ✅ Supported | "MCP requirement enforcement starts February 1, 2027": external AI agents must use Google Workspace MCP servers. This was a gate I didn't know about. The agent found it. |
| 2 | Google Calendar | Unverified apps capped at 100 users | [Unverified apps](https://support.google.com/cloud/answer/7454865?hl=en) | ✅ Supported (wording) | "100 new users in total". The guide said "lifetime", which is close. Google may adjust the quota per app. |
| 3 | Slack | Non-Marketplace commercial apps: 1 req/min, 15 objects on `conversations.history/replies` | [Slack changelog](https://docs.slack.dev/changelog/2025/05/29/rate-limit-changes-for-non-marketplace-apps/) | 🟡 Partly | The numbers are right, but the guide left out the scope. The limit applies to apps created after 29 May 2025 and to new installs; existing installs and internal apps are exempt. |
| 4 | Slack | Marketplace requires ≥10 workspaces / 20 MAU | [Marketplace guidelines](https://docs.slack.dev/slack-marketplace/slack-marketplace-app-guidelines-and-requirements) | 🟡 Partly | The real rule is reversed: apps "installed on less than 10 active workspaces **and** have less than 20 monthly active users" are unsuitable. The practical effect (you need traction first) holds. |
| 5 | X | No free tier; must prepay credits | [X API pricing](https://docs.x.com/x-api/getting-started/pricing) | 🟡 Partly | Prepaid, pay-per-use credits are confirmed. "No free tier" isn't on the page, which also mentions $20 of free credits for saving a card. |
| 6 | X | AI auto-reply bots need prior X approval | [Developer guidelines](https://docs.x.com/developer-guidelines) | ❌ Contradicted | "No written approval from X is needed" for AI-generated replies if automation rules are followed. The guide's claim came from **community forum threads**. |

## What I changed because of this

- **Over-broad claims were the main failure (3 of 6).** The numbers were right, but the scope ("only new apps", "only if both thresholds") was lost. The research prompt now requires quoting the exact sentence for every gate or limit, plus who it applies to and since when.
- **Community posts overrode official docs (claim 6).** New rule: official docs win. A gate supported only by community posts goes under *What we could not verify*, never stated as fact. Evidence notes in the final guide must quote the source.
- **All guides were regenerated** with the stricter prompt. In the X guide, the approval claim now reads as unverified (the guidelines page was not checked in that run) rather than as a false requirement.
- **Probe fix.** Google's OAuth error page (`/signin/oauth/error?authError=…`) was first labelled a "login wall". The probe now detects error pages and decodes Google's `authError` payload. The real result is `invalid_client: The OAuth client was not found`, which shows the authorize endpoint is live and rejects unknown clients, as expected.

## What could not be verified

- **Approval wait times** (Google sensitive-scope verification, DocuSign Go-Live, Slack Marketplace review). Providers don't publish SLAs. Guides give ranges labelled as community reports or inferred.
- **Behind-login steps.** The agent doesn't sign in to provider consoles, so anything past the login wall comes from docs, not attempts. The probes record exactly where that wall is.
- **Freshness.** Policies change (Slack in 2025, X pricing, Google's 2027 MCP rule). Each guide is timestamped. Re-running `scripts/gen.mts` refreshes it.

## Takeaway

The live Composio facts (managed or not, scopes, required fields) are always correct, because they're read from the API rather than generated. Provider-policy claims are where errors happen, so the product shows evidence labels and an "unverified" list instead of a confidence score.
