"use client";

import Link from "next/link";
import { useDeferredValue, useId, useState } from "react";
import Inline from "./Inline";
import s from "./Keywords.module.css";

const FEW = 6;

export default function Keywords({ rows }: { rows: { shi: string; rust: string; lesson?: string | null }[] }) {
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const query = useDeferredValue(q.trim().toLowerCase());
  const id = useId();
  const shown = query ? rows.filter((r) => (r.shi + " " + r.rust).toLowerCase().includes(query)) : rows;
  return (
    <div>
      <label htmlFor={id} className="visually-hidden">
        find a keyword
      </label>
      <input
        id={id}
        className={s.input}
        type="search"
        placeholder="rug, bull, mint"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        autoComplete="off"
        spellCheck={false}
      />
      <p className={s.count} aria-live="polite">
        {shown.length} of {rows.length}
      </p>
        <table className={s.table}>
          <caption className="visually-hidden">tock keywords and the Rust or Anchor they become</caption>
          <thead className="visually-hidden"><tr><th scope="col">tock</th><th scope="col">Rust or Anchor</th></tr></thead>
          <tbody>
            {(all || query ? shown : shown.slice(0, FEW)).map((r) => (
              <tr key={r.shi}>
                <td>
                  <Inline text={r.shi} />
                  {r.lesson && (
                    <Link href={`/tour/${r.lesson}`} className={s.lesson}>
                      lesson
                    </Link>
                  )}
                </td>
                <td>
                  <Inline text={r.rust} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className={s.none}>nothing matches. skill issue.</p>}
      {all || query ? null : <button type="button" className={s.more} onClick={() => setAll(true)}>All {rows.length}</button>}
    </div>
  );
}
