"use client";

import Link from "next/link";
import type { RefObject } from "react";
import Glyph from "@/components/ui/Glyph";
import Sheet, { SheetClose } from "@/components/ui/Sheet";
import { THINGS } from "@/lib/objects";
import { Mark } from "./SiteHeader";

/** The menu at every size: the whole collection, one object a page. The X sits where the button was. */
export default function PhoneMenu({ open, onOpenChange, here, button }: {
  open: boolean; onOpenChange: (open: boolean) => void; here: (href: string) => boolean; button: RefObject<HTMLElement | null>;
}) {
  const close = () => onOpenChange(false);
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Menu" finalFocus={button}>
      <div className="shrink-0">
        <div className="frame flex h-(--size-header) items-center justify-between">
          <Link href="/" onClick={close} className="-m-2 flex min-h-11 min-w-0 items-center p-2 text-ink no-underline"><Mark /></Link>
          <SheetClose className="-mr-3 grid size-(--size-target) shrink-0 cursor-pointer place-items-center rounded-control border-0 bg-transparent text-ink" aria-label="Close the menu">
            <Glyph name="close" size="md" />
          </SheetClose>
        </div>
      </div>
      <nav aria-label="pages" className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <ul className="menu-grid">
          {THINGS.map((t) => (
            <li key={t.href}>
              <Link href={t.href} onClick={close} aria-current={here(t.href) ? "page" : undefined}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/objects/${t.object}-400.avif`} alt="" width={400} height={400} decoding="async" />
                <span>{t.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </Sheet>
  );
}
