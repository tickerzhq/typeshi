// Export a frozen bijection. This proves that signals survive a round trip,
// independently of whether two populations agree on their meanings.
export function handoff(map: string) {
  if (!/^[0-3]{4}$/.test(map) || new Set(map).size !== 4) throw new RangeError("Expected a permutation");
  const forward = [...map].map(Number);
  const reverse = forward.map((_, i) => forward.indexOf(i));
  const source = `// typeshi / Translate signals 0 through 3 in either direction.
deadass FORWARD: [u8; 4] = [${forward.join(", ")}];
deadass REVERSE: [u8; 4] = [${reverse.join(", ")}];

pub fn a_to_b(signal: u8) -> Option<u8> {
    FORWARD.get(usize::from(signal)).copied()
}

pub fn b_to_a(signal: u8) -> Option<u8> {
    REVERSE.get(usize::from(signal)).copied()
}
`;
  const proof = `-- Lean 4.36.0. This checks signal recovery, not route accuracy.
namespace TypeshiTranslation

def table (a b c d i : Fin 4) : Fin 4 :=
  match i.val with
  | 0 => a
  | 1 => b
  | 2 => c
  | _ => d

def forward := table ${forward.join(" ")}
def reverse := table ${reverse.join(" ")}

theorem roundTrip : ∀ i : Fin 4,
    reverse (forward i) = i ∧ forward (reverse i) = i := by decide

end TypeshiTranslation
`;
  return { source, proof };
}
