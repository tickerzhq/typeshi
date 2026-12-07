import type { Metadata } from "next";
import Footer from "@/components/Footer";
import ReadingFrame from "@/components/ReadingFrame";
import PageHead from "@/components/PageHead";
import { PROVIDERS, SOURCES } from "@/lib/quantum.mjs";
import { pageMeta } from "@/lib/meta";
import QuantumCheck from "./QuantumCheck";
import s from "./quantum.module.css";

export const metadata: Metadata = pageMeta({
  path: "/quantum",
  title: "your key on chain",
  description:
    "Paste a Bitcoin or Ethereum address and see whether its public key is already on chain, where a future quantum computer could read it, or still hidden behind a hash. Runs in your browser; the address never reaches us.",
});

const source = (id: string) => SOURCES.find((x) => x.id === id)!;
const year = (d: string) => d.slice(0, 4);

const TYPES: [string, string, string][] = [
  ["Pay to public key (P2PK)", "early mining rewards", "always: the key is the output"],
  ["Taproot (bc1p…)", "since 2021", "always: the address is the key"],
  ["Legacy (1…), native SegWit (bc1q…)", "most wallets", "once the address has spent"],
  ["Script (3…, long bc1q…)", "multisig, wrapped SegWit", "once spent: the script names its keys"],
  ["Ethereum account (0x…)", "every wallet", "once it has sent a transaction"],
];

export default function QuantumPage() {
  return (
    <>
      <ReadingFrame
        here="/quantum"
        toc={[
          ["check-h", "Check an address"],
          ["what-h", "What it looks for"],
          ["when-h", "What the estimates say"],
          ["never-h", "What it never says"],
          ["count-h", "How much is exposed"],
        ]}
      >
        <PageHead title="your key on chain.">
          A quantum computer running Shor&apos;s algorithm could turn a public key into its private key. Most addresses
          hide the key behind a hash until it is used.
        </PageHead>

        <section aria-labelledby="check-h" className={s.section}>
          <h2 id="check-h" className="visually-hidden">
            Check an address
          </h2>
          <QuantumCheck />
        </section>

        <section aria-labelledby="what-h" className={s.section}>
          <h2 id="what-h" className={s.h2}>
            What it looks for
          </h2>
          <p className={s.sub}>
            Bitcoin and Ethereum both sign with the secp256k1 curve. What differs is when the public key becomes
            readable to anyone.
          </p>
          <ul className={s.types}>
            {TYPES.map(([a, who, when]) => (
              <li key={a}>
                <b>{a}</b>
                <span>{who}</span>
                <span>
                  <span className="visually-hidden">Key on chain: </span>
                  {when}
                </span>
              </li>
            ))}
          </ul>
          <p className={s.sub}>
            Lookups come from public chain data: Bitcoin from{" "}
            <a href={PROVIDERS.btc.href}>{PROVIDERS.btc.name}</a>, Ethereum from{" "}
            <a href={PROVIDERS.eth.href}>{PROVIDERS.eth.name}</a>. Terms read Dec 7 2026:{" "}
            <a href={PROVIDERS.btc.terms}>{PROVIDERS.btc.name}</a>, <a href={PROVIDERS.eth.terms}>{PROVIDERS.eth.name}</a>.
          </p>
        </section>

        <section aria-labelledby="when-h" className={s.section}>
          <h2 id="when-h" className={s.h2}>
            What the estimates say
          </h2>
          <p className={s.sub}>
            No quantum computer today can do this. The size of the machine it would take keeps falling, and the people
            who track it put 28 to 49% odds on the next 10 years.
          </p>
          <ul className={s.sources}>
            {SOURCES.map((x) => (
              <li key={x.id}>
                <p className={s.says}>{x.says}</p>
                <p className={s.cite}>
                  <a href={x.href}>{x.title}</a>, {x.who}, {x.where}.{" "}
                  <time dateTime={x.date}>{x.date}</time>
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="never-h" className={s.section}>
          <h2 id="never-h" className={s.h2}>
            What it never says
          </h2>
          <ul className={s.plain}>
            <li>
              A time. Estimates keep falling: under half a million physical qubits for a secp256k1 key in{" "}
              {year(source("babbush-2026").date)}. Anyone who gives you a countdown is guessing.
            </li>
            <li>Advice. It shows what the chain shows. What you do with your money is yours to decide.</li>
            <li>
              Your address, to anyone but the explorer your browser asks. We never receive or store it; Vercel
              Analytics counts page views only.
            </li>
          </ul>
        </section>

        <section aria-labelledby="count-h" className={s.section}>
          <h2 id="count-h" className={s.h2}>
            How much is exposed
          </h2>
          <p className={s.sub}>
            Tickerz counts the bitcoin sitting in outputs that show their key, under a published rule, in{" "}
            <a href="https://tickerz.com/research/quantum-exposed-bitcoin">its quantum study</a>.
          </p>
        </section>
      </ReadingFrame>
      <Footer />
    </>
  );
}
