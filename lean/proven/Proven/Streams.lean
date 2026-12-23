-- SPDX-License-Identifier: Apache-2.0
module

public import X86Demo.Output
public import X86Demo.ProofInfra.Proofs.Trace

/-! A world that hands a program its input and takes its output, and what it means to answer. -/

@[expose] public section
namespace X86.User.Linux
open X86.User

/-- A read that takes `got`, the next bytes of what is left. It may be short, but it is empty only
at the end. It raises no signal. -/
def Arrives (left after : List Byte) : (q : Request) → q.Reply → Prop
  | .syscall _ _ _, a => a.signal = none ∧ ∃ got, a.outputs = [got] ∧ got.length < 2 ^ 63 ∧
      a.result = .ofNat 64 got.length ∧ left = got ++ after ∧ (got = [] → left = [])
  | _, _ => False

/-- The bytes that a reply says a read of `fd` took. -/
def bytesTaken (fd : U64) : Event interface → List Byte
  | .reply _ (.syscall call args cut) a =>
    if transfers [.read] fd (.syscall call args cut) && !isErrno a.result then
      (a.outputs.headD []).take a.result.toNat
    else []
  | _ => []

/-- What a program has read from `fd`, in order. -/
def taken (fd : U64) (trace : List (Event interface)) : List Byte := trace.flatMap (bytesTaken fd)

/-- Standard input holds `input` and then ends. Reads of it, and writes of some bytes to standard
output, are sure to get a reply. A write takes at least one byte. The world does nothing else. -/
def _root_.X86.User.World.streams (input : List Byte) : World interface (List Byte) :=
  .ofReplies input
    (fun left i q a after =>
      if transfers [.read] 0#64 q then Arrives left after q a
      else after = left ∧ (transfers writeCalls 1#64 q →
        movedNothing (.reply i q a) = false ∧ raisedSignal (.reply i q a) = none))
    fun q => transfers [.read] 0#64 q || transfers writeCalls 1#64 q

/-- The event reads from standard input or writes to standard output. -/
def isStream (e : Event interface) : Bool :=
  isTransfer [.read] 0#64 e || isTransfer writeCalls 1#64 e

/-- The program has read all of `input`, written `text`, shown nothing else, and exited with zero. -/
def Answers (input text : List Byte) (trace : List (Event interface)) (status : ExitStatus) :
    Prop :=
  trace.all isStream ∧ taken 0#64 trace = input ∧ output 1#64 trace = text ∧
    status = .exited 0#8

theorem not_errno {n : Nat} (small : n < 2 ^ 63) : isErrno (.ofNat 64 n) = false := by
  rw [isErrno, Bool.eq_false_iff, ne_eq, leb_iff]
  simp [Bits.ofNat, Bits.toNat, MAX_ERRNO]
  omega

theorem taken_arrived {left after : List Byte} {i : Nat} {q : Request} {a : q.Reply}
    (reads : transfers [.read] 0#64 q = true) (arrives : Arrives left after q a) :
    left = bytesTaken 0#64 (.reply i q a) ++ after := by
  cases q <;> try exact arrives.elim
  obtain ⟨-, got, one, small, result, split, -⟩ := arrives
  rw [bytesTaken, reads, one, result, not_errno small, split]
  simp [Bits.toNat, Bits.ofNat]
  rw [Nat.mod_eq_of_lt (by omega)]
  simp

/-- What has been read and what is left make up the input. -/
theorem _root_.X86.User.World.streams_left {input left : List Byte}
    {trace : List (Event interface)} (reached : (World.streams input).Reachable trace left) :
    input = taken 0#64 trace ++ left := by
  obtain ⟨_, _, rfl, path⟩ := reached
  induction path with
  | start => rfl
  | silent _ step ih => cases step with | internal moves => exact moves.elim
  | event _ step ih =>
    rw [taken, List.flatMap_append, List.flatMap_singleton, List.append_assoc]
    refine ih.trans (congrArg _ ?_)
    cases step with
    | request | notice => rfl
    | sample samples => exact samples.symm
    | act moves => exact moves.elim
    | @reply _ q a _ replies =>
      cases reads : transfers [.read] 0#64 q with
      | true =>
        replace replies := (if_pos reads).mp replies
        exact taken_arrived reads replies
      | false =>
        replace replies := (if_neg (ne_true_of_eq_false reads)).mp replies
        rw [replies.1]
        cases q <;> first | rfl | (rw [bytesTaken, reads]; rfl)

end X86.User.Linux
