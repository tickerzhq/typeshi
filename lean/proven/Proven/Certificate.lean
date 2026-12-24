-- SPDX-License-Identifier: Apache-2.0
module

public import Proven.Fast

/-! Bytes in the certificates, written so that Lean's kernel can compare a whole program in little
memory: each row of 48 bytes is one number. -/

@[expose] public section
namespace X86.Count

def ofNats (ns : List Nat) : List Byte := ns.map (.ofNat 8 ·)

/-- The last `k` bytes of a number, the highest first. -/
def bytesOf : (k n : Nat) → List Byte
  | 0, _ => []
  | k + 1, n => bytesOf k (n / 256) ++ [.ofNat 8 n]

/-- Rows of 48 bytes, then a last row of `short` bytes. -/
def bytes (short : Nat) : List Nat → List Byte
  | [] => []
  | [last] => bytesOf short last
  | row :: rest => bytesOf 48 row ++ bytes short rest

/-- `file` is these rows. The row so far has `k` bytes, which make the number `n`. -/
def isBytes (short k n : Nat) : List Byte → List Nat → Bool
  | [], [last] => Nat.beq k short && Nat.beq n last
  | b :: file, rows =>
    if Nat.beq k 48 then
      match rows with
      | row :: rest => Nat.beq n row && isBytes short 1 b.toNat file rest
      | [] => false
    else isBytes short (k + 1) (n * 256 + b.toNat) file rows
  | _, _ => false

theorem bytesOf_snoc {k n : Nat} {b : Byte} :
    bytesOf (k + 1) (n * 256 + b.toNat) = bytesOf k n ++ [b] := by
  have small : b.toNat < 256 := b.isLt
  rw [bytesOf, show (n * 256 + b.toNat) / 256 = n by omega]
  congr 2
  apply BitVec.eq_of_toNat_eq
  show (n * 256 + b.toNat) % 256 = b.toNat
  omega

theorem isBytes_eq {short : Nat} {file : List Byte} {rows : List Nat} {k n : Nat}
    (is : isBytes short k n file rows = true) : bytesOf k n ++ file = bytes short rows := by
  induction file generalizing k n rows with
  | nil =>
    match rows with
    | [] => simp [isBytes] at is
    | [last] =>
      simp only [isBytes, Bool.and_eq_true] at is
      rw [Nat.eq_of_beq_eq_true is.1, Nat.eq_of_beq_eq_true is.2, List.append_nil, bytes]
    | _ :: _ :: _ => simp [isBytes] at is
  | cons b file ih =>
    rw [isBytes.eq_def] at is
    simp only at is
    split at is
    · rename_i full
      cases Nat.eq_of_beq_eq_true full
      cases rows with
      | nil => cases is
      | cons row rest =>
        simp only [Bool.and_eq_true] at is
        have next := ih is.2
        have one : bytesOf 1 b.toNat = [b] := by
          rw [bytesOf]; exact congrArg (· :: []) (BitVec.ofNat_toNat 8 b |>.trans (BitVec.setWidth_eq b))
        cases rest with
        | nil =>
          exfalso
          rw [one] at next
          simp [bytes] at next
        | cons r rest =>
          rw [bytes, ← next, one, Nat.eq_of_beq_eq_true is.1]
          · rfl
          · nofun
    · have next := ih is
      rw [bytesOf_snoc, List.append_assoc] at next
      exact next

/-- What a certificate asks Lean's kernel to compute. -/
theorem compiled {r : Rule} {short : Nat} {rows : List Nat}
    (is : r.fast.any (isBytes short 0 0 · rows) = true) : r.compile = some (bytes short rows) := by
  refine r.fast_eq ?_
  cases made : r.fast with
  | none => simp [made] at is
  | some file =>
    rw [made] at is
    exact congrArg some (isBytes_eq is)

end X86.Count
