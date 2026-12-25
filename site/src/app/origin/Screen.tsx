import Link from "next/link";
import Footer from "@/components/Footer";
import { ClayWall } from "@/components/ClayWall";
import { Answers, Read, Speak } from "@/components/Origin";

type To = { href: string; label: string };
const ACT = "frame wrap-anywhere flex min-h-[calc(100svh_-_56px)] flex-col justify-center py-8 sm:min-h-[calc(100svh_-_64px)] md:py-12";
const H = "m-0 max-w-[20ch] text-balance text-heading font-light leading-none tracking-tight";

export function Layout({ children }: { children: React.ReactNode }) {
  return <><ClayWall>{children}</ClayWall><Footer /></>;
}

export function Say({ title, ...labels }: { title: string; prompt: string; partner: string; stranger: string; again: string }) {
  return <section className={ACT}><h1 className="m-0 text-subhead font-normal text-ink-2">{title}</h1><Speak {...labels} /></section>;
}

export function Learn({ title }: { title: string }) {
  return <section className={ACT}><h2 className={H}>{title}</h2><Read /></section>;
}

export function Taught({ title, description, label, source, next }: { title: string; description: string; label: string; source: To; next: To }) {
  return (
    <section className={ACT}>
      <h2 className={H}>{title}</h2>
      <p className="mt-6 mb-0 max-w-[46ch] text-subhead font-light">{description}</p>
      <Answers label={label} />
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link href={next.href} className="inline-flex min-h-11 items-center rounded-control bg-brand px-5 text-body font-medium text-on-brand no-underline hover:bg-brand-hover">{next.label}</Link>
        <a href={source.href} className="inline-flex min-h-11 items-center text-body text-ink">{source.label}</a>
      </div>
    </section>
  );
}
