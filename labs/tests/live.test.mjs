import {test} from "node:test";
import assert from "node:assert/strict";
import {byConflicts, learner, TRIPS} from "../app/content/live.ts";

test("rates are hits over rounds times trips, per strategy", () => {
  const [row] = byConflicts({"1": {original: {n: 2, hits: TRIPS}, fresh: {n: 2, hits: TRIPS}, direct: {n: 2, hits: 0}, model: {n: 1, hits: TRIPS}}});
  assert.deepEqual(row, {conflicts: 1, rounds: 2, rates: {original: 50, fresh: 50, direct: 0, model: 100}});
});

test("the learner is scored against the best fixed rule in hindsight", () => {
  const r = learner([
    {total: 100, hits: {original: 10, fresh: 80, direct: 5, model: null, learned: 80}},
    {total: 100, hits: {original: 90, fresh: 60, direct: 5, model: 1, learned: 60}},
  ]);
  assert.deepEqual(r, {rounds: 2, learned: 70, hindsight: 85, matched: 1});
});
