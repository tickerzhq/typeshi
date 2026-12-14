"use client";

import { type KeyboardEvent, useRef } from "react";
import { DIALECTS, type Dialect } from "@/lib/dialect";
import s from "./DialectSwitch.module.css";

const TITLE: Record<Dialect, string> = {
  slang: "typeshi's own words: stealth_launch, lock_in fn, send_it!",
  plain: "the same program in plain words: program, instruction fn, transfer!",
};

/**
 * Slang or plain words for the program in the editor: a segmented control, after the WAI-ARIA radio
 * group pattern. One option in the tab order, arrow keys and Home and End move and choose, and the
 * choice is `aria-checked`. Both dialects compile to the same Rust.
 */
export default function DialectSwitch({
  value,
  onChange,
  disabled = false,
  className = "",
}: {
  value: Dialect;
  onChange: (d: Dialect) => void;
  disabled?: boolean;
  className?: string;
}) {
  const refs = useRef(new Map<Dialect, HTMLButtonElement | null>());
  const onKeyDown = (e: KeyboardEvent) => {
    const i = DIALECTS.indexOf(value);
    const n = DIALECTS.length;
    const to = {
      ArrowRight: DIALECTS[(i + 1) % n],
      ArrowDown: DIALECTS[(i + 1) % n],
      ArrowLeft: DIALECTS[(i - 1 + n) % n],
      ArrowUp: DIALECTS[(i - 1 + n) % n],
      Home: DIALECTS[0],
      End: DIALECTS[n - 1],
    }[e.key];
    if (!to) return;
    e.preventDefault();
    refs.current.get(to)?.focus();
    if (to !== value) onChange(to);
  };
  return (
    <div role="radiogroup" aria-label="dialect" aria-disabled={disabled || undefined} className={`${s.switch} ${className}`} onKeyDown={onKeyDown}>
      {DIALECTS.map((d) => (
        <button
          key={d}
          ref={(el) => {
            refs.current.set(d, el);
          }}
          type="button"
          role="radio"
          aria-checked={d === value}
          tabIndex={d === value ? 0 : -1}
          disabled={disabled}
          title={TITLE[d]}
          className={s.option}
          onClick={() => d !== value && onChange(d)}
        >
          {d}
        </button>
      ))}
    </div>
  );
}
