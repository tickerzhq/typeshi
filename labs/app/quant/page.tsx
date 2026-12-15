import Glyph from "../Glyph";
import Blocks from "../content/Blocks";
import {title as heading, blocks} from "../content/quant";
const title = "The quant layer · Tickerz Labs";
const description = "Can the Tickerz indexes be tested as trading signals yet? What worked, what did not, and the paper record that runs forward from December 16, 2026.";
export const metadata = {title, description, alternates: {canonical: "/quant", types: {"text/markdown": "/md/quant"}}, openGraph: {title, description, url: "/quant", images: ["/social.png"]}, twitter: {card: "summary_large_image", title, description, images: ["/social.png"]}};
export default function Quant() {
  return <main className="frame methods">
    <a className="lab-back" href="/"><Glyph name="back"/>Tickerz Labs</a>
    <h1>{heading}</h1>
    <Blocks blocks={blocks}/>
  </main>;
}
