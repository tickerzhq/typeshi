-- SPDX-License-Identifier: Apache-2.0
module

public import X86Demo.Compiler
public import Proven.Streams

/-! A small language for programs that read a file once, byte by byte, and print one number, and its
compiler to Linux executables. Values are natural numbers below 2^63; each variable has a bound that
the compiler checks, so nothing wraps. -/

@[expose] public section
namespace X86.Count
open User Linux Demo

/-! ## The language -/

abbrev Env := Nat → Nat

def Env.set (env : Env) (i v : Nat) : Env := fun j => if j = i then v else env j

inductive Expr
  | const (n : Nat)
  | var (i : Nat)
  | add (a b : Expr)
  /-- Zero if `b` is larger. -/
  | sub (a b : Expr)
  | mul (a b : Expr)
  /-- One if `a` is zero, else zero. -/
  | isZero (a : Expr)
  /-- The smaller of the two. -/
  | cap (a : Expr) (most : Nat)

def Expr.eval (env : Env) : Expr → Nat
  | const n => n
  | var i => env i
  | add a b => a.eval env + b.eval env
  | sub a b => a.eval env - b.eval env
  | mul a b => a.eval env * b.eval env
  | isZero a => if a.eval env = 0 then 1 else 0
  | cap a most => min (a.eval env) most

inductive Stmt
  | skip
  | set (i : Nat) (e : Expr)
  | seq (a b : Stmt)
  /-- `a` if the value is not zero, else `b`. -/
  | ite (e : Expr) (a b : Stmt)

def Stmt.run : Stmt → Env → Env
  | skip, env => env
  | set i e, env => env.set i (e.eval env)
  | seq a b, env => b.run (a.run env)
  | ite e a b, env => if e.eval env = 0 then b.run env else a.run env

/-- Variable 0 holds the byte that was just read. -/
structure Machine where
  /-- What each variable starts as, and what it never exceeds. -/
  vars : List (Nat × Nat)
  /-- Runs once for each byte of the input. -/
  step : Stmt
  /-- Runs once at the end of the input. -/
  finish : Stmt
  /-- The number printed is `plus - minus`. -/
  (plus minus : Expr)

namespace Machine
variable (p : Machine)

def start : Env := fun i => (p.vars.getD i (0, 0)).1
def most : Env := fun i => (p.vars.getD i (0, 0)).2

def onByte (env : Env) (b : Byte) : Env := p.step.run (env.set 0 b.toNat)

/-- What the program is meant to print for this input. -/
def run (input : List Byte) : Int :=
  let env := p.finish.run (input.foldl p.onByte p.start)
  (p.plus.eval env : Int) - p.minus.eval env

end Machine

/-! ## What the compiler checks -/

abbrev limit : Nat := 2 ^ 63

def Expr.bound (most : Env) : Expr → Nat
  | const n => n
  | var i => most i
  | add a b => a.bound most + b.bound most
  | sub a _ => a.bound most
  | mul a b => a.bound most * b.bound most
  | isZero _ => 1
  | cap a c => min (a.bound most) c

def Expr.ok (n : Nat) (most : Env) : Expr → Bool
  | const c => c <ᵇ limit
  | var i => i <ᵇ n && most i <ᵇ limit
  | add a b => a.ok n most && b.ok n most && (a.bound most + b.bound most) <ᵇ limit
  | sub a b => a.ok n most && b.ok n most
  | mul a b => a.ok n most && b.ok n most && (a.bound most * b.bound most) <ᵇ limit
  | isZero a => a.ok n most
  | cap a c => a.ok n most && c <ᵇ limit

def Stmt.ok (n : Nat) (most : Env) : Stmt → Bool
  | skip => true
  | set i e => i <ᵇ n && e.ok n most && e.bound most ≤ᵇ most i
  | seq a b => a.ok n most && b.ok n most
  | ite e a b => e.ok n most && a.ok n most && b.ok n most

def Machine.ok (p : Machine) : Bool :=
  let n := p.vars.length
  0 <ᵇ n && 255 ≤ᵇ p.most 0 && p.vars.all (fun v => v.1 ≤ᵇ v.2) && p.step.ok n p.most
    && p.finish.ok n p.most && p.plus.ok n p.most && p.minus.ok n p.most

/-! ## The compiler -/

open Gpr

/-- Variable `i` is the slot that ends `8 * i` bytes below the top of the program's memory. -/
def above (i : Nat) : U64 := .ofNat 64 (stackTop - 8 * i)

/-- Reads variable `i` through the stack pointer, which `rdx` keeps meanwhile. -/
def load (dst : Gpr) (i : Nat) : Code :=
  [mov rdx rsp, movImm rsp (above (i + 1)), pop dst, mov rsp rdx]

def store (src : Gpr) (i : Nat) : Code :=
  [mov rdx rsp, movImm rsp (above i), push src, mov rsp rdx]

def ifNonzero (r : Gpr) (body : Code) : Code :=
  [test r, jumpIf .equal (codeSize body)] ++ body

/-- Leaves the value in `rax`. -/
def Expr.code : Expr → Code
  | const n => [movImm rax (.ofNat 64 n)]
  | var i => load rax i
  | add a b => b.code ++ [push rax] ++ a.code ++ [pop rcx, alu .add rax rcx]
  | sub a b => b.code ++ [push rax] ++ a.code ++ [pop rcx, alu .sub rax rcx] ++
      ifNegative rax [movImm rax 0]
  | mul a b => b.code ++ [push rax] ++ a.code ++ [pop rcx, BinOp.mul.instr rax rcx]
  | isZero a => a.code ++ [mov rcx rax, movImm rax 1] ++ ifNonzero rcx [movImm rax 0]
  | cap a c => a.code ++ [movImm rcx (.ofNat 64 c), alu .sub rcx rax] ++
      ifNegative rcx [movImm rax (.ofNat 64 c)]

/-- Jumps over `body`. -/
def skipOver (body : Code) : Code := [movImm rcx 0, test rcx, jumpIf .equal (codeSize body)]

def Stmt.code : Stmt → Code
  | skip => []
  | set i e => e.code ++ store rax i
  | seq a b => a.code ++ b.code
  | ite e a b => e.code ++ ifNonzero rax (a.code ++ skipOver b.code) ++ b.code

/-- `read(0, rsp, 1)` into a fresh slot. The byte goes to `rcx`, the count to `rax`. -/
def readByte : Code :=
  [movImm rdx 0, push rdx, movSysno .read, movImm rdi 0, mov rsi rsp, movImm rdx 1, syscall, pop rcx]

/-- As `repeatUntilZero`, for bodies that need the jump of six bytes. -/
def repeatLong (r : Gpr) (body : Code) : Code :=
  let loop := body ++ [test r]
  loop ++ [jumpIf .notEqual (-(codeSize loop + 6))]

namespace Machine
variable (p : Machine)

/-- One byte of the input. `rax` is zero at the end of it. A read that fails ends the program at once,
with status 1 and before it has printed anything. -/
def body : Code := readByte ++ ifNegative rax (exit 1) ++ ifNonzero rax (store rcx 0 ++ p.step.code ++ [movImm rax 1])

def pushStart (vars : List (Nat × Nat)) : Code :=
  vars.flatMap fun v => [movImm rdx (.ofNat 64 v.1), push rdx]

def code : Code :=
  [movImm rsp (.ofNat 64 stackTop)] ++ pushStart p.vars ++ repeatLong rax p.body ++ p.finish.code ++
    p.minus.code ++ [push rax] ++ p.plus.code ++ [pop rcx, alu .sub rax rcx] ++
    [movImm rsp (.ofNat 64 stackTop)] ++ print ++ exit 0

/-- Every instruction has an encoding, and the jump back has the size it counts on. -/
def encodable : Bool :=
  p.code.all (fun i => (encodePortably (Encode.baseline .long64 []) i).isSome)
    && codeSize (repeatLong rax p.body) == codeSize (p.body ++ [test rax]) + 6

/-- The executable file, or nothing if a check fails. -/
def compile : Option (List Byte) :=
  let file := elf (assemble p.code)
  if p.ok && p.encodable && base + file.length + stackSize file.length ≤ᵇ stackTop then some file
  else none

end Machine

/-! ## The theorem -/

/-- What the theorem assumes about Linux, how the program is started and the world around it. -/
structure Ready (h : Host) (launch : Launch) : Prop where
  settingsValid : h.settings.valid
  launchValid : launch.valid
  mayRead : launch.seccomp.Passes .read
  mayWrite : launch.seccomp.Passes .write
  mayExit : launch.seccomp.Passes .exit_group
  inputOpen : 0 ∈ launch.descriptors
  outputOpen : 1 ∈ launch.descriptors

/-- Every fair run of `file` with `input` on its standard input does one of two things. If no read
fails, it reads all of the input, prints `text`, does nothing else and exits with zero. If a read
fails, it prints nothing and exits with one. -/
def AnswersWhenRun (file input : List Byte) (text : String) : Prop :=
  ∀ h launch, Ready h launch →
    Correct x86Isa h .any .alone (.streams input) (.ofList file) launch
      fun _ => AnswersOrRefuses input (ascii text)

end X86.Count
