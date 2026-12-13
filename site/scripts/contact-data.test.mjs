import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { GET, dynamic } from "../src/app/api/contact/route.ts";
import { contactFiles } from "./contact-data.mjs";

const folder = new URL("../public/lab/contact/", import.meta.url);
const read = name => readFileSync(new URL(name, folder), "utf8");

test("the committed tasks and scores reproduce all 128 worlds and 3,072 translations", () => {
  const files = contactFiles();
  assert.deepEqual(readdirSync(folder).sort(), [...files.keys()].sort());
  for (const [name, text] of files) {
    assert.equal(read(name), text, `Stale ${name}. Run node scripts/contact-data.mjs from site.`);
  }
});

test("the static contact manifest points to every map and keeps held-out scores separate", async () => {
  assert.equal(dynamic, "force-static");
  const response = GET();
  assert.equal(response.headers.get("access-control-allow-origin"), "*");
  const guide = await response.json();
  const prefix = "https://typeshi.tickerz.com/lab/contact/";
  assert.equal(guide.protocol, "typeshi-contact-v1");
  assert.equal(guide.tasks, prefix + "tasks.json");
  assert.equal(guide.example, prefix + "0123.json");
  assert.equal(new Set(guide.maps).size, 24);
  const tasks = JSON.parse(read("tasks.json"));
  const identity = JSON.parse(read("0123.json"));
  assert.equal(tasks.length, 128);
  for (const [i, task] of tasks.entries()) {
    assert.deepEqual(Object.keys(task).sort(), ["examples", "seed"]);
    assert.equal(task.seed, i + 1);
    assert.equal(task.examples.length, 3);
  }
  for (const map of guide.maps) {
    assert.equal(map.split("").sort().join(""), "0123");
    assert.equal(guide.scores.replace("{map}", map), prefix + map + ".json");
    const rows = JSON.parse(read(map + ".json"));
    assert.equal(rows.length, tasks.length);
    for (const [i, row] of rows.entries()) {
      assert.equal(row.seed, tasks[i].seed);
      assert.equal(row.map, map);
      assert.equal(row.heldOut.total, 12800);
      assert.equal(row.route.total, 38400);
      for (const key of ["heldOut", "route"]) {
        assert.equal(row[key].baseline, identity[i][key].hits);
        assert.ok(Number.isInteger(row[key].hits) && row[key].hits >= 0 && row[key].hits <= row[key].total);
      }
    }
  }
});
