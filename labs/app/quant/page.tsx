import {Bar,Chapters,End,Plate} from "../Plate";
import {blocks} from "../content/quant";
const title = "The quant layer · Tickerz Labs";
const description = "Can the Tickerz indexes be tested as trading signals yet? What worked, what did not, and the paper record that runs forward from December 16, 2026.";
export const metadata = {title, description, alternates: {canonical: "/quant", types: {"text/markdown": "/md/quant"}}, openGraph: {title, description, url: "/quant", images: ["/social.png"]}, twitter: {card: "summary_large_image", title, description, images: ["/social.png"]}};
export default function Quant() {
  return <><Bar/><main id="main">
    <Plate page="/quant" title="Can it predict?" go="#read" label="See what held up">What we tried as trading signals, and what held up.</Plate>
    <div id="read"><Chapters blocks={blocks}/></div>
  </main><End from="/quant"/></>;
}
