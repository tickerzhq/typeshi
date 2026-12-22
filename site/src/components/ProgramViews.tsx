"use client";

import Link from "next/link";
import Glyph from "@/components/ui/Glyph";
import { useEffect, useId, useState } from "react";
import { BASE, DEMO, flip, parseAny, renderAny, renderMachine, same } from "@/generated/tree.mjs";
import CopyButton from "./CopyButton";
import { useTabs } from "./Tabs";

const VIEWS = ["english", "code", "machine"] as const;
type View = (typeof VIEWS)[number];
type Program = typeof DEMO;
type Syntax = typeof BASE.code;
const VAULT = DEMO;
const LABEL = { english: "English", code: "Code", machine: "JSON" };
const HINT = {
  english: "Try renaming amount to fee.",
  code: "Try renaming usdc to cash.",
  machine: "Steps are in, out, add, sub, set and within.",
};

function display(program: Program, view: View, syntax: Syntax): string {
  if (view !== "machine") return renderAny(program, view === "code" ? syntax : BASE.english).trimEnd();
  // The machine renderer emits a single line. Break at arrays to keep the whole example in view.
  return renderMachine(program, BASE.machine).replace(/,"(tickers|frames|fns|accounts|steps)":/g, ',\n  "$1":');
}

function decode(text: string, view: View, syntax: Syntax): Program {
  return parseAny(text, view === "machine" ? BASE.machine : view === "code" ? syntax : BASE.english);
}

function readProgram(text: string, view: View, syntax: Syntax) {
  try {
    const program = decode(text, view, syntax);
    // The benchmark takes known inputs. Reject extra JSON fields or a repeated program header
    // that its parsers would silently drop when a visitor switches views.
    if (view === "machine") {
      if (!same(JSON.parse(text), program)) return "Keep the JSON keys in the order shown.";
    } else if (view === "english") {
      // The code parser is strict and reads every token; the English one reads line by line.
      const lines = (s: string) => s.split("\n").map((line) => line.trim()).filter(Boolean);
      if (!same(lines(text), lines(display(program, view, syntax)))) return "Keep one program, with records before functions and accounts before steps.";
    }
    if (!program.fns[0]?.steps.length) return "Include a function with at least one step.";
    for (const target of VIEWS) {
      if (!same(decode(display(program, target, syntax), target, syntax), program)) return "This edit loses information in another view.";
    }
    return program;
  } catch {
    return view === "machine" ? "Check the JSON structure, names and operations." : view === "code" ? "This is not typeshi the parser can read." : "Check the line format, spaces and punctuation.";
  }
}

const TOOL = "inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-control border-0 bg-transparent p-2 text-small hover:bg-hover hover:text-ink";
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
    Program ID <code data-tree-id={hash}>{hash.slice(0, 10)}</code>
  </span> : null;
}

export default function ProgramViews({ trials }: { trials: Syntax[] }) {
  const id = useId();
  const [trial, setTrial] = useState(0);
  const syntaxes = [BASE.code, ...trials];
  const syntax = syntaxes[trial];
  const [view, setView] = useState<View>("english");
  const [{ program, draft, error }, setEditor] = useState(INITIAL);
  const [sharing, setSharing] = useState("");
  useEffect(() => {
    // Links carry source text, never a trusted program object or executable code.
    function restore() {
      if (!location.hash.startsWith("#program=")) return;
      const params = new URLSearchParams(location.hash.slice(1));
      const code = params.get("program") ?? "";
      const next = VIEWS.find((name) => name === params.get("view"));
      const variants = [BASE.code, ...trials];
      const index = variants.findIndex((item) => item.id === params.get("syntax"));
      const parsed = code && code.length <= 8192 && index >= 0 && next
        ? readProgram(code, "code", variants[index]) : null;
      if (parsed && typeof parsed !== "string" && next) {
        setTrial(index);
        setView(next);
        setEditor({ program: parsed, draft: null, error: "" });
        setSharing("");
      } else {
        setSharing("Couldn’t open that program link.");
      }
      const editor = document.getElementById("views");
      if (editor && editor.getBoundingClientRect().bottom > innerHeight) editor.scrollIntoView({ block: "center" });
    }
    restore();
    window.addEventListener("hashchange", restore);
    return () => window.removeEventListener("hashchange", restore);
  }, [trials]);
  useEffect(() => {
    if (!sharing) return;
    const timeout = setTimeout(() => setSharing(""), 3500);
    return () => clearTimeout(timeout);
  }, [sharing]);

  async function share() {
    const code = display(program, "code", syntax);
    if (code.length > 8192) return setSharing("Too long for a link.");
    const url = new URL("/", location.origin);
    url.hash = new URLSearchParams({ program: code, syntax: syntax.id, view }).toString();
    try {
      await navigator.clipboard.writeText(url.href);
      setSharing("Program link copied.");
    } catch {
      setSharing("Couldn’t copy the link.");
    }
  }
  const tabs = useTabs(VIEWS, view, (next) => {
    if (error || next === view) return;
    setView(next);
    setEditor({ program, draft: null, error: "" });
  });
  const text = draft ?? display(program, view, syntax);
  const preview = view === "code" ? "english" : "code";
  const first = program.fns[0];
  const adding = first.steps.some((s: { op: string }) => s.op === "in" || s.op === "add") && !first.steps.some((s: { op: string }) => s.op === "out");
  const warning = error || (sharing && sharing !== "Program link copied.");
  const isVault = first.name === "withdraw" || first.name === "deposit";

  function edit(value: string) {
    const parsed = readProgram(value, view, syntax);
    setEditor(typeof parsed === "string"
      ? { program, draft: value, error: parsed }
      : { program: parsed, draft: value, error: "" });
  }

  function changeOperation() {
    // Money in and a credit become a debit and money out, or back. Both directions pass typeshi check.
    const updated = structuredClone(program);
    updated.fns[0] = flip(updated.fns[0]);
    if (isVault) updated.fns[0].name = adding ? "withdraw" : "deposit";
    edit(display(updated, view, syntax));
  }

  function changeSyntax() {
    // Replay a recorded mutation on the current edit. Only switch if we get back the same tree.
    for (let step = 1; step < syntaxes.length; step++) {
      const next = (trial + step) % syntaxes.length;
      const candidate = syntaxes[next];
      const rendered = display(program, "code", candidate);
      const parsed = readProgram(rendered, "code", candidate);
      if (typeof parsed === "string" || !same(parsed, program)) continue;
      setTrial(next);
      setEditor({ program, draft: view === "code" ? null : draft, error: "" });
      break;
    }
  }

  return (
    <section aria-label="Program views" className="@container min-w-0 overflow-hidden rounded-card border border-line-strong bg-terminal">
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
            <div className="flex items-center text-ink-2">
              <CopyButton className={TOOL} text={text} label={`${LABEL[view]} program`} />
              <button type="button" className={`${TOOL} disabled:cursor-default disabled:text-ink-3`} onClick={share} disabled={!!error}
                aria-label="Copy program link" title="Copy a link containing this program">
                <Glyph name="link" size="md" />
              </button>
              <button type="button" className={TOOL} onClick={() => {
                setTrial(0);
                setEditor(INITIAL);
                setSharing("");
                if (location.hash.startsWith("#program=")) history.replaceState(history.state, "", location.pathname + location.search);
              }} aria-label="Reset program" title="Reset program">
                <Glyph name="reset" size="md" />
              </button>
            </div>
          </div>
          {VIEWS.map((name) => (
            <div key={name} {...tabs.panel(name)} hidden={view !== name}>
              {view === name && (
                <div className="bg-sunk py-2 outline-offset-[-2px] outline-brand-text @[34rem]:py-4 has-[textarea:focus-visible]:outline-2">
                  <textarea
                    aria-label={`${LABEL[name]} program`} aria-describedby={`${id}-hint ${id}-status`} aria-invalid={!!error}
                    value={text} onChange={(event) => edit(event.target.value)}
                    maxLength={8192} spellCheck={false} autoCapitalize="off" autoCorrect="off"
                    className={`block h-[7lh] w-full resize-y border-0 bg-transparent px-3 py-0 text-body leading-snug text-ink focus-visible:outline-none @[34rem]:h-[5lh] @[34rem]:px-5 @[34rem]:leading-normal ${name === "english" ? "font-sans" : "font-mono"}`}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="min-w-0 border-t border-line">
          <div className="flex min-h-10 flex-wrap items-center gap-2 border-b border-line bg-raised px-3 text-small text-ink-2 sm:px-5">
            <button type="button" onClick={changeSyntax} disabled={!!error}
              className={`${TOOL} -ml-2 text-brand-text disabled:cursor-default disabled:text-ink-3`}>
              <Glyph name="shuffle" /> Change syntax
            </button>
            <TreeId program={program} />
          </div>
          <pre role="region" aria-label="Translated program" tabIndex={0}
            className={`mx-0 my-2 max-h-[4lh] overflow-auto sm:my-4 sm:max-h-[5lh] whitespace-pre-wrap px-3 py-0 leading-snug text-ink [overflow-wrap:anywhere] sm:px-5 sm:leading-relaxed ${preview === "code" ? "font-mono text-code" : "font-sans text-body"}`}>
            {preview === "code" ? display(program, preview, syntax).split(/(\b(?:gm|stealth_launch|ticker|frame|term_sheet|cap_table|lock_in fn|W|ebitda|send_it|number_go_up|aura_farm|mark_to_market|per_my_last_email|trust_me_bro|printer_go_brrr|iou|were_so_back|cuz)\b)/g)
              .map((part, i) => i % 2 ? <span key={i} className="text-slang">{part}</span> : part) : display(program, preview, syntax)}
          </pre>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2 sm:px-5">
        <div className="min-w-0 text-small leading-snug">
          <div className={`flex items-center gap-2 ${warning ? "text-error" : "text-brand-text"}`} role="status" id={`${id}-status`}>
            <Glyph name={warning ? "warning" : "done"} />
            {error || sharing || (trial ? `${syntax.id} · Same program` : "Same program in all three views.")}
          </div>
          <p className="m-0 mt-1 text-ink-2" id={`${id}-hint`}>
            {error ? "Fix or undo this edit to switch views." : trial
              ? <Link href="/scoreboard#evolution">How the experiment works</Link>
              : <><Link href="/scoreboard#views-h">Prototype</Link> · {HINT[view]}</>}
          </p>
        </div>
        <button type="button" onClick={error ? () => setEditor({ program, draft: null, error: "" }) : changeOperation}
          className="min-h-11 cursor-pointer rounded-control border border-line-strong bg-raised px-4 text-small font-medium text-ink hover:bg-hover">
          {error ? "Undo edit" : isVault ? (adding ? "Switch to withdrawal" : "Switch to deposit") : (adding ? "Use subtraction" : "Use addition")}
        </button>
      </div>
    </section>
  );
}
