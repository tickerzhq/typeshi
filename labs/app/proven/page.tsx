import Glyph from "../Glyph";
import Blocks from "../content/Blocks";
import {title as heading, description, proven} from "../content/proven";
import Counter from "./Counter";

const title = heading + " · Tickerz Labs";
// Kept out of search and unlinked until it is reviewed.
export const metadata = {title, description, robots: {index: false, follow: false}, alternates: {canonical: "/proven"}};

export default function Proven() {
  return <main className="frame methods proven">
    <a className="lab-back" href="/"><Glyph name="back"/>Tickerz Labs</a>
    <h1>{heading}</h1>
    <p>{description}</p>
    <Counter/>
    <Blocks blocks={proven}/>
  </main>;
}
