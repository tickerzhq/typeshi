import Glyph from "../Glyph";
import Blocks from "../content/Blocks";
import {blocks, title as heading, description} from "../content/methods";
const title = "How we test what agents remember · Tickerz Labs";
export const metadata = {title, description, alternates: {canonical: "/methods", types: {"text/markdown": "/md/methods"}}, openGraph: {title, description, url: "/methods", images: ["/social.png"]}, twitter: {card: "summary_large_image", title, description, images: ["/social.png"]}};
export default function Methods() {
  return <main className="frame methods">
    <a className="lab-back" href="/"><Glyph name="back"/>Tickerz Labs</a>
    <h1>{heading}</h1>
    <Blocks blocks={blocks}/>
  </main>;
}
