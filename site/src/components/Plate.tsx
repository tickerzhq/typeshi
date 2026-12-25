import Link from "next/link";
import { after, thing, type Thing } from "@/lib/objects";
import Footer from "./Footer";
import Reveal from "./Reveal";

export type To = { href: string; label: string };

/** The page's object, two sizes. The page never says what it is; a screen reader gets the plain description. */
export function Carving({ of, className = "", first = false, small = false }: { of: Thing; className?: string; first?: boolean; small?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/objects/${of.object}-${small ? 400 : 900}.avif`} srcSet={small ? undefined : `/objects/${of.object}-900.avif 900w, /objects/${of.object}-1500.avif 1500w`} sizes={small ? undefined : "(min-width: 900px) 60vw, 120vw"}
      width={1500} height={1500} alt={small ? "" : of.about} loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : undefined} decoding="async" className={className} />
  );
}

export const go = "inline-flex min-h-12 items-center justify-center rounded-control bg-ink px-6 text-body font-medium text-page no-underline transition-opacity hover:opacity-85";
export const also = "inline-flex min-h-12 items-center text-body text-ink underline decoration-ink-3 underline-offset-4 hover:decoration-ink";

/**
 * The opening of a page: its object fills the window, then one big line, one small one and one way in.
 * `field` is an object with no edges (stones, a tray, a horizon): it covers the window instead of floating in it.
 */
export function Plate({ page, title, children, action, second, field = false, art, lead, id }: {
  page: string; title: React.ReactNode; children?: React.ReactNode; action?: To; second?: To; field?: boolean; art?: React.ReactNode; lead?: React.ReactNode; id?: string;
}) {
  const t = thing(page);
  return (
    <section className="plate" data-object={t.object} data-field={field || undefined}>
      <div className="plate-art">{art ?? <Carving of={t} first />}</div>
      <div className="plate-copy frame">
        {lead}
        <h1 id={id}>{title}</h1>
        {children ? <p className="m-0 mt-4 max-w-[34ch] text-lede text-ink-2 md:mt-6 md:text-subhead">{children}</p> : null}
        {action ? (
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 md:mt-8">
            <Link href={action.href} className={go}>{action.label}</Link>
            {second ? <Link href={second.href} className={also}>{second.label}</Link> : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** A working part of the page, given the whole width. One line above it at most. */
export function Scene({ id, title, children, label }: { id?: string; title?: React.ReactNode; label?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-label={label} aria-labelledby={title && id ? `${id}-h` : undefined} className="frame scroll-mt-16 pt-14 md:pt-28">
      {title ? <h2 id={id ? `${id}-h` : undefined} className="m-0 mb-6 max-w-[16ch] text-title md:mb-10">{title}</h2> : null}
      {children}
    </section>
  );
}

/** Everything a page also knows, closed: one big line each. Links to anything inside open it (Reveal). */
export function Drawers({ children }: { children: React.ReactNode }) {
  return <div className="frame pt-14 md:pt-28"><Reveal /><div className="border-t border-line-strong">{children}</div></div>;
}
export function Drawer({ id, title, side, wide = false, level = 2, children }: { id?: string; title: React.ReactNode; side?: React.ReactNode; wide?: boolean; level?: 2 | 3; children: React.ReactNode }) {
  const H = level === 2 ? "h2" : "h3";
  return (
    <details className="drawer" id={id}>
      <summary>
        <H className="m-0 min-w-0 text-section md:text-title">{title}</H>
        {side ? <span className="drawer-side">{side}</span> : null}
        <span aria-hidden="true" className="drawer-sign" />
      </summary>
      <div className={`pt-2 pb-12 md:pb-20 ${wide ? "" : "max-w-(--span-8)"}`}>{children}</div>
    </details>
  );
}

/** The way out of a page is the next page's object. */
export function Onward({ from }: { from: string }) {
  const t = after(from);
  return (
    <Link href={t.href} className="onward" data-object={t.object}>
      <Carving of={t} />
      <span className="frame" style={{ "--n": Math.max(...t.name.split(" ").map((w) => w.length)) } as React.CSSProperties}>{t.name}</span>
    </Link>
  );
}

export function PageEnd({ from }: { from: string }) {
  return <><Onward from={from} /><Footer /></>;
}
