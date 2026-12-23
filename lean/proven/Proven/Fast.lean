-- SPDX-License-Identifier: Apache-2.0
module

public import Proven.RuleCorrect

/-! The compiler again, for Lean's kernel to run. It adds up the size of each part instead of measuring
the whole part again at every jump, and it lays the code out back to front, so that nothing is copied.
It is proved equal to `Machine.compile`. -/

@[expose] public section
namespace X86.Count
open User Linux Demo Gpr

/-- Computes `n` before it goes on, so that the kernel carries a number and not a sum. -/
def force {α : Type} (n : Nat) (f : Nat → α) : α :=
  match n with
  | 0 => f 0
  | m + 1 => f (m + 1)

theorem force_eq {α : Type} (n : Nat) (f : Nat → α) : force n f = f n := by cases n <;> rfl

def size (code : Code) : Nat := (assemble code).length

theorem size_append {a b : Code} : size (a ++ b) = size a + size b := by
  simp only [size, assemble, List.flatMap_append, List.length_append]

theorem size_cons {i : Instr} {b : Code} : size (i :: b) = size [i] + size b := size_append (a := [i])

/-- Adds two sizes, each computed first. -/
def added (a b : Nat) : Nat := force a fun a => force b fun b => a + b

theorem added_eq {a b : Nat} : added a b = a + b := by rw [added, force_eq, force_eq]

/-- A jump over `n` bytes. -/
def jump (n : Nat) : Instr := force n fun n => jumpIf .equal (.ofNat 64 n)

theorem jump_eq {code : Code} : jump (size code) = jumpIf .equal (codeSize code) := by
  rw [jump, force_eq]; rfl

/-! ## Expressions -/

def Expr.size : Expr → Nat
  | const n => Count.size [movImm rax (.ofNat 64 n)]
  | var i => Count.size (load rax i)
  | add a b => added (Count.size [push rax, pop rcx, alu .add rax rcx]) (added b.size a.size)
  | sub a b => added (Count.size ([push rax, pop rcx, alu .sub rax rcx] ++ ifNegative rax [movImm rax 0]))
      (added b.size a.size)
  | mul a b => added (Count.size [push rax, pop rcx, BinOp.mul.instr rax rcx]) (added b.size a.size)
  | isZero a => added (Count.size ([mov rcx rax, movImm rax 1] ++ ifNonzero rcx [movImm rax 0])) a.size
  | cap a c => added (Count.size ([movImm rcx (.ofNat 64 c), alu .sub rcx rax] ++
      ifNegative rcx [movImm rax (.ofNat 64 c)])) a.size

theorem Expr.size_eq (e : Expr) : e.size = Count.size e.code := by
  induction e <;> simp only [size, code, added_eq, List.append_assoc, size_append, *] <;>
    simp only [size_cons (b := _ :: _)] <;> omega

/-- The code of the expression, then `k`. -/
def Expr.onto : Expr → Code → Code
  | const n, k => movImm rax (.ofNat 64 n) :: k
  | var i, k => load rax i ++ k
  | add a b, k => b.onto (push rax :: a.onto (pop rcx :: alu .add rax rcx :: k))
  | sub a b, k => b.onto (push rax :: a.onto (pop rcx :: alu .sub rax rcx ::
      (ifNegative rax [movImm rax 0] ++ k)))
  | mul a b, k => b.onto (push rax :: a.onto (pop rcx :: BinOp.mul.instr rax rcx :: k))
  | isZero a, k => a.onto (mov rcx rax :: movImm rax 1 :: (ifNonzero rcx [movImm rax 0] ++ k))
  | cap a c, k => a.onto (movImm rcx (.ofNat 64 c) :: alu .sub rcx rax ::
      (ifNegative rcx [movImm rax (.ofNat 64 c)] ++ k))

theorem Expr.onto_eq (e : Expr) (k : Code) : e.onto k = e.code ++ k := by
  induction e generalizing k <;> simp_all [onto, code]

/-! ## Statements -/

/-- The size of `skipOver` for a body of `n` bytes. -/
def sizeOver (n : Nat) : Nat := size [movImm rcx 0, test rcx, jump n]

def Stmt.size : Stmt → Nat
  | skip => 0
  | set i e => added (Count.size (store rax i)) e.size
  | seq a b => added a.size b.size
  | ite e a b => force (added a.size (sizeOver b.size)) fun x =>
      added e.size (added (Count.size [test rax, jump x]) (added x b.size))

theorem skipOver_eq {code : Code} : [movImm rcx 0, test rcx, jump (size code)] = skipOver code := by
  rw [jump_eq, skipOver]

theorem ifNonzero_eq {r : Gpr} {code : Code} : [test r, jump (size code)] ++ code = ifNonzero r code := by
  rw [jump_eq, ifNonzero]

theorem Stmt.size_eq (s : Stmt) : s.size = Count.size s.code := by
  induction s with
  | skip => rfl
  | set i e => rw [size, added_eq, e.size_eq, code, size_append]; omega
  | seq a b iha ihb => rw [size, added_eq, iha, ihb, code, size_append]
  | ite e a b iha ihb =>
    rw [size, force_eq, added_eq, added_eq, added_eq, added_eq, iha, ihb, e.size_eq, sizeOver, skipOver_eq,
      code, size_append, size_append, ← ifNonzero_eq, size_append (b := a.code ++ _),
      size_append (a := a.code)]
    omega

/-- The code of the statement, then `k`. -/
def Stmt.onto : Stmt → Code → Code
  | skip, k => k
  | set i e, k => e.onto (store rax i ++ k)
  | seq a b, k => a.onto (b.onto k)
  | ite e a b, k => e.onto (test rax :: jump (added a.size (sizeOver b.size)) ::
      a.onto (movImm rcx 0 :: test rcx :: jump b.size :: b.onto k))

theorem Stmt.onto_eq (s : Stmt) (k : Code) : s.onto k = s.code ++ k := by
  induction s generalizing k with
  | skip => rfl
  | set i e => rw [onto, e.onto_eq, code, List.append_assoc]
  | seq a b iha ihb => rw [onto, iha, ihb, code, List.append_assoc]
  | ite e a b iha ihb =>
    have back : movImm rcx 0 :: test rcx :: jump b.size :: b.onto k = skipOver b.code ++ (b.code ++ k) := by
      rw [ihb, b.size_eq, ← skipOver_eq]; rfl
    have over : added a.size (sizeOver b.size) = Count.size (a.code ++ skipOver b.code) := by
      rw [added_eq, a.size_eq, b.size_eq, sizeOver, skipOver_eq, size_append]
    rw [onto, e.onto_eq, iha, back, over, code, ← ifNonzero_eq]
    simp

/-! ## The file -/

namespace Machine
variable (p : Machine)

/-- The bytes that the loop skips at the end of the input. -/
def skipped : Nat := added (size (store rcx 0)) (added p.step.size (size [movImm rax 1]))

def back : Instr :=
  force (added (size (readByte ++ ifNegative rax (exit 1)))
      (added (size [test rax, jump p.skipped]) (added p.skipped (size [test rax]))))
    fun n => jumpIf .notEqual (-(.ofNat 64 n + 6))

def fastCode : Code :=
  movImm rsp (.ofNat 64 stackTop) :: (pushStart p.vars ++ (readByte ++ (ifNegative rax (exit 1) ++ (test rax :: jump p.skipped ::
    (store rcx 0 ++ p.step.onto (movImm rax 1 :: test rax :: p.back :: p.finish.onto (p.minus.onto
      (push rax :: p.plus.onto (pop rcx :: alu .sub rax rcx :: movImm rsp (.ofNat 64 stackTop) ::
        (print ++ exit 0))))))))))

theorem skipped_eq : p.skipped = size (store rcx 0 ++ p.step.code ++ [movImm rax 1]) := by
  rw [Machine.skipped, added_eq, added_eq, p.step.size_eq, size_append, size_append]; omega

theorem back_eq : p.back = jumpIf .notEqual (-(codeSize (p.body ++ [test rax]) + 6)) := by
  have skipped := p.skipped_eq
  have : added (size (readByte ++ ifNegative rax (exit 1))) (added (size [test rax, jump p.skipped]) (added p.skipped (size [test rax]))) =
      size (p.body ++ [test rax]) := by
    rw [added_eq, added_eq, added_eq, Machine.body, ← ifNonzero_eq, ← skipped, size_append (b := [test rax]),
      size_append (b := _ ++ _), size_append (b := store rcx 0 ++ _ ++ _), ← skipped]
    omega
  rw [Machine.back, force_eq, this]
  rfl

theorem fastCode_eq : p.fastCode = p.code := by
  have skipped := p.skipped_eq
  have body : p.body ++ [test rax] = readByte ++ (ifNegative rax (exit 1) ++ (test rax ::
      jump p.skipped :: (store rcx 0 ++ (p.step.code ++ (movImm rax 1 :: test rax :: []))))) := by
    rw [Machine.body, ← ifNonzero_eq, ← skipped]; simp
  rw [code, repeatLong, ← p.back_eq, body, fastCode]
  simp [Stmt.onto_eq, Expr.onto_eq]

def fast : Option (List Byte) :=
  let file := elf (assemble p.fastCode)
  if p.ok && (p.fastCode.all (fun i => (encodePortably (Encode.baseline .long64 []) i).isSome) &&
      Nat.beq (size [p.back]) 6) && base + file.length + stackSize file.length ≤ᵇ stackTop then some file
  else none

theorem fast_eq {file : List Byte} (made : p.fast = some file) : p.compile = some file := by
  rw [fast] at made
  split at made
  · rename_i checks
    simp only [Bool.and_eq_true] at checks
    obtain ⟨⟨ok, encodes, six⟩, fits⟩ := checks
    have encodable : p.encodable = true := by
      rw [encodable, ← p.fastCode_eq, encodes, Bool.true_and, beq_iff_eq, repeatLong, ← p.back_eq]
      show BitVec.ofNat 64 (size (p.body ++ [test rax] ++ [p.back])) = .ofNat 64 (size _) + 6
      rw [size_append, Nat.eq_of_beq_eq_true six]
      exact BitVec.ofNat_add ..
    rw [p.fastCode_eq] at made fits
    rw [compile]
    rw [if_pos (by simp only [Bool.and_eq_true]; exact ⟨⟨ok, encodable⟩, fits⟩)]
    exact made
  · cases made

end Machine

def Rule.fast (r : Rule) : Option Text :=
  if (Steps.leaves r.rows).all Steps.sound then r.machine.fast else none

theorem Rule.fast_eq {r : Rule} {file : Text} (made : r.fast = some file) : r.compile = some file := by
  unfold Rule.fast at made
  unfold Rule.compile
  split at made
  · rename_i sound
    rw [if_pos sound]
    exact r.machine.fast_eq made
  · cases made

end X86.Count
