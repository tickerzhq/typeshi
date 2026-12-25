"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { doneSet } from "./TourLesson";
import { go } from "./Plate";
import { tile } from "@/lib/tile";
import { wbr } from "@/lib/wbr";

type Item = { n: number; slug: string; title: string };

/** A tablet a lesson, cut from one picture of all 21 (brand/objects, tiles). A finished one turns to copper. */
export default function TourIndex({ lessons }: { lessons: Item[] }) {
  const [done, setDone] = useState<Set<string>>(new Set());
  useEffect(() => setDone(doneSet()), []);
  const firstOpen = lessons.find((l) => !done.has(l.slug)) ?? lessons[0];
  return (
    <div className="frame">
      <div className="mb-8 flex flex-wrap items-center gap-x-6 gap-y-2">
        <Link href={`/tour/${firstOpen.slug}`} className={go}>{done.size === 0 ? "Start" : done.size === lessons.length ? "Start over" : "Keep going"}</Link>
        <span className="text-body text-ink-2" aria-live="polite">{done.size} of {lessons.length} done</span>
      </div>
      <ol className="tiles">
        {lessons.map((l) => (
          <li key={l.slug}>
            <Link href={`/tour/${l.slug}`} data-done={done.has(l.slug) || undefined}>
              <i aria-hidden="true" style={{ backgroundPosition: tile(l.n) }} />
              <span>{done.has(l.slug) ? <span className="visually-hidden">Completed </span> : null}{wbr(l.title)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
