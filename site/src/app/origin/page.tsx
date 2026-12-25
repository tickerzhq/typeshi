// @generated from web/origin.shi by npm run web. Edit the .shi source.
import { Layout, Say, Learn, Taught } from "./Screen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  "path": "/origin",
  "title": "Origin",
  "description": "Type anything. Two AIs invent marks for it in your browser. One reads it back. A stranger hears nonsense."
});

export default function Page() {
  return (
    <Layout>
      <Say title={"Two AIs just invented this language. Type anything."} prompt={"Type anything"} partner={"Its partner hears"} stranger={"A stranger hears"} again={"Invent another language"} />
      <Learn title={"Now read one yourself."} />
      <Taught title={"Other AIs learned it the way you just did."} description={"Two AIs each invented a language. We swapped its symbols for random marks, so none could be guessed. Four other AIs saw only examples, then wrote 48 new programs. 46 worked. With the examples scrambled, none did. These are one AI’s twelve."} label={"Twelve programs one AI wrote. Eleven work."} source={{"href":"https://github.com/tickerzhq/tock/blob/main/bench/wordless/README.md","label":"Every answer, and the limits"}} next={{"href":"https://labs.tickerz.com","label":"See a whole population talk"}} />
    </Layout>
  );
}
