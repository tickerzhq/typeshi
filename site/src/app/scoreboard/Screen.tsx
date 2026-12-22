import Footer from "@/components/Footer";
import ReadingFrame from "@/components/ReadingFrame";
import PageHead from "@/components/PageHead";
import { signalResults } from "@/lib/signal-results";
import pilot from "./pilot.json";
import followup from "./feedback.json";
import repair from "./repair.json";
import runs from "./runs.json";
import s from "./scoreboard.module.css";

// The experiments have separate, replayable records. runs.json belongs to bench/publish.mjs.
type Run = { date: string; commit: string; mode: string; summary: Record<string, unknown> | null } & Record<string, unknown>;
const S = runs.suites as unknown as Record<string, Run | null>;
const REPO = "https://github.com/tickerzhq/typeshi";
const EVIDENCE = `${REPO}/tree/main/site/experiments`;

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
      <strong>Unmeasured.</strong> {what} Needs {needs}.
    </p>
  );
}

const yes = (b: unknown) => (b ? "yes" : "no");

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

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ReadingFrame
        here="/scoreboard"
        toc={[
          ["evolution", "Agent pilot"],
          ["signals", "Signal translation"],
          ["repair-h", "Rule repair"],
          ["exploits-h", "Exploits refused"],
          ["views-h", "Lossless views"],
          ["speed-h", "Check time and size"],
          ["targets-h", "Targets from one source"],
          ["tools-h", "Who was measured"],
          ["model-h", "Model runs"],
        ]}
      >
        <PageHead title="The scoreboard">
          Try the <a href="/#views">language prototype</a>. Inspect the <a href={EVIDENCE}>experiments</a> and{" "}
          <a href={`${REPO}/tree/main/bench`}>compiler benchmarks</a> behind the numbers.
        </PageHead>
        {children}
      </ReadingFrame>
      <Footer />
    </>
  );
}

type Score = { correct: number; total: number; tokens: number; perThousand: number };
function Scores({ rows }: { rows: [React.ReactNode, Score][] }) {
  return (
    <div className={s.scroll}>
      <table className={s.table}>
        <thead><tr><th>view</th><th className={s.num}>exact</th><th className={s.num}>tokens</th><th className={`${s.num} ${s.wide}`}>per 1k tokens</th></tr></thead>
        <tbody>{rows.map(([label, score]) => (
          <tr key={String(score.tokens)}>
            <th scope="row">{label}</th><td className={s.num}>{score.correct}/{score.total}</td>
            <td className={s.num}>{score.tokens.toLocaleString("en-US")}</td><td className={`${s.num} ${s.wide}`}>{score.perThousand.toFixed(2)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

export function Pilot() {
  const { A, B, C } = pilot.outputs;
  const g = B.gate;
  return (
    <section aria-labelledby="evolution" className={s.section}>
      <h2 id="evolution" className={s.h2}>Can a language improve itself?</h2>
      <p className={s.stamp}>Agent pilot · Dec 14, 2026 · <a href={`${EVIDENCE}/syntax`}>Prompts, replies and grader</a></p>
      <p>The search made 128 random draws from the keywords and layout the compiler accepts, and all 128 passed the gate. To pass, six money programs had to read back to the same tree, and <code>typeshi check</code> had to pass the {g.sound} sound ones and refuse all {g.broken} broken ones with the code for what each breaks. The cheapest draw changed one thing: a record&apos;s fields go on one line. Then three fresh agent sessions each wrote the same {B.total} new programs: A in original typeshi, B in that cheapest layout, C in English.</p>
      <Scores rows={[["A · Original typeshi", A], [<>B · <code>{B.view}</code></>, B], ["C · English", C]]} />
      <p><strong>{((1 - B.tokens / A.tokens) * 100).toFixed(1)}% fewer tokens, same accuracy.</strong> Every typeshi answer had to parse to the exact program and pass <code>typeshi check</code>: A passed {A.compiles}/{A.total} and B {B.compiles}/{B.total}. Inside what the compiler accepts there is little to trim. Structured English used {((1 - C.tokens / A.tokens) * 100).toFixed(0)}% fewer tokens than typeshi, but <code>typeshi check</code> does not read it.</p>
      {followup.misses.length === 0
        ? <p><code>{B.view}</code> missed no programs, so the follow-up, which turns the compiler&apos;s messages on B&apos;s misses into one instruction for a fresh batch, had nothing to run.</p>
        : <>
          <h3 className={s.h3}>What changed with feedback?</h3>
          <p>The follow-up turns the compiler&apos;s and parser&apos;s messages on B&apos;s misses into one instruction for a fresh batch. <code>{B.view}</code> missed {followup.misses.length} programs.</p>
        </>}
      <p className={s.note}>One batch per session, the first reply saved. Exact means the entire parsed program matched and, for typeshi, the compiler passed it. Per 1k tokens is exact programs per thousand tokens. Tokens count the visible task and reply using <code>o200k_base</code>. This small grammar test measures neither billed usage nor general coding ability.</p>
    </section>
  );
}

export function Signals() {
  const result = signalResults();
  return (
    <section aria-labelledby="signals" className={s.section}>
      <h2 id="signals" className={s.h2}>Can strangers learn each other’s signals?</h2>
      <p className={s.stamp}>
        <a href="/lab">Try the experiment</a> ·{" "}
        <a href={`${REPO}/blob/main/site/scripts/translate.test.mjs`}>Replay the test</a>
      </p>
      <p>We trained {result.pairs} pairs to send an eight-light pattern. Each sender tried its partner and every other receiver, giving {result.swaps} swaps. Every pairing faced the same {result.test} unseen patterns. All eight lights had to match.</p>
      <div className={s.scroll}>
        <table className={s.table}>
          <thead><tr><th>Pairing</th><th>Exact on unseen patterns</th><th>Accuracy</th><th>Perfect on all {result.patterns}</th></tr></thead>
          <tbody>{result.rows.map(row => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              <td>{row.exact.toLocaleString("en-US")}/{row.total.toLocaleString("en-US")}</td>
              <td>{(100 * row.exact / row.total).toFixed(2)}%</td>
              <td>{row.perfect}/{row.pairings}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p>The selector sees all {result.train} training messages from one sender. It picks four that help tell the bits apart and asks the other sender for its signals on those same four patterns. One fixed shuffle per sender sets the random sample and breaks ties in selection.</p>
      <p>The translator assumes each output bit can copy or flip one input bit.</p>
      <p className={s.note}>The <a href={`${REPO}/blob/main/site/src/lib/signal-proof.ts`}>Lean proof</a> checks one frozen set of sender, translator and receiver tables across all {result.patterns} inputs. Training and the aggregate scores are outside that proof.</p>
    </section>
  );
}

export function Repair() {
  return (
    <section aria-labelledby="repair-h" className={s.section}>
      <h2 id="repair-h" className={s.h2}>Can compiler feedback repair a rule?</h2>
      <p className={s.stamp}>Synthetic test · Dec 13, 2026 · <a href={`${EVIDENCE}/repair`}>Replay the search</a></p>
      <p>We changed the week ending, seasonal adjustment or both in {repair.cases} copies of the <code>$LAYOFFS</code> rule. Each search tried up to {repair.maxAttempts} edits.</p>
      <div className={s.scroll}>
        <table className={s.table}>
          <thead><tr><th>Search</th><th>Repaired</th><th>Attempts</th></tr></thead>
          <tbody>
            <tr><td>Restart each time</td><td>{repair.control.repaired}/{repair.cases}</td><td>{repair.control.attempts}</td></tr>
            <tr><td>Keep edits that reduce errors</td><td>{repair.feedback.repaired}/{repair.cases}</td><td>{repair.feedback.attempts}</td></tr>
          </tbody>
        </table>
      </div>
      <p className={s.note}>The restart strategy can fix only one field. The other {repair.twoFields} cases require two edits. Both searches use the real compiler on one rule template. Neither uses a model.</p>
    </section>
  );
}

export function Refusals() {
  return (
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
              <thead><tr><th>exploit</th><th>lost</th><th>check</th><th>refused</th></tr></thead>
              <tbody>
                {ex.cases.map((c) => (
                  <tr key={c.exploit}><td>{c.exploit}</td><td>{c.lost}</td><td><code>{c.expected}</code></td><td>{c.matched ? "yes" : c.refused ? "other check" : "no"}</td></tr>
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
  );
}

export function Views() {
  return (
    <section aria-labelledby="views-h" className={s.section}>
      <h2 id="views-h" className={s.h2}>lossless views</h2>
      {rt ? (
        <>
          <Stamp run={rt} />
          <p>One money tree, three ways to read it: typeshi, English and JSON. A view ships only if every program, sound or broken, reads back to the same tree. A typeshi view also has to agree with the compiler.</p>
          <div className={s.scroll}>
            <table className={s.table}>
              <thead><tr><th>view</th><th className={s.num}>programs</th><th>lossless</th></tr></thead>
              <tbody>{rt.views.map((v) => <tr key={v.view}><td><code>{v.view}</code></td><td className={s.num}>{v.programs}</td><td>{yes(v.lossless)}</td></tr>)}</tbody>
            </table>
          </div>
          {rt.checker && (
            <>
              <p>
                {rt.checker.good.filter((g) => g.passes).length} of {rt.checker.good.length} sound programs pass <code>typeshi check</code>;{" "}
                {rt.checker.bad.filter((b) => b.matched).length} of {rt.checker.bad.length} broken ones are refused with the check for what they break.
              </p>
              <div className={s.scroll}>
                <table className={s.table}>
                  <thead><tr><th>refused with</th><th>program</th></tr></thead>
                  <tbody>{rt.checker.bad.map((b) => (
                    <tr key={b.tree}><td>{b.matched ? <code>{b.expect}</code> : b.refused ? `${b.codes.join(", ")}, not ${b.expect}` : `nothing, expected ${b.expect}`}<br />{b.property}</td><td><code>{b.tree}</code><br />{b.why}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            </>
          )}
        </>
      ) : <NotRun what="The round-trip run" needs="a clean run of node bench/run.mjs roundtrip" />}
    </section>
  );
}

export function Speed() {
  return (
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
  );
}

export function Targets() {
  return (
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
  );
}

export function Tools() {
  return (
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
  );
}

export function Models() {
  return (
    <section aria-labelledby="model-h" className={s.section}>
      <h2 id="model-h" className={s.h2}>model runs</h2>
      <h3 className={s.h3}>fixed in one try from the error alone</h3>
      {fx ? (<><Stamp run={fx} /><p>{JSON.stringify(fx.summary)}</p></>) : <NotRun what="14 tasks are ready: 6 fixtures and the 8 exploits, with a grader checked against reference fixes." needs="AI_GATEWAY_API_KEY or ANTHROPIC_API_KEY" />}
      <h3 className={s.h3}>AlgoVeri and VerifyThisBench</h3>
      {vf ? (<><Stamp run={vf} /><p>{JSON.stringify(vf.summary)}</p></>) : <NotRun what="AlgoVeri and VerifyThisBench have no published TypeShi pass rate. The VerifyThisBench adapter currently counts input rows." needs="a model key, pinned verifiers and a complete benchmark adapter" />}
      <h3 className={s.h3}>Live syntax benchmark</h3>
      <p>
        The <a href={`${REPO}/blob/main/bench/evolve/evolve.mjs`}>algorithm</a> mutates the grammar,
        using only keywords and layout the compiler accepts. Every example must translate back to the same
        program, and <code>typeshi check</code> must pass the sound ones and refuse the broken ones with the
        expected code. Then an agent tries each task in both
        the old and new syntax. Only an exact match counts. A variant wins if it produces more correct
        programs per 1,000 tokens across prompts and replies.
      </p>
      {ev ? (<><Stamp run={ev} /><p>{JSON.stringify(ev.summary)}</p></>) : (
        <p className={s.notrun}>
          <strong>Unmeasured.</strong> The original <a href={`${REPO}/tree/main/bench/generations`}>three generations</a> ran
          without a model. The separate <a href="#evolution">agent pilot</a> uses saved batches and a public tokenizer.
        </p>
      )}
    </section>
  );
}
