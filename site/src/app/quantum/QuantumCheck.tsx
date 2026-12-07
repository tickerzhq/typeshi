"use client";

import { useId, useRef, useState } from "react";
import { classify, facts, lookup, PROVIDERS, verdict } from "@/lib/quantum.mjs";
import s from "./quantum.module.css";

type Verdict = ReturnType<typeof verdict>;
type State =
  | { at: "idle" }
  | { at: "asking"; provider: string }
  | { at: "done"; label: string; v: Verdict }
  | { at: "error"; message: string };

const TIER_LABEL: Record<Verdict["tier"], string> = {
  exposed: "key on chain",
  hidden: "key behind a hash",
  unused: "unused",
  "no-key": "no key of its own",
};

/**
 * The checker. The address lives in this component's state only: never in the URL, storage, a cookie or a log, and the
 * one request it makes goes from the visitor's browser straight to the named public explorer.
 */
export default function QuantumCheck() {
  const [state, setState] = useState<State>({ at: "idle" });
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const seq = useRef(0);

  async function check(e: React.FormEvent) {
    e.preventDefault();
    const n = ++seq.current;
    const c = await classify(input.current?.value ?? "");
    if ("error" in c) {
      setState({ at: "error", message: c.error });
      return;
    }
    const provider = PROVIDERS[c.chain as "btc" | "eth"].name;
    setState({ at: "asking", provider });
    try {
      const l = await lookup(c);
      const res = await fetch(l.url, { ...l.init, cache: "no-store" } as RequestInit);
      if (!res.ok) throw new Error(res.status === 429 ? "busy" : "status");
      const v = verdict(c, facts(c, await res.json()));
      if (n === seq.current) setState({ at: "done", label: c.label, v });
    } catch (err) {
      if (n !== seq.current) return;
      setState({
        at: "error",
        message:
          (err as Error).message === "busy"
            ? `${provider} is busy. Try again in a minute.`
            : `${provider} didn't answer in a way we can read. Nothing was guessed. Try again.`,
      });
    }
  }

  return (
    <div className={s.check}>
      <form onSubmit={check} className={s.form} autoComplete="off">
        <label htmlFor={id} className={s.label}>
          A Bitcoin or Ethereum address
        </label>
        <div className={s.row}>
          <input
            id={id}
            ref={input}
            name="address"
            className={s.input}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            inputMode="text"
            placeholder="bc1q… or 0x…"
            aria-describedby={`${id}-privacy`}
          />
          <button type="submit" className="button" disabled={state.at === "asking"}>
            Check
          </button>
        </div>
        <p id={`${id}-privacy`} className={s.privacy}>
          Your browser asks {PROVIDERS.btc.name} (Bitcoin) or {PROVIDERS.eth.name} (Ethereum) directly. This site has no
          server: the address is never sent to us, stored or put in a link.
        </p>
      </form>

      <div aria-live="polite" className={s.result}>
        {state.at === "asking" ? <p className={s.wait}>Asking {state.provider}…</p> : null}
        {state.at === "error" ? <p className={s.error}>{state.message}</p> : null}
        {state.at === "done" ? (
          <article className={s.verdict} data-tier={state.v.tier}>
            <p className={s.kind}>
              {state.label} · <b>{TIER_LABEL[state.v.tier]}</b>
            </p>
            <h2 className={s.headline}>{state.v.headline}</h2>
            <p>{state.v.why}</p>
            <h3 className={s.h3}>What people in this spot do</h3>
            <ol className={s.steps}>
              {state.v.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p className={s.note}>Display only. This is not financial advice, and no one can say when, or if, a key breaks.</p>
          </article>
        ) : null}
      </div>
    </div>
  );
}
