"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Glyph from "@/components/ui/Glyph";
import ThemeToggle from "@/components/ThemeToggle";
import { PAGES } from "@/lib/pages";

// The menu's code loads the first time it opens, as tickerz.com's does: no page carries the dialog until then.
const PhoneMenu = dynamic(() => import("./PhoneMenu"), { ssr: false });

/** The mark: the fn tile (the favicon's), then the name in mono, then the version from 600px. */
export function Mark({ version }: { version: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <span aria-hidden="true" className="hidden size-6 shrink-0 @min-[16rem]:grid place-items-center rounded-tag bg-brand font-mono text-label font-bold tracking-tight text-on-brand">
        fn
      </span>
      <span className="truncate font-mono text-lede font-bold tracking-tight">typeshi</span>
      <span className="hidden font-mono text-label text-ink-3 sm:inline">v{version}</span>
    </span>
  );
}

const ICON_BUTTON =
  "grid size-(--size-target) shrink-0 cursor-pointer place-items-center rounded-control border-0 bg-transparent p-0 text-ink-2 no-underline transition-colors hover:bg-hover hover:text-ink aria-pressed:text-ink";

/**
 * The bar, as tickerz.com's (LiveNav): 56px, 64px from 600px, the ground with a hairline under it. The mark, the pages as
 * plain words with a 2px line under the one you are on, then GitHub and the theme. Below 1100px the words go
 * into the full-screen menu (PhoneMenu). The name is the one thing that gives way when large text runs out of room.
 */
export default function SiteHeader({ version }: { version: string }) {
  const path = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const here = (href: string) => path === href || (href === "/tour" && path.startsWith("/tour/"));
  // A link inside the menu navigates; the menu closes with it.
  useEffect(() => setOpen(false), [path]);

  return (
    <header className="@container sticky top-0 z-40 border-b border-line bg-page">
      <div className="frame flex h-14 items-center justify-between gap-1 sm:h-16 @min-[16rem]:gap-3 @min-[68.75rem]:grid @min-[68.75rem]:grid-cols-[1fr_auto_1fr]">
        <Link href="/" className="-m-2 flex min-h-11 min-w-0 shrink items-center justify-self-start p-2 text-ink no-underline">
          <Mark version={version} />
        </Link>
        <nav aria-label="primary" className="hidden h-full items-stretch gap-[clamp(1.25rem,calc(4cqi_-_1.5rem),2rem)] @min-[68.75rem]:flex">
          {PAGES.map((p) => (
            <Link
              key={p.href}
              href={p.href}
              aria-current={here(p.href) ? "page" : undefined}
              className="relative flex items-center whitespace-nowrap text-small font-medium text-ink-2 no-underline transition-colors hover:text-ink aria-[current=page]:text-ink aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-0 aria-[current=page]:after:bottom-0 aria-[current=page]:after:h-0.5 aria-[current=page]:after:bg-brand aria-[current=page]:after:content-['']"
            >
              {p.label}
            </Link>
          ))}
        </nav>
        <div className="-mr-3 flex shrink-0 items-center justify-self-end gap-1">
          <a href="https://github.com/tickerzhq/typeshi" aria-label="typeshi on GitHub" className={`${ICON_BUTTON} hidden sm:inline-flex sm:w-auto sm:gap-2 sm:px-3`}>
            <Glyph name="github" size="md" />
            <span className="hidden text-small font-medium @min-[68.75rem]:inline">GitHub</span>
          </a>
          <span aria-hidden="true" className="hidden h-5 w-px bg-line-strong @min-[68.75rem]:block" />
          <ThemeToggle className={ICON_BUTTON} />
          <button
            ref={button}
            type="button"
            className={`${ICON_BUTTON} @min-[68.75rem]:hidden`}
            aria-label="Open the menu"
            aria-haspopup="dialog"
            aria-expanded={open}
            onPointerDown={() => setLoaded(true)}
            onClick={() => {
              setLoaded(true);
              setOpen(true);
            }}
          >
            <Glyph name="menu" size="md" />
          </button>
        </div>
      </div>
      {loaded ? <PhoneMenu open={open} onOpenChange={setOpen} here={here} version={version} button={button} /> : null}
    </header>
  );
}
