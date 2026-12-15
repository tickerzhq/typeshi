import Footer from "@/components/Footer";

// The archive of typeshi's first life: the Solana language, its exploits, checks and tour. The blocks are
// the same components the homepage used to show, so the archive stays tested and keeps compiling.
export { Compiler, Cases, Checks, Tour } from "../Screen";

export function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}<Footer compact /></>;
}

export function Intro({ title, description }: { title: string; description: string }) {
  return (
    <section aria-labelledby="history-h" className="frame grid-page items-start pt-8 sm:pt-12 md:pt-14">
      <div className="home-copy">
        <p className="m-0 font-mono text-label tracking-wide text-ink-3">History</p>
        <h1 id="history-h" className="mb-0 mt-3 text-heading font-[300] leading-[1.08] tracking-[-0.04em] text-balance">{title}</h1>
        <p className="mb-0 mt-4 max-w-[52ch] text-pretty text-lede leading-[1.5] text-ink-2">{description}</p>
      </div>
    </section>
  );
}
