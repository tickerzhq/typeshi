import content from "@/generated/content.json";
import { WASM_URL } from "@/generated/wasm";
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
    "> typeshi is a programming language for people and AI agents. Its long-term goal is a language any AI can learn, change and teach to other AIs. The first test is programming, where people can check what agents produce. Today the compiler generates code for Tickerz, Solana programs and wallet policies. Daily row counts have a Lean proof export.",
    "",
    `typeshi ${content.version} is a source-to-source compiler: it reads \`.shi\` files as Rust tokens, rewrites the slang into plain Anchor Rust, and writes the \`.rs\` next to it. The generated Rust is ordinary Anchor you can read and audit. Errors keep the file, line and column of the \`.shi\` you wrote. Install: \`cargo install --git https://github.com/tickerzhq/typeshi\`, then \`typeshi new gm_counter && cd gm_counter && typeshi check\`.`,
    `Browser compiler: ${base}${WASM_URL}`,
    "",
    "## Docs",
    "",
    `- [The tour](${base}/tour): ${content.tour.length} short lessons, each checked by the real compiler in the browser`,
    `- [Playground](${base}/play): write typeshi and see the Rust it becomes`,
    `- [Lean replay](${base}/play/lean): choose a CSV date column locally or use the archived example. Download an unsigned receipt and a daily count proof to check independently in Lean.`,
    `- [Signal experiment](${base}/#signals) trains two network pairs locally to reconstruct patterns using eight bits. The proof checks the learned tables for one run.`,
    `- [Scoreboard](${base}/scoreboard): dated results and comparisons that are still unmeasured`,
    `- [Exploits](${base}/exploits): ${content.exploits.length} real exploits rewritten in typeshi, each refused by the compiler`,
    `- [Roadmap](${base}/roadmap): what exists today, the measured targets, and labeled projections`,
    `- [How it's built](${base}/built): the [site's .shi files](https://github.com/tickerzhq/typeshi/tree/main/site/web) define its routes and navigation. The site adapter compiles them to Next.js pages with React components. [Lean proof of the generated route table](${base}/site.lean).`,
    "- [README](https://github.com/tickerzhq/typeshi#readme): commands, flags, editor support",
    `- [Design tokens](${base}/tokens/typeshi.resolver.json): the site's colors, type, space and motion (DTCG 2025.10)`,
    "- [DESIGN.md](https://github.com/tickerzhq/typeshi/blob/main/site/DESIGN.md): how the site looks and why",
    "",
    "## Tickerz recounts",
    "",
    `[Run the October 2026 recount](${base}/#recount) on saved New Orleans records. Tickerz uses typeshi-generated counters for [permit filings](https://tickerz.com/x/perm) and [short-term rental applications](https://tickerz.com/x/strpa). Both indexes are display-only. Missing dates have no reported value. [Sources and reproduction steps](https://github.com/tickerzhq/typeshi/tree/main/site/public/recount)`,
    "",
    "## Rules",
    "",
    "A `no_cap` rule file is the plain-english rule and its counter in one. `typeshi rule <file>` prints the words a person approves and the rule hash, or refuses the file when its words and its code disagree (SHI009). `--emit ts` writes the counter, `--emit anchor` the settlement program, and `typeshi count <file> <data>` recounts a CSV or JSON file under it.",
    `The $${content.rule.ticker} rule reproduces the [final ${content.layoffsReport.period} Tickerz report](${content.layoffsReport.url}) with ${content.layoffsReport.value} claims and rule hash ${content.rule.hash}. This is an independent cross-check. [Source](https://github.com/tickerzhq/typeshi/blob/main/${content.rule.file}) · [Syntax](https://github.com/tickerzhq/typeshi/blob/main/docs/rules.md)`,
    "`typeshi count <rule> <csv> --since <date> --today <date> --emit lean` exports a proof of the daily tally over up to 512 normalized dated rows. Lean checks the tally over those supplied dates. Source authenticity and CSV decoding are outside the proof scope.",
    "",
    "## Language experiments",
    "",
    `[Edit one program in three views](${base}/#views). The prototype parses structured English, code and JSON into one program tree. Change syntax to try the candidate from the [Codex pilot](${base}/scoreboard#evolution) and three earlier dry generations. The experiment is separate from the .shi compiler. The proof agent sami, general Lean proofs and signed program receipts are planned.`,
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
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
