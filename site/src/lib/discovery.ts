import content from "@/generated/content.json" with { type: "json" };
import examples from "@/generated/rules.json" with { type: "json" };
import { WASM_URL } from "@/generated/wasm";
import { MORE, PAGES } from "./pages";
import { SITE, TEXT_GUIDES } from "./site";

const repo = "https://github.com/tickerzhq/typeshi/blob/main/";
const tickerz = "https://tickerz.com";
export const catalog = tickerz + "/rules/catalog.json";
export const replay = tickerz + "/recount#rules";
export const languageRules = repo + "docs/rules.md";

export const publicPages = [
  { href: "/", label: "typeshi", line: "Language and compiler" },
  ...PAGES,
  ...MORE.filter(([href]) => href.startsWith("/") && !href.endsWith(".txt"))
    .map(([href, label]) => ({ href, label, line: "Project documentation" })),
  ...TEXT_GUIDES.map(({ url, title }) => ({ href: url, label: url.slice(1), line: title })),
];

export const sourceRules = examples.map(r => ({
  ...r, source: repo + r.file, counter: repo + r.file.slice(0, -4) + "/count.ts",
  build: tickerz + "/api/indices/" + r.ticker.toLowerCase() + "/build",
}));

export function agentGuide() {
  return [
    "# typeshi for agents",
    "",
    `Read the language reference at ${SITE}/llms.txt and the tab-separated directory at ${SITE}/machines.txt.`,
    `Open the [Tickerz rule catalog](${catalog}) to find a rule, counter and any available snapshots. [Recount in the browser](${replay}).`,
    "",
    "## Check a reading",
    "",
    "1. Inspect the source, unit, period and rights on Tickerz. Keep the original release separate from later revisions.",
    "2. In the typeshi repository, run `typeshi rule <file> --emit hash` and `typeshi rule <file> --emit code-hash`. Compare each with its matching field in the catalog.",
    "3. Run `typeshi count <file> <publisher-file> --json`. The CLI returns scaled integers. The generated TypeScript counter returns values in published units.",
    "4. Check settlement.eligible in the current build response and use its Oracle rule hash. A successful recount alone cannot settle a market.",
    "",
    "## Compiler examples",
    "",
    ...sourceRules.map(r => `- [$${r.ticker}](${r.source}) · ${r.cadence} · [counter](${r.counter}) · [terms and evidence](${r.build})`),
    "",
    `[Read the rule grammar](${languageRules}). For a monthly change, supply adjacent months in one Bureau of Labor Statistics release. Missing months leave a gap.`,
    "",
  ].join("\n");
}

export function machineDirectory() {
  const rows = [["section", "name", "url", "description"]];
  for (const p of publicPages) rows.push(["Language", p.label, SITE + p.href, p.line]);
  for (const lesson of content.tour) rows.push(["Tour", lesson.title, SITE + "/tour/" + lesson.slug, lesson.chapter]);
  rows.push(["Compiler", "WebAssembly", SITE + WASM_URL, "Browser compiler for typeshi " + content.version],
    ["Compiler", "Counting rules", languageRules, "Grammar and commands"],
    ["Tickerz", "Rule catalog", catalog, "Index and research rules with their source files and hashes"],
    ["Tickerz", "Recount", replay, "Check counts against the publisher"]);
  for (const r of sourceRules) {
    rows.push(["Rule", r.ticker, r.source, r.counts], ["Counter", r.ticker, r.counter, r.cadence + " in published units"],
      ["Tickerz", r.ticker, r.build, "Current eligibility, rights and Oracle rule"]);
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
