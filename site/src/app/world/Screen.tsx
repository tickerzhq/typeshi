import Link from "next/link";
import Footer from "@/components/Footer";
import Glyph from "@/components/ui/Glyph";
import Observatory from "./Observatory";
import batch from "../../../public/lab/worlds.json";

type Action = { href: string; label: string };
type Section = { title: string; description: string };
export function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}<Footer /></>;
}

export function World({ title, description, source }: Section & { source: Action }) {
  return (
    <section className="frame pt-7 [overflow-wrap:anywhere] md:pt-12" aria-labelledby="world-title">
      <Observatory title={title} description={description} source={source} />
    </section>
  );
}

const pct = (rate: number) => (100 * rate).toFixed(1) + "%";
export function Evidence({ title, description, runs }: Section & { runs: Action }) {
  const n = batch.rows.length;
  return (
    <section className="frame pt-12 [overflow-wrap:anywhere] md:pt-20" aria-labelledby="world-results">
      <div className="grid-page items-start gap-y-6 border-t border-line pt-6 md:pt-8">
        <div className="col-span-full min-w-0 md:col-span-4 lg:col-span-5">
          <h2 id="world-results" className="m-0 text-section font-normal leading-tight tracking-tight">{title}</h2>
          <p className="mt-3 mb-0 max-w-[42ch] text-body text-ink-2">{description}</p>
          <p className="max-w-[42ch] text-body">
            By generation {batch.finishAt}, contact improved communication between groups in {batch.wins} of {n} worlds.
            It hurt in {batch.losses}. On average, communication within each group got worse.
          </p>
          <p className="mb-0 text-small text-ink-2">
            <a href="/lab/worlds.json">All {n} results</a> · <a href={runs.href}>{runs.label}</a> · <Link href="/lab#agents">Add an agent</Link>
          </p>
        </div>
        <div className="col-span-full min-w-0 md:col-span-4 lg:col-span-6 lg:col-start-7">
          <table className="w-full border-collapse text-left text-small tabular-nums sm:text-body">
            <caption className="sr-only">Mean accuracy at generation {batch.finishAt} across {n} founding seeds</caption>
            <thead><tr>{["Success rate", "Apart", "After contact"].map((label, i) =>
              <th key={label} scope="col" className={"pb-3 font-normal text-ink-2 " + (i ? "text-right" : "text-left")}>{label}</th>)}</tr></thead>
            <tbody>
              {(["cross", "a", "b", "chance"] as const).map((key, i) =>
                <tr key={key} className="border-t border-line">
                  <th className="py-3 pr-1 font-normal" scope="row">{["Across groups", "Within A", "Within B", "Shuffled signals"][i]}</th>
                  <td className="text-right font-mono">{pct(batch.separate[key])}</td>
                  <td className="text-right font-mono">{pct(batch.exchanged[key])}</td>
                </tr>)}
            </tbody>
          </table>
          <p className="mt-6 mb-2 text-small text-ink-2">Pick a world to replay. Each mark shows how contact changed the score between groups.</p>
          <div className="grid grid-cols-8 gap-1 sm:grid-cols-16 md:grid-cols-8 lg:grid-cols-16">
            {batch.rows.map(({ seed, delta }) =>
              <a href={"/world?seed=" + seed + "&g=240&meet=120"} key={seed}
                title={"World " + seed + " · " + (delta > 0 ? "+" : "") + (100 * delta).toFixed(2) + " pts"}
                aria-label={"Replay world " + seed + ", change of " + (100 * delta).toFixed(2) + " percentage points"}
                className="group relative flex h-11 min-w-0 items-center justify-center rounded-tag bg-raised hover:bg-hover">
                <span className="absolute inset-x-0 top-1/2 h-px bg-line-strong" />
                <span aria-hidden="true" style={{height: Math.max(4, 48 * Math.abs(delta)) + "%"}}
                  className={"absolute w-2/3 group-hover:bg-ink " + (delta > 0 ? "bottom-1/2 bg-brand" : delta < 0 ? "top-1/2 bg-error" : "top-1/2 bg-ink-2")} />
              </a>)}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 font-mono text-label">
            <span className="text-brand-text">↑ {batch.wins} better</span><span className="text-error">↓ {batch.losses} worse</span>
            <span className="text-ink-2">= {batch.ties} tied</span>
          </div>
        </div>
      </div>
      <details className="mt-10 border-y border-line py-1 text-body text-ink-2">
        <summary className="min-h-11 cursor-pointer py-3 text-ink">What could come after words?</summary>
        <div className="grid gap-x-10 pb-4 sm:grid-cols-2">
          <p className="max-w-[56ch]">What if a discovery could outlive its inventors and reach a mind that thinks nothing like them? We want people and machines to invent ways of thinking together, then let the next generation change the rules.</p>
          <p className="max-w-[56ch]">Here we chose the task, four signals and the rules of inheritance. The populations evolve the meanings. Related experiments include <a href="https://arxiv.org/abs/2505.12872">cooperative foraging</a>, <a href="https://arxiv.org/abs/2409.00853">JaxLife</a> and <a href="https://github.com/cognizant-ai-lab/terralingua">TerraLingua</a>.</p>
        </div>
      </details>
      <div className="mt-5 flex flex-wrap gap-x-6 text-small text-ink-2">
        <Link href="/genesis" className="inline-flex min-h-11 items-center gap-2">Evolve a program <Glyph name="next" /></Link>
        <a href="/api/contact" className="inline-flex min-h-11 items-center gap-2">Translation task for agents <Glyph name="code" /></a>
        <Link href="/live" className="inline-flex min-h-11 items-center gap-2">Watch neural networks <Glyph name="next" /></Link>
        <Link href="/roadmap" className="inline-flex min-h-11 items-center gap-2">Where this is going <Glyph name="next" /></Link>
      </div>
    </section>
  );
}
