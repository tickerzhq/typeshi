// The quantum exposure check (src/lib/quantum.mjs): address parsing, the one lookup, and the verdicts. No network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { classify, facts, lookup, p2pkScripthash, PROVIDERS, SOURCES, verdict } from "../src/lib/quantum.mjs";

const GENESIS_KEY =
  "04678afdb0fe5548271967f1a67130b7105cd6a828e03909a67962e0ea1f61deb649f6bc3f4cef38c4f35504e51ec112de5c384df7ba0b8d578a4c702b6bf11d5f";

test("every mainnet address type is read, with its checksum", async () => {
  const kinds = {
    "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa": "p2pkh",
    "3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy": "p2sh",
    bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq: "p2wpkh",
    bc1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3qccfmv3: "p2wsh",
    bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0: "p2tr",
    "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045": "eth",
    [GENESIS_KEY]: "p2pk",
  };
  for (const [a, kind] of Object.entries(kinds)) assert.equal((await classify(a)).kind, kind, a);
  // A one-character typo fails the checksum: never looked up as someone else's address.
  for (const a of ["1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNb", "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdr"]) {
    assert.match((await classify(a)).error, /checksum/);
  }
  assert.match((await classify("tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx")).error, /test network/);
  assert.match((await classify("  ")).error, /Paste/);
  assert.match((await classify("hello")).error, /isn't/);
});

test("a raw public key is looked up by its script hash", async () => {
  const script = Buffer.concat([Buffer.from([65]), Buffer.from(GENESIS_KEY, "hex"), Buffer.from([0xac])]);
  const want = Buffer.from(createHash("sha256").update(script).digest()).reverse().toString("hex");
  assert.equal(await p2pkScripthash(GENESIS_KEY), want);
  const l = await lookup(await classify(GENESIS_KEY));
  assert.equal(l.url, `https://mempool.space/api/scripthash/${want}`);
});

test("lookups go to the named providers, with no cookies and no referrer", async () => {
  const btc = await lookup(await classify("bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq"));
  assert.equal(btc.url, "https://mempool.space/api/address/bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq");
  const eth = await lookup(await classify("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045"));
  assert.equal(eth.url, PROVIDERS.eth.href);
  for (const l of [btc, eth]) {
    assert.equal(l.init.credentials, "omit");
    assert.equal(l.init.referrerPolicy, "no-referrer");
  }
  assert.deepEqual(
    JSON.parse(eth.init.body).map((r) => r.method),
    ["eth_getTransactionCount", "eth_getCode"],
  );
});

const stats = (funded, spent) => ({
  chain_stats: { funded_txo_count: funded, funded_txo_sum: funded * 1000, spent_txo_count: spent, spent_txo_sum: spent * 1000 },
  mempool_stats: { funded_txo_count: 0, funded_txo_sum: 0, spent_txo_count: 0, spent_txo_sum: 0 },
});

test("Bitcoin verdicts", async () => {
  const at = async (a, json) => {
    const c = await classify(a);
    return verdict(c, facts(c, json)).tier;
  };
  const wpkh = "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq";
  assert.equal(await at(wpkh, stats(3, 0)), "hidden");
  // 1A1zP1… is the HASH160 of the genesis key, which a P2PK output shows: a no-spend verdict must say what it can't see.
  const genesis = await classify("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa");
  const v = verdict(genesis, facts(genesis, stats(3, 0)));
  assert.doesNotMatch(v.headline + v.why, /still hidden|is hidden/);
  assert.match(v.why, /another address/);
  assert.equal(await at(wpkh, stats(3, 1)), "exposed");
  assert.equal(await at(wpkh, stats(0, 0)), "unused");
  assert.equal(await at("3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy", stats(2, 2)), "exposed");
  // Taproot and raw keys show the key whether or not they ever spent.
  assert.equal(await at("bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0", stats(1, 0)), "exposed");
  assert.equal(await at(GENESIS_KEY, stats(1, 0)), "exposed");
  // A spend still waiting in the mempool already shows the key.
  const pending = stats(1, 0);
  pending.mempool_stats.spent_txo_count = 1;
  assert.equal(await at(wpkh, pending), "exposed");
  assert.throws(() => facts({ chain: "btc" }, { error: "rate limited" }), /lookup_unreadable/);
});

test("Ethereum verdicts", async () => {
  const c = await classify("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045");
  const rpc = (nonce, code) => [
    { jsonrpc: "2.0", id: 2, result: code },
    { jsonrpc: "2.0", id: 1, result: nonce },
  ];
  assert.equal(verdict(c, facts(c, rpc("0x0", "0x"))).tier, "hidden");
  assert.equal(verdict(c, facts(c, rpc("0x5", "0x"))).tier, "exposed");
  assert.equal(verdict(c, facts(c, rpc("0x0", "0x6080604052"))).tier, "no-key");
  // EIP-7702: a delegated account is still run by its own key.
  const d = verdict(c, facts(c, rpc("0x2", "0xef0100" + "ab".repeat(20))));
  assert.equal(d.tier, "exposed");
  assert.match(d.why, /EIP-7702/);
  assert.throws(() => facts(c, { error: { code: -32005 } }), /lookup_unreadable/);
});

test("it never claims a time to break a key, and every source is dated", () => {
  const text = readFileSync(new URL("../src/lib/quantum.mjs", import.meta.url), "utf8")
    + readFileSync(new URL("../src/app/quantum/QuantumCheck.tsx", import.meta.url), "utf8")
    + readFileSync(new URL("../src/app/quantum/page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(text, /time to (hack|crack|break)/i);
  assert.doesNotMatch(text, /(hacked|cracked|broken) in \d/i);
  assert.doesNotMatch(text, /localStorage|sessionStorage|indexedDB|document\.cookie/);
  for (const s of SOURCES) {
    assert.match(s.date, /^\d{4}-\d{2}(-\d{2})?$/, s.id);
    assert.match(s.href, /^https:\/\//, s.id);
  }
  assert.deepEqual(
    SOURCES.map((s) => s.id),
    ["babbush-2026", "gidney-2025", "gri-2025", "nist-ir-8547"],
  );
});
