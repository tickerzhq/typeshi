import Disclosure from "@/components/ui/Disclosure";
import Dictionary from "@/components/Dictionary";
import { lexicon } from "@/lib/symbols";
import Link from "next/link";
import Glyph from "@/components/ui/Glyph";
import CopyButton from "@/components/CopyButton";
import { cache } from "react";
import ContactDemo, { Results } from "@/components/ContactDemo";
import { translationStudy } from "@/lib/translation";
import Economy from "@/components/Economy";
import Footer from "@/components/Footer";
import HeroProof, { RuleDemo } from "@/components/HeroProof";
import Playground from "@/components/Playground";
import ProgramViews from "@/components/ProgramViews";
import RuleDiagram from "@/components/RuleDiagrams";
import TickerzRecount from "@/components/TickerzRecount";
import Section from "@/components/SecHead";
import content from "@/generated/content.json";
import permits from "../../public/recount/perm.json";
import rentals from "../../public/recount/strpa.json";
import { permitReplay } from "@/lib/lean-example";
import type { EditorWords, Example, Exploit } from "@/lib/types";

const REPO = "https://github.com/tickerzhq/typeshi/blob/main";
const CHECKS = `${REPO}/docs/checks`;
const examples = content.examples as Example[];
const exploits = content.exploits as Exploit[];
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

const BUTTON = "inline-flex min-h-11 items-center justify-center gap-1 rounded-full px-3 py-2 text-center text-small font-medium no-underline transition-colors @[21rem]:gap-2 @[21rem]:px-4 @[21rem]:text-body @[32rem]:px-5";
const ROW = "grid min-h-11 grid-cols-[minmax(0,1fr)_28px] items-center gap-4 py-5 text-ink no-underline transition-colors hover:bg-hover";
const GO = "grid size-7 place-items-center rounded-full border border-line-strong text-ink-2 transition-colors group-hover:text-ink";


type Action = { href: string; label: string };
type SectionProps = { title: string; href: string };
type MoreProps = SectionProps & { description: string; more: Action };
const records = { PERM: permits, STRPA: rentals };

export function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}<Footer compact /></>;
}

const study = cache(translationStudy);
const smallLink = "inline-flex min-h-11 items-center gap-1 text-small text-ink-2 no-underline hover:text-ink hover:underline";

export function Hero({ title, accent, description, world, primary, secondary }: {
  title: string; accent: string; description: string;
  world: Action; primary: Action; secondary: Action;
}) {
  return (
    <section aria-labelledby="hero-h" className="frame grid-page items-center gap-y-6 pt-8 sm:gap-y-8 sm:pt-12 md:gap-y-0 md:pt-14">
      <div className="@container home-copy">
        <h1 id="hero-h" className="m-0 text-[length:clamp(var(--step-section),9.35cqi,var(--step-heading))] font-[450] leading-[1.08] tracking-[-0.04em]">
          <span className="block text-balance">{title}</span>{" "}<span className="block text-balance text-brand-text">{accent}</span>
        </h1>
        <p className="mb-0 mt-4 max-w-[44ch] text-pretty text-lede leading-[1.5] sm:mt-5 text-ink-2">{description}</p>
        <div className="mt-6 flex flex-wrap gap-2 sm:gap-3 lg:mt-8">
          <Link href={world.href} className={`${BUTTON} bg-brand text-on-brand hover:bg-brand-hover`}>
            {world.label} <Glyph name="next" />
          </Link>
          <Link href={primary.href} className={`${BUTTON} border border-line-strong text-ink hover:bg-hover`}>
            <Glyph name="play" /> {primary.label}
          </Link>
          <a href={secondary.href} className="hidden min-h-11 items-center gap-1 px-2 text-small text-ink-2 no-underline hover:text-ink hover:underline @[32rem]:inline-flex">
            {secondary.label} <Glyph name="next" />
          </a>
        </div>
      </div>
      <ContactDemo worlds={study().worlds} />
    </section>
  );
}

export function Findings(props: {
  title:string; description:string; later:string; takeaway:string; explore:Action; guest:Action;
}) {
  const { worlds, ...report } = study();
  return <Results {...props} study={{...report, count:worlds.length}} />;
}

export function Symbols(props: {title:string; description:string}) {
  return <Dictionary {...props} data={lexicon()} />;
}

export function Language({title, description, install, source, trial, lab}: {
  title:string; description:string; install:string; source:Action; trial:Action; lab:Action;
}) {
  return (
    <section id="language" aria-labelledby="language-h" data-sec="" className="frame pt-8 md:pt-12">
      <div className="home-row md:grid-rows-[auto_1fr]">
        <div className="home-copy">
          <h2 id="language-h" className="m-0 text-section font-medium leading-tight tracking-tight">{title}</h2>
          <p className="mt-3 mb-0 max-w-[42ch] text-lede text-ink-2">{description}</p>
        </div>
        <div id="views" className="home-half md:row-span-2">
          <ProgramViews trials={content.syntaxTrials} />
        </div>
        <div className="home-copy">
          <div className="flex min-h-12 max-w-[36rem] items-stretch overflow-hidden rounded-card border border-line-strong bg-sunk">
            <code className="flex min-w-0 flex-1 items-center gap-2 px-3 py-1 font-mono text-label [overflow-wrap:anywhere] sm:text-code">
              <span aria-hidden="true" className="hidden select-none text-ink-3 sm:inline">$</span>
              <span>{install}</span>
            </code>
            <CopyButton text={install} className="min-w-18 shrink-0 cursor-pointer border-0 border-l border-line-strong bg-raised px-3 text-small font-medium text-ink transition-colors hover:bg-hover" />
          </div>
          <div className="mt-1 flex flex-wrap gap-x-5">
            {[lab, trial, source].map(link => (
              <Link key={link.href} href={link.href} className="inline-flex min-h-11 items-center gap-1 text-small text-ink-2 no-underline hover:text-ink hover:underline">
                {link.label} <Glyph name="out" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function Vision({ title, href, ideas }: SectionProps & { ideas: { title: string; line: string }[] }) {
  return (
    <section id="vision" aria-labelledby="vision-h" data-sec="" className="frame pt-8 md:pt-12">
      <div className="home-row">
        <div className="home-copy">
          <h2 id="vision-h" className="m-0 text-section font-medium leading-tight tracking-tight">{title}</h2>
          <Link href={href} className={smallLink}>Explore the roadmap <Glyph name="next" /></Link>
        </div>
        <div className="home-half">
          <p className="m-0 max-w-[45ch] text-lede text-ink-2">{ideas.at(-1)?.line}</p>
          <details className="mt-3 border-t border-line">
            <Disclosure>What we want to build</Disclosure>
            {ideas.slice(0,-1).map(({title,line},i) => (
              <div key={title} className="border-t border-line py-4">
                <RuleDiagram index={i} />
                <h3 className="m-0 text-lede font-medium">{title}</h3>
                <p className="mb-0 mt-1 text-body text-ink-2">{line}</p>
              </div>
            ))}
          </details>
        </div>
      </div>
    </section>
  );
}

export function Recount({ title, description, period, indexes, series, csv, sources }: {
  title: string; description: string; period: string;
  indexes: { ticker: keyof typeof records; label: string }[]; series: { ticker: string; label: string }[]; csv: Action; sources: Action;
}) {
  return (
    <section id="recount" aria-labelledby="recount-h" data-sec="" className="frame pt-8 md:pt-12">
      <div className="home-row">
        <div className="home-copy">
          <h2 id="recount-h" className="m-0 text-section font-medium leading-tight tracking-tight">{title}</h2>
          <p className="mt-3 mb-0 max-w-[40ch] text-lede text-ink-2">
            {description}
          </p>
          <Economy series={series} />
          <p className="mt-6 mb-2 font-mono text-code text-ink-3">{period}</p>
          <ul className="@container m-0 list-none border-t border-line p-0">
            {indexes.map(({ ticker, label }) => {
              const index = records[ticker];
              return (
                <li key={index.ticker} className="border-b border-line">
                  <a href={`https://tickerz.com/x/${index.ticker.toLowerCase()}`}
                    className="group grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 py-3 text-small no-underline @[21em]:grid-cols-[6ch_minmax(0,1fr)_auto_auto] @[21em]:gap-x-3 sm:text-body">
                    <code className="min-w-[6ch] shrink-0 text-brand-text">${index.ticker}</code>
                    <span className="col-span-full row-start-2 text-ink-2 [overflow-wrap:anywhere] group-hover:text-ink @[21em]:col-span-1 @[21em]:row-start-auto">{label}</span>
                    <span className="ml-auto font-mono tabular-nums">{index.reported.reduce((n, r) => n + r.value, 0).toLocaleString("en-US")}</span>
                    <Glyph name="out" className="text-ink-3 group-hover:text-ink" />
                  </a>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-x-5">
            <Link href={csv.href} className="inline-flex min-h-11 items-center gap-2 text-small font-medium text-brand-text no-underline hover:underline">
              {csv.label} <Glyph name="next" />
            </Link>
            <a href={sources.href} className="inline-flex min-h-11 items-center text-small text-ink-2">{sources.label}</a>
          </div>
        </div>
        <div className="home-half"><Examples /></div>
      </div>
    </section>
  );
}

export function Compiler({ title, href, description, more }: MoreProps) {
  return (
    <Section id="play" className="pt-8! md:pt-12!" title={title} href={href} sub={
      <>{description} <Link href={more.href}>{more.label}</Link></>
    }>
      <div className="relative isolate">
        <Playground examples={examples} words={content.editor as EditorWords} />
      </div>
    </Section>
  );
}

function Guide({ id, title, href, children }: SectionProps & { id:string; children:React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={id+"-h"} data-sec="" className="frame pt-8 md:pt-12">
      <div className="grid-page items-start border-t border-line pt-3 md:pt-6">
        <h2 id={id+"-h"} className="home-half m-0 text-subhead font-medium tracking-tight">
          <Link href={href} className="inline-flex min-h-11 items-center gap-2 no-underline hover:text-brand-text">
            {title} <Glyph name="out" />
          </Link>
        </h2>
        <div className="home-half">{children}</div>
      </div>
    </section>
  );
}

export function Cases({ title, href, description, more }: MoreProps) {
  return (
    <Guide id="exploits" title={title} href={href}>
      <details>
        <Disclosure className="text-body">{description}</Disclosure>
        <Link href={more.href} className={smallLink}>{more.label} <Glyph name="next" /></Link>
        <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(10rem,100%),1fr))] gap-3 p-0 md:gap-4 lg:grid-cols-3">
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
      </details>
    </Guide>
  );
}

export function History({ title, href, description }: SectionProps & { description: string }) {
  return (
    <Guide id="history" title={title} href={href}>
      <p className="m-0 max-w-[52ch] text-pretty text-body text-ink-2">{description}</p>
    </Guide>
  );
}

export function Checks({ title, href }: SectionProps) {
  return (
    <Guide id="checks" title={title} href={href}>
      <details>
        <Disclosure className="text-body">Browse all {checks.length} checks</Disclosure>
        <ul className="m-0 list-none border-t border-line p-0">
          {checks.map(([code, title]) => (
            <li key={code} className="border-b border-line">
              <a href={`${CHECKS}/${code}.md`} className={`group ${ROW}`}>
                <span className="grid min-w-0 gap-1 sm:grid-cols-[8ch_minmax(0,1fr)] sm:items-baseline sm:gap-4">
                  <code className="font-mono text-small text-error">{code}</code>
                  <span className="text-lede leading-[1.3]">{cap(title)}</span>
                </span>
                <span className={GO}>
                  <Glyph name="out" />
                </span>
              </a>
            </li>
          ))}
        </ul>
      </details>
    </Guide>
  );
}

export function Tour({ title, href }: SectionProps) {
  return (
    <Guide id="tour" title={title} href={href}>
      <details>
        <Disclosure className="text-body">{content.tour.length} lessons in {chapters.length} chapters</Disclosure>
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
                  <Glyph name="out" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </Guide>
  );
}
