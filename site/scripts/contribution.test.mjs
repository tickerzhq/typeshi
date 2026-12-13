import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import test from "node:test";
import { checkContribution, parseContribution } from "../src/lib/contribution.ts";
import { learnTranslation } from "../src/lib/translate.ts";

const guide = JSON.parse(readFileSync(new URL("../public/lab/join.json", import.meta.url), "utf8"));
const { body, data } = guide.example;
const marker = "typeshi-signal-v1=";
const bytes = Array.from({ length: 256 }, (_, x) => x);
const example = bytes.map(x => x ^ 85);
const digest = table => createHash("sha256").update(Buffer.from(table)).digest("hex");

test("the public example is reproducible and uses one exact marker line", () => {
  assert.equal(guide.submission.marker, marker);
  assert.equal(body, marker + data.encoding);
  assert.equal(guide.example.file, "site/experiments/signals/" + digest(example) + ".json");
  for (const text of [body, "title\n" + body + "\nend", "title\r\n" + body + "\r\nend"]) {
    assert.deepEqual(parseContribution(text), example);
  }
  const training = guide.challenge.trainingInputs;
  assert.deepEqual(training, [216, 131, 204, 235, 94, 57, 79, 178, 143, 87, 64, 234, 65, 218, 224, 142]);
  const decode = learnTranslation(training.map(x => [example[x], x]));
  assert.equal(bytes.filter(x => !training.includes(x) && decode(example[x]) === x).length, 240);
});

test("ignore malformed, duplicate, oversized, identity and non-bijective submissions", () => {
  for (const input of [
    null, "", {}, body.slice(0, -1), body + "0", " " + body, body + " ", body + "\r",
    body + "\n" + body, marker + "bad\n" + body, body + "\n" + "x".repeat(65536),
    marker + data.encoding.toUpperCase(), marker + "g".repeat(512),
    marker + "00".repeat(256), marker + Buffer.from(bytes).toString("hex"),
  ]) assert.equal(parseContribution(input), null);
  assert.equal(checkContribution(example), true);
  for (const table of [null, bytes, new Array(256), example.slice(1), [...example, 0]]) {
    assert.equal(checkContribution(table), false);
  }
  for (const value of [1.5, -1, 256, NaN, "85", example[1]]) {
    assert.equal(checkContribution([value, ...example.slice(1)]), false);
  }
});

function verifyArtifact(filename, text) {
  assert.match(text, /^\s*\{\s*"encoding"\s*:\s*"[0-9a-f]{512}"\s*\}\s*$/);
  const table = parseContribution(marker + JSON.parse(text).encoding);
  assert.ok(table);
  assert.equal(filename, digest(table) + ".json");
}

test("artifact filenames hash raw bytes and files contain only an encoding", () => {
  const filename = guide.example.file.split("/").at(-1);
  verifyArtifact(filename, JSON.stringify(data));
  assert.throws(() => verifyArtifact("0".repeat(64) + ".json", JSON.stringify(data)));
  assert.throws(() => verifyArtifact(filename, JSON.stringify({ ...data, note: "extra" })));
  assert.throws(() => verifyArtifact(filename, JSON.stringify({ encoding: "00".repeat(256) })));
});

const directory = new URL("../experiments/signals/", import.meta.url);
if (existsSync(directory)) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (!entry.name.endsWith(".json")) continue;
    test("signal artifact " + entry.name, () => {
      assert.ok(entry.isFile());
      assert.match(entry.name, /^[0-9a-f]{64}\.json$/);
      const path = new URL(entry.name, directory);
      assert.ok(statSync(path).size <= 4096);
      verifyArtifact(entry.name, readFileSync(path, "utf8"));
    });
  }
}
