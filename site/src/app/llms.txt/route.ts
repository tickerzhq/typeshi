import content from "@/generated/content.json" with { type: "json" };
import { WASM_URL } from "@/generated/wasm";
import { catalog, guideResponse, languageRules, replay, sourceRules } from "@/lib/discovery";
import { siteUrl } from "@/lib/site";

// llms.txt (llmstxt.org): what typeshi is and every keyword, for an AI agent asked to write it.
// Built from the same content.json as the pages, so it can't drift from the compiler.

export const dynamic = "force-static";

const plain = (s: string) => s.replace(/\*\*/g, "");

export function GET() {
  const base = siteUrl();
  const gm = content.examples.find((e) => e.id === "gm_counter");
  const lines = [
    "# typeshi",
    "",
    "> typeshi is a programming language for people and AI agents. Write rules alongside the code that implements them. The compiler checks for contradictions. The daily CSV row-count playground exports a Lean proof and a receipt.",
    "",
    `typeshi ${content.version} is a source-to-source compiler: it reads \`.shi\` files as Rust tokens, rewrites the slang into plain Anchor Rust, and writes the \`.rs\` next to it. The generated Rust is ordinary Anchor you can read and audit. Errors keep the file, line and column of the \`.shi\` you wrote. Install: \`cargo install --git https://github.com/tickerzhq/typeshi\`, then \`typeshi new gm_counter && cd gm_counter && typeshi check\`.`,
    `Browser compiler: ${base}${WASM_URL}`,
    "",
    `[Agent guide](${base}/agents.txt) · [Machine directory](${base}/machines.txt) · [Site map](${base}/sitemap.xml)`,
    "",
    "## Docs",
    "",
    `- [The tour](${base}/tour): ${content.tour.length} short lessons, each checked by the real compiler in the browser`,
    `- [Playground](${base}/play): write typeshi and see the Rust it becomes`,
    `- [Lean replay](${base}/play/lean): export a daily count proof and check it independently in Lean`,
    `- [Scoreboard](${base}/scoreboard): dated results and comparisons that are still unmeasured`,
    `- [Exploits](${base}/exploits): ${content.exploits.length} real exploits rewritten in typeshi, each refused by the compiler`,
    `- [Roadmap](${base}/roadmap): what exists today, the measured targets, and labeled projections`,
    `- [How it's built](${base}/built): the compiler, the wasm build, the site, the design tokens and the checks`,
    "- [README](https://github.com/tickerzhq/typeshi#readme): commands, flags, editor support",
    `- [Design tokens](${base}/tokens/typeshi.resolver.json): the site's colors, type, space and motion (DTCG 2025.10)`,
    "- [DESIGN.md](https://github.com/tickerzhq/typeshi/blob/main/site/DESIGN.md): how the site looks and why",
    "",
    "## Rules",
    "",
    "A `no_cap` rule file is the plain-english rule and its counter in one. `typeshi rule <file>` prints the words a person approves and the rule hash, or refuses the file when its words and its code disagree (SHI009). `--emit ts` writes the counter, `--emit anchor` the settlement program, and `typeshi count <file> <data>` recounts a CSV or JSON file under it.",
    `The live $${content.rule.ticker} rule, rule hash ${content.rule.hash}: https://github.com/tickerzhq/typeshi/blob/main/${content.rule.file}. [Syntax](${languageRules})`,
    `[Tickerz rule catalog](${catalog}) · [Recount a rule](${replay}). The catalog includes research counters. Verify eligibility and the Oracle rule hash separately before settlement.`,
    "",
    "### Monthly Bureau of Labor Statistics releases",
    "",
    "The BLS rules read one release at a time. Monthly keys use YYYY-MM-01. Include the prior month in the same response for a change. The counter skips annual averages and leaves gaps across missing months.",
    "",
    ...sourceRules.filter(r => r.series).map(r => `- [$${r.ticker}](${r.source}) · ${r.series} · ${r.release} · [counter](${r.counter}) · rule SHA-256 ${r.hash}`),
    "",
    "## Daily replay",
    "",
    "`typeshi count <rule> <csv> --since <date> --today <date> --emit lean` exports a proof of the daily tally over up to 512 normalized dated rows. Lean checks the tally over those supplied dates. Source authenticity and CSV decoding are outside the proof scope.",
    "",
    "## Language experiments",
    "",
    `The [scoreboard](${base}/scoreboard#views-h) measures whether English, code and JSON views of a test program all parse back to the same program. The experimental grammar is separate from the playground. A proof agent, general contract proofs and signed program receipts are planned.`,
    "",
    "## Agent spending policies",
    "",
    "Write a `pocket_money` allowance with per-transfer limits and allowed recipients. The CLI command `typeshi allowance agent.shi` generates Solana wallet policies for Coinbase CDP, Turnkey and Privy. Each wallet enforces its own policy.",
    "",
    "## Keywords",
    "",
    "| typeshi | Rust / Anchor |",
    "|---|---|",
    ...content.keywords.map((k) => `| ${k.shi} | ${k.rust} |`),
    "",
    content.confessions,
    "",
    "## Banned moves (each one is a compile error)",
    "",
    ...content.banned.map(([name, why]) => `- \`${name}!\`: ${why}`),
    "",
    "## Checks that guard money (stable codes; `typeshi explain <code>` prints the page)",
    "",
    "Name each money unit with `ticker USDC = 6;` and give balances and amounts that type. Name prices with what they price: `ticker SOL_USDC = 8 USDC / SOL;` (8 decimals of USDC per whole SOL), so conversions are checked for unit and decimals. Mark money owed to the program `#[iou]` on its frame field. Move tokens with `send_it!(from => to, amount, authority)`, so the compiler can check that balances change by exactly what comes in and goes out.",
    "",
    ...Object.entries(content.checkTitles).map(
      ([code, title]) => `- [${code}](https://github.com/tickerzhq/typeshi/blob/main/docs/checks/${code}.md): ${title}`,
    ),
    "",
    "## Exploits the compiler refuses",
    "",
    ...content.exploits.map((e) => `- ${e.name} (${e.date}): ${e.lost}. Refused with ${e.check}. ${e.what} Source: ${e.source}`),
    "",
    "## Fixed error codes (the same in every typeshi program)",
    "",
    ...content.fixedErrors.map(([name, msg], i) => `- 0x${i + 1} \`${name}\`: ${msg}`),
    "",
    "## A whole program",
    "",
    "```rust",
    (gm?.source ?? "").trimEnd(),
    "```",
    "",
    "## The tour",
    "",
    ...content.tour.map((l) => `- [${l.title}](${base}/tour/${l.slug}) (${l.chapter}): ${plain(l.body.split("\n\n")[0])}`),
    "",
  ];
  return guideResponse("/llms.txt", lines.join("\n"));
}
