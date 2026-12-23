// A counting program that carries its own proof. The numbers come from public/proven.json, which
// lean/proven/labs.py writes; tests/proven.test.mjs checks it against the files it came from.
import type {Block} from "./blocks.ts";

const repo = "https://github.com/tickerzhq/typeshi";

export const title = "A count that proves itself";
export const description =
  "Pick a day in October 2026. A Linux program counts the permits New Orleans filed, and a theorem covers every file under two billion gigabytes.";

export const proven: Block[] = [
  {h2: "What is proven"},
  {p: "For every file under 2^61 bytes, this program reads all of it from standard input, prints the answer the rule gives, and does nothing else. Lean checked that against a model of the processor and of Linux, down to the bytes of the program. It uses only Lean’s three usual axioms."},
  {p: "So a changed row changes the count and not the proof. The theorem says the count follows from the file. It cannot say the file is true."},
  {h2: "What you still trust"},
  {p: "That the city’s rows are right. That the sentence says what you mean. That the model matches real processors and Linux. That Lean’s kernel is sound."},
  {p: "typeshi turns a rule file into the sentence with ordinary code. That step is tested against typeshi’s own counter on thousands of made-up files. It is not proved."},
  {p: "This page runs the program’s bytes in a small interpreter written for these programs. That interpreter is outside the proof. A test compares it with what each program printed on a real processor."},
  {h2: "Check it yourself"},
  {p: `On Linux with elan, Lean’s installer, run sh lean/proven/check.sh 2026-10-06 in a copy of [typeshi](${repo}). It downloads Lean and the model at a pinned commit, builds the proof, checks the certificate and runs the program.`},
  {h2: "Whose work this stands on"},
  {p: "The processor and Linux model is from [Rattle](https://github.com/anthropics/rattle) by Anthropic, Apache 2.0. Its authors call it a research preview and ask people not to use it in production. The same goes for this experiment."},
  {p: "[LeanExe](https://github.com/exaspec/leanexe) goes further than this in most ways: it compiles programs written in Lean, some of which read files, with a theorem down to the machine code. [Verified room rates](https://github.com/LukeLamb/verified-room-rates) proves a hotel’s price rules in Rattle, and [FormSpec](https://github.com/shiqimei/formspec) proves code against written requirements. Here one plain sentence about a table goes in and a Linux file with one theorem comes out."},
  {p: "The permits are [public records of the City of New Orleans](https://data.nola.gov/d/rcm3-fn58), CC0. The comparison counts are Tickerz [PERM](https://tickerz.com/x/perm)."},
];
