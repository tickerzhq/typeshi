"use client";

import { useState } from "react";
import Glyph from "@/components/ui/Glyph";
import seal from "@/generated/seal.json";

// The Tickerz company ML-DSA-65 key, as tickerz.com/trust publishes it (typeshi src/seal.rs COMPANY_KEY_SHA256).
const COMPANY_KEY = "c215a5f13466db6c07e299bad094ddff023ec57f63da21133fc8965deeae920a";
const CONTEXT = "typeshi-lean-replay-v1";
const API = "https://tickerz.com/api/typeshi/replays/october";
const FILE = "/recount/october.lean";

type Pq = { context: string; message_sha256: string; public_key: string; public_key_sha256: string; signature: string };
type Check = "idle" | "checking" | "holds" | "fails" | "unsigned" | "unavailable";

const bytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");

/** Every byte after the six seal lines (typeshi src/seal.rs). */
function body(text: string) {
  let rest = text;
  for (let i = 0; i < 6; i++) rest = rest.slice(rest.indexOf("\n") + 1);
  return rest;
}

/** Read the proof from this site and its signature from tickerz.com, then verify it here against the company key. */
async function verify(): Promise<Check> {
  const replay = new TextEncoder().encode(body(await (await fetch(FILE)).text()));
  let pq: Pq | null;
  try {
    const res = await fetch(API);
    if (!res.ok) return "unavailable";
    pq = (await res.json()).pq;
  } catch {
    return "unavailable";
  }
  if (!pq) return "unsigned";
  const sha = hex(await crypto.subtle.digest("SHA-256", replay));
  if (pq.context !== CONTEXT || pq.public_key_sha256 !== COMPANY_KEY || pq.message_sha256 !== sha) return "fails";
  const key = bytes(pq.public_key);
  if (hex(await crypto.subtle.digest("SHA-256", key)) !== COMPANY_KEY) return "fails";
  const { ml_dsa65 } = await import("@noble/post-quantum/ml-dsa.js");
  return ml_dsa65.verify(bytes(pq.signature), replay, key, { context: new TextEncoder().encode(CONTEXT) }) ? "holds" : "fails";
}

const SAID: Record<Exclude<Check, "idle" | "holds" | "fails">, string> = {
  checking: "Checking",
  unsigned: "Not signed yet",
  unavailable: "tickerz.com did not answer. Try again shortly",
};

/** The October proof's Lean check, its SHA-256 and its ML-DSA-65 signature by the Tickerz key, inside the proof's line. */
export default function ReplaySeal() {
  const [check, setCheck] = useState<Check>("idle");
  const run = () => {
    setCheck("checking");
    verify().then(setCheck, () => setCheck("unavailable"));
  };
  return (
    <>
      {seal.lean ? ` Lean ${seal.lean}: no warnings` : " No Lean check on record"}
      {" · SHA-256 "}<code title={seal.sha256}>{seal.sha256.slice(0, 8)}</code>{" · "}
      {check === "idle" || check === "unavailable" ? (
        <button type="button" onClick={run}
          className="inline-flex min-h-11 cursor-pointer items-center border-0 bg-transparent p-0 align-middle text-small text-ink underline">
          {check === "idle" ? "Check signature" : "Try again"}
        </button>
      ) : null}
      <span aria-live="polite">
        {check === "holds" ? (
          <span className="inline-flex items-center gap-1 text-brand-text"><Glyph name="done" />The <code>ML-DSA-65</code> signature by the Tickerz key holds in this browser</span>
        ) : check === "fails" ? (
          <span className="inline-flex items-center gap-1 text-error"><Glyph name="warning" />The signature does not hold for this file</span>
        ) : check === "idle" ? null : (
          <span>{check === "unavailable" ? " " : ""}{SAID[check]}</span>
        )}
      </span>
      {" · "}<a href={`${API}?as=lean`}>Signed file</a>.
    </>
  );
}
