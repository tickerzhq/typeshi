"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Glyph from "@/components/ui/Glyph";
import ThemeToggle from "@/components/ThemeToggle";
import { PAGES } from "@/lib/pages";

// The menu's code and pictures load the first time it opens.
const PhoneMenu = dynamic(() => import("./PhoneMenu"), { ssr: false });

/** The fn tile (the favicon's), then the name. */
export function Mark() {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <span aria-hidden="true" className="hidden size-6 shrink-0 @min-[16rem]:grid place-items-center rounded-tag border border-[var(--mark-edge)] bg-[var(--mark-fill)] font-mono text-label font-bold tracking-tight text-(--petrol-ground)">fn</span>
      <span className="truncate font-display text-subhead leading-none">tock</span>
    </span>
  );
}

const ICON_BUTTON =
  "grid size-(--size-target) shrink-0 cursor-pointer place-items-center rounded-control border-0 bg-transparent p-0 text-ink no-underline transition-opacity hover:opacity-70";

/** The bar: the name, a few pages in words when there is room, then the theme and the menu. Glass over an object (objects.css). */
export default function SiteHeader() {
  const path = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const here = (href: string) => path === href || (href === "/tour" && path.startsWith("/tour/"));
  useEffect(() => setOpen(false), [path]);
  return (
    <header className="bar @container sticky top-0 z-40 border-b border-line text-ink">
      <div className="frame flex h-(--size-header) items-center justify-between gap-1 @min-[16rem]:gap-3">
        <Link href="/" className="-m-2 flex min-h-11 min-w-0 shrink items-center p-2 text-ink no-underline"><Mark /></Link>
        <div className="-mr-3 flex shrink-0 items-center gap-1">
          <nav aria-label="primary" className="mr-3 hidden h-full items-center gap-7 @min-[64rem]:flex">
            {PAGES.map((p) => (
              <Link key={p.href} href={p.href} aria-current={here(p.href) ? "page" : undefined}
                className="flex min-h-11 items-center whitespace-nowrap text-body text-ink no-underline decoration-ink underline-offset-8 hover:underline aria-[current=page]:underline">{p.label}</Link>
            ))}
          </nav>
          <ThemeToggle className={ICON_BUTTON} />
          <button ref={button} type="button" className={ICON_BUTTON} aria-label="Open the menu" aria-haspopup="dialog" aria-expanded={open}
            onPointerDown={() => setLoaded(true)} onClick={() => { setLoaded(true); setOpen(true); }}>
            <Glyph name="menu" size="md" />
          </button>
        </div>
      </div>
      {loaded ? <PhoneMenu open={open} onOpenChange={setOpen} here={here} button={button} /> : null}
    </header>
  );
}
