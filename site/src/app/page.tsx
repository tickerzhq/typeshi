import Link from "next/link";
import { ArrowRight } from "lucide-react";
import CopyButton from "@/components/CopyButton";
import Footer from "@/components/Footer";
import HeroProof, { type Proof } from "@/components/HeroProof";
import Playground from "@/components/Playground";
import Section, { Arrow } from "@/components/SecHead";
import content from "@/generated/content.json";
import type { EditorWords, Example, Exploit } from "@/lib/types";
import { SITE } from "@/lib/site";

const INSTALL = "cargo install --git https://github.com/tickerzhq/typeshi";
const AGENT_PROMPT = `Install typeshi with \`${INSTALL}\`. Read ${SITE}/llms.txt. Write the rule as a no_cap file, then run \`typeshi rule <file>\` until it holds, and \`typeshi check\` on any .shi program.`;
const examples = content.examples as Example[];
const exploits = content.exploits as Exploit[];
const total = content.exploitTotal;
const rule = content.rule;
// The first exploit refused for mixing money units, for the units tab.
const units = exploits.find((e) => e.check === "SHI002")!;
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const chapters = [...new Set(content.tour.map((l) => l.chapter))].map((name) => {
  const lessons = content.tour.filter((l) => l.chapter === name);
  return { name: cap(name), first: lessons[0], n: lessons.length };
});

// Every line in the hero's card is the compiler's own output, written into content.json at build time
// (scripts/sync.mjs runs the same wasm the playground loads).
const refused = (e: Exploit): Proof["lines"] => [
  ...e.rendered.split("\n").map((text, i) => ({ text, tone: i === 0 ? ("err" as const) : ("dim" as const) })),
  { text: "ngmi", tone: "bad" },
];
const proofs: Proof[] = [
  {
    tab: "The rule",
    caption: `$ typeshi rule ${rule.file.split("/").pop()}`,
    lines: [
      ...rule.drift.lines.map((l) => ({ text: l.text, n: l.n, hit: "hit" in l ? l.hit : undefined })),
      { text: "" },
      { text: rule.drift.message, tone: "err" },
      { text: `  ${rule.drift.at}`, tone: "dim" },
      { text: `   ${rule.drift.help}`, tone: "dim" },
      { text: "ngmi", tone: "bad" },
    ],
  },
  { tab: "Exploits", caption: `${exploits[0].name}, ${exploits[0].amount} · $ typeshi check`, lines: refused(exploits[0]) },
  { tab: "Units", caption: `${units.name}, ${units.amount} · $ typeshi check`, lines: refused(units) },
  {
    tab: "Anchor",
    caption: "gm_counter · lib.shi, then lib.rs",
    lines: [
      ...content.phrasebook.flatMap(([shi, rs]) => [{ text: shi, tone: "shi" as const }, { text: `→ ${rs}` }]),
      { text: "wagmi", tone: "good" },
    ],
  },
];

// What each generated copy is, in the order a reader meets them.
const COPIES = [
  { title: "The words", line: "Every sentence a person signs is written from what the counter does.", file: "RULE.md" },
  { title: "The counter", line: "TypeScript with no imports, for the page that shows the number.", file: "count.ts" },
  { title: "The recount", line: "A second counter in Rust, written apart, run against the first in CI.", file: "typeshi count" },
  { title: "The contract", line: "Anchor that settles only under this exact rule and version.", file: "lib.rs" },
];

// Where typeshi stands against what you would use instead. Amber is where it loses today.
type Cell = { t: string; tone?: "yes" | "no" | "lose" };
const COMPARE: { row: string; cells: [Cell, Cell, Cell, Cell] }[] = [
  {
    row: "USDC added to lamports",
    cells: [{ t: "compile error (SHI002)", tone: "yes" }, { t: "compiles, both u64", tone: "no" }, { t: "compiles, both uint256", tone: "no" }, { t: "if you model it" }],
  },
  {
    row: "The rule in plain words, hashed with its code",
    cells: [{ t: "one file, one hash", tone: "yes" }, { t: "no", tone: "no" }, { t: "no", tone: "no" }, { t: "no", tone: "no" }],
  },
  {
    row: `Real exploits kept as tests`,
    cells: [{ t: `${exploits.length}, CI fails if one compiles`, tone: "yes" }, { t: "no", tone: "no" }, { t: "no", tone: "no" }, { t: "no", tone: "no" }],
  },
  {
    row: "Machine-checked proofs",
    cells: [{ t: "not yet", tone: "lose" }, { t: "no", tone: "no" }, { t: "SMTChecker, outside tools" }, { t: "yes", tone: "yes" }],
  },
  {
    row: "Targets",
    cells: [{ t: "Solana (Anchor 1.2)", tone: "lose" }, { t: "Solana" }, { t: "EVM chains" }, { t: "Lean programs" }],
  },
];
const TONE = { yes: "text-brand-text", no: "text-ink-3", lose: "text-warn" } as const;

const BUTTON =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-control px-5 py-2 text-center text-body font-semibold no-underline transition-colors";
const ROW = "grid min-h-11 grid-cols-[minmax(0,1fr)_28px] items-center gap-4 py-4 text-ink no-underline transition-colors hover:bg-hover";
const GO = "grid size-7 place-items-center rounded-full border border-line-strong text-ink-2 transition-colors group-hover:text-ink";

function Install({ onBrand = false }: { onBrand?: boolean }) {
  return (
    <div
      className={`flex h-12 max-w-[34rem] items-stretch overflow-hidden rounded-control border ${
        onBrand ? "border-on-brand bg-on-brand text-brand" : "border-line-strong bg-sunk"
      }`}
    >
      <code className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto whitespace-nowrap px-4 font-mono text-code [scrollbar-width:none]">
        <span aria-hidden="true" className={`select-none ${onBrand ? "opacity-60" : "text-ink-3"}`}>
          $
        </span>
        {INSTALL}
      </code>
      <CopyButton
        text={INSTALL}
        className={`min-w-18 shrink-0 cursor-pointer border-0 border-l px-3 text-small font-medium transition-colors ${
          onBrand ? "border-brand/25 bg-transparent text-brand hover:bg-brand/10" : "border-line-strong bg-raised text-ink hover:bg-hover"
        }`}
      />
    </div>
  );
}

/** One numbered line of a file, highlighted when it is the line the copies share. */
function Ln({ n, text, link }: { n: number | string; text: string; link?: boolean }) {
  return (
    <span className={`grid grid-cols-[3rem_minmax(0,1fr)] pr-4 ${link ? "bg-brand/10 shadow-[inset_2px_0_0_var(--accent-fill)]" : ""}`}>
      <span className="select-none pr-3 text-right text-ink-3">{n}</span>
      <span className={`whitespace-pre-wrap [overflow-wrap:anywhere] ${link ? "text-ink" : "text-ink-2"}`}>{text}</span>
    </span>
  );
}

/**
 * The home, in the order the best language sites use (site/RESEARCH.md): the claim and the install beside a live
 * proof, the one idea typeshi owns shown in its own files, the exploits that don't compile, an honest comparison,
 * the real compiler to try, the tour, and one lime band to close. DESIGN.md, "The home".
 */
export default function Home() {
  return (
    <>
      <section aria-labelledby="hero-h" className="frame grid-page gap-y-12 pt-10 lg:items-start lg:pt-22">
        <div className="col-span-full min-w-0 lg:col-span-6">
          <h1 id="hero-h" className="m-0 max-w-[11ch] text-display font-bold lg:text-[min(var(--step-display),6rem)] leading-[0.92] tracking-[-0.055em]">
            proven to do what you <span className="text-brand-text">meant.</span>
          </h1>
          <p className="mb-0 mt-7 max-w-[30em] text-lede leading-[1.5] text-ink-2">
            Write the rule in words a person signs off on. typeshi compiles it to the code that counts and the contract that pays, and{" "}
            <span className="font-medium text-ink">refuses any copy that says something else.</span> Today that is counting rules and Anchor
            programs on Solana.
          </p>
          <div className="mt-9">
            <Install />
          </div>
          <div className="mt-3 grid gap-2 sm:flex">
            <Link href="/tour" className={`${BUTTON} bg-brand text-on-brand hover:bg-brand-hover`}>
              Take the tour <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
            </Link>
            <Link href="/play" className={`${BUTTON} border border-line-strong text-ink hover:bg-hover`}>
              Open the playground
            </Link>
          </div>
          <p className="mb-0 mt-6 flex flex-wrap items-center gap-x-1 text-small text-ink-3">
            Using an agent?
            <CopyButton
              text={AGENT_PROMPT}
              label="prompt for your agent"
              className="inline-flex min-h-11 cursor-pointer items-center border-0 bg-transparent px-1 text-small text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink"
            />
            the prompt, or point it at
            <a href="/llms.txt" className="inline-flex min-h-11 items-center px-1 text-ink-2 decoration-line-strong underline-offset-4 hover:text-ink">
              /llms.txt
            </a>
          </p>
        </div>
        <div className="col-span-full min-w-0 lg:col-span-6">
          <HeroProof proofs={proofs} />
        </div>
      </section>

      <Section
        id="drift"
        title="The words and the code can't drift apart."
        sub={`The live $${rule.ticker} index is one typeshi file. A person reads the sentence, a recount reruns it, and a Solana market settles on it.`}
      >
        <div className="grid overflow-hidden rounded-card border border-line-strong bg-terminal lg:grid-cols-2">
          <div className="min-w-0">
            <p className="m-0 flex justify-between gap-4 border-b border-line bg-raised px-4 py-3 font-mono text-label text-ink-3">
              <span className="font-medium text-ink">{rule.file}</span>
              <span>you write this</span>
            </p>
            <pre className="m-0 py-4 font-mono text-code leading-relaxed">
              {rule.source.map((l) => (
                <Ln key={l.n} n={l.n} text={l.text} link={l.link} />
              ))}
            </pre>
          </div>
          <div className="min-w-0 border-t border-line lg:border-l lg:border-t-0">
            <p className="m-0 flex justify-between gap-4 border-b border-line bg-raised px-4 py-3 font-mono text-label text-ink-3">
              <span className="font-medium text-ink">RULE.md · count.ts · lib.rs</span>
              <span>typeshi writes these</span>
            </p>
            <pre className="m-0 py-4 font-mono text-code leading-relaxed">
              {rule.copies.map((c, i) => (
                <Ln key={i} n={c.tag} text={c.text} link={c.link} />
              ))}
            </pre>
          </div>
        </div>
        <ul className="m-0 mt-6 grid list-none gap-x-4 gap-y-4 border-t border-line p-0 pt-6 grid-cols-2 lg:grid-cols-4">
          {COPIES.map((c) => (
            <li key={c.title} className="min-w-0">
              <h3 className="m-0 text-body font-semibold">{c.title}</h3>
              <p className="mb-0 mt-1 text-small text-ink-2">
                <span className="hidden sm:inline">{c.line} </span>
                <code className="text-ink-3">{c.file}</code>
              </p>
            </li>
          ))}
        </ul>
        <p className="mb-0 mt-8 flex flex-wrap gap-x-4 gap-y-1 font-mono text-label text-ink-3">
          <span>every copy carries the rule hash</span>
          <a
            href="https://github.com/tickerzhq/typeshi/blob/main/rules/layoffs/RULE.md"
            className="text-brand-text no-underline [overflow-wrap:anywhere] hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
          >
            {rule.hash}
          </a>
        </p>
      </Section>

      <Section
        id="exploits"
        title="Exploits"
        href="/exploits"
        sub={`$${total.usdM}M and ${total.sol.toLocaleString("en-US")} SOL of real losses, rewritten in typeshi. None compile; CI fails the day one does.`}
      >
        <ul className="m-0 grid list-none gap-x-8 border-t border-line p-0 lg:grid-cols-2">
          {exploits.map((e) => (
            <li key={e.id} className="flex border-b border-line">
              <Link
                href={`/exploits#${e.id}`}
                className="group grid min-h-11 flex-1 grid-cols-[minmax(0,1fr)_auto] content-start items-baseline gap-x-6 gap-y-1 py-3 text-ink no-underline transition-colors hover:bg-hover md:grid-cols-[8rem_minmax(0,1fr)_4rem_3rem]"
              >
                <span className="text-subhead font-bold leading-none tracking-[-0.04em] tabular-nums">{e.amount}</span>
                <span className="font-mono text-label font-medium text-error md:order-3">{e.check}</span>
                <span className="col-span-full min-w-0 md:order-2 md:col-span-1">
                  <span className="text-body font-medium">{e.name}</span>{" "}
                  <span className="hidden text-small text-ink-3 sm:block">{cap(e.checkTitle)}</span>
                </span>
                <span className="hidden text-right font-mono text-label text-ink-3 md:order-4 md:block">{e.date.slice(0, 4)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="stands" title="Where typeshi stands" sub="Against the tools you would use instead. Amber is where typeshi loses today.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] border-collapse text-small">
            <thead>
              <tr>
                <th className="w-[30%] pb-3">
                  <span className="visually-hidden">What</span>
                </th>
                {["typeshi", "Anchor (Rust)", "Solidity", "Lean"].map((h, i) => (
                  <th key={h} scope="col" className={`pb-3 pr-3 text-left font-mono text-label font-medium ${i === 0 ? "text-brand-text" : "text-ink-3"}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARE.map((r) => (
                <tr key={r.row} className="border-t border-line">
                  <th scope="row" className="py-3 pr-4 text-left align-top font-medium text-ink">
                    {r.row}
                  </th>
                  {r.cells.map((c, i) => (
                    <td key={i} className={`py-3 pr-3 align-top ${c.tone ? TONE[c.tone] : "text-ink-2"} ${i === 0 ? "bg-brand/5 pl-3" : ""}`}>
                      {c.t}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mb-0 mt-5 text-small text-ink-3">
          Every word typeshi adds is the Rust you would have written.{" "}
          <Link href="/keywords" className="text-ink-2">
            See the keywords
          </Link>{" "}
          or{" "}
          <Link href="/roadmap" className="text-ink-2">
            read the roadmap
          </Link>
          .
        </p>
      </Section>

      <Section id="play" title="Playground" href="/play" sub="The real compiler, built to WebAssembly. Edit, then build.">
        <div className="relative isolate">
          <Playground examples={examples} words={content.editor as EditorWords} />
        </div>
      </Section>

      <Section id="tour" title="Tour" href="/tour" sub={`${content.tour.length} lessons. Each starts broken; you fix it here.`}>
        <ul className="m-0 grid list-none gap-x-8 border-t border-line p-0 md:grid-cols-2">
          {chapters.map((c) => (
            <li key={c.name} className="border-b border-line">
              <Link href={`/tour/${c.first.slug}`} className={`group ${ROW}`}>
                <span className="grid min-w-0 gap-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline sm:gap-4">
                  <span className="text-lede leading-[1.3]">{c.name}</span>
                  <span className="text-small text-ink-2">
                    {c.n} {c.n === 1 ? "lesson" : "lessons"}
                  </span>
                </span>
                <span className={GO}>
                  <Arrow className="size-3" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <section aria-labelledby="band-h" className="mt-12 bg-brand text-on-brand md:mt-20">
        <div className="frame py-10 md:py-20">
          <h2 id="band-h" className="m-0 max-w-[12ch] text-heading font-bold md:text-display lg:text-[min(var(--step-display),6rem)] leading-[0.92] tracking-[-0.055em]">
            Write the rule. Lock it in.
          </h2>
          <p className="mb-0 mt-6 max-w-[32em] text-lede">
            {content.tour.length} lessons, each starts broken. You fix it in the browser with the real compiler.
          </p>
          <div className="mt-9">
            <Install onBrand />
          </div>
          <div className="mt-3 flex">
            <Link href="/tour" className={`${BUTTON} border-[1.5px] border-on-brand text-on-brand hover:bg-on-brand/10`}>
              Take the tour <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </>
  );
}
