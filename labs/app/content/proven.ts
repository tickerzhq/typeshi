// A counting program that carries its own proof. The numbers come from public/proven.json, which
// lean/proven/labs.py writes; tests/proven.test.mjs checks it against the files it came from.
import data from "../../public/proven.json" with {type: "json"};
import type {Block} from "./blocks.ts";

const repo = "https://github.com/tickerzhq/typeshi";
const count = (n: number) => n.toLocaleString("en-US");
const {days, limits, questions, numbers} = data.tests;

export const title = "A count that proves itself";
export const description =
  "Pick a day in October 2026. A small Linux program counts the permits New Orleans filed that day, and a checked proof says it follows the rule for any file, not only this one.";

export const proven: Block[] = [
  {h2: "What is proven"},
  {p: "For every file under 2^61 bytes, this program does one of two things. It reads the whole file and prints the answer the rule gives. Or a read fails, and it prints nothing and ends with status 1. Lean checked that against a model of the processor and of Linux, down to the bytes of the program. It uses only Lean’s three usual axioms."},
  {p: "The theorem says the count follows from the file. It cannot say the file is true."},
  {h2: "What you still trust"},
  {p: "That the city’s rows are right. That the sentence says what you mean. That the model matches real processors and Linux. That Lean’s kernel is sound."},
  {p: "That something takes what the program prints. The theorem assumes that writing the answer works and that nobody stops the program."},
  {p: `That Lean and typeshi mean the same by a rule. This is tested and not proved. On ${count(days + limits)} made-up files the programs printed what typeshi’s own counter gives. On ${count(questions + numbers)} more, with questions typeshi cannot ask yet, they matched a short reader written for the test. The step that turns a rule file into the sentence has a small test of its own, on one rule.`},
  {p: "This page runs the program’s bytes in a small interpreter written for these programs. That interpreter is outside the proof. A test compares it with what each program printed on a real processor."},
  {h2: "Check it yourself"},
  {p: `On Linux with elan, Lean’s installer, run this in a copy of [typeshi](${repo}). It downloads Lean and the model at a pinned commit, builds the proof, checks the certificate and runs the program.`},
  {command: "sh lean/proven/check.sh 2026-10-06"},
  {h2: "Whose work this stands on"},
  {p: "The processor and Linux model is from [Rattle](https://github.com/anthropics/rattle) by Anthropic, Apache 2.0. Its authors call it a research preview and ask people not to use it in production. The same goes for this experiment."},
  {p: "Others prove programs down to the machine code too. [LeanExe](https://github.com/exaspec/leanexe) goes further than this in most ways: it compiles programs written in Lean, some of which read files. [Verified room rates](https://github.com/LukeLamb/verified-room-rates) proves a hotel’s price rules in Rattle, and [FormSpec](https://github.com/shiqimei/formspec) proves code against written requirements. Here one plain sentence about a table goes in and a Linux file with one theorem comes out."},
  {p: "The permits are [public records of the City of New Orleans](https://data.nola.gov/d/rcm3-fn58), CC0. The comparison counts are Tickerz [PERM](https://tickerz.com/x/perm)."},
];
