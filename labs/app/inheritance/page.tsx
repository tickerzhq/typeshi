import { Bar, End, Plate } from "../Plate";
import Replay from "./Replay";
const title = "Checking the last answer · Tickerz Labs";
const description =
  "Replay exchange rates and time zone changes to see how many checks it takes to verify an old answer.";
export const metadata = {
  title,
  description,
  alternates: { canonical: "/inheritance" },
  openGraph: { title, description, url: "/inheritance" },
  twitter: { card: "summary", title, description },
};
export default function Inheritance() {
  return (
    <>
      <Bar />
      <main id="main">
        <Plate page="/inheritance" title="What does the next one inherit?" go="#replay" label="Replay it">
          An old answer is a place to start looking, not the truth.
        </Plate>
        <div id="replay"><Replay /></div>
      </main>
      <End from="/inheritance" />
    </>
  );
}
