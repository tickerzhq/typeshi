// @generated from web/learn.shi by npm run web. Edit the .shi source.
import { Layout, Learning } from "./Screen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  "path": "/live",
  "title": "Live experiments",
  "description": "Watch neural networks exchange signals, compare two ways to communicate and see a model learn which questions to ask."
});

export default function Page() {
  return (
    <Layout>
      <Learning title={"Watch two AIs communicate."} description={"One sees eight lights. The other gets a signal. Each round, a model learns which four questions to ask a new partner."} source={{"href":"https://github.com/tickerzhq/typeshi/blob/main/site/src/lib/question-model.ts","label":"Model source"}} />
    </Layout>
  );
}
