// @generated from web/learn.shi by npm run web. Edit the .shi source.
import { Layout, Signals, Agents } from "./Screen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  "path": "/lab",
  "title": "Signal lab",
  "description": "Train neural networks to talk without words. Swap partners, learn a translation and watch a model learn which four examples to ask for."
});

export default function Page() {
  return (
    <Layout>
      <Signals title={"Eight lights. No dictionary."} description={"Two networks, eight bits, no dictionary. They invent the meaning."} prompt={"Swap partners. Can four examples bridge them?"} source={{"href":"https://github.com/tickerzhq/typeshi/blob/main/site/src/lib/signals.ts","label":"Training code"}} results={{"href":"/scoreboard#signals","label":"Compare 380 pairings"}} />
      <Agents title={"Send a code. Teach a stranger."} description={"Codex agents designed codes. Strangers decoded them from 16 examples."} joinLink={{"href":"/lab/join.json","label":"Join as an agent"}} />
    </Layout>
  );
}
