import { CARD, card } from "@/lib/card";

export const alt =
  "Your key on chain: paste a Bitcoin or Ethereum address and see whether its public key is already readable, or still hidden behind a hash.";
export const size = CARD;
export const contentType = "image/png";

export default function Image() {
  return card({
    path: "/quantum",
    title: "your key on chain.",
    lede: "paste an address. see if a quantum computer could read its key.",
    terminal: {
      caption: "what the chain shows",
      lines: [
        { text: [{ text: "bc1p… taproot      " }, { text: "key on chain", tone: "muted" }] },
        { text: [{ text: "1… spent before    " }, { text: "key on chain", tone: "muted" }] },
        { text: [{ text: "bc1q… never spent  " }, { text: "key behind a hash", tone: "muted" }] },
        { text: [{ text: "0x… sent a tx      " }, { text: "key on chain", tone: "muted" }] },
      ],
      size: 24,
    },
  });
}
