// Generate library guides from the CLI: npx tsx --env-file=.env.local scripts/gen.mts "Google Calendar" "Slack"
import { generateGuide } from "../src/lib/agent";
import { saveGuide } from "../src/lib/store";

for (const q of process.argv.slice(2)) {
  console.log(`\n=== ${q}`);
  const g = await generateGuide(q, (e) => {
    if (e.type === "probe") console.log("  probe", e.result.url, "->", e.result.observation);
    else if (e.type === "search") console.log("  search", e.query);
    else if (e.type === "fetch") console.log("  fetch", e.url);
    else if (e.type === "status") console.log(" ", e.message);
    else if (e.type === "composio") console.log("  composio:", e.facts ? e.facts.schemes.map((s) => `${s.mode}${s.composioManaged ? "(managed)" : ""}`).join(", ") : "no toolkit");
  });
  await saveGuide({ ...g, id: g.composio?.slug ?? g.id.replace(/-[a-z0-9]+$/, "") });
  console.log("  verdict:", g.guide.oneLineVerdict);
}
