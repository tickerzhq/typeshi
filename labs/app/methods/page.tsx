import {rates,percentages} from "../rates";
import first from "../../public/transfer-first.json";
const readDay=new Date(first.read_at).toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric",timeZone:"UTC"});
const change=(g:number)=>g>0?g.toFixed(1)+"% lower":g<0?(-g).toFixed(1)+"% higher":"unchanged";
const title="How we test what agents remember · Tickerz Labs";
const description="What happened when two groups mixed in 128 simulated worlds, plus a running test of when to update a dictionary.";
export const metadata={title,description,alternates:{canonical:"/methods"},openGraph:{title,description,url:"/methods",images:["/social.png"]},twitter:{card:"summary_large_image",title,description,images:["/social.png"]}};
export default function Methods(){
  return <main className="frame methods">
    <a href="/">← Tickerz Labs</a>
    <h1>How the experiments work</h1>
    <h2 id="evolution">Who chooses the next experiment?</h2>
    <p>Granite sees the last result and proposes a new world, a change to what one agent sees, a prediction and a sequence of operations for typeshi to explore. If the idea repeats, fails validation or the model is unavailable, a search program changes an earlier idea.</p>
    <p>Each trial trains agents in 12 worlds with eight hidden cases each. We score the same agents before and after the change. We also train a group with only one possible signal. That gives the sender no way to pass information. These 96 scores share training runs. A single trial can suggest a follow-up, but it cannot establish a general law.</p>
    <p>The typeshi generator searches combinations of bit operations, including ones from earlier successes. It accepts shorter source only after checking every byte input against the original and passing the typeshi compiler. The live generator rechecks the answers before using any shortcut. A smaller file by itself says nothing about speed.</p>
    <p>Each shortcut includes a Lean proof you can run. The scheduled check runs the typeshi compiler and exhaustive comparisons. Lean runs separately. The optimizer only affects five-bit prediction programs. It has no permission to edit the repository, published measurements or settlement rules.</p>
    <a href="/api/runs">Recent trials ↗</a><a href="https://typeshi.tickerz.com/api/optimize">Active shortcuts ↗</a>
    <h2 id="signals">Can strangers understand each other?</h2>
    <p>We trained 4,096 sets of two pairs of tiny neural networks. Each sender learns to describe eight lights in eight bits. Each receiver tries to reconstruct all eight lights. We train on 192 patterns and test 64 others.</p>
    <p>We swap partners and compare examples picked at random with examples picked to tell bits apart. The translator pairs each output bit with the input bit or its inverse that fits best. The wider channel uses eight real numbers and a linear adapter. It carries more information per message.</p>
    <p>This works because the learned codes are often very similar once you rearrange the bits. We haven’t shown the same result for language models.</p>
    <a href="/neural.json">Neural data ↗</a><a href="/memory.json">Memory data ↗</a><a href="/audit.json">Rule checks ↗</a>
    <h2 id="transfer">Forecasting across publishers</h2>
    <p><a href="/virgil-replay.html">Check a forecast and replay revisions ↗</a> Compare the same forecasts against earlier and later targets. The payroll example uses monthly vintages. The industrial production example uses monthly vintages. The unemployment and CPI examples use quarterly vintages, which can already contain revisions.</p>
    <p><a href="/inheritance">Replay two models on exchange rates and time zones ↗</a> Count the checks each method needs to recover the right answer.</p>
    <a href="/virgil-revisions.json">Monthly verdicts ↗</a><a href="/virgil-reproduce.txt">Reproduction code ↗</a>
    <p>Each series counts public records by the date in its typeshi rule. We used the December 13 snapshot, including all 14 research series with a history. A day without a recorded count stays missing. Publishers can revise past rows. This replay cannot tell us what was available in real time.</p>
    <p>For each reported day, we kept observations dated at least seven days earlier. The baseline takes the 10th, 50th and 90th percentiles of the last 28 counts. The alternative averages each of those with its counterpart from the last eight matching weekdays. We require at least four matches.</p>
    <p>From June through August we scored weekdays and weekends separately. Each series with eight or more comparisons votes for the lower average pinball loss. A portal goes with its majority. Ties abstain. The alternative needs three supporting portals and more votes for than against, excluding the entire target portal.</p>
    <p>We froze those decisions for September through November. For each series we measured the percentage reduction in loss relative to its baseline, then averaged those percentages equally. Virgil tests the rule separately from published forecasts. These research counts cannot settle a market.</p>
    <h3 id="first-counts">First published counts</h3>
    <p>Research histories can include revisions, so we ran the same code on first published counts. Tickerz keeps each one with the day it was recorded, at <a href="https://tickerz.com/api/virgil/inputs">/api/virgil/inputs</a>, read on {readDay}. {first.research.withFirstCounts?first.research.withFirstCounts+" of the":"None of the"} {first.research.series} research series has a first published count there, so the published result cannot be checked on them yet.</p>
    <p>{first.withFirstCounts} daily Tickerz series have first published counts and {first.result.live.series} have enough to score from September to November. Much of their history was recorded weeks late and can include revisions, so we score only days recorded within seven days, forecast only from counts recorded seven days earlier and give the vote the same counts. The vote needs 3 portals with 8 June to August comparisons and found {first.liveVoters.weekday}, so every forecast kept recent counts.</p>
    <p>Always adding the same weekday lowered loss for {first.result.live.blendWins} of {first.result.live.series} series and gave {change(first.result.live.blendGain)} average loss than recent counts alone over {first.result.live.n} days. Scoring every recorded count, late or not, gives {change(first.result.sealed.blendGain)} average loss over {first.result.sealed.n} days, and the late counts can include revisions.</p>
    <a href="/transfer-first.json">First count scores ↗</a><a href="https://github.com/tickerzhq/typeshi/blob/main/labs/engine/first-counts.mjs">First count code ↗</a>
    <a href="/transfer.json">Votes and scores ↗</a><a href="https://tickerz.com/gym#transfer">Reality Gym ↗</a><a href="https://github.com/tickerzhq/typeshi/blob/main/labs/engine/transfer.mjs">Replay code ↗</a>
    <h2>When good advice goes stale</h2>
    <p>Imagine your GPS remembers every road perfectly. Then the city changes which streets are one way. A perfect memory of the old map can get you lost.</p>
    <p>We asked whether that happens to agents who evolve their own signals. In our simulation, the old dictionary got them through 87 trips out of 100. After half switched groups and 1,000 generations passed, it got them through 33. With no dictionary they completed 49. A fresh one got them to 92.</p>
    <h2>How much change is too much?</h2>
    <p>We repeated the same swap at seven sizes in 128 worlds. Here’s the percentage of successful trips 1,000 generations later.</p>
    <table aria-label="Successful trips by share exchanged after 1,000 generations"><thead><tr><th>Swapped</th><th>None</th><th>Old</th><th>Fresh</th></tr></thead>
      <tbody>{percentages.map((p,i)=><tr key={p}><th>{p}%</th>{rates[i].at(-1)!.map((v,j)=><td key={j}>{v.toFixed(2)}%</td>)}</tr>)}</tbody>
    </table>
    <p>When a quarter switched, the old dictionary did worse than no dictionary in just 2 of 128 worlds. At half, it did worse in 73. These are averages across simulations, and each simulated world can turn out differently.</p>
    <a href="/#research">Change the settings ↗</a><a href="/migration.json">Download data ↗</a>
    <h2>How a trip works</h2>
    <p>Two groups of 80 agents evolve apart for 120 generations. Agents that can give and follow directions are more likely to pass on their signals. A dictionary matches the most common signals for north, east and south. We keep west out of those examples.</p>
    <p>We swap members once instead of breeding that generation. Even at 0% we skip that breeding step. Then we test every sender and receiver across groups, both ways. A trip counts only if the receiver gets west and the next direction right. That’s 38,400 trips per world. Trips share agents, so they aren’t independent experiments.</p>
    <h2>Can a program learn when to update?</h2>
    <p>Every two minutes a timer requests a new world. Half the agents switch groups in even-numbered worlds. Nobody switches in odd ones. We test 120 generations later. These rounds are separate from the table above.</p>
    <p>Llama 3.3 70B sees the old code and three current examples. A code like 2031 translates signal 0 to 2, 1 to 0, 2 to 3 and 3 to 1. An invalid or missing answer stays blank.</p>
    <p>The program counts how many examples disagree with the old code. Before seeing the score, it picks the strategy with the best average in past rounds with that many disagreements. A tie with the fresh dictionary goes to that dictionary. The program learns from scores. Llama’s weights stay fixed.</p>
    <p>All four strategies face the same test. We keep the most recent 48 rounds and running totals. Anyone can try a code. Public requests don’t enter the running totals.</p>
    <p>This experiment tests four signals. We still don’t know whether a similar rule could tell an assistant when your preferences have changed.</p>
    <a href="/#rounds">See the rounds ↗</a><a href="/openapi.json">API ↗</a><a href="https://github.com/tickerzhq/typeshi/tree/main/labs">Source ↗</a>
  </main>
}
