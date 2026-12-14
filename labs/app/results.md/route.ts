import {results, lab} from "../results";

export const dynamic = "force-static";

export function GET() {
  const body = [
    "# Tickerz Labs results",
    "",
    "> Each experiment asks one question about how knowledge passes between AI systems. Every number is computed from the data file named under it.",
    "",
    ...results.flatMap((r) => [
      `## ${r.name}: ${r.question}`,
      "",
      `- Method: ${r.method}`,
      `- Result: ${r.value} ${r.unit}`,
      `- Compared with: ${r.compare}`,
      `- What it means: ${r.means}`,
      `- Data: ${lab}${r.data}`,
      `- Page: ${lab}${r.page}`,
      "",
    ]),
    `Methods and limits: ${lab}/methods`,
    "Source: https://github.com/tickerzhq/typeshi/tree/main/labs",
    "",
  ].join("\n");
  return new Response(body, {headers: {"Content-Type": "text/markdown; charset=utf-8"}});
}
