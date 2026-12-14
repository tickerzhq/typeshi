/// <reference lib="webworker" />
// The real typeshi compiler, off the main thread so typing never waits on it.
import init, { transpile, escalation, lean_replay, plain, rule } from "../wasm/typeshi_wasm.js";
import { WASM_URL } from "../generated/wasm";
import type { LeanReplayRequest } from "./types";

// Content-addressed: a deploy is a new URL, so a cached old compiler never runs.
const ready = init({ module_or_path: WASM_URL });

type Req =
  | { id: number; kind: "compile"; src: string; strip: boolean }
  | { id: number; kind: "rule"; src: string; file: string }
  | { id: number; kind: "plain"; src: string }
  | ({ id: number; kind: "leanReplay" } & LeanReplayRequest)
  | { id: number; kind: "escalation"; streak: number };

self.onmessage = async (e: MessageEvent<Req>) => {
  const msg = e.data;
  try {
    await ready;
    if (msg.kind === "compile") {
      const t0 = performance.now();
      const result = JSON.parse(transpile(msg.src, msg.strip));
      result.ms = performance.now() - t0;
      self.postMessage({ id: msg.id, result });
    } else if (msg.kind === "rule") {
      self.postMessage({ id: msg.id, result: JSON.parse(rule(msg.src, msg.file)) });
    } else if (msg.kind === "plain") {
      self.postMessage({ id: msg.id, result: JSON.parse(plain(msg.src)) });
    } else if (msg.kind === "leanReplay") {
      self.postMessage({ id: msg.id, result: JSON.parse(lean_replay(msg.src, msg.csv, msg.since, msg.today)) });
    } else {
      self.postMessage({ id: msg.id, result: escalation(msg.streak) });
    }
  } catch (err) {
    self.postMessage({ id: msg.id, error: String(err) });
  }
};
