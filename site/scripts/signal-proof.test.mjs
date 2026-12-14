import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { signalProof } from "../src/lib/signal-proof.ts";
import { decode, encode, train, TRAIN } from "../src/lib/signals.ts";
import { learnTranslation } from "../src/lib/translate.ts";

const inputs = Array.from({ length: 256 }, (_, i) => i);
const a = train(1), b = train(2);
const send = inputs.map(i => encode(a.sender, i));
const convert = learnTranslation(TRAIN.map(i => [send[i], encode(b.sender, i)]));
const translate = inputs.map(convert);
const receive = inputs.map(i => decode(b.receiver, i));
const proof = signalProof(send, translate, receive);

test("signal tables preserve every byte and reject malformed inputs", () => {
  const encoded = [...proof.matchAll(/: Nat := 0x([0-9a-f]+)/g)];
  assert.deepEqual(encoded.map(m => [...Buffer.from(m[1], "hex")].reverse()), [send, translate, receive]);
  for (const bad of [send.slice(1), send.concat(1), new Array(256), ...[-1, 1.5, 256, NaN].map(b => send.with(0, b))]) {
    assert.throws(() => signalProof(send, bad, receive), RangeError);
  }
});

const lean = process.env.TYPESHI_LEAN;
test("Lean checks all 256 inputs and rejects a single wrong translation", {
  skip: lean ? false : "Set TYPESHI_LEAN to the Lean 4.36.0 executable",
}, () => {
  const dir = mkdtempSync(join(tmpdir(), "typeshi-signals-"));
  try {
    const file = join(dir, "Signals.lean");
    function check(source) {
      writeFileSync(file, source);
      const result = spawnSync(lean, [file], { encoding: "utf8", timeout: 30000 });
      if (result.error) throw result.error;
      return result;
    }
    const valid = check(proof);
    assert.equal(valid.status, 0, valid.stdout + valid.stderr);
    const last = send[255];
    const broken = check(signalProof(send, translate.with(last, translate[last] ^ 1), receive));
    assert.equal(broken.status, 1);
    assert.match(broken.stdout + broken.stderr, /decide.*is false/s);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
