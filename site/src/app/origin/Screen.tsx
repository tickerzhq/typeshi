import Link from "next/link";
import { Drawer, go, PageEnd } from "@/components/Plate";
import { Answers, Read, Speak } from "@/components/Origin";

type To = { href: string; label: string };
const ACT = "frame wrap-anywhere pt-24 md:pt-44";
const H = "m-0 mb-8 max-w-[12ch] text-balance text-heading leading-[0.96] tracking-[-0.035em] md:mb-14";

export function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}<PageEnd from="/origin" /></>;
}

export function Say({ title, ...labels }: { title: string; prompt: string; partner: string; stranger: string; again: string }) {
  return <section className="frame wrap-anywhere flex min-h-[calc(100svh_-_56px)] flex-col items-stretch pt-5 pb-8"><h1 className="m-0 mb-4 max-w-[24ch] text-subhead text-ink-2">{title}</h1><Speak {...labels} /></section>;
}

export function Learn({ title }: { title: string }) {
  return <section className={ACT}><h2 className={H}>{title}</h2><Read /></section>;
}

export function Taught({ title, description, label, source, next }: { title: string; description: string; label: string; source: To; next: To }) {
  return (
    <section className={ACT}>
      <h2 className={H}>{title}</h2>
      <Answers label={label} />
      <div className="mt-8 border-t border-line-strong md:mt-16">
        <Drawer title="How they learned it"><p className="mt-0 text-lede">{description}</p><a href={source.href} className="inline-flex min-h-11 items-center text-body text-ink">{source.label}</a></Drawer>
      </div>
      <Link href={next.href} className={`${go} mt-8`}>{next.label}</Link>
    </section>
  );
}
