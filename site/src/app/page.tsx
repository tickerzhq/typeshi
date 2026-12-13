import Link from "next/link";
import { ArrowRight, Code, FileCheck2, FileText, ReceiptText, type LucideIcon } from "lucide-react";
import CopyButton from "@/components/CopyButton";
import Footer from "@/components/Footer";
import HeroProof, { RuleDemo } from "@/components/HeroProof";
import Playground from "@/components/Playground";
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

const { rule, allowance } = content;

// The homepage and /play/lean use the same permit filings and the same compiler.
function Examples() {
  const { ticker, readings } = permitReplay();
  return (
    <HeroProof examples={[
      {
        tab: "Rules",
        body: <RuleDemo rule={rule} />,
      },
      {
        tab: "Proofs",
        body: (
          <>
            <div className="flex flex-wrap items-baseline gap-x-3 text-lede">
              <code className="font-mono text-lede text-brand-text">${ticker}</code>
              New Orleans permit filings
            </div>
            <p className="m-0 mt-1 text-small text-ink-2">Daily counts from a sample of the city’s CSV file.</p>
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
              Lean can independently recount the supplied dates. <Link href="/play/lean" className="text-ink">Generate a proof and receipt</Link>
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

// Each excerpt performs the same operation in the three views of the benchmark program.
const views = content.views;
const operation = JSON.parse(views.machine).fns[0].steps[0];
const VIEWS = [
  ["English", views.english.trim().split("\n").at(-1)!.trim()],
  ["Code", views.code.trim().split("\n").at(-1)!.trim()],
  ["Machine", JSON.stringify(operation)],
];

const WORKFLOWS: { title: string; line: string; href: string; more: string; icon: LucideIcon }[] = [
  {
    title: "Write the rule",
    line: "State what to count in plain English and specify how to read the data in the same .shi file.",
    href: `${REPO}/${rule.file}`,
    more: `Read the $${rule.ticker} rule`,
    icon: FileText,
  },
  {
    title: "Compile the code",
    line: "One index rule can generate a TypeScript counter and a Solana program that settles on the result.",
    href: `${REPO}/docs/rules.md`,
    more: "Explore the compiler",
    icon: Code,
  },
  {
    title: "Check the proof",
    line: "For daily CSV counts, Lean independently groups the supplied dates and checks every reported total.",
    href: "/play/lean",
    more: "Try the permit data",
    icon: FileCheck2,
  },
  {
    title: "Keep the receipt",
    line: "Download the results, the Lean proof and hashes identifying the rule, column bindings and input data.",
    href: "/play/lean",
    more: "Create a receipt",
    icon: ReceiptText,
  },
];

const BUTTON = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-3 py-2 text-center text-body font-medium no-underline transition-colors sm:px-5";
const MORE = "group mt-auto inline-flex min-h-11 items-center gap-2 self-start pt-4 text-small font-medium text-ink no-underline md:min-h-9";
const ROW = "grid min-h-11 grid-cols-[minmax(0,1fr)_28px] items-center gap-4 py-5 text-ink no-underline transition-colors hover:bg-hover";
const GO = "grid size-7 place-items-center rounded-full border border-line-strong text-ink-2 transition-colors group-hover:text-ink";

export default function Home() {
  return (
    <>
      <section aria-labelledby="hero-h" className="frame grid-page gap-y-6 pt-8 sm:pt-10 lg:items-center lg:pt-20">
        <div className="col-span-full min-w-0 lg:col-span-6">
          <h1 id="hero-h" className="m-0 text-heading font-normal leading-[1.05] tracking-[-0.035em]">
            Proven to do <span className="block text-brand-text">what you meant.</span>
          </h1>
          <p className="mb-0 mt-5 max-w-[28em] text-lede leading-[1.5] text-ink-2">
            <span className="text-ink">typeshi is a programming language for people and AI agents.</span>{" "}
            Write a rule in plain English alongside its code. If the rule says Friday and the code says Saturday,
            the compiler flags it. For daily CSV counts, export a Lean proof of the totals and a receipt.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href="/play/lean" className={`${BUTTON} bg-brand text-on-brand hover:bg-brand-hover`}>
              Try a proof <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
            </Link>
            <a href="#play" className={`${BUTTON} border border-line-strong text-ink hover:bg-hover`}>
              Playground
            </a>
          </div>
          <div className="mt-4 flex min-h-12 max-w-[36rem] items-stretch overflow-hidden rounded-card border border-line-strong bg-sunk">
            <code className="flex min-w-0 flex-1 items-center gap-2 px-3 py-1 font-mono text-label [overflow-wrap:anywhere] sm:text-code">
              <span aria-hidden="true" className="hidden select-none text-ink-3 sm:inline">
                $
              </span>
              <span>{INSTALL}</span>
            </code>
            <CopyButton
              text={INSTALL}
              className="min-w-18 shrink-0 cursor-pointer border-0 border-l border-line-strong bg-raised px-3 text-small font-medium text-ink transition-colors hover:bg-hover"
            />
          </div>
        </div>
        <div className="col-span-full min-w-0 lg:col-span-6">
          <Examples />
        </div>
      </section>

      <Section id="why" title="From rule to receipt">
        <ul className="m-0 grid list-none gap-x-4 gap-y-6 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOWS.map((r) => (
            <li key={r.title} className="flex min-w-0 flex-col">
              <span className="grid size-11 place-items-center rounded-control border border-line-strong bg-raised text-brand-text">
                <r.icon size={20} strokeWidth={1.5} aria-hidden="true" />
              </span>
              <h3 className="mb-0 mt-3 text-lede font-medium leading-tight sm:mt-5">{r.title}</h3>
              <p className="mb-0 mt-2 text-body text-ink-2">{r.line}</p>
              <a href={r.href} className={MORE}>
                {r.more}
                <ArrowRight size={14} strokeWidth={2} aria-hidden="true" className="text-ink-3 transition-[color,translate] group-hover:translate-x-0.5 group-hover:text-brand-text" />
              </a>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        id="views"
        title="One program, three views"
        sub="Read the same withdrawal in English, in code or as JSON. In this experiment, typeshi can reconstruct the same program from all three versions."
      >
        <dl className="m-0 rounded-card border border-line-strong bg-terminal px-4 sm:px-6">
          {VIEWS.map(([label, text]) => (
            <div key={label} className="grid items-baseline gap-1 border-b border-line py-4 last:border-0 sm:grid-cols-[8rem_minmax(0,1fr)]">
              <dt className="text-small text-ink-2">{label}</dt>
              <dd className="m-0 font-mono text-code [overflow-wrap:anywhere]">
                {label === "English" ? <span className="font-sans text-body">{text}</span> : <code className="text-code text-slang">{text}</code>}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mb-0 mt-4 max-w-[72ch] text-small text-ink-2">
          See the <Link href="/scoreboard#views-h">benchmark results</Link> for this prototype. We’re planning a proof
          agent to help you check existing code against your rules. <Link href="/roadmap">Read the roadmap</Link>
        </p>
      </Section>

      <Section id="play" title="Playground" href="/play" sub={
        <>Edit a Solana program in your browser. The compiler checks it as you type and shows the generated Anchor Rust. <Link href="/keywords">See the keywords</Link></>
      }>
        <div className="relative isolate">
          <Playground examples={examples} words={content.editor as EditorWords} />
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
        <ul className="m-0 list-none border-t border-line p-0">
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
