// The quantum exposure check behind /quantum: which Bitcoin and Ethereum addresses have their public key on chain.
// Plain JavaScript with no imports, so the page and `node --test` (scripts/quantum.test.mjs) run the same code.
//
// Why the public key matters: Shor's algorithm on a large enough quantum computer turns an elliptic-curve public key
// (secp256k1, what Bitcoin and Ethereum sign with) into its private key. An address that is a hash of the key hides
// it until the owner spends; once a key is on chain, anyone can read it, at any time, forever.
//
// The page never stores or sends an address anywhere but the one public lookup the visitor starts, made from their
// own browser. This file does no network calls itself: it says what to ask (`lookup`) and reads the answer (`verdict`).

/** The dated sources the page cites. Each figure on the page comes from here; scripts/quantum.test.mjs pins them. */
export const SOURCES = [
  {
    id: "babbush-2026",
    who: "Babbush, Gidney, Boneh and others (Google Quantum AI)",
    date: "2026-03",
    title: "Securing Elliptic Curve Cryptocurrencies against Quantum Vulnerabilities",
    where: "arXiv:2603.28846; PRX Quantum, Aug 2026",
    href: "https://arxiv.org/abs/2603.28846",
    says: "Breaking a secp256k1 key, the curve Bitcoin and Ethereum use, takes at most 1,200 logical qubits and 90 million Toffoli gates: under 500,000 physical qubits on a superconducting design, running in minutes.",
  },
  {
    id: "gidney-2025",
    who: "Craig Gidney (Google Quantum AI)",
    date: "2025-05-21",
    title: "How to factor 2048 bit RSA integers with less than a million noisy qubits",
    where: "arXiv:2505.15917",
    href: "https://arxiv.org/abs/2505.15917",
    says: "RSA-2048 falls to under a million noisy qubits in under a week, down from 20 million qubits in the same author's 2019 estimate. Elliptic-curve keys need fewer.",
  },
  {
    id: "gri-2025",
    who: "Global Risk Institute and evolutionQ (Mosca, Piani)",
    date: "2026-03-09",
    title: "Quantum Threat Timeline Report 2025 (published Mar 2026)",
    where: "a survey of 26 experts",
    href: "https://globalriskinstitute.org/publication/quantum-threat-timeline-report-2025b/",
    says: "The experts put a quantum computer that breaks today's public-key cryptography at 28 to 49% likely within 10 years, and 51 to 70% within 15.",
  },
  {
    id: "nist-ir-8547",
    who: "NIST",
    date: "2026-10-27",
    title: "NIST IR 8547, Transition to Post-Quantum Cryptography Standards (final)",
    where: "csrc.nist.gov",
    href: "https://csrc.nist.gov/pubs/ir/8547/final",
    says: "ECDSA and EdDSA, the signatures wallets use, are deprecated after 2030 and disallowed after 2035 in NIST's standards.",
  },
];

/** Where a lookup goes. Both are free, keyless and answer browsers; their terms were read on 2026-12-07. */
export const PROVIDERS = {
  btc: {
    name: "mempool.space",
    href: "https://mempool.space/docs/api",
    terms: "https://mempool.space/terms-of-service",
  },
  eth: {
    name: "PublicNode",
    href: "https://ethereum-rpc.publicnode.com",
    terms: "https://www.publicnode.com/terms",
  },
};

const BECH32 = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function polymod(values) {
  const G = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let chk = 1;
  for (const v of values) {
    const top = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) if ((top >>> i) & 1) chk ^= G[i];
  }
  return chk >>> 0;
}

/** A segwit address (BIP-173 bech32 for v0, BIP-350 bech32m for v1+): { version, program } or null. */
export function decodeSegwit(addr) {
  const a = addr.toLowerCase();
  if (addr !== a && addr !== addr.toUpperCase()) return null;
  const sep = a.lastIndexOf("1");
  if (a.slice(0, sep) !== "bc" || a.length > 90 || a.length - sep - 1 < 7) return null;
  const data = [];
  for (const c of a.slice(sep + 1)) {
    const v = BECH32.indexOf(c);
    if (v < 0) return null;
    data.push(v);
  }
  const hrp = [...a.slice(0, sep)];
  const expanded = [...hrp.map((c) => c.charCodeAt(0) >> 5), 0, ...hrp.map((c) => c.charCodeAt(0) & 31)];
  const check = polymod([...expanded, ...data]);
  const version = data[0];
  if (check !== (version === 0 ? 1 : 0x2bc830a3)) return null;
  // 5-bit groups to bytes
  let acc = 0;
  let bits = 0;
  const program = [];
  for (const v of data.slice(1, -6)) {
    acc = (acc << 5) | v;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      program.push((acc >> bits) & 0xff);
    }
  }
  if (bits >= 5 || ((acc << (8 - bits)) & 0xff) !== 0) return null;
  if (version > 16 || program.length < 2 || program.length > 40) return null;
  if (version === 0 && program.length !== 20 && program.length !== 32) return null;
  return { version, program };
}

/** A base58check payload (version byte and hash) or null. The checksum needs sha256, so this is async. */
export async function decodeBase58Check(addr) {
  let n = 0n;
  for (const c of addr) {
    const v = BASE58.indexOf(c);
    if (v < 0) return null;
    n = n * 58n + BigInt(v);
  }
  const bytes = [];
  while (n > 0n) {
    bytes.unshift(Number(n & 0xffn));
    n >>= 8n;
  }
  for (const c of addr) {
    if (c !== "1") break;
    bytes.unshift(0);
  }
  if (bytes.length !== 25) return null;
  const body = new Uint8Array(bytes.slice(0, 21));
  const once = new Uint8Array(await crypto.subtle.digest("SHA-256", body));
  const twice = new Uint8Array(await crypto.subtle.digest("SHA-256", once));
  for (let i = 0; i < 4; i++) if (twice[i] !== bytes[21 + i]) return null;
  return { version: bytes[0], hash: bytes.slice(1, 21) };
}

const hexOf = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

/**
 * What a pasted string is. Returns { chain, kind, label, input } or { error }. Kinds: p2pk (a raw public key),
 * p2pkh, p2sh, p2wpkh, p2wsh, p2tr, and eth.
 */
export async function classify(raw) {
  const input = String(raw ?? "").trim();
  if (!input) return { error: "Paste a Bitcoin or Ethereum address." };
  if (/^0x[0-9a-fA-F]{40}$/.test(input)) {
    return { chain: "eth", kind: "eth", label: "Ethereum account", input: input.toLowerCase() };
  }
  if (/^(02|03)[0-9a-fA-F]{64}$/.test(input) || /^04[0-9a-fA-F]{128}$/.test(input)) {
    return { chain: "btc", kind: "p2pk", label: "Bitcoin public key (pay to public key)", input: input.toLowerCase() };
  }
  if (/^bc1/i.test(input)) {
    const s = decodeSegwit(input);
    if (!s) return { error: "That looks like a Bitcoin address, but its checksum is wrong. Check for a typo." };
    const a = input.toLowerCase();
    if (s.version === 0 && s.program.length === 20) return { chain: "btc", kind: "p2wpkh", label: "Native SegWit (P2WPKH)", input: a };
    if (s.version === 0) return { chain: "btc", kind: "p2wsh", label: "SegWit script (P2WSH)", input: a };
    if (s.version === 1 && s.program.length === 32) return { chain: "btc", kind: "p2tr", label: "Taproot (P2TR)", input: a };
    return { error: "That is a SegWit address of a version Bitcoin doesn't use yet." };
  }
  if (/^[13][1-9A-HJ-NP-Za-km-z]{24,34}$/.test(input)) {
    const b = await decodeBase58Check(input);
    if (!b) return { error: "That looks like a Bitcoin address, but its checksum is wrong. Check for a typo." };
    if (b.version === 0x00) return { chain: "btc", kind: "p2pkh", label: "Legacy (P2PKH)", input };
    if (b.version === 0x05) return { chain: "btc", kind: "p2sh", label: "Script hash (P2SH)", input };
  }
  if (/^(tb1|bcrt1|[mn2])/i.test(input)) return { error: "That is a test network address. Paste a mainnet one." };
  return { error: "That isn't a Bitcoin or Ethereum mainnet address we can read." };
}

/** Esplora's scripthash for a pay-to-public-key output: sha256 of the script, byte-reversed, hex. */
export async function p2pkScripthash(pubkeyHex) {
  const key = pubkeyHex.match(/../g).map((h) => parseInt(h, 16));
  const script = new Uint8Array([key.length, ...key, 0xac]);
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", script));
  return hexOf(h.reverse());
}

/** The one request a check makes: { url, init } for fetch. */
export async function lookup(c) {
  if (c.chain === "eth") {
    const body = JSON.stringify([
      { jsonrpc: "2.0", id: 1, method: "eth_getTransactionCount", params: [c.input, "latest"] },
      { jsonrpc: "2.0", id: 2, method: "eth_getCode", params: [c.input, "latest"] },
    ]);
    return {
      url: PROVIDERS.eth.href,
      init: { method: "POST", headers: { "content-type": "application/json" }, body, credentials: "omit", referrerPolicy: "no-referrer" },
    };
  }
  const path = c.kind === "p2pk" ? `scripthash/${await p2pkScripthash(c.input)}` : `address/${c.input}`;
  return { url: `https://mempool.space/api/${path}`, init: { credentials: "omit", referrerPolicy: "no-referrer" } };
}

/** What the lookup said, as plain facts. Throws on an answer it can't read, never guesses. */
export function facts(c, json) {
  if (c.chain === "eth") {
    const byId = Object.fromEntries((Array.isArray(json) ? json : []).map((r) => [r.id, r]));
    const nonce = byId[1]?.result;
    const code = byId[2]?.result;
    if (typeof nonce !== "string" || typeof code !== "string") throw new Error("lookup_unreadable");
    return { sent: Number(BigInt(nonce)), contract: code !== "0x" && !/^0xef0100/i.test(code), delegated: /^0xef0100/i.test(code) };
  }
  const chain = json?.chain_stats;
  const pool = json?.mempool_stats;
  if (!chain || typeof chain.spent_txo_count !== "number") throw new Error("lookup_unreadable");
  return {
    spent: chain.spent_txo_count + (pool?.spent_txo_count ?? 0),
    received: chain.funded_txo_count + (pool?.funded_txo_count ?? 0),
    balanceSats: chain.funded_txo_sum - chain.spent_txo_sum + ((pool?.funded_txo_sum ?? 0) - (pool?.spent_txo_sum ?? 0)),
  };
}

const MOVE_BTC = [
  "In your wallet, make a new receiving address that has never sent coins. A native SegWit address (bc1q, 42 characters) keeps its key behind a hash until it spends.",
  "Send everything there in one transaction. Leave nothing behind on the old address.",
  "From then on, spend from an address only when you move all of it, with any change going to another new address. Most wallets do this for you.",
];

/**
 * The verdict: { tier, headline, why, steps }. tier is "exposed" (the key is on chain now), "hidden" (behind a hash
 * until the first spend), "no-key" (a contract: no private key of its own) or "unused".
 */
export function verdict(c, f) {
  if (c.chain === "eth") {
    if (f.contract) {
      return {
        tier: "no-key",
        headline: "A contract: no private key of its own.",
        why: "Contracts are run by code, not a key. What matters is the accounts that control it: an owner, a multisig's signers or a wallet's guardian. Check those.",
        steps: ["Paste each account that can move this contract's funds, and check it on its own."],
      };
    }
    if (f.sent > 0) {
      return {
        tier: "exposed",
        headline: "The public key is on chain.",
        why: `This account has sent ${f.sent.toLocaleString("en-US")} transaction${f.sent === 1 ? "" : "s"}. Every Ethereum transaction carries a signature that gives away the sender's public key, so anyone can read it from the chain.${f.delegated ? " It also delegates to contract code (EIP-7702), but its own key still controls it." : ""}`,
        steps: [
          "Make a new account in your wallet and don't send anything from it. Its key stays hidden until its first transaction.",
          "Move what you want to keep there. Fund its gas from elsewhere only when you finally move it on.",
          "Watch Ethereum's post-quantum plans; they may ask accounts with an exposed key to move.",
        ],
      };
    }
    return {
      tier: "hidden",
      headline: "This account hasn't shown its key.",
      why: "It has never sent a transaction. An Ethereum address is a hash of the public key, so the key appears on chain only with the first transaction it sends. If the same key ever signed anywhere else, it is out already; this check can't see that.",
      steps: [
        "Receiving is safe: it doesn't reveal the key.",
        "The first transaction you send reveals it. Plan to send rarely from an account that holds a lot.",
      ],
    };
  }
  if (c.kind === "p2pk") {
    return {
      tier: "exposed",
      headline: "The public key is on chain.",
      why: "Pay to public key puts the key itself in the output. It was the first way bitcoin was paid, used by early mining rewards, and the key has been readable since the coins arrived.",
      steps: MOVE_BTC,
    };
  }
  if (c.kind === "p2tr") {
    return {
      tier: "exposed",
      headline: "The public key is on chain.",
      why: "A Taproot address is the public key itself (BIP-341), tweaked but usable for a key-path spend. It is readable from the address, whether or not it has ever spent.",
      steps: [
        ...MOVE_BTC.slice(0, 2),
        "Bitcoin developers are discussing an output type that hides the key again (BIP-360, a draft).",
      ],
    };
  }
  if (f.spent > 0) {
    const script = c.kind === "p2sh" || c.kind === "p2wsh";
    return {
      tier: "exposed",
      headline: script ? "The script, and almost surely its keys, are on chain." : "The public key is on chain.",
      why: script
        ? `This address has spent ${f.spent.toLocaleString("en-US")} time${f.spent === 1 ? "" : "s"}. Spending a script address publishes the script, and nearly every script names the public keys that may sign. Any coins still on it are behind keys anyone can read.`
        : `This address has spent ${f.spent.toLocaleString("en-US")} time${f.spent === 1 ? "" : "s"}. Spending puts the public key on chain, and any coins still on the address sit behind it.`,
      steps: MOVE_BTC,
    };
  }
  if (f.received === 0) {
    return {
      tier: "unused",
      headline: "Nothing here yet.",
      why: "This address has never received or spent, so it hasn't shown its key. The same key could still be on chain through another address.",
      steps: ["Use it once: receive, then later move everything out in one go."],
    };
  }
  return {
    tier: "hidden",
    headline: "This address hasn't shown its key.",
    why:
      (c.kind === "p2sh" || c.kind === "p2wsh"
        ? "It has never spent. It is a hash of a script, so the keys inside stay out of sight until the first spend from it."
        : "It has never spent. It is a hash of the public key, so this address shows the key only when it spends.") +
      " The same key can be on chain through another address: an early pay-to-public-key output, or the same key used for a legacy and a SegWit address. This check can't see that.",
    steps: [
      "Keep it that way: don't spend from it until you move everything at once to a new address.",
      "When you do spend, the key is visible while the transaction waits for a block. A fast enough quantum computer could race it; no such machine exists yet.",
    ],
  };
}
