import { discover, target, type Era, type Genome } from "./genesis.ts";
import { synthesize } from "./genesis-code.ts";
import { fingerprint, library, signature } from "./rewrites.ts";

export type Design = Genome & { treatment: string; predict: "up" | "down" | "tie"; ops: string };
export function validDesign(d: Design) {
  return (
    d &&
    [d.law, d.goal].every((n) => Number.isInteger(n) && n >= 0 && n <= 255) &&
    [1, 2, 4, 8].includes(d.symbols) &&
    typeof d.treatment === "string" &&
    /^[LCABRE]{1,5}$/.test(d.treatment) &&
    ["up", "down", "tie"].includes(d.predict) &&
    typeof d.ops === "string" &&
    /^[&|^]{1,4}$/.test(d.ops)
  );
}

// Transform the receiver's private view without changing the ground truth,
// training split, or sender. The order of operations matters.
export function intervene(view: number, treatment: string) {
  for (const instruction of treatment) {
    switch (instruction) {
      case "L":
        view = ((view & 1) << 2) | (view & 2) | (view >> 2);
        break;
      case "C":
        view ^= 2;
        break;
      case "A":
        view ^= 4;
        break;
      case "B":
        view ^= 1;
        break;
      case "R":
        view = (view >> 1) | ((view & 1) << 2);
        break;
      case "E":
        view &= 3;
        break;
      default:
        throw new RangeError("Unknown intervention");
    }
  }
  return view;
}

const windows = Array.from({ length: 32 }, (_, i) => i);
function answers(era: Era, treatment = "") {
  const { send, read } = era.culture;
  return windows.map((x) => read[8 * send[x >> 2] + intervene(x & 7, treatment)]);
}

function search(ops: string, parent: string) {
  // Enumerate the model's templates, prefixes and one crossover with a
  // previously successful template. Deduplicate by semantics, keeping the
  // shortest emitted expression for each function.
  const formulas = new Map<number, string>();
  const size = (s: string) => s.length * 3 + (s.match(/[1-4]/g) ?? []).length * 7;
  const seen = new Set<string>();
  let tried = 0;
  function grow(code: string, rest: string) {
    const key = code + "." + rest;
    if (seen.has(key)) return;
    seen.add(key);
    tried++;
    const mask = fingerprint(code);
    const old = formulas.get(mask);
    if (!old || size(code) < size(old)) formulas.set(mask, code);
    if (rest.length) for (let i = 0; i < 6; i++) grow(code + rest[0] + i, rest.slice(1));
  }
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < ops.length; j++) grow(String(i), ops.slice(j));
    if (parent) grow(String(i), (parent.replace(/[0-5]/g, "").slice(0, 2) + ops).slice(0, 4));
  }
  return { formulas, tried };
}

export function runTrial(design: Design, seed: number, prior: string[], compiler: (s: string) => boolean) {
  if (!validDesign(design) || !Number.isInteger(seed) || seed < 1 || seed > 99999999)
    throw new RangeError("Bad trial");
  const { law, goal, symbols, treatment, ops, predict } = design;
  const genome = { law, goal, symbols };
  const accepted = library(prior);
  const parent = accepted[seed % accepted.length] ?? "";
  const { formulas, tried } = search(ops, parent);
  let control = 0,
    treated = 0,
    tests = 0,
    silentControl = 0,
    silentTreated = 0;
  const changes: number[][] = [];
  const seen = new Set<number>();
  const candidates = [];
  // Independent training runs. Score the intervention only on the eight
  // hidden windows per run. Shortening must preserve even the wrong answers.
  for (let i = 0; i < 12; i++) {
    const worldSeed = 1 + (((Math.imul(seed, 31) + i) >>> 0) % 65535);
    const [era] = discover(genome, worldSeed, 1);
    const before = answers(era),
      after = answers(era, treatment);
    // A paired, one-symbol world tells us how much of the effect remains
    // when the sender cannot convey information.
    const silent = symbols === 1 ? era : discover({ ...genome, symbols: 1 }, worldSeed, 1)[0];
    const silentBefore = answers(silent),
      silentAfter = answers(silent, treatment);
    let a = 0,
      b = 0;
    for (const x of era.heldOut) {
      const truth = target(genome, x);
      a += Number(before[x] === truth);
      b += Number(after[x] === truth);
      silentControl += Number(silentBefore[x] === truth);
      silentTreated += Number(silentAfter[x] === truth);
      tests++;
    }
    changes.push([worldSeed, a, b]);
    control += a;
    treated += b;
    for (const arm of symbols === 1 ? [era] : [era, silent]) {
      for (const sample of [
        arm,
        {
          ...arm,
          culture: {
            send: arm.culture.send,
            read: arm.culture.read.map((_, j, read) => read[(j & ~7) + intervene(j & 7, treatment)]),
          },
        },
      ]) {
        const mask = signature(answers(sample));
        if (seen.has(mask)) continue;
        seen.add(mask);
        const code = formulas.get(mask);
        if (!code || mask === 0 || mask === 0xffffffff) continue;
        const original = synthesize(sample, accepted);
        const next = synthesize(sample, [code]);
        if (next.kind !== "Learned expression" || next.bytes >= original.bytes || !compiler(next.source)) continue;
        candidates.push({
          mask,
          code,
          worldSeed,
          symbols: arm.genome.symbols,
          intervened: sample !== arm,
          from: original.bytes,
          to: next.bytes,
          previous: original.source,
          source: next.source,
          proof: next.proof,
        });
      }
    }
  }
  const effect = treated === control ? "tie" : treated > control ? "up" : "down";
  return {
    design: { ...genome, treatment, predict, ops },
    seed,
    changes,
    control,
    treated,
    silentControl,
    silentTreated,
    tests,
    effect,
    confirmed: effect === predict,
    parent,
    tried,
    unique: formulas.size,
    functions: seen.size,
    candidates,
  };
}

// Any 32-bit truth table can also be represented by an eight-symbol culture.
// The direct encoding makes this useful outside the evolutionary simulation.
export function tableEra(mask: number): Era {
  if (!Number.isInteger(mask) || mask < 0 || mask > 0xffffffff) throw new RangeError("Expected a truth table");
  return {
    genome: { law: 0, goal: 0, symbols: 8 },
    culture: {
      send: [0, 1, 2, 3, 4, 5, 6, 7],
      read: Array.from({ length: 64 }, (_, i) => (mask >>> (4 * (i >> 3) + (i & 3))) & 1),
    },
    initial: 0,
    final: 0,
    unseen: 0,
    silent: 0,
    muted: 0,
    shuffled: 0,
    training: 0,
    initialTraining: 0,
    silentTraining: 0,
    novelty: 0,
    score: 0,
    heldOut: [],
  };
}
