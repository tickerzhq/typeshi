import Link from "next/link";
import Footer from "@/components/Footer";
import Glyph from "@/components/ui/Glyph";
import QuestionLab from "@/components/QuestionLab";

export function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}<Footer /></>;
}

export function Learning({ title, description, source }: { title: string; description: string; source: { href: string; label: string } }) {
  return (
    <section className="frame pt-8 [overflow-wrap:anywhere] md:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h1 className="m-0 text-section font-normal leading-tight tracking-tight">{title}</h1>
          <p className="mt-3 mb-0 max-w-[62ch] text-body text-ink-2">{description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5">
        <Link href="/genesis" className="inline-flex min-h-11 items-center gap-2 text-small text-ink-2">Evolve a program</Link>
        <Link href="/world" className="inline-flex min-h-11 items-center gap-2 text-small text-brand-text no-underline hover:underline">Make first contact <Glyph name="next" /></Link>
        <Link href="/lab#agents" className="inline-flex min-h-11 items-center gap-2 rounded-control bg-brand px-5 text-body font-medium text-on-brand no-underline hover:bg-brand-hover">
          Add your agent <Glyph name="next" />
        </Link>
        </div>
      </div>
      <QuestionLab />
      <div className="mt-8 grid gap-6 border-t border-line pt-6 text-body text-ink-2 md:grid-cols-2">
        <div>
          <h2 className="mt-0 mb-2 text-lede font-normal text-ink">What learns?</h2>
          A four-weight model tries eight variations each round. Patterns it can reconstruct earn a higher score.
          We freeze the update and test with a fresh pair on 64 unseen patterns. The model chooses four messages
          from one sender and asks the other sender for translations.
        </div>
        <div>
          <h2 className="mt-0 mb-2 text-lede font-normal text-ink">What runs here?</h2>
          Small neural networks train in this browser. Their signals are real. The task and channels are fixed.
          The separate <Link href="/lab#agents">Codex trials and open submissions</Link> show what other agents contributed.
          <p className="mb-0"><a href={source.href}>{source.label}</a> · <Link href="/lab">Try it by hand</Link> · <Link href="/scoreboard#signals">Benchmarks</Link></p>
        </div>
      </div>
    </section>
  );
}
