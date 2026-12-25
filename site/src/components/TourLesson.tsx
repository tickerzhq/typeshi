"use client";

import Glyph from "@/components/ui/Glyph";
import { track } from "@vercel/analytics";
import type { EditorView } from "@codemirror/view";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { passes } from "@/lib/check.mjs";
import { compiler } from "@/lib/compiler";
import { type Dialect, type Memo, rewrite, storedDialect, storeDialect } from "@/lib/dialect";
import { SLIDE_KEY } from "@/lib/head";
import type { CompileResult, EditorWords } from "@/lib/types";
import type { Lesson } from "@/lib/types-tour";
import { tile } from "@/lib/tile";
import { wbr } from "@/lib/wbr";
import BootCode from "./BootCode";
import DialectSwitch from "./DialectSwitch";
import Prose from "./Prose";
import { useTabs } from "./Tabs";
import s from "./TourLesson.module.css";

type Editor = typeof import("./editor");
const VIEWS = ["term", "rs"] as const;
// Back and next are plain links, so moving between lessons is a cross-document navigation and the
// browser's own view transition slides the lesson text the way you went (see slideScript).
const slide = (dir: "nav-forward" | "nav-back") => () => {
  try {
    sessionStorage.setItem(SLIDE_KEY, dir);
  } catch {}
};

const DONE_KEY = "tock:tour:done";
const codeKey = (slug: string) => `tock:tour:code:${slug}`;

const store = {
  get(k: string) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string | null) {
    try {
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch {}
  },
};

export function doneSet(): Set<string> {
  try {
    return new Set(JSON.parse(store.get(DONE_KEY) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

export default function TourLesson({
  lesson,
  prev,
  next,
  total,
  words,
}: {
  lesson: Lesson;
  prev: Pick<Lesson, "slug" | "title"> | null;
  next: Pick<Lesson, "slug" | "title"> | null;
  total: number;
  words: EditorWords;
}) {
  const srcEl = useRef<HTMLDivElement>(null);
  const outEl = useRef<HTMLDivElement>(null);
  const srcView = useRef<EditorView | null>(null);
  const outView = useRef<EditorView | null>(null);
  /** CodeMirror, loaded after the page is interactive so the lesson text paints first. */
  const cm = useRef<Editor | null>(null);
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Slang or plain words in the editor, the slang a plain rewrite came from, and the start in plain words. */
  const dialectRef = useRef<Dialect>("slang");
  const memo = useRef<Memo>(null);
  const plainStart = useRef<string | null>(null);

  const [result, setResult] = useState<CompileResult | null>(null);
  const [passed, setPassed] = useState(false);
  const [view, setView] = useState<(typeof VIEWS)[number]>("term");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [dialect, setDialect] = useState<Dialect>("slang");
  const [notice, setNotice] = useState("");
  const tabs = useTabs(VIEWS, view, setView);

  const run = useCallback(
    async (src: string) => {
      const my = ++seq.current;
      let r: CompileResult;
      try {
        r = await compiler().compile(src, false);
      } catch (e) {
        if (my === seq.current) setError(`the compiler didn't load: ${String(e)}`);
        return;
      }
      if (my !== seq.current) return;
      setResult(r);
      const ed = cm.current;
      if (ed && srcView.current) ed.showDiagnostics(srcView.current, r.diags);
      if (ed && outView.current) {
        ed.replaceDoc(
          outView.current,
          r.ok ? r.rust : "// nothing here yet: lib.shi doesn't compile.\n// the terminal says why.\n",
        );
      }
      const ok = passes(r, lesson.check);
      setPassed(ok);
      if (ok) {
        const done = doneSet();
        if (!done.has(lesson.slug)) {
          done.add(lesson.slug);
          store.set(DONE_KEY, JSON.stringify([...done]));
          track("lesson_passed", { lesson: lesson.slug, n: lesson.n });
          if (done.size === total) track("tour_finished");
        }
      }
    },
    [lesson, total],
  );

  useEffect(() => {
    let cancelled = false;
    const saved = store.get(codeKey(lesson.slug));
    const doc = saved ?? lesson.start;
    // Start the compiler while CodeMirror downloads; neither waits for the other.
    void run(doc);
    (async () => {
      const ed = await import("./editor");
      if (cancelled || !srcEl.current || !outEl.current) return;
      // A reader who picked plain words reads every lesson in them.
      let shown = doc;
      plainStart.current = null;
      if (storedDialect() === "plain") {
        const [r, start] = await Promise.all([rewrite(doc, "plain", null, words), rewrite(lesson.start, "plain", null, words)]);
        if (cancelled || !srcEl.current || !outEl.current) return;
        if (start.ok) plainStart.current = start.doc;
        if (r.ok) {
          shown = r.doc;
          memo.current = r.memo;
          dialectRef.current = "plain";
          setDialect("plain");
        }
      }
      cm.current = ed;
      srcView.current = ed.sourceEditor({
        parent: srcEl.current,
        doc: shown,
        words,
        onChange: (d) => {
          store.set(codeKey(lesson.slug), d === lesson.start || d === plainStart.current ? null : d);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => void run(d), 110);
        },
        onBuild: () => void run(srcView.current?.state.doc.toString() ?? ""),
      });
      outView.current = ed.outputEditor(outEl.current);
      setReady(true);
      void run(shown); // again, now there is an editor to put the diagnostics on
    })();
    return () => {
      cancelled = true;
      setReady(false);
      if (timer.current) clearTimeout(timer.current);
      srcView.current?.destroy();
      outView.current?.destroy();
      srcView.current = outView.current = null;
    };
  }, [lesson, words, run]);

  const load = async (code: string) => {
    let doc = code;
    memo.current = null;
    if (dialectRef.current === "plain") {
      const r = await rewrite(code, "plain", null, words);
      if (r.ok) {
        doc = r.doc;
        memo.current = r.memo;
      }
    }
    if (!srcView.current || !cm.current) return;
    cm.current.replaceDoc(srcView.current, doc);
    srcView.current.focus();
  };

  /** Rewrites the lesson's program in the other dialect. Same program, same Rust, same goal. */
  const switchDialect = async (next: Dialect) => {
    const cur = srcView.current?.state.doc.toString();
    if (cur === undefined) return;
    const [r, start] = await Promise.all([
      rewrite(cur, next, memo.current, words),
      next === "plain" ? rewrite(lesson.start, "plain", null, words) : null,
    ]);
    if (!r.ok) {
      setNotice("plain words need a program that parses. fix the .shi first.");
      return;
    }
    setNotice("");
    plainStart.current = start?.ok ? start.doc : null;
    memo.current = r.memo;
    dialectRef.current = next;
    setDialect(next);
    storeDialect(next);
    track("dialect", { dialect: next });
    if (srcView.current && cm.current) cm.current.replaceDoc(srcView.current, r.doc);
  };

  const errors = result?.diags.filter((d) => d.severity === "error").length ?? 0;
  const goal =
    lesson.check.kind === "error"
      ? "goal: get the compiler to refuse."
      : lesson.check.kind === "warning"
        ? "goal: it compiles, and the compiler warns you."
        : lesson.check.rust.length
        ? "goal: it compiles, and lib.rs shows the change."
        : "goal: it compiles.";

  return (
    <div className={s.layout}>
      <article className={s.text} aria-labelledby="lesson-title">
        <i aria-hidden="true" className="tile" style={{ backgroundPosition: tile(lesson.n) }} />
        <p className={s.count}>
          <Link href="/tour">tour</Link> · {lesson.chapter} · lesson {lesson.n} of {total}
        </p>
        <h1 id="lesson-title" className={s.title}>
          {wbr(lesson.title)}
        </h1>
        <Prose text={lesson.body} className={s.prose} />

        <div className={s.goal} data-passed={passed} role="status" aria-live="polite">
          {result == null ? (
            <span>loading the compiler…</span>
          ) : passed ? (
            <span>
              <b>done. wagmi.</b> {next ? "on to the next one." : "that's the whole tour."}
            </span>
          ) : (
            <span>{goal}</span>
          )}
        </div>

        <div className={s.actions}>
          <button type="button" className={s.btn} onClick={() => void load(lesson.start)}>
            reset
          </button>
          <button
            type="button"
            className={s.btn}
            onClick={() => {
              track("solution_shown", { lesson: lesson.slug });
              void load(lesson.solution);
            }}
          >
            show solution
          </button>
        </div>

        <nav className={s.pager} aria-label="lessons">
          {prev ? (
            <a href={`/tour/${prev.slug}`} className={s.prev} onClick={slide("nav-back")}>
              <span><Glyph name="back" /> back</span>
              {wbr(prev.title)}
            </a>
          ) : (
            <span />
          )}
          {next ? (
            <a href={`/tour/${next.slug}`} className={`${s.next} ${passed ? s.ready : ""}`} onClick={slide("nav-forward")}>
              <span>next <Glyph name="next" /></span>
              {wbr(next.title)}
            </a>
          ) : (
            <Link href="/play" className={`${s.next} ${passed ? s.ready : ""}`}>
              <span>done <Glyph name="next" /></span>
              open the playground
            </Link>
          )}
        </nav>
      </article>

      <section className={s.work} aria-label="editor">
        <div className={s.head}>
          <span>lib.shi</span>
          <span className={s.headEnd}>
            <span className={s.muted}>⌘↵ to check</span>
            <DialectSwitch value={dialect} onChange={(d) => void switchDialect(d)} disabled={!ready} />
          </span>
        </div>
        <div className={s.code}>
          <div ref={srcEl} className={s.editor} />
          {!ready && <BootCode code={lesson.start} className={s.boot} />}
        </div>
        <div className={s.tabs} {...tabs.list} aria-label="output">
          <button {...tabs.tab("term")}>terminal{errors ? ` · ${errors} error${errors > 1 ? "s" : ""}` : ""}</button>
          <button {...tabs.tab("rs")}>lib.rs</button>
        </div>
        <div className={s.out}>
          <div className={s.term} hidden={view !== "term"} {...tabs.panel("term")}>
            <div role="log" aria-label="compiler output">
            {error ? (
              <pre className={s.err}>{error}</pre>
            ) : result == null ? (
              <pre className={s.dim}>loading the compiler…</pre>
            ) : (
              <>
                {notice && <pre className={s.warn}>{notice}</pre>}
                <pre className={s.dim}>$ tock check</pre>
                {result.diags.map((d, i) => (
                  <pre key={i} className={d.severity === "error" ? s.err : s.warn}>
                    {d.rendered.trimEnd()}
                  </pre>
                ))}
                <pre className={result.ok ? s.good : s.bad}>{result.ok ? "wagmi" : "ngmi"}</pre>
              </>
            )}
            </div>
          </div>
          <div ref={outEl} className={s.rs} hidden={view !== "rs"} {...tabs.panel("rs")} />
        </div>
      </section>
    </div>
  );
}
