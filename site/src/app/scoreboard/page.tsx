import type { Metadata } from "next";
import Footer from "@/components/Footer";
import ReadingFrame from "@/components/ReadingFrame";
import PageHead from "@/components/PageHead";
import { pageMeta } from "@/lib/meta";
import runs from "./runs.json";
import s from "./scoreboard.module.css";

// Every number on this page is read from runs.json, which bench/publish.mjs writes from bench/results/.
// Only measured runs and live model runs made from a clean tree at a commit get there.
type Run = { date: string; commit: string; mode: string; summary: Record<string, unknown> | null } & Record<string, unknown>;
const S = runs.suites as unknown as Record<string, Run | null>;
const REPO = "https://github.com/tickerzhq/typeshi";

export const metadata: Metadata = pageMeta({
  path: "/scoreboard",
  title: "scoreboard",
  description: "typeshi is the type system for money: owners, units and conservation, measured by scripts in the repo. Each number has its run date and commit. Losses and runs not made yet are shown.",
});

function Stamp({ run }: { run: Run }) {
  return (
    <p className={s.stamp}>
      run <time dateTime={run.date}>{run.date.slice(0, 16).replace("T", " ")} UTC</time> at{" "}
      <a href={`${REPO}/commit/${run.commit}`}>
        <code>{run.commit.slice(0, 7)}</code>
      </a>
    </p>
  );
}

function NotRun({ what, needs }: { what: string; needs: string }) {
  return (
    <p className={s.notrun}>
      No live run yet. {what} Needs {needs}; the harness runs dry without it and a dry run never reaches this page.
    </p>
  );
}

const yes = (b: unknown) => (b ? "yes" : "no");

// Which of the three properties each check guards.
const PROPERTY: Record<string, string> = {
  SHI001: "owners", SHI003: "owners", SHI004: "owners", SHI005: "owners",
  SHI002: "units", SHI007: "units",
  SHI006: "conservation",
};
const PROPERTIES = ["owners", "units", "conservation"] as const;

export default function ScoreboardPage() {
  const ex = S.exploits as (Run & { cases: { exploit: string; lost: string; expected: string; refused: boolean; matched: boolean }[]; comparators: { lang: string; status: string; reason: string }[] }) | null;
  const rt = S.roundtrip as (Run & {
    views: { view: string; programs: number; lossless: boolean }[];
    checker?: { good: { tree: string; passes: boolean }[]; bad: { tree: string; property: string; expect: string; why: string; refused: boolean; codes: string[]; matched: boolean }[] } | null;
  }) | null;
  const sp = S.speed as (Run & { check: { target: string; runs: number; medianMs: number }[]; sourceSize: { note: string; rows: { example: string; shiTokens: number; rustTokens: number; tokenRatio: number }[] }; unmeasured: { metric: string; reason: string }[] }) | null;
  const tg = S.targets as (Run & { rules: { source: string; outputs: Record<string, number | null>; produced: number; total: number }[] }) | null;
  const tl = S.tools as (Run & { tools: { lang: string; present: boolean; version: string | null; binary?: string; source?: string }[] }) | null;
  const fx = S.fixrate;
  const vf = S.verify;
  const ev = S.evolve;

  return (
    <>
      <ReadingFrame
        here="/scoreboard"
        toc={[
          ["exploits-h", "Exploits refused"],
          ["checks-h", "Owners, units, conservation"],
          ["views-h", "Lossless views"],
          ["speed-h", "Check time and size"],
          ["targets-h", "Targets from one source"],
          ["tools-h", "Who was measured"],
          ["model-h", "Model runs"],
        ]}
      >
        <PageHead title="the scoreboard">
          typeshi is the type system for money. Its compiler knows three things: who owns every account, what unit every
          amount is in, and that every instruction&apos;s money adds up. This page measures those three, with scripts in{" "}
          <a href={`${REPO}/tree/main/bench`}>bench/</a>, each with the date it ran and the commit it ran on. Where typeshi
          loses, or where a comparison has not been run, it says so.
        </PageHead>

        <section aria-labelledby="exploits-h" className={s.section}>
          <h2 id="exploits-h" className={s.h2}>exploits refused</h2>
          {ex ? (
            <>
              <Stamp run={ex} />
              <p className={s.big}>
                {String(ex.summary?.refused)} of {String(ex.summary?.total)} refused, {String(ex.summary?.matched)} with the
                check the post-mortem points to.
              </p>
              <div className={s.scroll}>
                <table className={s.table}>
                  <thead><tr><th>property</th><th>exploit</th><th>lost</th><th>check</th><th>refused</th></tr></thead>
                  <tbody>
                    {[...ex.cases].sort((a, b) => PROPERTIES.indexOf(PROPERTY[a.expected] as never) - PROPERTIES.indexOf(PROPERTY[b.expected] as never)).map((c) => (
                      <tr key={c.exploit}><td>{PROPERTY[c.expected] ?? ""}</td><td>{c.exploit}</td><td>{c.lost}</td><td><code>{c.expected}</code></td><td>{c.matched ? "yes" : c.refused ? "other check" : "no"}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className={s.note}>
                Control: {String(ex.summary?.falsePositiveControl)}. Not compared yet: {ex.comparators.map((c) => c.lang).join(", ")}. {(ex.comparators[0]?.reason ?? "").replace(/^./, (c) => c.toUpperCase())}.
              </p>
            </>
          ) : <NotRun what="The exploit run" needs="a clean run of node bench/run.mjs exploits" />}
        </section>

        <section aria-labelledby="checks-h" className={s.section}>
          <h2 id="checks-h" className={s.h2}>owners, units, conservation</h2>
          {rt?.checker ? (
            <>
              <Stamp run={rt} />
              <p className={s.big}>
                {rt.checker.good.filter((g) => g.passes).length} of {rt.checker.good.length} sound programs pass;{" "}
                {rt.checker.bad.filter((b) => b.matched).length} of {rt.checker.bad.length} broken ones are refused with the
                check for what they break.
              </p>
              <p>
                Each bench program is a money tree: its units and prices, who owns each account, and how money moves in, out
                and between balances. The tree is written out as real typeshi and run through <code>typeshi check</code>. Each
                broken program changes one thing in a sound one.
              </p>
              <div className={s.scroll}>
                <table className={s.table}>
                  <thead><tr><th>property</th><th>broken program</th><th>what it breaks</th><th>expected</th><th>refused</th></tr></thead>
                  <tbody>
                    {PROPERTIES.flatMap((p) => rt.checker!.bad.filter((b) => b.property === p)).map((b) => (
                      <tr key={b.tree}><td>{b.property}</td><td><code>{b.tree}</code></td><td>{b.why}</td><td><code>{b.expect}</code></td><td>{b.matched ? "yes" : b.refused ? `other check (${b.codes.join(", ")})` : "no"}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className={s.note}>Sound programs: {rt.checker.good.map((g) => g.tree).join(", ")}.</p>
            </>
          ) : <NotRun what="The checker run" needs="a clean run of node bench/run.mjs roundtrip" />}
        </section>

        <section aria-labelledby="views-h" className={s.section}>
          <h2 id="views-h" className={s.h2}>lossless views</h2>
          {rt ? (
            <>
              <Stamp run={rt} />
              <p>
                One money tree, three ways to read it: typeshi, English and JSON. A view ships only if every program, sound or
                broken, reads back to the same tree. The syntax evolution loop changes only keywords the compiler accepts and
                layout, and a variant ships only if it stays lossless and models write it correctly in fewer tokens.
              </p>
              <div className={s.scroll}>
                <table className={s.table}>
                  <thead><tr><th>view</th><th>programs</th><th>lossless</th></tr></thead>
                  <tbody>{rt.views.map((v) => <tr key={v.view}><td><code>{v.view}</code></td><td>{v.programs}</td><td>{yes(v.lossless)}</td></tr>)}</tbody>
                </table>
              </div>
            </>
          ) : <NotRun what="The round-trip run" needs="a clean run of node bench/run.mjs roundtrip" />}
        </section>

        <section aria-labelledby="speed-h" className={s.section}>
          <h2 id="speed-h" className={s.h2}>check time and size</h2>
          {sp ? (
            <>
              <Stamp run={sp} />
              <div className={s.scroll}>
                <table className={s.table}>
                  <thead><tr><th>typeshi check on</th><th>runs</th><th>median</th></tr></thead>
                  <tbody>{sp.check.map((c) => <tr key={c.target}><td><code>{c.target}</code></td><td>{c.runs}</td><td>{c.medianMs} ms</td></tr>)}</tbody>
                </table>
              </div>
              <div className={s.scroll}>
                <table className={s.table}>
                  <thead><tr><th>program</th><th>typeshi tokens</th><th>Rust tokens</th><th>ratio</th></tr></thead>
                  <tbody>{sp.sourceSize.rows.map((r) => <tr key={r.example}><td><code>{r.example.split("/").slice(-3, -2)[0]}</code></td><td>{r.shiTokens}</td><td>{r.rustTokens}</td><td>{r.tokenRatio}</td></tr>)}</tbody>
                </table>
              </div>
              <p className={s.note}>{sp.sourceSize.note}</p>
              <ul className={s.note}>{sp.unmeasured.map((u) => <li key={u.metric}>Not measured: {u.metric}. {u.reason}.</li>)}</ul>
            </>
          ) : <NotRun what="The timing run" needs="a clean run of node bench/run.mjs speed" />}
        </section>

        <section aria-labelledby="targets-h" className={s.section}>
          <h2 id="targets-h" className={s.h2}>targets from one source</h2>
          {tg ? (
            <>
              <Stamp run={tg} />
              {tg.rules.map((r) => (
                <p key={r.source}>
                  <code>{r.source}</code> produced {r.produced} of {r.total} outputs: {Object.entries(r.outputs).filter(([, v]) => v !== null).map(([k]) => k).join(", ")}.
                </p>
              ))}
            </>
          ) : <NotRun what="The targets run" needs="a clean run of node bench/run.mjs targets" />}
        </section>

        <section aria-labelledby="tools-h" className={s.section}>
          <h2 id="tools-h" className={s.h2}>who was measured</h2>
          {tl ? (
            <>
              <Stamp run={tl} />
              <p>Toolchains on the machine that ran the bench. A missing one is a comparison not made, not a win. Tool names were checked against each project&apos;s own docs; MAGE is a weak match, Djinnlang has published no tool, and no language called Zi was found.</p>
              <div className={s.scroll}>
                <table className={s.table}>
                  <thead><tr><th>language</th><th>name checked</th><th>tool found</th><th>version</th></tr></thead>
                  <tbody>{tl.tools.map((t) => <tr key={t.lang}><td>{t.lang}</td><td>{t.binary ?? ""}</td><td>{yes(t.present)}</td><td>{t.version ?? ""}</td></tr>)}</tbody>
                </table>
              </div>
            </>
          ) : <NotRun what="The tools probe" needs="a clean run of node bench/run.mjs tools" />}
        </section>

        <section aria-labelledby="model-h" className={s.section}>
          <h2 id="model-h" className={s.h2}>model runs</h2>
          <h3 className={s.h3}>fixed in one try from the error alone</h3>
          {fx ? (<><Stamp run={fx} /><p>{JSON.stringify(fx.summary)}</p></>) : <NotRun what="14 tasks are ready: 6 fixtures and the 8 exploits, with a grader checked against reference fixes." needs="AI_GATEWAY_API_KEY or ANTHROPIC_API_KEY" />}
          <h3 className={s.h3}>AlgoVeri and VerifyThisBench</h3>
          {vf ? (<><Stamp run={vf} /><p>{JSON.stringify(vf.summary)}</p></>) : <NotRun what="AlgoVeri's 77 tasks per language are fetched; Dafny, Verus and Lean were not installed, and no public VerifyThisBench dataset was found. Best published VerifyThisBench result: 21 of 1,078." needs="a key and the verifiers" />}
          <h3 className={s.h3}>syntax evolution</h3>
          {ev ? (<><Stamp run={ev} /><p>{JSON.stringify(ev.summary)}</p></>) : <NotRun what="The loop and its generation log run, but nothing is scored or shipped without a model." needs="AI_GATEWAY_API_KEY or ANTHROPIC_API_KEY" />}
        </section>
      </ReadingFrame>
      <Footer />
    </>
  );
}
