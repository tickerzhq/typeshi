import Blocks from "../content/Blocks";
import {title as heading, question, answer, table, note, proof, sources} from "../content/quant";
const title = "The quant layer · Tickerz Labs";
const description = "Can the Tickerz indexes be tested as trading signals yet? What worked, what did not, and the paper record that runs forward from December 16, 2026.";
export const metadata = {title, description, alternates: {canonical: "/quant", types: {"text/markdown": "/md/quant"}}, openGraph: {title, description, url: "/quant", images: ["/social.png"]}, twitter: {card: "summary_large_image", title, description, images: ["/social.png"]}};
export default function Quant() {
  return <main className="frame methods">
    <a href="/">← Tickerz Labs</a>
    <h1>{heading}</h1>
    <Blocks blocks={[{p: question}, {p: answer}, table, {p: note}, ...proof, {links: sources}]}/>
  </main>;
}
