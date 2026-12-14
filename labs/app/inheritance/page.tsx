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
    <main>
      <Replay />
    </main>
  );
}
