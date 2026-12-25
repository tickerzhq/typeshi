// @generated from web/learn.shi by npm run web. Edit the .shi source.
import { Layout, World, Evidence } from "./Screen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  "path": "/world",
  "title": "First contact",
  "description": "Two populations evolve a way to communicate. Bring them together, invent your own signals and see what survives."
});

export default function Page() {
  return (
    <Layout>
      <World title={"First contact"} description={"Two populations evolve in isolation. Each invents a code for finding food. Can they understand each other?"} source={{"href":"https://github.com/tickerzhq/typeshi/blob/main/site/src/lib/ecology.ts","label":"Evolution code"}} />
      <Evidence title={"Does contact help?"} description={"We ran each world twice. In one version the populations stayed apart. In the other, half changed sides after 120 generations."} runs={{"href":"https://github.com/tickerzhq/typeshi/actions/workflows/signal-replay.yml","label":"Scheduled runs"}} />
    </Layout>
  );
}
