import Link from "next/link";
import Footer from "@/components/Footer";
import Glyph from "@/components/ui/Glyph";
import { Clock, Exchange, OriginStage, Puzzle, Turn } from "@/components/Origin";

type To = { href: string; label: string };
type Heading = { title: string; description: string };

const TALL = "relative z-10 pointer-events-none";
const HOLD = "sticky top-14 sm:top-16 flex h-[calc(100svh_-_56px)] items-end pb-8 sm:h-[calc(100svh_-_64px)] md:items-center md:pb-0";
const H = "m-0 text-balance text-heading font-light leading-none tracking-tight";
const P = "mt-4 mb-0 max-w-[34ch] text-lede text-ink-2";
const BUTTON = "pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-control px-5 text-body font-medium no-underline";

export function Layout({ children }: { children: React.ReactNode }) {
  return <><OriginStage>{children}</OriginStage><Footer /></>;
}

function Scene({ id, height, wide = false, children }: { id: string; height: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <section id={id} data-scene={id} aria-labelledby={id + "-h"} className={`${TALL} ${height}`}>
      <div className={HOLD}><div className="frame"><div className={wide ? "md:max-w-[48vw]" : "md:max-w-[min(34rem,42vw)]"}>{children}</div></div></div>
    </section>
  );
}

export function Opening({ title, description, next }: Heading & { next: To }) {
  return (
    <Scene id="opening" height="h-[130svh]" wide>
      <h1 id="opening-h" className="m-0 text-balance text-heading font-light leading-none tracking-tight">{title}</h1>
      <p className={P}>{description}</p>
      <a href={next.href} className={`${BUTTON} mt-6 bg-brand text-on-brand hover:bg-brand-hover`}>{next.label}</a>
    </Scene>
  );
}

export function Understood({ title, after, description }: Heading & { after: string }) {
  return (
    <Scene id="understood" height="h-[260svh]">
      <h2 id="understood-h" className={H}><Turn before={title} after={after} /></h2>
      <p className={P}>{description}</p>
      <Exchange listener="partner" />
    </Scene>
  );
}

export function Stranger({ title, description, clock }: Heading & { clock: string }) {
  return (
    <Scene id="stranger" height="h-[190svh]">
      <h2 id="stranger-h" className={H}>{title}</h2>
      <p className={P}>{description}</p>
      <Exchange listener="stranger" />
      <Clock line={clock} />
    </Scene>
  );
}

export function Listener({ title, description }: Heading) {
  return (
    <Scene id="listener" height="h-[170svh]">
      <h2 id="listener-h" className={H}>{title}</h2>
      <p className={P}>{description}</p>
      <Puzzle />
    </Scene>
  );
}

export function Taught({ title, description, source }: Heading & { source: To }) {
  return (
    <Scene id="taught" height="h-[170svh]">
      <h2 id="taught-h" className={H}>{title}</h2>
      <p className={P}>{description}</p>
      <p className="mt-6 mb-0 text-lede text-ink"><strong className="text-heading font-light tabular-nums">46</strong> of 48 worked. With the examples scrambled, 0 of 48.</p>
      <a href={source.href} className="pointer-events-auto mt-2 inline-flex min-h-11 items-center gap-2 text-body text-brand-text no-underline hover:underline">{source.label} <Glyph name="out" /></a>
    </Scene>
  );
}

export function Next({ title, description, primary, secondary }: Heading & { primary: To; secondary: To }) {
  return (
    <Scene id="next" height="h-[110svh]">
      <h2 id="next-h" className={H}>{title}</h2>
      <p className={P}>{description}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href={primary.href} className={`${BUTTON} bg-brand text-on-brand hover:bg-brand-hover`}>{primary.label}</Link>
        <Link href={secondary.href} className={`${BUTTON} border border-line-strong text-ink hover:bg-hover`}>{secondary.label}</Link>
      </div>
    </Scene>
  );
}
