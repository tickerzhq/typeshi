"use client";

import type { EditorView } from "@codemirror/view";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { compiler } from "@/lib/compiler";
import { type Dialect, type Memo, rewrite, storedDialect, storeDialect } from "@/lib/dialect";
import { track } from "@vercel/analytics";
import { codeFromHash, decode, encode } from "@/lib/share";
import type { CompileResult, EditorWords, Example } from "@/lib/types";
import BootCode from "./BootCode";
import CopyButton from "./CopyButton";
import DialectSwitch from "./DialectSwitch";
import s from "./Playground.module.css";
import { useTabs } from "./Tabs";

type Editor = typeof import("./editor");

const DRAFT_KEY = "typeshi:draft";
const FILES = ["shi", "rs"] as const;

type Line = { kind: "cmd" | "out" | "err" | "warn" | "good" | "bad" | "dim"; text: string };

const store = {
  get(k: string) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
};

export default function Playground({
  examples,
  words,
  initialId = "gm_counter",
  initialSource,
  full = false,
}: {
  examples: Example[];
  words: EditorWords;
  initialId?: string;
  /** A program to open with (a shared link, /p/...). Wins over drafts and examples. */
  initialSource?: string;
  full?: boolean;
}) {
  const srcEl = useRef<HTMLDivElement>(null);
  const outEl = useRef<HTMLDivElement>(null);
  const srcView = useRef<EditorView | null>(null);
  const outView = useRef<EditorView | null>(null);
  /** CodeMirror, loaded after the page is interactive so it never delays the first paint. */
  const cm = useRef<Editor | null>(null);
  const source = useRef("");
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const streak = useRef(0);
  const strip = useRef(false);
  /** True until the current program has compiled once; its output pane shouldn't show another program's Rust. */
  const fresh = useRef(true);
  /** Slang or plain words in the editor, and the slang a plain rewrite came from. */
  const dialectRef = useRef<Dialect>("slang");
  const memo = useRef<Memo>(null);

  const initial = examples.find((e) => e.id === initialId) ?? examples[0];
  const opening = initialSource ?? initial.source;
  const [exampleId, setExampleId] = useState(initialSource === undefined ? initialId : "");
  const [ready, setReady] = useState(false);
  const [result, setResult] = useState<CompileResult | null>(null);
  const [lines, setLines] = useState<Line[]>([{ kind: "dim", text: "loading the compiler…" }]);
  const [gigamaxx, setGigamaxx] = useState(false);
  const [toast, setToast] = useState("");
  const [tab, setTab] = useState<(typeof FILES)[number]>("shi");
  const [dialect, setDialect] = useState<Dialect>("slang");
  const tabs = useTabs(FILES, tab, setTab);
  const selectId = useId();

  const say = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2400);
  }, []);

  const check = useCallback(async (src: string, mode: "check" | "build") => {
    const my = ++seq.current;
    let r: CompileResult;
    try {
      r = await compiler().compile(src, strip.current);
    } catch (e) {
      if (my === seq.current) setLines([{ kind: "err", text: `the compiler didn't load: ${String(e)}` }]);
      return;
    }
    if (my !== seq.current) return; // a newer edit already won

    setResult(r);
    const ed = cm.current;
    if (ed && srcView.current) ed.showDiagnostics(srcView.current, r.diags);
    if (ed && outView.current) {
      if (r.ok) {
        ed.replaceDoc(outView.current, r.rust);
        fresh.current = false;
      } else if (fresh.current) {
        ed.replaceDoc(
          outView.current,
          "// nothing here yet: lib.shi doesn't compile.\n// the terminal below says why. fix it in the .shi.\n",
        );
      }
    }

    const out: Line[] = [];
    const errors = r.diags.filter((d) => d.severity === "error").length;
    const warnings = r.diags.length - errors;
    if (mode === "build") {
      track("build", { ok: r.ok });
      out.push({ kind: "cmd", text: `$ typeshi build${strip.current ? " --gigamaxx" : ""}` });
    } else {
      out.push({ kind: "cmd", text: "$ typeshi check" });
    }
    for (const d of r.diags) out.push({ kind: d.severity === "error" ? "err" : "warn", text: d.rendered.trimEnd() });

    if (r.ok) {
      if (mode === "build") {
        streak.current = 0;
        out.push({
          kind: "dim",
          text: `generated lib.rs: ${r.rust.split("\n").length} lines${r.program ? `, program ${r.program}` : ""}`,
        });
      } else if (warnings) {
        out.push({ kind: "dim", text: `${warnings} warning${warnings > 1 ? "s" : ""}. compiles anyway.` });
      }
      out.push({ kind: "good", text: "wagmi" });
    } else {
      if (mode === "build") {
        streak.current += 1;
        out.push({ kind: "bad", text: await compiler().escalation(streak.current) });
      } else {
        out.push({ kind: "dim", text: `${errors} error${errors > 1 ? "s" : ""}. fix it in the .shi.` });
      }
      out.push({ kind: "bad", text: "ngmi" });
    }
    if (my === seq.current) setLines(out);
  }, []);

  const build = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    void check(source.current, "build");
  }, [check]);

  // Mount both editors once, after CodeMirror loads.
  useEffect(() => {
    let cancelled = false;
    // Start the worker while CodeMirror and the selected source load.
    compiler();
    (async () => {
      // A shared program (/p/...) wins over an old #code= link, a local draft and the example.
      const code = initialSource === undefined ? codeFromHash(location.hash) : null;
      const [ed, shared] = await Promise.all([import("./editor"), code ? decode(code) : null]);
      if (cancelled || !srcEl.current || !outEl.current) return;
      const draft = initialSource === undefined && full ? store.get(DRAFT_KEY) : null;
      const start = initialSource ?? shared ?? draft ?? initial.source;
      if (start !== initial.source) setExampleId("");
      // A reader who picked plain words gets every program in them, this one included.
      let doc = start;
      if (storedDialect() === "plain") {
        const r = await rewrite(start, "plain", null, words);
        if (cancelled || !srcEl.current || !outEl.current) return;
        if (r.ok) {
          doc = r.doc;
          memo.current = r.memo;
          dialectRef.current = "plain";
          setDialect("plain");
        }
      }
      source.current = doc;
      cm.current = ed;
      srcView.current = ed.sourceEditor({
        parent: srcEl.current,
        doc,
        words,
        onChange: (doc) => {
          source.current = doc;
          seq.current += 1;
          setResult(null);
          if (full) store.set(DRAFT_KEY, doc);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => void check(doc, "check"), 110);
        },
        onBuild: build,
      });
      outView.current = ed.outputEditor(outEl.current);
      setReady(true);
      void check(doc, "check");
    })();

    return () => {
      cancelled = true;
      seq.current += 1;
      if (timer.current) clearTimeout(timer.current);
      srcView.current?.destroy();
      outView.current?.destroy();
      srcView.current = outView.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = async (id: string) => {
    const ex = examples.find((e) => e.id === id);
    if (!ex || !srcView.current || !cm.current) return;
    setExampleId(id);
    track("example", { id });
    let doc = ex.source;
    memo.current = null;
    if (dialectRef.current === "plain") {
      const r = await rewrite(ex.source, "plain", null, words);
      if (r.ok) {
        doc = r.doc;
        memo.current = r.memo;
      }
    }
    if (!srcView.current || !cm.current) return;
    fresh.current = true;
    source.current = doc;
    cm.current.replaceDoc(srcView.current, doc);
    srcView.current.scrollDOM.scrollTop = 0;
    if (outView.current) outView.current.scrollDOM.scrollTop = 0;
  };

  const share = async () => {
    const code = await encode(source.current);
    // A real path, not a #hash, so the server can put the program in the link preview.
    const url = `${location.origin}/p/${code}`;
    track("share");
    try {
      await navigator.clipboard.writeText(url);
      say("link copied. ser, share responsibly.");
    } catch {
      prompt("copy this link", url);
    }
  };

  /** Rewrites the program in the editor in the other dialect. Same program, same Rust. */
  const switchDialect = async (next: Dialect) => {
    const r = await rewrite(source.current, next, memo.current, words);
    if (!r.ok) {
      say("plain words need a program that parses. fix the .shi first.");
      return;
    }
    memo.current = r.memo;
    dialectRef.current = next;
    setDialect(next);
    storeDialect(next);
    track("dialect", { dialect: next });
    if (srcView.current && cm.current) cm.current.replaceDoc(srcView.current, r.doc);
  };

  const toggleGigamaxx = () => {
    strip.current = !strip.current;
    setGigamaxx(strip.current);
    setResult(null);
    void check(source.current, "check");
  };

  const errors = result?.diags.filter((d) => d.severity === "error").length ?? 0;
  const busy = !ready || result == null;

  return (
    <div className={`${s.cq} ${full ? s.full : ""}`}>
      <section className={s.pg} aria-label="typeshi playground" aria-busy={busy}>
        <div className={s.bar}>
          <div className={s.left}>
            <label htmlFor={selectId} className="visually-hidden">
              example program
            </label>
            <select
              id={selectId}
              className={s.select}
              value={exampleId}
              onChange={(e) => void load(e.target.value)}
              disabled={!ready}
            >
              {exampleId === "" && <option value="">your program</option>}
              {examples.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                  {e.ok ? "" : " (doesn't compile)"}
                </option>
              ))}
            </select>
            <DialectSwitch value={dialect} onChange={(d) => void switchDialect(d)} disabled={!ready} className={s.dialect} />
            {full && <Link className={s.btn} href="/play/lean">Lean replay</Link>}
          </div>
          <div className={s.right}>
            <button
              type="button"
              className={s.flag}
              aria-pressed={gigamaxx}
              onClick={toggleGigamaxx}
              title="strip every log, like typeshi build --gigamaxx"
            >
              --gigamaxx
            </button>
            <button type="button" className={s.btn} onClick={share} disabled={!ready}>
              share
            </button>
            {!full && (
              <Link className={s.btn} href="/play">
                full screen
              </Link>
            )}
            <button type="button" className={`${s.btn} ${s.primary}`} onClick={build} disabled={busy}>
              build <kbd className={s.kbd}>⌘↵</kbd>
            </button>
          </div>
        </div>

        <div className={s.tabs} {...tabs.list} aria-label="file">
          <button {...tabs.tab("shi")}>lib.shi</button>
          <button {...tabs.tab("rs")}>lib.rs</button>
        </div>

        <div className={s.panes}>
          <div className={s.pane} data-show={tab === "shi"} {...tabs.panel("shi")}>
            <div className={s.head}>
              <span>lib.shi</span>
            </div>
            <div ref={srcEl} className={s.editor} />
            {!ready && <BootCode code={opening} className={s.boot} />}
          </div>
          <div className={s.pane} data-show={tab === "rs"} {...tabs.panel("rs")}>
            <div className={`${s.head} ${s.outputHead}`}>
              <span>lib.rs</span>
              <div className={s.outputActions}>
                <span className={s.muted}>
                  {result == null
                    ? "checking…"
                    : result.ok
                      ? `${result.rust.split("\n").length} lines · ${result.ms.toFixed(1)} ms`
                      : fresh.current
                        ? "doesn't compile"
                        : "last good build"}
                </span>
                {result?.ok && <CopyButton text={result.rust} className={s.btn} label="generated Rust" />}
              </div>
            </div>
            <div ref={outEl} className={`${s.editor} ${result && !result.ok ? s.stale : ""}`} />
          </div>
        </div>

        <div className={s.term} role="log" aria-live="polite" aria-label="compiler output">
          {lines.map((l, i) => (
            <pre key={i} className={s[l.kind]}>
              {l.text}
            </pre>
          ))}
        </div>

        <p className={s.status}>
          <span>
            {result ? (errors ? `${errors} error${errors > 1 ? "s" : ""}` : "compiles") : "loading"}
          </span>
          <span aria-live="polite" className={s.toast}>
            {toast}
          </span>
        </p>
      </section>
    </div>
  );
}
