-- SPDX-License-Identifier: Apache-2.0
module

public import Proven.Machine

/-! A counting rule over a CSV file: what it means, and the program for it.

The meaning, from `lines` to `Rule.answer`, is all a reader has to trust about the rule. It follows
`csv_fields` and `csv_rows` of typeshi (`src/rule.rs`). The program follows below it, and
`Proven.RuleCorrect` proves that the two agree. -/

@[expose] public section
namespace X86.Count
open User Linux Demo

/-! ## What a rule means -/

abbrev Text := List Byte

def newline : Byte := 10#8
def comma : Byte := 44#8
def quote : Byte := 34#8
def point : Byte := 46#8

/-- The lines of a file. `line` is what has been read of the first one. -/
def linesFrom (line : Text) : Text → List Text
  | [] => [line]
  | b :: rest => if b = newline then line :: linesFrom [] rest else linesFrom (line ++ [b]) rest

def lines (file : Text) : List Text := linesFrom [] file

/-- The cells of a line. A comma between quotes is text. Between quotes, two quotes are one quote.
`inside` says that a quote is open, and `closed` that the last byte closed one. -/
def cellsFrom (inside closed : Bool) (cell : Text) : Text → List Text
  | [] => [cell]
  | b :: rest =>
    if b = quote then
      if inside then cellsFrom false true cell rest
      else if closed then cellsFrom true false (cell ++ [quote]) rest
      else cellsFrom true false cell rest
    else if b = comma ∧ inside = false then cell :: cellsFrom false false [] rest
    else cellsFrom inside false (cell ++ [b]) rest

def cells (line : Text) : List Text := cellsFrom false false [] line

/-- Tab, newline, vertical tab, form feed, carriage return or space. -/
def isSpace (b : Byte) : Bool := b.toNat == 32 || 9 ≤ᵇ b.toNat && b.toNat ≤ᵇ 13

def isDigit (b : Byte) : Bool := 48 ≤ᵇ b.toNat && b.toNat ≤ᵇ 57

def trimStart (cell : Text) : Text := cell.dropWhile isSpace

def trim (cell : Text) : Text := (trimStart (trimStart cell).reverse).reverse

/-- `A` to `Z` become `a` to `z`. -/
def lower (b : Byte) : Byte :=
  if 65 ≤ᵇ b.toNat && b.toNat ≤ᵇ 90 then .ofNat 8 (b.toNat + 32) else b

def digit (b : Byte) : Nat := b.toNat - 48

/-- The decimals of a number. `value` is the number so far, times ten to the places that count, and
`left` is how many of those places are left. More decimals are read and dropped. `some_` says that a
digit was seen. Spaces may follow. -/
def decimalsFrom (left value : Nat) (some_ : Bool) : Text → Option Nat
  | [] => if some_ then some value else none
  | b :: rest =>
    if isDigit b then decimalsFrom (left - 1) (if left = 0 then value else value + digit b * 10 ^ (left - 1)) true rest
    else if some_ && isSpace b && rest.all isSpace then some value
    else none

/-- The digits before the point. -/
def wholeFrom (places value : Nat) (some_ : Bool) : Text → Option Nat
  | [] => if some_ then some value else none
  | b :: rest =>
    if isDigit b then wholeFrom places (value * 10 + digit b * 10 ^ places) true rest
    else if b = point then decimalsFrom places value some_ rest
    else if some_ && isSpace b && rest.all isSpace then some value
    else none

/-- A plain number without a sign, like `7`, `6.25` or `.5`, times ten to `places`, rounded down.
Anything else is not a number. -/
def number (places : Nat) (cell : Text) : Option Nat := wholeFrom places 0 false (trimStart cell)

/-- A question about one cell. -/
inductive Test
  /-- After leading spaces, the cell starts with `word`. A day is `2026-10-06`, a month `2026-10`. -/
  | begins (word : Text)
  /-- The cell is a plain number of at least `n / 10 ^ places`. `atLeast 60 1` is 6.0 or more. -/
  | atLeast (n places : Nat)
  deriving Repr, DecidableEq

def Test.holds : Test → Text → Bool
  | begins word, cell => word.isPrefixOf (trimStart cell)
  | atLeast n places, cell => (number places cell).any (n ≤ ·)

/-- What a row must satisfy. A column is named by its header, in lower case. -/
inductive Cond
  | test (column : Text) (test : Test)
  | and (a b : Cond)
  | or (a b : Cond)
  deriving Repr, DecidableEq

/-- The place of the first column with this name. -/
def place (header : List Text) (column : Text) : Option Nat :=
  header.findIdx? fun cell => (trim cell).map lower == column

def Cond.columns : Cond → List Text
  | test column _ => [column]
  | and a b | or a b => a.columns ++ b.columns

/-- A row with too few cells fails the test. -/
def Cond.holds (header row : List Text) : Cond → Bool
  | test column t => (place header column).any fun i => (row[i]?).any t.holds
  | and a b => a.holds header row && b.holds header row
  | or a b => a.holds header row || b.holds header row

/-- What the program prints: the count, or one if the count is at least `n`, else zero. -/
inductive Ask
  | count
  | atLeast (n : Nat)
  deriving Repr, DecidableEq

def Ask.reply : Ask → Nat → Nat
  | count, n => n
  | atLeast least, n => if least ≤ n then 1 else 0

structure Rule where
  rows : Cond
  ask : Ask
  /-- A file with this many rows may be cut short, so it is refused. -/
  tooMany : Option Nat
  deriving Repr, DecidableEq

/-- Nothing, or only the carriage return of the line's end. -/
def isBlank (line : Text) : Bool := line == [] || line == [13#8]

/-- The answer: minus 2 if the file has too many rows, minus 1 if a column is missing, else the reply
for the number of rows below the header that hold. -/
def Rule.answer (r : Rule) (file : Text) : Int :=
  match lines file with
  | [] => -1
  | first :: rest =>
    let header := cells first
    if r.tooMany.any (· ≤ (rest.filter (!isBlank ·)).length) then -2
    else if r.rows.columns.any (place header · == none) then -1
    else r.ask.reply (rest.filter fun line => r.rows.holds header (cells line)).length

/-! ## The program

Variables 1 to 8 are shared, and each test of the rule has four of its own. -/

namespace Steps
open Expr Stmt

abbrev byte := 0
abbrev inside := 1
abbrev closed := 2
/-- What the byte is: 0 nothing, 1 text, 2 the end of a cell, 3 the end of a line. -/
abbrev kind := 3
/-- Cells of this line that have ended. -/
abbrev column := 4
/-- One below the header, else zero. -/
abbrev below := 5
abbrev count := 6
/-- The line so far: 0 is empty, 1 is one carriage return, 2 is anything else. -/
abbrev filled := 7
abbrev rows := 8

/-- The variables of a test: one more than its column's place, or zero while that is unknown. -/
abbrev found (t : Nat) := 9 + 4 * t
/-- How the cell's text has gone so far. -/
abbrev phase (t : Nat) := 10 + 4 * t
/-- The number read from the cell so far. -/
abbrev value (t : Nat) := 11 + 4 * t
/-- One if the test held in this row. -/
abbrev hit (t : Nat) := 12 + 4 * t

/-- Counters stop here. A file would need more bytes than that to reach it. -/
abbrev most : Nat := 2 ^ 61

def eq (a b : Expr) : Expr := isZero (add (sub a b) (sub b a))
def not (a : Expr) : Expr := isZero a
/-- Each is one or zero. -/
def both (a b : Expr) : Expr := mul a b
def either (a b : Expr) : Expr := isZero (isZero (add a b))
/-- One if `low ≤ a ≤ high`. -/
def within (low high : Nat) (a : Expr) : Expr :=
  both (isZero (sub (const low) a)) (isZero (sub a (const high)))
def next (i : Nat) : Stmt := set i (cap (add (var i) (const 1)) most)

def space : Expr := either (eq (var byte) (const 32)) (within 9 13 (var byte))

/-- Finds quotes and commas. -/
def lex : Stmt :=
  ite (eq (var byte) (const 10))
    (seq (set kind (const 3)) (seq (set inside (const 0)) (set closed (const 0))))
  <| ite (eq (var byte) (const 34))
    (ite (var inside)
      (seq (set kind (const 0)) (seq (set inside (const 0)) (set closed (const 1))))
      (seq (set kind (var closed)) (seq (set inside (const 1)) (set closed (const 0)))))
  <| seq (set closed (const 0))
    (ite (both (eq (var byte) (const 44)) (not (var inside)))
      (set kind (const 2)) (set kind (const 1)))

/-- One if the byte is `b`, or its capital when a name is matched. -/
def isByte (name : Bool) (b : Byte) : Expr :=
  if name && (97 ≤ᵇ b.toNat && b.toNat ≤ᵇ 122) then
    either (eq (var byte) (const b.toNat)) (eq (var byte) (const (b.toNat - 32)))
  else eq (var byte) (const b.toNat)

/-- Matches text against a word, of which `i` bytes are done and `rest` is left. The phase is the
number of bytes that matched, or `failed`. A name must also end with the word and any spaces. -/
def matches_ (name : Bool) (p failed i : Nat) : Text → Stmt
  | [] => if name then ite (eq (var p) (const i)) (ite space skip (set p (const failed))) skip
    else skip
  | b :: rest =>
    ite (eq (var p) (const i))
      (ite (isByte name b) (set p (const (i + 1)))
        (if i == 0 then ite space skip (set p (const failed)) else set p (const failed)))
      (matches_ name p failed (i + 1) rest)

/-- The phases of a number: 0 nothing yet, 1 digits, 2 a point and no digit, 3 and up the decimals
that were seen, then these two. The value stops at `n`, which is all the test needs. -/
abbrev ended (places : Nat) := 4 + places
abbrev failed (places : Nat) := 5 + places

/-- A decimal, when `k` or more were seen and `left` places after them count. -/
def decimal (p v n k : Nat) : Nat → Stmt
  | 0 => set p (const (3 + k))
  | left + 1 =>
    ite (isZero (sub (var p) (const (3 + k))))
      (seq (set v (cap (add (var v) (mul (sub (var byte) (const 48)) (const (10 ^ left)))) n))
        (set p (const (4 + k))))
      (decimal p v n (k + 1) left)

def figure (p v n places : Nat) : Stmt :=
  ite (within 48 57 (var byte))
    (ite (isZero (sub (var p) (const 1)))
      (seq (set v (cap (add (mul (var v) (const 10))
          (mul (sub (var byte) (const 48)) (const (10 ^ places)))) n))
        (set p (const 1)))
      (ite (isZero (sub (var p) (const (3 + places))))
        (decimal p v n 0 places)
        (set p (const (failed places)))))
  <| ite (both (eq (var byte) (const 46)) (isZero (sub (var p) (const 1))))
    (ite (var p) (set p (const 3)) (set p (const 2)))
  <| ite space
    (ite (var p)
      (ite (either (eq (var p) (const 2)) (eq (var p) (const (failed places))))
        (set p (const (failed places))) (set p (const (ended places)))) skip)
    (set p (const (failed places)))

/-- What a test does with a byte of the text, in its phase `p` and value `v`. -/
def Test.text (p v : Nat) : Test → Stmt
  | .begins word => matches_ false p (word.length + 1) 0 word
  | .atLeast n places => figure p v n places

/-- One if the text that was read holds. -/
def Test.good (p v : Nat) : Test → Expr
  | .begins word => eq (var p) (const word.length)
  | .atLeast n places => both (isZero (sub (const n) (var v)))
      (either (eq (var p) (const 1)) (within 3 (ended places) (var p)))

/-- The step of test `t` for one byte. -/
def test (t : Nat) (name : Text) (q : Test) : Stmt :=
  let here := eq (add (var column) (const 1)) (var (found t))
  ite (eq (var kind) (const 0)) skip
  <| ite (eq (var kind) (const 1))
    (ite (var below) (ite here (Test.text (phase t) (value t) q) skip)
      (matches_ true (phase t) (name.length + 1) 0 name))
  <| seq
    (ite (var below) (ite here (set (hit t) (Test.good (phase t) (value t) q)) skip)
      (ite (both (not (var (found t))) (eq (var (phase t)) (const name.length)))
        (set (found t) (cap (add (var column) (const 1)) most)) skip))
    (seq (set (phase t) (const 0)) (set (value t) (const 0)))

def leaves : Cond → List (Text × Test)
  | .test column t => [(column, t)]
  | .and a b | .or a b => leaves a ++ leaves b

def tests (t : Nat) : List (Text × Test) → Stmt
  | [] => skip
  | (name, q) :: rest => seq (test t name q) (tests (t + 1) rest)

/-- One if the row holds, from the hits of tests `t` and up. -/
def holds (t : Nat) : Cond → Expr
  | .test _ _ => var (hit t)
  | .and a b => both (holds t a) (holds (t + (leaves a).length) b)
  | .or a b => either (holds t a) (holds (t + (leaves a).length) b)

def clear (t : Nat) : Nat → Stmt
  | 0 => skip
  | n + 1 => seq (set (hit t) (const 0)) (clear (t + 1) n)

/-- What happens after the tests: cells, lines and the count. -/
def shared (rule : Cond) : Stmt :=
  ite (eq (var kind) (const 3))
    (seq (ite (var below)
        (seq (ite (holds 0 rule) (next count) skip)
          (ite (eq (var filled) (const 2)) (next rows) skip))
        (set below (const 1)))
      (seq (set column (const 0)) (seq (set filled (const 0)) (clear 0 (leaves rule).length))))
    (seq (ite (eq (var kind) (const 2)) (next column) skip)
      (ite (both (eq (var filled) (const 0)) (eq (var byte) (const 13)))
        (set filled (const 1)) (set filled (const 2))))

def step (rule : Cond) : Stmt := seq lex (seq (tests 0 (leaves rule)) (shared rule))

/-- One if some test never found its column. -/
def lost (t : Nat) : Nat → Expr
  | 0 => const 0
  | n + 1 => either (not (var (found t))) (lost (t + 1) n)

def full : Option Nat → Expr
  | none => const 0
  | some n => isZero (sub (const n) (var rows))

def reply : Ask → Expr
  | .count => var count
  | .atLeast n => isZero (sub (const n) (var count))

/-- What the phase and the value of a test never exceed. -/
def bounds : Text × Test → Nat × Nat
  | (name, .begins word) => (max name.length word.length + 1, 0)
  | (name, .atLeast n places) => (max (name.length + 1) (failed places), n)

def vars (rule : Cond) : List (Nat × Nat) :=
  [(0, 255), (0, 1), (0, 1), (0, 3), (0, most), (0, 1), (0, most), (0, 2), (0, most)] ++
    (leaves rule).flatMap fun leaf =>
      [(0, most), (0, (bounds leaf).1), (0, (bounds leaf).2), (0, 1)]

end Steps
open Steps

def Rule.machine (r : Rule) : Machine where
  vars := vars r.rows
  step := Steps.step r.rows
  -- A last newline ends the last line. If there was one, it adds a blank line, which never counts.
  finish := .seq (.set byte (.const 10)) (Steps.step r.rows)
  plus := .mul (.isZero (.add (full r.tooMany) (lost 0 (leaves r.rows).length))) (reply r.ask)
  minus := .add (.mul (full r.tooMany) (.const 2))
    (.mul (.isZero (full r.tooMany)) (lost 0 (leaves r.rows).length))

/-- A word that spaces cannot hide: it is not empty and does not start with one. A name is in lower
case and does not end with a space. -/
def isWord (word : Text) : Bool := !word.isEmpty && !isSpace (word.headD 32#8)

def isName (name : Text) : Bool :=
  isWord name && !isSpace (name.getLastD 32#8) && name.map lower == name

def Steps.sound : Text × Test → Bool
  | (name, .begins word) => isName name && isWord word
  | (name, .atLeast ..) => isName name

/-- The executable for a rule. It exists if the names are names and the program passes the checks. -/
def Rule.compile (r : Rule) : Option Text :=
  if (leaves r.rows).all Steps.sound then r.machine.compile else none

end X86.Count
