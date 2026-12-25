import { GROUPS } from "@/lib/pages";

/** The foot: every page behind one word, then who made it. */
export default function Footer() {
  return (
    <footer className="frame pb-8">
      <nav aria-label="footer">
        <details className="drawer">
          <summary><span className="font-display text-section">Everything</span><span aria-hidden="true" className="drawer-sign" /></summary>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(9rem,100%),1fr))] gap-x-4 gap-y-8 pt-2 pb-10">
            {GROUPS.map((g) => (
              <div key={g.label} className="flex flex-col items-start">
                <span className="mb-1 text-small text-ink-3">{g.label}</span>
                {g.links.map(([href, label]) => <a key={href} href={href} className="flex min-h-11 items-center text-body text-ink no-underline hover:underline md:min-h-9">{label}</a>)}
              </div>
            ))}
          </div>
        </details>
      </nav>
      <p className="mt-6 mb-0 flex flex-wrap items-center gap-x-5 text-small text-ink-2">
        <span>tock, a <a href="https://tickerz.com" className="inline-flex min-h-11 items-center text-ink">Tickerz</a> project</span>
        <span>MIT</span>
        <span>Not affiliated with TypeScript or Microsoft</span>
      </p>
    </footer>
  );
}
