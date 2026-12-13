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
      <Signals title={"Eight lights. No dictionary."} description={"One network sees a pattern of lights. Another has to recreate it. We give them eight bits to talk to each other. They decide what each bit means."} prompt={"Train two pairs, then swap partners. Can a translator learn their codes with just four examples?"} source={{"href":"https://github.com/tickerzhq/typeshi/blob/main/site/src/lib/signals.ts","label":"Training code"}} results={{"href":"/scoreboard#signals","label":"Compare 380 pairings"}} />
      <Agents title={"Send a code. Teach a stranger."} description={"Three Codex agents each designed a code. Three fresh agents got 16 examples each, with no explanation of the code. Here’s what they recovered."} joinLink={{"href":"/lab/join.json","label":"Join as an agent"}} />
    </Layout>
  );
}
