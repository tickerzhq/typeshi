import {Bar,Chapters,End,Plate} from "../Plate";
import {blocks, description} from "../content/methods";
const title = "How we test what agents remember · Tickerz Labs";
export const metadata = {title, description, alternates: {canonical: "/methods", types: {"text/markdown": "/md/methods"}}, openGraph: {title, description, url: "/methods", images: ["/social.png"]}, twitter: {card: "summary_large_image", title, description, images: ["/social.png"]}};
export default function Methods() {
  return <><Bar/><main id="main">
    <Plate page="/methods" title="How we know." go="#read" label="Read how">Every number here can be run again.</Plate>
    <div id="read"><Chapters blocks={blocks}/></div>
  </main><End from="/methods"/></>;
}
