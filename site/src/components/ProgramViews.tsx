"use client";

import { ArrowLeftRight, CheckCircle2, CircleAlert, RotateCcw } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { BASE, CORPUS, parse, parseMachine, render, renderMachine, same } from "@/generated/tree.mjs";
import CopyButton from "./CopyButton";
import { useTabs } from "./Tabs";

const VIEWS = ["english", "code", "machine"] as const;
type View = (typeof VIEWS)[number];
type Program = (typeof CORPUS)[number];
const VAULT = CORPUS.find((p) => p.name === "vault")!;
const LABEL = { english: "English", code: "Code", machine: "JSON" };
const HINT = {
  english: "Keep the sentence patterns. Try renaming amount to fee.",
  code: "Keep the keywords and spacing. Try renaming balance to total.",
  machine: "Keep the keys. The operations are add, sub and set.",
};

function display(program: Program, view: View): string {
  if (view !== "machine") return render(program, BASE[view]).trimEnd();
  // The machine renderer emits a single line. Break at arrays to keep the whole example in view.
  return renderMachine(program, BASE.machine).replace(/,"(frames|fns|steps)":/g, ',\n  "$1":');
}

function decode(text: string, view: View): Program {
  return view === "machine" ? parseMachine(text, BASE.machine) : parse(text, BASE[view]);
}

function readProgram(text: string, view: View) {
  try {
    const program = decode(text, view);
    // The benchmark takes known inputs. Reject extra JSON fields or a repeated program header
    // that its parsers would silently drop when a visitor switches views.
    if (view === "machine") {
      if (!same(JSON.parse(text), program)) return "Keep the JSON keys in the order shown.";
    } else {
      const lines = (s: string) => s.split("\n").map((line) => line.trim()).filter(Boolean);
      if (!same(lines(text), lines(display(program, view)))) return "Keep one program and put records before functions.";
    }
    if (!program.fns[0]?.steps.length) return "Include a function with at least one step.";
    for (const target of VIEWS) {
      if (!same(decode(display(program, target), target), program)) return "This edit loses information in another view.";
    }
    return program;
  } catch {
    return view === "machine" ? "Check the JSON structure, names and operations." : "Check the line format, spaces and punctuation.";
  }
}

const TOOL = "inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-transparent p-2 text-small text-ink-2 hover:bg-hover hover:text-ink";
const INITIAL = { program: VAULT, draft: null as string | null, error: "" };

// Identify the parsed tree, independent of the spelling or whitespace of the current view.
// This fingerprint records structure. It makes no claim about what a program does.
function TreeId({ program }: { program: Program }) {
  const [hash, setHash] = useState("");
  useEffect(() => {
    let current = true;
    setHash("");
    const bytes = new TextEncoder().encode(renderMachine(program, BASE.machine));
    void globalThis.crypto?.subtle?.digest("SHA-256", bytes).then((buffer) => {
      if (current) setHash(Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join(""));
    }).catch(() => {});
    return () => { current = false; };
  }, [program]);
  return hash ? <span className="ml-auto font-mono text-label text-ink-3" title={`SHA-256 of the program tree · ${hash}`}>
    Program <code data-tree-id={hash}>{hash.slice(0, 10)}</code>
  </span> : null;
}

export default function ProgramViews() {
  const id = useId();
  const [view, setView] = useState<View>("english");
  const [{ program, draft, error }, setEditor] = useState(INITIAL);
  const tabs = useTabs(VIEWS, view, (next) => {
    if (error || next === view) return;
    setView(next);
    setEditor({ program, draft: null, error: "" });
  });
  const text = draft ?? display(program, view);
  const preview = view === "english" ? "code" : "english";
  const first = program.fns[0];
  const adding = first.steps[0].op === "add";
  const isVault = first.name === "withdraw" || first.name === "deposit";

  function edit(value: string) {
    const parsed = readProgram(value, view);
    setEditor(typeof parsed === "string"
      ? { program, draft: value, error: parsed }
      : { program: parsed, draft: value, error: "" });
  }

  function changeOperation() {
    const updated = structuredClone(program);
    const fn = updated.fns[0];
    if (isVault) fn.name = adding ? "withdraw" : "deposit";
    fn.steps[0].op = adding ? "sub" : "add";
    edit(display(updated, view));
  }

  return (
    <section aria-label="Program views" className="min-w-0 overflow-hidden rounded-card border border-line-strong bg-terminal">
      <div className="min-w-0">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between border-b border-line bg-raised px-1 sm:px-3">
            <div {...tabs.list} aria-label="Edit as" className="flex min-w-0 flex-wrap">
              {VIEWS.map((name) => (
                <button key={name} {...tabs.tab(name)} disabled={!!error && view !== name}
                  className="min-h-12 cursor-pointer border-0 border-b-2 border-transparent bg-transparent px-2 text-small font-medium text-ink-2 hover:text-ink disabled:cursor-default disabled:text-ink-3 aria-selected:border-brand aria-selected:text-brand-text sm:px-4">
                  {name === "machine" ? <code>JSON</code> : LABEL[name]}
                </button>
              ))}
            </div>
            <div className="flex items-center">
              <CopyButton className={TOOL} text={text} label={`${LABEL[view]} program`} />
              <button type="button" className={TOOL} onClick={() => setEditor(INITIAL)} aria-label="Reset program" title="Reset program">
                <RotateCcw size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
          {VIEWS.map((name) => (
            <div key={name} {...tabs.panel(name)} hidden={view !== name}>
              {view === name && (
                <textarea
                  aria-label={`${LABEL[name]} program`} aria-describedby={`${id}-hint ${id}-status`} aria-invalid={!!error}
                  value={text} onChange={(event) => edit(event.target.value)}
                  maxLength={8192} spellCheck={false} autoCapitalize="off" autoCorrect="off"
                  className={`block h-44 w-full resize-y border-0 bg-sunk px-3 py-2 text-body leading-snug text-ink outline-offset-[-2px] sm:h-36 sm:px-5 sm:py-4 sm:leading-normal ${name === "english" ? "font-sans" : "font-mono"}`}
                />
              )}
            </div>
          ))}
        </div>
        <div className="min-w-0 border-t border-line">
          <div className="flex min-h-10 flex-wrap items-center gap-2 border-b border-line bg-raised px-3 text-small text-ink-2 sm:px-5">
            <ArrowLeftRight size={16} aria-hidden="true" />
            {error ? "Last valid" : "Live"} {preview === "code" ? "code" : "English"}
            <TreeId program={program} />
          </div>
          <pre role="region" aria-label="Translated program" tabIndex={0}
            className={`m-0 max-h-40 overflow-auto whitespace-pre-wrap px-3 py-2 leading-snug text-ink [overflow-wrap:anywhere] sm:px-5 sm:py-4 sm:leading-relaxed ${preview === "code" ? "font-mono text-code" : "font-sans text-body"}`}>
            {preview === "code" ? display(program, preview).split(/(\b(?:stealth_launch|frame|lock_in fn|ser|number_go_up|number_go_down|mark_to_market)\b)/g)
              .map((part, i) => i % 2 ? <span key={i} className="text-slang">{part}</span> : part) : display(program, preview)}
          </pre>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2 sm:px-5">
        <div className="min-w-0 text-small leading-snug">
          <div className={`flex items-center gap-2 ${error ? "text-error" : "text-brand-text"}`} role="status" id={`${id}-status`}>
            {error ? <CircleAlert size={16} className="shrink-0" aria-hidden="true" /> : <CheckCircle2 size={16} className="shrink-0" aria-hidden="true" />}
            {error || "Same program in all three views."}
          </div>
          <p className="m-0 mt-1 text-ink-2" id={`${id}-hint`}>{error ? "Fix or undo this edit to switch views." : HINT[view]}</p>
        </div>
        <button type="button" onClick={error ? () => setEditor({ program, draft: null, error: "" }) : changeOperation}
          className="min-h-11 cursor-pointer rounded-full border border-line-strong bg-raised px-4 text-small font-medium text-ink hover:bg-hover">
          {error ? "Undo edit" : isVault ? (adding ? "Switch to withdrawal" : "Switch to deposit") : (adding ? "Use subtraction" : "Use addition")}
        </button>
      </div>
    </section>
  );
}
