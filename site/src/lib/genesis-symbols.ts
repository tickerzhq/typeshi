import type { Era } from "./genesis";

// A sender sees abc and a receiver sees cde. Fix c. If two sender views
// give different outputs for some de, no deterministic receiver can share
// their symbol. One symbol per distinct four-output row also suffices.
// The receiver knows c, so the two row dictionaries can reuse symbol IDs.
export function compact(era: Era) {
  const alphabet = era.genome.symbols;
  const original = era.culture;
  if (![1, 2, 4, 8].includes(alphabet) ||
      !Array.isArray(original?.send) || original.send.length !== 8 ||
      !Array.isArray(original.read) || original.read.length !== 8 * alphabet ||
      !Array.from(original.send).every(x => Number.isInteger(x) && x >= 0 && x < alphabet) ||
      !Array.from(original.read).every(x => x === 0 || x === 1)) {
    throw new RangeError("Invalid Genesis alphabet or culture tables.");
  }

  const send = Array<number>(8);
  const read = Array<number>(32).fill(0);
  let witnesses: number[] = [];
  for (let center = 0; center < 2; center++) {
    const rows: string[] = [];
    const views: number[] = [];
    for (let view = center; view < 8; view += 2) {
      const start = original.send[view] * 8 + center * 4;
      const row = original.read.slice(start, start + 4);
      const key = row.join("");
      let id = rows.indexOf(key);
      if (id === -1) {
        id = rows.length;
        rows.push(key);
        views.push(view);
        for (let i = 0; i < 4; i++) read[8 * id + 4 * center + i] = row[i];
      }
      send[view] = id;
    }
    if (views.length > witnesses.length) witnesses = views;
  }

  const symbols = witnesses.length;
  read.length = 8 * symbols;
  const proof = `-- Genesis / Lean 4.36.0. One frozen sender and receiver.
namespace GenesisSymbols

def originalSend : List Nat := [${original.send.join(", ")}]
def originalRead : List Nat := [${original.read.join(", ")}]
def smallSend : List Nat := [${send.join(", ")}]
def smallRead : List Nat := [${read.join(", ")}]
def predict (send read : List Nat) (x : Nat) : Nat :=
  read.getD (8 * send.getD (x / 4) 0 + x % 8) 0

theorem equivalent : ∀ x : Fin 32,
    predict smallSend smallRead x.val = predict originalSend originalRead x.val := by decide

theorem fits : ∀ i : Fin 8, smallSend.getD i.val 0 < ${symbols} := by decide

-- These sender views have the same center. Each pair requires different
-- answers for at least one common receiver view, so they need distinct symbols.
def view (i : Fin ${symbols}) : Nat := [${witnesses.join(", ")}].getD i.val 0

theorem sameCenter : ∀ i : Fin ${symbols}, view i % 2 = ${witnesses[0] % 2} := by decide

theorem distinguishable : ∀ i j : Fin ${symbols}, (∀ r : Fin 4,
    predict originalSend originalRead (4 * view i + r.val) =
    predict originalSend originalRead (4 * view j + r.val)) → i = j := by decide

end GenesisSymbols
`;
  return { send, read, symbols, bits: Math.ceil(Math.log2(symbols)), originalBits: Math.log2(alphabet), proof };
}
