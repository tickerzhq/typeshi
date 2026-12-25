// llms.txt in the layout tickerz.com uses: summary, evidence, access, answers, and the other two sites.
import {results} from "../results.ts";
import {pages} from "./pages.ts";
import {summary, system} from "./home.ts";
import {lab} from "./blocks.ts";

export function llms() {
  return [
    "# Tickerz Labs",
    "",
    `> ${summary}`,
    "",
    "## Data and evidence",
    `- [Results with question, method, number and data file](${lab}/results.md) and [methods and limits](${lab}/methods)`,
    `- [Checking the last answer](${lab}/inheritance), [Virgil replay](${lab}/virgil-replay.html) and [CPI, industrial production and unemployment verdicts](${lab}/virgil-revisions.json)`,
    `- [The quant layer: can the indexes be tested as signals yet](${lab}/quant), [its data](${lab}/quant.json) and [the paper record that runs forward](https://tickerz.com/data/paper-record.json) and [the study on Tickerz](https://tickerz.com/research/surprises-persist)`,
    `- [Forecast transfer across publishers](${lab}/transfer.json) and [on first published counts](${lab}/transfer-first.json)`,
    `- [Research index](${lab}/research.json), [full text](${lab}/llms-full.txt) and [source and reproduction](https://github.com/tickerzhq/typeshi/tree/main/labs)`,
    "",
    "## Developer access",
    `- [API description](${lab}/openapi.json), [signal challenge](${lab}/api/challenge) and [latest rounds](${lab}/api/runs)`,
    `- [Agent instructions](${lab}/agents.txt)`,
    `- For a page's Markdown, request Accept: text/markdown or open its path under /md/: ${pages.map((p) => `[${p.title}](${lab}/md${p.path ? "/" + p.path : ""})`).join(", ")}.`,
    "",
    "## Answers",
    "Each number is computed from the committed data file linked after it.",
    ...results.map((r) => `- ${r.question} ${r.value} ${r.unit}. ${r.compare} ${lab}${r.data}`),
    "",
    "## One system",
    ...system.map(([name, url, what]) => `- [${name}](${url}) is ${what} [llms.txt](${url}/llms.txt)`),
    "",
  ].join("\n");
}
