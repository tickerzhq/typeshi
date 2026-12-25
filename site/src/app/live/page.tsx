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
      <Learning title={"Watch two AIs talk."} description={"Like two halves of one split bone, only the right pair fits."} source={{"href":"https://github.com/tickerzhq/tock/blob/main/site/src/lib/question-model.ts","label":"Model source"}} />
    </Layout>
  );
}
