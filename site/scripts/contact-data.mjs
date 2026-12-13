// Rebuild the static score files with node --experimental-strip-types site/scripts/contact-data.mjs
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import spec from "../public/openapi.json" with { type: "json" };
import { score, task } from "../src/lib/contact.ts";
import { validCode } from "../src/lib/world-run.ts";

const maps = spec.components.schemas.SignalMap.enum;
const directory = new URL("../public/lab/contact/", import.meta.url);

export function contactFiles() {
  assert.equal(maps.length, 24);
  assert.equal(new Set(maps).size, 24);
  assert.ok(maps.every(map => typeof map === "string" && validCode(map)));
  const tasks = [];
  const scores = new Map(maps.map(map => [map, []]));
  // Keep the seed outermost so all 24 translations use the same cached snapshot.
  for (let seed = 1; seed <= 128; seed++) {
    tasks.push(task(seed));
    for (const [map, rows] of scores) rows.push(score(seed, map));
  }
  const json = rows => "[\n" + rows.map(row => JSON.stringify(row)).join(",\n") + "\n]\n";
  const files = new Map([["tasks.json", json(tasks)]]);
  for (const [map, rows] of scores) files.set(map + ".json", json(rows));
  return files;
}

if (import.meta.main) {
  const files = contactFiles();
  mkdirSync(directory, { recursive: true });
  for (const [name, text] of files) writeFileSync(new URL(name, directory), text);
  console.log(`Contact generated 128 tasks and ${maps.length} score files.`);
}
