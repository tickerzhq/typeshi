"use client";
import Glyph from "./Glyph";
import { useState } from "react";

type Change = { mask: number; code: string; from: number; to: number };
type Design = {
  law: number;
  goal: number;
  symbols: number;
  treatment: string;
  ops: string;
  predict: "up" | "down" | "tie";
};
type Trial = {
  seed: number;
  at: string;
  author: string;
  design: Design;
  parent: string;
  control: number;
  treated: number;
  tests: number;
  silentControl: number;
  silentTreated: number;
  confirmed: boolean;
  tried: number;
  adopted: number;
  wins: Change[];
};
export type Research = {
  count: number;
  active: number;
  modelTrials: number;
  tried: number;
  adoptions: number;
  recent: Trial[];
  example?: Change & { seed: number; source: string; proof: string; previous: string };
};
const actions: Record<string, string> = {
  A: "flip the left light",
  B: "flip the right light",
  C: "flip the middle light",
  L: "swap left and right",
  R: "rotate the lights",
  E: "turn off the left light",
};
const prediction = { up: "more correct answers", down: "fewer correct answers", tie: "the same score" };
const fmt = (n: number) => n.toLocaleString("en-US");
const origin = "https://typeshi.tickerz.com/api/";
const optimize = (mask: number) => origin + "optimize?mask=" + mask.toString(16).padStart(8, "0");

export default function Evolution({ research, failed }: { research?: Research; failed: boolean }) {
  const [pinned, pin] = useState<Trial>();
  const trial = pinned ?? research?.recent[0];
  const example = research?.example;
  const replay = trial
    ? origin +
      "evolve?" +
      new URLSearchParams({ seed: String(trial.seed), design: JSON.stringify(trial.design), parent: trial.parent })
    : "";
  return (
    <section className="tk-sec tk-rule tk-rs" id="evolution" aria-labelledby="evolution-title">
      <div className="split">
        <div>
          <h2 className="tk-h2" id="evolution-title">
            What did the AI try?
          </h2>
          <p className="copy">
            Two agents try to predict a pattern of lights. IBM Granite designs a test, predicts the outcome and gets
            the result before its next turn.
          </p>
          {trial && (
            <>
              <p className="copy">
                <b>{trial.author === "mutation" ? "The search program" : "Granite"}</b> changed what the second
                agent sees. Its instructions were to{" "}
                {[...trial.design.treatment].map((c) => actions[c]).join(", then ")}.
              </p>
              <p className="copy">
                It predicted <b>{prediction[trial.design.predict]}</b>.{" "}
                {trial.confirmed ? "That matched the result." : "That prediction was wrong."}
              </p>
            </>
          )}
          <div className="tk-actions">
            <a className="tk-btn" href="/methods#evolution">
              How it works
            </a>
            {replay && <a href={replay}>Replay this test <Glyph name="out"/></a>}
          </div>
        </div>
        <div className="round">
          {trial && research ? (
            <>
              <label>
                Experiment
                <select
                  value={pinned?.seed ?? ""}
                  onChange={(e) => pin(research.recent.find((r) => r.seed === +e.target.value))}
                >
                  <option value="">Latest of {fmt(research.count)}</option>
                  {pinned && !research.recent.some((r) => r.seed === pinned.seed) && (
                    <option value={pinned.seed}>{pinned.seed}</option>
                  )}
                  {research.recent.map((r) => (
                    <option key={r.seed} value={r.seed}>
                      {r.seed}
                    </option>
                  ))}
                </select>
              </label>
              <time dateTime={trial.at}>
                {new Date(trial.at).toLocaleString("en-US", {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                  timeZoneName: "short",
                })}
              </time>
              <table>
                <thead>
                  <tr>
                    <th>Correct out of {trial.tests}</th>
                    <th>Before</th>
                    <th>After</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>{trial.design.symbols === 1 ? "One signal" : trial.design.symbols + " signals"}</th>
                    <td>{trial.control}</td>
                    <td>{trial.treated}</td>
                  </tr>
                  <tr>
                    <th>Without communication</th>
                    <td>{trial.silentControl}</td>
                    <td>{trial.silentTreated}</td>
                  </tr>
                </tbody>
              </table>
              <p className="takeaway">
                The program tried {fmt(trial.tried)} expressions.{" "}
                {trial.adopted
                  ? trial.adopted + " made the code shorter without changing any answer."
                  : "It kept the existing code."}
              </p>
              {trial.wins.length > 0 && (
                <a className="tk-sec-more" href={optimize(trial.wins[0].mask)}>
                  Compile a result <Glyph name="out"/>
                </a>
              )}
            </>
          ) : (
            <p className="copy">
              {failed
                ? "Experiment feed unavailable."
                : research
                  ? "Waiting for the first experiment."
                  : "Loading experiment…"}
            </p>
          )}
        </div>
      </div>
      {research && (
        <div className="split learned">
          <div>
            <h2 className="tk-h2">What did typeshi keep?</h2>
            <p className="copy">
              {fmt(research.active)} shortcuts are available to the typeshi Genesis code generator. Each has to give
              the same answer as the old program on all 256 possible inputs.
            </p>
            <p className="copy">
              Granite designed {fmt(research.modelTrials)} of {fmt(research.count)} experiments. The rest came from
              changes to previous ideas.
            </p>
            {example && (
              <a className="tk-sec-more" href={optimize(example.mask)}>
                Use this shortcut <Glyph name="out"/>
              </a>
            )}
          </div>
          {example && (
            <div>
              <h3 className="chart-label">
                A shorter program · {example.from} → {example.to} bytes
              </h3>
              <pre className="learned-code">
                <code>{example.source.trim()}</code>
              </pre>
              <div className="details">
                <details>
                  <summary>Original program</summary>
                  <pre className="learned-code">{example.previous}</pre>
                </details>
                <div>
                  <a
                    href={"data:text/plain;charset=utf-8," + encodeURIComponent(example.source)}
                    download="predict.shi"
                  >
                    typeshi <Glyph name="download"/>
                  </a>
                  <a
                    href={"data:text/plain;charset=utf-8," + encodeURIComponent(example.proof)}
                    download="predict.lean"
                  >
                    Lean <Glyph name="download"/>
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
