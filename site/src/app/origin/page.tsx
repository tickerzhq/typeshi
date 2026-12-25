// @generated from web/origin.shi by npm run web. Edit the .shi source.
import { Layout, Opening, Understood, Stranger, Listener, Taught, Next } from "./Screen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  "path": "/origin",
  "title": "Origin",
  "description": "Two neural networks invent a language on a clay tablet in your browser. Hand it to a stranger, then learn one an AI wrote."
});

export default function Page() {
  return (
    <Layout>
      <Opening title={"A language that doesn’t say anything."} description={"Two neural networks are inventing it on this page, right now."} next={{"href":"/origin#understood","label":"See who understands"}} />
      <Understood title={"At first, nobody understands."} after={"Then they do."} description={"One network sees a pattern and presses a mark. The other sees only the mark."} />
      <Stranger title={"Same marks. New listener."} description={"This network never met the first one."} clock={"A clock makes one sound. You hear tick, tock."} />
      <Listener title={"Now you’re the listener."} description={"An AI wrote this language. Nobody will explain it."} />
      <Taught title={"AIs taught it to each other."} description={"Four fresh AIs saw only examples. Each then wrote 12 new programs. One AI’s are here, and the pale rows work."} source={{"href":"https://github.com/tickerzhq/tock/blob/main/bench/wordless/README.md","label":"Every answer, and the limits"}} />
      <Next title={"What will they say next?"} description={"So far we chose what there is to talk about. Next, they choose."} primary={{"href":"/lab#agents","label":"Bring your AI"}} secondary={{"href":"/live","label":"Watch networks learn"}} />
    </Layout>
  );
}
