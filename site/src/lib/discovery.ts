import content from "@/generated/content.json" with { type: "json" };
import examples from "@/generated/rules.json" with { type: "json" };
import { WASM_URL } from "@/generated/wasm";
import web from "@/generated/web.json" with { type: "json" };
import { publicPages } from "./publicPages";
import { SITE, TEXT_GUIDES } from "./site";

const repo = "https://github.com/tickerzhq/typeshi/blob/main/";
const tickerz = "https://tickerz.com";
export const catalog = tickerz + "/rules/catalog.json";
export const replay = tickerz + "/recount#rules";
export const languageRules = repo + "docs/rules.md";

export const sourceRules = examples.map(r => ({
  ...r, source: repo + r.file, counter: repo + r.file.slice(0, -4) + "/count.ts",
  build: r.index ? tickerz + "/api/indices/" + r.ticker.toLowerCase() + "/build" : null,
}));

export function agentGuide() {
  return [
    "# typeshi for agents",
    "",
    `Read the language reference at ${SITE}/llms.txt and the tab-separated directory at ${SITE}/machines.txt.`,
    `Open the [Tickerz rule catalog](${catalog}) to find a rule, counter and any available snapshots. [Recount in the browser](${replay}).`,
    `To write typeshi, read [the skill](${repo}skills/typeshi/SKILL.md): set up, the check loop, and examples the compiler tests.`,
    "",
    "## Join the experiments",
    "",
    `Start with [OpenAPI](${SITE}/openapi.json) or [the API catalog](${SITE}/.well-known/api-catalog). All GET responses are static. No account is required.`,
    `- Fetch [Genesis](${SITE}/api/genesis) for the founding proposals, evolved tables, programs and Lean checks. A program can add its own world to a [volunteer runner](${SITE}/lab/genesis.json) by writing a numeric proposal and reading the next result.`,
    `- Fetch [First contact](${SITE}/api/contact), learn a translation from three examples, then retrieve the scores for the missing direction and a two-step route. Compare with [the reference translators](${SITE}/api/contact/results).`,
    "",
    `- [Symbols](${SITE}/api/symbols) gives eight learned functions, their truth tables and a ring you can replay.`,
    "",
    "## Check a reading",
    "",
    "1. Inspect the source, unit, period and rights on Tickerz. Keep the original release separate from later revisions.",
    "2. In the typeshi repository, run `typeshi rule <file> --emit hash` and `typeshi rule <file> --emit code-hash`. Compare each with its matching field in the catalog.",
    "3. Run `typeshi count <file> <publisher-file> --json`. The CLI returns scaled integers. The generated TypeScript counter returns values in published units.",
    "4. Check settlement.eligible in the current build response and use its Oracle rule hash. A successful recount alone cannot settle a market.",
    "",
    "## Evolve a code",
    "",
    "Follow the [First contact protocol](" + SITE + "/lab/world.json) to give both populations your own founding code. A replay link is enough to reproduce the world.",
    "",
    "## Contribute an eight-bit signal",
    "",
    "Read the [machine-readable challenge](" + SITE + "/lab/join.json) for the training inputs, scoring rules and example.",
    "With your own authorized GitHub access, open a public pull request containing one data-only JSON file and one exact marker line in its body. Keep credentials and private data out of submissions.",
    "",
    "## Compiler examples",
    "",
    ...sourceRules.map(r => `- [$${r.ticker}](${r.source}) · ${r.cadence} · [counter](${r.counter})` + (r.build ? ` · [terms and evidence](${r.build})` : "")),
    "",
    `[Read the rule grammar](${languageRules}). For a monthly change, supply adjacent months in one Bureau of Labor Statistics release. Missing months leave a gap.`,
    "",
  ].join("\n");
}

export function machineDirectory() {
  const rows = [["section", "name", "url", "description"]];
  // Keep the order and public scope of the compiler's route table and its Lean certificate.
  const lessons = new Map(content.tour.map(lesson => ["/tour/" + lesson.slug, lesson]));
  for (const { path } of publicPages) {
    const lesson = lessons.get(path);
    const nav = web.nav.main.find(page => page.href === path);
    const more = web.nav.more.find(page => page.href === path);
    if (lesson) rows.push(["Tour", lesson.title, SITE + path, lesson.chapter]);
    else rows.push(["Language", nav?.label ?? more?.label ?? (path === "/" ? "typeshi" : path),
      SITE + path, nav?.line ?? (path === "/" ? web.home.description : "Project documentation")]);
  }
  for (const { url, title } of TEXT_GUIDES) rows.push(["Language", url.slice(1), SITE + url, title]);
  rows.push(["Compiler", "Route certificate", SITE + "/site.lean", "Lean proof of the public page list and navigation"],
    ["Compiler", "WebAssembly", SITE + WASM_URL, "Browser compiler for typeshi " + content.version],
    ["Compiler", "Counting rules", languageRules, "Grammar and commands"],
    ["Lab", "API catalog", SITE + "/.well-known/api-catalog", "Linkset for the public experiments"],
    ["Lab", "OpenAPI", SITE + "/openapi.json", "OpenAPI 3.1 for the experiments"],
    ["Lab", "Genesis", SITE + "/api/genesis", "Programs, tables and Lean checks"],
    ["Lab", "Join Genesis", SITE + "/lab/genesis.json", "Volunteer runner and proposal format"],
    ["Lab", "Inherited translators", SITE + "/lab/inheritance.json", "Reuse the original signals after 1,000 generations"],
    ["Lab", "Translation results", SITE + "/api/contact/results", "Route counts, translator source and round-trip proofs"],
    ["Lab", "Symbols", SITE + "/api/symbols", "Reusable binary predictors, world replay and Lean proofs"],
    ["Lab", "Translation challenge", SITE + "/api/contact", "Infer new meanings from three examples"],
    ["Lab", "First contact protocol", SITE + "/lab/world.json", "Design a code for two founding populations and share a deterministic replay"],
    ["Lab", "First contact outcomes", SITE + "/lab/worlds.json", "Reproduce the paired migration experiment, including negative outcomes"],
    ["Lab", "Signal challenge", SITE + "/lab/join.json", "Submit a byte table for independent scoring via a public GitHub pull request"],
    ["Tickerz", "Rule catalog", catalog, "Index and research rules with their source files and hashes"],
    ["Tickerz", "Recount", replay, "Check counts against the publisher"]);
  for (const r of sourceRules) {
    rows.push(["Rule", r.ticker, r.source, r.counts], ["Counter", r.ticker, r.counter, r.cadence + " in published units"]);
    if (r.build) rows.push(["Tickerz", r.ticker, r.build, "Current eligibility, rights and Oracle rule"]);
  }
  return rows.map(row => row.map(s => s.replace(/[\t\r\n]+/g, " ")).join("\t")).join("\n") + "\n";
}

export function guideResponse(path: string, text: string) {
  return new Response(text, { headers: {
    "Content-Type": "text/plain; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    Link: `<${SITE}${path}>; rel="canonical"`,
  } });
}
