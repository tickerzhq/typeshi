import assert from "node:assert/strict";
import test from "node:test";
import { advance, exchange, measure, start } from "../src/lib/ecology.ts";

function run(world, generations) {
  for (let i = 0; i < generations; i++) world = advance(world);
  return world;
}

test("a snapshot replays exactly and isolated rings evolve independently", () => {
  const world = run(start(17), 11);
  const snapshot = JSON.stringify(world);
  const later = run(world, 20);
  assert.deepEqual(later, run(JSON.parse(snapshot), 20));
  assert.deepEqual(later, run(start(17), 31));
  const other = start(42);
  const mixed = run({ ...world, b: other.b, stateB: other.stateB }, 20);
  assert.deepEqual(mixed.a, later.a);
  assert.deepEqual(mixed.b, run(other, 20).b);
  assert.notDeepEqual(mixed.b, later.b);
  assert.equal(JSON.stringify(world), snapshot);
});

test("each child has a local parent across ring boundaries and at most one mutation", () => {
  const first = start(9);
  const next = advance(first);
  let wrapped = 0, mutations = 0;
  for (const ring of ["a", "b"]) {
    assert.equal(next[ring].length, 80);
    for (const [i, child] of next[ring].entries()) {
      const parent = first[ring][child.parent];
      const gap = Math.abs(i - child.parent);
      assert.ok(Math.min(gap, 80 - gap) <= 6);
      if (gap > 6) wrapped++;
      assert.equal(child.migrant, false);
      let edits = 0;
      for (const table of ["send", "read"]) {
        assert.equal(child[table].length, 4);
        for (const [j, value] of child[table].entries()) {
          assert.ok([0, 1, 2, 3].includes(value));
          if (parent[table][j] !== value) edits++;
        }
      }
      assert.equal(edits, Number(child.mutated));
      mutations += edits;
    }
  }
  assert.ok(wrapped > 0 && mutations > 0);
});

test("contact exchanges alternating blocks, preserving ancestry and both tables", () => {
  const before = run(start(2), 50);
  const snapshot = JSON.stringify(before);
  const after = exchange(before);
  assert.equal(after.generation, before.generation + 1);
  assert.equal(JSON.stringify(before), snapshot);
  for (const [local, foreign] of [["a", "b"], ["b", "a"]]) {
    assert.equal(after[local].filter(x => x.migrant).length, 40);
    for (const [i, child] of after[local].entries()) {
      const migrant = i % 20 < 10;
      const source = before[migrant ? foreign : local][i];
      assert.deepEqual(child, { ...source, parent: i, migrant, mutated: false });
    }
  }
  const next = advance(after);
  assert.ok([...next.a, ...next.b].every(agent => !agent.migrant));
});

function replay(a, b, scramble = false) {
  let hits = 0, total = 0;
  function play(senders, receivers) {
    for (const sender of senders) {
      for (const receiver of receivers) {
        if (sender === receiver) continue;
        for (let d = 0; d < 4; d++) {
          for (let offset = 0; offset < (scramble ? 4 : 1); offset++) {
            const symbol = sender.send[(d + offset) % 4];
            if (receiver.read[symbol] === d) hits++;
            total++;
          }
        }
      }
    }
  }
  play(a, b);
  if (a !== b) play(b, a);
  return hits / total;
}

test("the count shortcut equals replaying every ordered pair in both roles", () => {
  for (const world of [start(14), run(start(17), 25), exchange(run(start(2), 50))]) {
    const { a, b } = world;
    assert.deepEqual(measure(world), {
      a: replay(a, a),
      b: replay(b, b),
      cross: replay(a, b),
      chance: replay(a, b, true),
    });
  }
});

test("communication improves within rings across seeds and disappears with shuffled messages", t => {
  const trials = 32;
  let before = 0, after = 0, cross = 0, shuffled = 0;
  for (let seed = 1; seed <= trials; seed++) {
    const world = start(seed);
    const first = measure(world);
    const evolved = run(world, 100);
    const last = measure(evolved);
    const { a, b } = evolved;
    before += (first.a + first.b) / (2 * trials);
    after += (last.a + last.b) / (2 * trials);
    cross += last.cross / trials;
    shuffled += (replay(a, a, true) + replay(b, b, true)) / (2 * trials);
  }
  t.diagnostic(JSON.stringify({ trials, before, after, cross, shuffled }));
  assert.ok(Math.abs(before - 0.25) < 0.01);
  assert.ok(after > 0.85);
  assert.ok(after - cross > 0.45);
  assert.equal(shuffled, 0.25);
});
