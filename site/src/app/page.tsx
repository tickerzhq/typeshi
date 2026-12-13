import Link from "next/link";
import { ArrowRight, Braces, Database, ListChecks, FileCheck2 } from "lucide-react";
import CopyButton from "@/components/CopyButton";
import Footer from "@/components/Footer";
import HeroProof, { RuleDemo } from "@/components/HeroProof";
import Playground from "@/components/Playground";
import ProgramViews from "@/components/ProgramViews";
import RuleDiagram from "@/components/RuleDiagrams";
import TickerzRecount from "@/components/TickerzRecount";
import Section, { Arrow } from "@/components/SecHead";
import content from "@/generated/content.json";
import { permitReplay } from "@/lib/lean-example";
import type { EditorWords, Example, Exploit } from "@/lib/types";

const INSTALL = "cargo install --git https://github.com/tickerzhq/typeshi";
const REPO = "https://github.com/tickerzhq/typeshi/blob/main";
const CHECKS = `${REPO}/docs/checks`;
const examples = content.examples as Example[];
const exploits = content.exploits as Exploit[];
const total = content.exploitTotal;
const checks = Object.entries(content.checkTitles as Record<string, string>);
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const chapters = [...new Set(content.tour.map((l) => l.chapter))].map((name) => {
  const lessons = content.tour.filter((l) => l.chapter === name);
  return { name: cap(name), first: lessons[0], n: lessons.length };
});

const { rule, allowance, layoffsReport } = content;

// The homepage and /play/lean use the same permit filings and the same compiler.
function Examples() {
  const { ticker, readings } = permitReplay();
  return (
    <HeroProof examples={[
      { tab: "Tickerz", body: <TickerzRecount /> },
      {
        tab: "Rules",
        body: <RuleDemo rule={rule} report={layoffsReport} />,
      },
      {
        tab: "Proofs",
        body: (
          <>
            <div className="flex flex-wrap items-baseline gap-x-3 text-lede">
              <code className="font-mono text-lede text-brand-text">${ticker}</code>
              New Orleans permit filings
            </div>
            <p className="m-0 mt-1 text-small text-ink-2">An archived two-day CSV sample. City records can change after filing.</p>
            <table className="mt-4 w-full border-collapse text-left text-small">
              <thead>
                <tr className="text-ink-3">
                  <th className="pb-2 font-normal" scope="col">Filing date</th>
                  <th className="pb-2 text-right font-normal" scope="col">Rows</th>
                </tr>
              </thead>
              <tbody>
                {readings.map(({ period, value }) => (
                  <tr key={period} className="border-y border-line font-mono">
                    <td className="py-2">{period}</td>
                    <td className="py-2 text-right text-brand-text">{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-4 mb-0 text-small text-ink-2">
              Lean checks the totals against the dates in this sample. <Link href="/play/lean" className="text-ink">Generate a proof and receipt</Link>
            </p>
          </>
        ),
      },
      {
        tab: "Solana",
        body: (
          <>
            <p className="m-0 text-lede">From <code className="text-brand-text">lib.shi</code> to Anchor Rust</p>
            <div className="mt-4 grid gap-2 font-mono text-code [overflow-wrap:anywhere]">
              {content.phrasebook.map(([shi, rs]) => (
                <div key={shi}>
                  <div className="text-slang">{shi}</div>
                  <div>→ {rs}</div>
                </div>
              ))}
            </div>
            <p className="mb-0 mt-4 text-small"><a href="#play">Edit the program</a></p>
          </>
        ),
      },
      {
        tab: "Agents",
        body: (
          <>
            <p className="m-0 text-lede">Set an agent’s transfer limit</p>
            <p className="m-0 mt-1 text-small text-ink-2">The CLI generates <a href={`${CHECKS}/SHI008.md`}>wallet policies</a> for Coinbase CDP, Turnkey and Privy.</p>
            <pre className="my-4 whitespace-pre-wrap font-mono text-code leading-relaxed [overflow-wrap:anywhere]">
              {allowance.src.split("\n").map((line) => (
                <span key={line} className={`block ${line.trim() === allowance.cap ? "text-brand-text" : "text-ink-2"}`}>{line}</span>
              ))}
            </pre>
            <p className="mb-1 text-small">Removing the cap triggers a compile error.</p>
            <code className="text-code text-error">{allowance.error}</code>
          </>
        ),
      },
    ]} />
  );
}

const VISION = [
  {
    title: "A language that evolves",
    text: <>An agent could invent a more efficient syntax. You could still read the same program in English. Our <Link href="/scoreboard#views-h">benchmarks</Link> test what survives the translation.</>,
  },
  {
    title: "One rule across the stack",
    text: <>Set a spending limit once. The plan is to generate the app, API, agent tool and smart contract together, then prove all four enforce it.</>,
  },
  {
    title: "An agent that owes you a proof",
    text: <>Give the proof agent a codebase and a rule. Its job would be to return a proof you can check independently or a concrete example that breaks the rule.</>,
  },
  {
    title: "Software with a receipt",
    text: <>Imagine a registry where every package carries a signed record of what was proven and against which code. Agents could check it before using the package.</>,
  },
];

const STEPS = [
  {
    title: "The city publishes records",
    line: <>Tickerz writes the counting rule in typeshi. For <a href="https://tickerz.com/x/perm"><code>$PERM</code></a>, each permit counts once on the day it was filed.</>,
    icon: Database,
  },
  {
    title: "Tickerz runs the generated code",
    line: <>typeshi compiles the rule into a <a href="https://github.com/tickerzhq/tickerz-open/blob/617f64c9120fae4fec965a21b5388365aa00cc5b/oracle/src/lib/indices/fetchers.ts#L274-L284">TypeScript counter</a>. A second rule counts short-term rental applications for <a href="https://tickerz.com/x/strpa"><code>$STRPA</code></a>.</>,
    icon: Braces,
  },
  {
    title: "You can challenge the result",
    line: <>Run the same counters here on saved October records. Remove a row locally and see which day disagrees. Both indexes are <a href="https://tickerz.com/recount#cities">display only</a>.</>,
    icon: ListChecks,
  },
  {
    title: "Try it with your own data",
    line: <><Link href="/play/lean">Choose a CSV</Link> and a date column. Get a rule, daily counts, a Lean proof of the tally and a receipt. The file stays in your browser.</>,
    icon: FileCheck2,
  },
];

const BUTTON = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-3 py-2 text-center text-body font-medium no-underline transition-colors sm:px-5";
const ROW = "grid min-h-11 grid-cols-[minmax(0,1fr)_28px] items-center gap-4 py-5 text-ink no-underline transition-colors hover:bg-hover";
const GO = "grid size-7 place-items-center rounded-full border border-line-strong text-ink-2 transition-colors group-hover:text-ink";

export default function Home() {
  return (
    <>
      <section aria-labelledby="hero-h" className="frame grid-page gap-y-6 pt-8 sm:pt-10 lg:items-center lg:pt-16">
        <div className="col-span-full min-w-0 lg:col-span-6">
          <h1 id="hero-h" className="m-0 text-heading font-normal leading-[1.05] tracking-[-0.035em]">
            Proven to do <span className="block text-brand-text">what you meant.</span>
          </h1>
          <p className="mb-0 mt-5 max-w-[28em] text-lede leading-[1.5] text-ink-2">
            <span className="text-ink">typeshi is a programming language for people and AI agents.</span>{" "}
            Our goal is to make intent the source code. You set the rules in English. An agent can rewrite your entire
            app if it can prove those rules still hold.
          </p>
          <p className="mt-4 mb-0 max-w-[31em] text-body text-ink-2">
            In this prototype, structured English, code and JSON are three ways to edit one program. Switch a withdrawal
            to a deposit and watch the code change.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <a href="#recount" className={`${BUTTON} bg-brand text-on-brand hover:bg-brand-hover`}>
              See it in Tickerz <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
            </a>
            <Link href="/play/lean" className={`${BUTTON} border border-line-strong text-ink hover:bg-hover`}>
              Try a proof
            </Link>
          </div>
        </div>
        <div id="views" className="col-span-full min-w-0 lg:col-span-6">
          <ProgramViews />
        </div>
      </section>

      <Section id="vision" title="What if code became a build artifact?" href="/roadmap" sub={
        <>Imagine keeping the rules you approved for decades, even as the code, the language and the machines running it change. That’s the <Link href="/roadmap">vision for typeshi</Link>.</>
      }>
        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
          {VISION.map((v, i) => (
            <div key={v.title} className="min-w-0 sm:pr-3">
              <RuleDiagram index={i} />
              <h3 className="m-0 flex items-baseline gap-2 text-lede font-medium tracking-tight">
                <span className="font-mono text-code text-brand-text" aria-hidden="true">0{i + 1}</span>{v.title}
              </h3>
              <p className="mb-0 mt-2 text-body text-ink-2">{v.text}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section id="recount" title="How typeshi powers Tickerz today">
        <div className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-6 lg:grid-cols-2">
          <div className="min-w-0 lg:col-start-2 lg:row-start-1"><Examples /></div>
          <ol className="m-0 flex min-w-0 list-none flex-col justify-between gap-5 p-0 lg:row-start-1">
            {STEPS.map((r) => (
              <li key={r.title} className="flex min-w-0 gap-4 lg:pr-6">
                <span aria-hidden="true" className="hidden size-11 shrink-0 place-items-center rounded-control border border-line-strong bg-raised text-brand-text sm:grid">
                  <r.icon size={20} strokeWidth={1.5} />
                </span>
                <div className="min-w-0">
                  <h3 className="m-0 text-lede font-medium leading-tight">{r.title}</h3>
                  <p className="mb-0 mt-1 max-w-[54ch] text-body text-ink-2">{r.line}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      <Section id="play" title="Playground" href="/play" sub={
        <>Edit a Solana program in your browser. The compiler checks it as you type and shows the generated Anchor Rust. <Link href="/keywords">See the keywords</Link></>
      }>
        <div className="relative isolate">
          <Playground examples={examples} words={content.editor as EditorWords} />
        </div>
        <div className="mt-5 flex min-h-12 max-w-[36rem] items-stretch overflow-hidden rounded-card border border-line-strong bg-sunk">
          <code className="flex min-w-0 flex-1 items-center gap-2 px-3 py-1 font-mono text-label [overflow-wrap:anywhere] sm:text-code">
            <span aria-hidden="true" className="hidden select-none text-ink-3 sm:inline">$</span>
            <span>{INSTALL}</span>
          </code>
          <CopyButton text={INSTALL} className="min-w-18 shrink-0 cursor-pointer border-0 border-l border-line-strong bg-raised px-3 text-small font-medium text-ink transition-colors hover:bg-hover" />
        </div>
      </Section>

      <Section
        id="exploits"
        title="Exploits"
        href="/exploits"
        sub={
          <>
            The compiler rejects all {exploits.length} examples based on real incidents. The losses totaled about{" "}${total.usdM}M and {total.sol.toLocaleString("en-US")} SOL. <Link href="/scoreboard">See the benchmarks</Link>
          </>
        }
      >
        <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(10rem,100%),1fr))] gap-3 p-0 md:gap-4 lg:grid-cols-4">
          {exploits.map((e) => (
            <li key={e.id} className="flex min-w-0">
              <Link
                href={`/exploits#${e.id}`}
                className="flex min-w-0 flex-1 flex-col rounded-card border border-line-strong bg-raised p-4 text-ink no-underline transition-colors hover:border-ink-3 lg:min-h-50"
              >
                <span className="flex flex-wrap justify-between gap-x-3 font-mono text-label tracking-wide text-ink-3">
                  <span className="text-error">{e.check}</span>
                  <span>{e.date.slice(0, 4)}</span>
                </span>
                <span className="mt-2 text-body font-medium leading-snug sm:text-lede">{e.name}</span>
                <span className="mt-auto pt-6 text-subhead font-normal leading-none tracking-[-0.02em] tabular-nums lg:pt-8 lg:text-section">
                  {e.amount}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="checks" title="The checks" href={CHECKS.replace("/blob/", "/tree/")} sub={`What each of the ${checks.length} compile-time checks catches, how to fix it and what the check misses.`}>
        <details className="border-y border-line">
          <summary className="min-h-11 cursor-pointer py-3 text-body">Browse all {checks.length} checks</summary>
          <ul className="m-0 list-none border-t border-line p-0">
            {checks.map(([code, title]) => (
              <li key={code} className="border-b border-line">
                <a href={`${CHECKS}/${code}.md`} className={`group ${ROW}`}>
                  <span className="grid min-w-0 gap-1 sm:grid-cols-[8ch_minmax(0,1fr)] sm:items-baseline sm:gap-4">
                    <code className="font-mono text-small text-error">{code}</code>
                    <span className="text-lede leading-[1.3]">{cap(title)}</span>
                  </span>
                  <span className={GO}>
                    <Arrow className="size-3" />
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </details>
      </Section>

      <Section id="tour" title="Tour" href="/tour" sub={`${content.tour.length} lessons. Each starts with broken code for you to fix.`}>
        <details className="border-y border-line">
          <summary className="min-h-11 cursor-pointer py-3 text-body">Browse all {chapters.length} chapters</summary>
          <ul className="m-0 list-none border-t border-line p-0">
          {chapters.map((c) => (
            <li key={c.name} className="border-b border-line last:border-0">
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
        </details>
      </Section>

      <Footer />
    </>
  );
}
