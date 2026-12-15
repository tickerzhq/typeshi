// Every human page and its Markdown twin. /md/<path> serves the twin, and the same path with
// Accept: text/markdown is rewritten to it (next.config.mjs). llms.txt lists them from here.
import {markdown, absolute, lab, type Block} from "./blocks.ts";
import {results} from "../results.ts";
import * as home from "./home.ts";
import * as methods from "./methods.ts";
import * as inheritance from "./inheritance.ts";
import * as quant from "./quant.ts";

const resultBlocks = (heading: (name: string, question: string) => string): Block[] =>
  results.flatMap((r) => [
    {h2: heading(r.name, r.question)},
    {links: [["Data: " + r.data.slice(1), r.data], ["Page", r.page]]},
    {p: `Method: ${r.method}`},
    {p: `Result: ${r.value} ${r.unit}`},
    {p: `Compared with: ${r.compare}`},
    {p: `What it means: ${r.means}`},
  ]);

const footer: Block[] = [
  {h2: "One system"},
  {p: home.system.map(([name, url, what]) => `[${name}](${url}) is ${what}`).join(" ")},
];

export const pages: {path: string; title: string; blocks: Block[]}[] = [
  {path: "", title: "Tickerz Labs", blocks: [
    {p: `${home.question} ${home.line}`},
    {p: home.summary},
    ...resultBlocks((name, q) => `${name}: ${q}`),
    {h2: "Try it yourself"},
    {links: home.projects.map(([title, copy, , url]) => [`${title}. ${copy}`, url])},
    {h2: "Connect your agent"},
    {links: home.agents},
    ...footer,
  ]},
  {path: "methods", title: methods.title, blocks: [{p: methods.description}, ...methods.blocks, ...footer]},
  {path: "inheritance", title: inheritance.title, blocks: [{p: inheritance.question}, inheritance.table, ...inheritance.proof, {links: inheritance.sources}, ...footer]},
  {path: "quant", title: quant.title, blocks: [{p: quant.question}, {p: quant.answer}, quant.table, {p: quant.note}, ...quant.proof, {links: quant.sources}, ...footer]},
];

export function page(path: string) {
  const p = pages.find((x) => x.path === path);
  return p && `# ${p.title}\n\n> Markdown twin of ${absolute("/" + p.path)}\n\n${markdown(p.blocks)}\n`;
}
export {lab};
