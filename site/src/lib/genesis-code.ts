import { target, type Era } from "./genesis.ts";

import { fingerprint, library, recipe, signature } from "./rewrites.ts";

const inputs = Array.from({ length: 32 }, (_, x) => x);
const bits = [1, 2, 4, 8, 16];

// Möbius transform over GF(2). Each nonzero coefficient contributes the AND
// of the input bits selected by its index. XOR the terms to recover the bit.
function algebraic(outputs: number[]) {
  const coefficients = outputs.slice();
  for (const bit of bits) {
    for (const x of inputs) if (x & bit) coefficients[x] ^= coefficients[x ^ bit];
  }
  const terms = inputs.filter(x => coefficients[x]);
  const expression = (shift: string, and: string, xor: string) => {
    const parts = terms.map(mask => {
      const factors = bits.filter(bit => mask & bit).map(bit =>
        bit === 1 ? "x" : `(x ${shift} ${Math.log2(bit)})`);
      return factors.length > 1 ? "(" + factors.join(and) + ")" : factors[0] ?? "1";
    });
    if (!parts.length || (parts.length === 1 && !terms[0])) return parts[0] ?? "0";
    return (parts.length === 1 ? parts[0] : "(" + parts.join(xor) + ")") + and + "1";
  };
  return {
    kind: "Bit expression",
    body: expression(">>", " & ", " ^ "),
    lean: expression(">>>", " &&& ", " ^^^ "),
    predict: (x: number) => terms.reduce((y, mask) => y ^ Number((x & mask) === mask), 0),
  };
}

type Candidate = ReturnType<typeof algebraic>;

export function synthesize(era: Era, learned: readonly string[] = []) {
  const { genome, culture } = era;
  const byte = (x: number) => Number.isInteger(x) && x >= 0 && x <= 255;
  if (!byte(genome?.law) || !byte(genome.goal) || ![1, 2, 4, 8].includes(genome.symbols) ||
      !Array.isArray(culture?.send) || culture.send.length !== 8 ||
      !Array.isArray(culture.read) || culture.read.length !== 8 * genome.symbols ||
      !Array.from(culture.send).every(x => byte(x) && x < genome.symbols) ||
      !Array.from(culture.read).every(x => x === 0 || x === 1)) {
    throw new RangeError("Invalid Genesis rule or culture tables.");
  }
  const { send, read } = culture;
  const original = (x: number) => read[8 * send[x >> 2] + (x & 7)];
  const outputs = inputs.map(original);
  const source = (body: string) => `deadass MASK: u8 = 31;
pub fn predict(x: u8) -> u8 {
    let x = x & MASK;
    ${body}
}
`;
  const direct = `deadass SEND: [usize; 8] = [${send.join(", ")}];
deadass READ: [u8; ${read.length}] = [${read.join(", ")}];
` + source("READ[8 * SEND[usize::from(x >> 2)] + usize::from(x & 7)]");
  // All emitted characters are ASCII, so source length is the UTF-8 byte cost.
  let best = { kind: "Two tables", source: direct, lean: "culture x" };
  function consider(candidate: Candidate) {
    const code = source(candidate.body);
    if (code.length < best.source.length && inputs.every(x => candidate.predict(x) === outputs[x])) {
      best = { kind: candidate.kind, source: code, lean: candidate.lean };
    }
  }

  consider(algebraic(outputs));
  const packed = outputs.reduce((n, y, x) => n + y * 2 ** x, 0);
  consider({
    kind: "Packed lookup",
    body: `((${packed}u32 >> x) & 1) as u8`,
    lean: `(${packed} >>> x) &&& 1`,
    predict: x => (packed >>> x) & 1,
  });
  // Every ternary pattern (0, 1, don't care) and its complement.
  for (const mask of inputs) {
    for (const value of inputs) {
      if ((value & mask) !== value) continue;
      for (const equal of [true, false]) {
        consider({
          kind: "Masked comparison",
          body: `((x & ${mask}) ${equal ? "==" : "!="} ${value}) as u8`,
          lean: `if (x &&& ${mask}) = ${value} then ${equal ? 1 : 0} else ${equal ? 0 : 1}`,
          predict: x => Number(((x & mask) === value) === equal),
        });
      }
    }
  }

  // Only the low five bits are observed. A verified bit expression needs
  // neither the two tables nor the old mask. Keep the old output on a tie.
  const key = signature(outputs);
  for (const code of library(learned)) {
    if (fingerprint(code) !== key) continue;
    const c = recipe(code);
    const shorter = "pub fn predict(x: u8) -> u8 {\n    " + c.body + "\n}\n";
    if (shorter.length >= best.source.length) continue;
    if (Array.from({length:256}, (_,x)=>x).every(x => c.predict(x) === original(x & 31))) {
      best = { kind:c.kind, source:shorter, lean:c.lean };
    }
  }

  const hits = inputs.filter(x => outputs[x] === target(genome, x)).length;
  const proof = `-- Genesis / Lean 4.36.0. One frozen culture and its score on all 32 windows.
namespace Genesis

def send : List Nat := [${send.join(", ")}]
def read : List Nat := [${read.join(", ")}]
def culture (x : Nat) : Nat :=
  read.getD (8 * send.getD (x / 4) 0 + x % 8) 0

-- ${best.kind}
def predict (x : Nat) : Nat := ${best.lean}

theorem equivalent : ∀ x : Fin 32, predict x.val = culture x.val := by decide

def step (i : Nat) : Nat := (${genome.law} >>> (i % 8)) &&& 1
def future (x : Nat) : Nat := 4 * step (x / 4) + 2 * step (x / 2) + step x
def target (x : Nat) : Nat := (${genome.goal} >>> future x) &&& 1
def hits : Nat := ((List.range 32).filter fun x => predict x == target x).length

theorem exactScore : hits = ${hits} := by decide

end Genesis
`;
  return { source: best.source, proof, kind: best.kind, bytes: best.source.length, baseline: direct.length };
}
