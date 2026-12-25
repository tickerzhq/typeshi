import {Bar,Chapters,End,Plate} from "../Plate";
import {title as heading, description, proven} from "../content/proven";
import Counter from "./Counter";

const title = heading + " · Tickerz Labs";
// Kept out of search and unlinked until it is reviewed.
export const metadata = {title, description, robots: {index: false, follow: false}, alternates: {canonical: "/proven"}};

export default function Proven() {
  return <><Bar/><main id="main">
    <Plate page="/proven" title="A count that brings its proof." go="#try" label="Pick a day">A tiny program, and a proof that its count is right for any file.</Plate>
    <div id="try" className="frame methods proven"><p>{description}</p><Counter/></div>
    <Chapters blocks={proven}/>
  </main><End from="/quant"/></>;
}
