import Link from "next/link";
import { ArrowRight } from "lucide-react";
import CopyButton from "@/components/CopyButton";
import Footer from "@/components/Footer";
import Playground from "@/components/Playground";
import Section, { Arrow } from "@/components/SecHead";
import content from "@/generated/content.json";
import type { EditorWords, Example, Exploit } from "@/lib/types";

const INSTALL = "cargo install --git https://github.com/tickerzhq/typeshi";
const examples = content.examples as Example[];
const exploits = content.exploits as Exploit[];
const total = content.exploitTotal;
const rule = content.rule;
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const chapters = [...new Set(content.tour.map((l) => l.chapter))].map((name) => {
  const lessons = content.tour.filter((l) => l.chapter === name);
  return { name: cap(name), first: lessons[0], n: lessons.length };
});

// gm_counter, a word at a time: each pair is a whole line of the starter and a whole line of the Rust the wasm
// writes for it (scripts/sync.mjs fails the build otherwise), in the order they appear in the program.
const [frame, anon, log, back] = content.phrasebook;
const [launch, table, lockIn] = content.keywordPairs;
const PAIRS = [launch, frame, table, anon, lockIn, log, back];

const BUTTON =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-control px-5 py-2 text-center text-body font-semibold no-underline transition-colors";
const ROW = "grid min-h-11 grid-cols-[minmax(0,1fr)_28px] items-center gap-4 py-4 text-ink no-underline transition-colors hover:bg-hover";
const GO = "grid size-7 place-items-center rounded-full border border-line-strong text-ink-2 transition-colors group-hover:text-ink";

/** A line of compiler output in the compiler's own colors: the error red, the gutter quiet, the caret red. */
function Out({ line, first }: { line: string; first: boolean }) {
  if (first) return <span className="block font-bold text-error">{line}</span>;
  const gutter = line.match(/^(\s*\d*\s*\|)(.*)$/);
  if (gutter) {
    const caret = /^\s*\^/.test(gutter[2]);
    return (
      <span className="block">
        <span className="text-ink-3">{gutter[1]}</span>
        <span className={caret ? "text-error" : "text-ink"}>{gutter[2]}</span>
      </span>
    );
  }
  return <span className="block text-ink-3">{line}</span>;
}

/** The README header's terminal (brand/README.md): the command, the verdict at the right, then what it printed. */
function Terminal({ cmd, lines, id }: { cmd: string; lines: string[]; id?: string }) {
  const body = lines.filter((l) => l !== "ngmi");
  return (
    <figure id={id} className="m-0 min-w-0 overflow-hidden rounded-card border border-line-strong bg-terminal">
      <figcaption className="flex items-center justify-between gap-4 border-b border-line px-5 py-3 font-mono text-code text-ink-3">
        <span>$ {cmd}</span>
        <span className="font-bold text-error">ngmi</span>
      </figcaption>
      <pre className="m-0 overflow-x-auto px-5 py-5 font-mono text-code leading-relaxed [scrollbar-width:none]">
        {body.map((l, i) => (
          <Out key={i} line={l} first={i === 0} />
        ))}
      </pre>
    </figure>
  );
}

/**
 * The home is the README header at the size of a screen (brand/README.md): `lock in fn.`, one real roast from the
 * compiler, and the one lime button. Then the joke and the proof that it works: the slang next to the Rust it
 * becomes, the exploits that don't compile with what the compiler says to each, and a rule whose words can't lie.
 * DESIGN.md, "The home".
 */
export default function Home() {
  return (
    <>
      <section aria-labelledby="hero-h" className="frame pt-12 lg:pt-24">
        <h1 id="hero-h" className="m-0 text-display font-bold leading-[0.9] tracking-[-0.06em]">
          lock in <code className="font-mono text-[0.92em] font-bold tracking-[-0.08em] text-brand-text">fn</code>.
        </h1>
        <div className="mt-10 grid-page gap-y-10 lg:mt-14">
          <div className="col-span-full min-w-0 lg:col-span-5">
            <p className="m-0 max-w-[26em] text-lede leading-[1.5] text-ink-2">
              <span className="text-ink">proven to do what you meant.</span> slang over Rust that compiles to plain Solana programs, and the bugs that
              drain them don&apos;t compile.
            </p>
            <div className="mt-8 grid gap-2 sm:flex">
              <Link href="/play" className={`${BUTTON} bg-brand text-on-brand hover:bg-brand-hover`}>
                Try it in your browser <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
              </Link>
              <Link href="/tour" className={`${BUTTON} border border-line-strong text-ink hover:bg-hover`}>
                Take the tour
              </Link>
            </div>
            <div className="mt-6 flex min-h-11 max-w-full items-stretch overflow-hidden rounded-control border border-line">
              <code className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto whitespace-nowrap px-3 font-mono text-label text-ink-2 [scrollbar-width:none]">
                <span aria-hidden="true" className="select-none text-ink-3">
                  $
                </span>
                {INSTALL}
              </code>
              <CopyButton
                text={INSTALL}
                className="min-h-11 shrink-0 cursor-pointer border-0 border-l border-line bg-transparent px-3 text-label text-ink-2 transition-colors hover:bg-hover hover:text-ink"
              />
            </div>
          </div>
          <div className="col-span-full min-w-0 lg:col-span-7">
            <Terminal id="roast" cmd="typeshi check" lines={content.preview} />
          </div>
        </div>
      </section>

      <Section id="slang" title="it's a joke. it compiles." sub="Every word is the Rust you would have written. typeshi writes plain Anchor next to your file, and you can read every line.">
        <ol className="m-0 list-none border-t border-line p-0 font-mono">
          {PAIRS.map(([shi, rs]) => (
            <li key={shi} className="grid gap-x-6 gap-y-1 border-b border-line py-4 md:grid-cols-[minmax(0,1fr)_1.5rem_minmax(0,1fr)] md:items-baseline">
              <span className="min-w-0 text-lede text-slang [overflow-wrap:anywhere]">{shi}</span>
              <span aria-hidden="true" className="hidden text-ink-3 md:block">
                →
              </span>
              <span className="min-w-0 text-body text-ink-2 [overflow-wrap:anywhere]">
                <span className="visually-hidden">becomes </span>
                {rs}
              </span>
            </li>
          ))}
        </ol>
        <p className="mb-0 mt-5 text-small text-ink-3">
          {content.keywords.length} words in all.{" "}
          <Link href="/keywords" className="text-ink-2">
            See the keywords
          </Link>
        </p>
      </Section>

      <Section
        id="exploits"
        title="exploits"
        href="/exploits"
        sub={`$${total.usdM}M and ${total.sol.toLocaleString("en-US")} SOL of real losses, rewritten in typeshi. None of them compile, and CI fails the day one does.`}
      >
        <ul className="m-0 list-none border-t border-line p-0">
          {exploits.map((e) => (
            <li key={e.id} className="flex border-b border-line">
              <Link
                href={`/exploits#${e.id}`}
                className="grid min-h-11 flex-1 gap-x-6 gap-y-1 py-4 text-ink no-underline transition-colors hover:bg-hover md:grid-cols-[8rem_12rem_minmax(0,1fr)] md:items-baseline"
              >
                <span className="text-subhead font-bold leading-none tracking-[-0.04em] tabular-nums">{e.amount}</span>
                <span className="text-body font-medium">{e.name}</span>
                <span className="min-w-0 font-mono text-label text-error [overflow-wrap:anywhere]">{e.rendered.split("\n")[0]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        id="rules"
        title="the words can't lie about the code."
        sub={`A no_cap rule is the plain-english rule and the code that counts it, in one file. The live $${rule.ticker} index is one. Change the sentence without the code and it won't compile.`}
      >
        <div className="grid-page gap-y-6">
          <div className="col-span-full min-w-0 lg:col-span-7">
            <Terminal
              cmd={`typeshi rule ${rule.file.split("/").pop()}`}
              lines={[rule.drift.message, `  ${rule.drift.at}`, `   ${rule.drift.help}`, "ngmi"]}
            />
          </div>
          <p className="col-span-full m-0 self-end text-small text-ink-3 lg:col-span-5">
            The sentence said Friday; the code ends the week on Saturday. When they agree, every copy (the words, the counter, the recount and the
            contract) carries one hash:{" "}
            <a
              href="https://github.com/tickerzhq/typeshi/blob/main/rules/layoffs/RULE.md"
              className="font-mono text-brand-text [overflow-wrap:anywhere] pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
            >
              {rule.hash}
            </a>
          </p>
        </div>
      </Section>

      <Section id="play" title="playground" href="/play" sub="The real compiler, built to WebAssembly. Edit, then build.">
        <div className="relative isolate">
          <Playground examples={examples} words={content.editor as EditorWords} />
        </div>
      </Section>

      <Section id="tour" title="tour" href="/tour" sub={`${content.tour.length} lessons. Each starts broken; you fix it here.`}>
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

      <Footer />
    </>
  );
}
