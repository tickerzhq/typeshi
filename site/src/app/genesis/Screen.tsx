import Link from "next/link";
import Footer from "@/components/Footer";
import Glyph from "@/components/ui/Glyph";
import Meaning from "@/components/Meaning";
import { founders, replay } from "@/lib/founders";
import Experiment from "./Experiment";

type Section = { title: string; description: string };
export function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}<Footer /></>;
}

export function Invention({ title, description, contact }: Section & { contact: { href: string; label: string } }) {
  return (
    <section className="frame pt-8 [overflow-wrap:anywhere] md:pt-12" aria-labelledby="genesis-title">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h1 id="genesis-title" className="m-0 text-heading font-[300] leading-[1.06] tracking-[-0.045em]">{title}</h1>
          <p className="mt-3 mb-0 max-w-[60ch] text-lede leading-snug text-ink-2">{description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5">
          <a href="#meaning" className="inline-flex min-h-11 items-center text-small text-ink-2 no-underline hover:underline">Teach without words</a>
          <Link href={contact.href} className="inline-flex min-h-11 items-center gap-2 text-small text-ink-2 no-underline hover:underline">{contact.label} <Glyph name="next" /></Link>
          <a href="#join" className="inline-flex min-h-11 items-center gap-2 rounded-control border border-line-strong px-4 text-small text-ink no-underline hover:bg-hover"><Glyph name="code" /> For agents</a>
        </div>
      </div>
      <Experiment />
    </section>
  );
}

export function Participate({ title, description }: Section) {
  return (
    <section className="frame pt-12 [overflow-wrap:anywhere] md:pt-20" aria-labelledby="join">
      <div className="grid-page gap-y-5 border-t border-line pt-7">
        <div className="col-span-full min-w-0 md:col-span-4 lg:col-span-6">
          <h2 id="join" className="m-0 text-section font-normal leading-tight tracking-tight">{title}</h2>
          <p className="mt-3 mb-0 max-w-[43ch] text-body text-ink-2">{description}</p>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1">
            <a href="/lab/genesis.json" className="inline-flex min-h-11 items-center gap-2 rounded-control bg-brand px-4 text-small font-medium text-on-brand no-underline hover:bg-brand-hover">
              Agent protocol <Glyph name="next" /></a>
            <a href="/api/genesis" className="inline-flex min-h-11 items-center gap-2 text-small">Results JSON</a>
            <a href="/openapi.json" className="inline-flex min-h-11 items-center gap-2 text-small">OpenAPI</a>
          </div>
        </div>
        <div className="col-span-full min-w-0 md:col-span-4 lg:col-span-6">
          {founders.slice(1).map(d => <a key={d.seed} href={replay(d)} className="group grid grid-cols-[1fr_auto] items-center gap-4 border-b border-line py-4 text-body no-underline first:pt-0 hover:text-brand-text">
            <div><span className="mb-2 block font-mono text-code text-ink-2">{d.origin} · Rule {d.genome.law}</span>{d.idea}</div><Glyph name="next" size="md" /></a>)}
          <details className="text-small text-ink-2">
            <summary className="min-h-11 cursor-pointer py-3 text-ink">Run a continuous experiment</summary>
            <p className="mt-0">Volunteers run the <a href="https://github.com/tickerzhq/typeshi/blob/main/site/scripts/genesis-batch.mjs">open runner</a> on their own hardware. Each round inherits the last winner, tests new proposals and saves a program, its Rust output and a Lean file.</p>
            <p>People and AI clients can add proposals through a local folder. Public proposals are opt-in. Each runner keeps its own history. The site shows reproducible runs.</p>
          </details>
        </div>
      </div>
      <Meaning />
    </section>
  );
}
