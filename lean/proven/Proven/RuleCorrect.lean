-- SPDX-License-Identifier: Apache-2.0
module

public import Proven.Rule
public import Proven.MachineCorrect

/-! The program for a rule gives the rule's answer, for every file smaller than 2^61 bytes. -/

@[expose] public section
namespace X86.Count
open Steps

/-! ## Expressions -/

variable {env : Env}

theorem if_congr {α} {p q : Prop} [Decidable p] [Decidable q] {x y : α} (h : p ↔ q) :
    (if p then x else y) = if q then x else y := by
  by_cases hp : p
  · rw [if_pos hp, if_pos (h.1 hp)]
  · rw [if_neg hp, if_neg (mt h.2 hp)]

theorem run_ite_zero {i : Nat} {a b : Stmt} :
    (Stmt.ite (.var i) a b).run env = if env i = 0 then b.run env else a.run env := rfl

theorem eval_eq {a b : Expr} :
    (eq a b).eval env = if a.eval env = b.eval env then 1 else 0 := by
  simp only [eq, Expr.eval]
  exact if_congr (by omega)

theorem eval_is {p i : Nat} :
    (eq (.var p) (.const i)).eval env = if env p = i then 1 else 0 := eval_eq

theorem eval_not {a : Expr} : (Steps.not a).eval env = if a.eval env = 0 then 1 else 0 := rfl

theorem eval_both {a b : Expr} {p q : Prop} [Decidable p] [Decidable q]
    (ha : a.eval env = if p then 1 else 0) (hb : b.eval env = if q then 1 else 0) :
    (both a b).eval env = if p ∧ q then 1 else 0 := by
  simp only [both, Expr.eval, ha, hb]
  split <;> split <;> simp_all

theorem eval_either {a b : Expr} {p q : Prop} [Decidable p] [Decidable q]
    (ha : a.eval env = if p then 1 else 0) (hb : b.eval env = if q then 1 else 0) :
    (either a b).eval env = if p ∨ q then 1 else 0 := by
  simp only [either, Expr.eval, ha, hb]
  split <;> split <;> simp_all

theorem eval_within {a : Expr} {low high : Nat} :
    (within low high a).eval env = if low ≤ a.eval env ∧ a.eval env ≤ high then 1 else 0 := by
  refine eval_both ?_ ?_
  · simp only [Expr.eval]
    exact if_congr (by omega)
  · simp only [Expr.eval]
    exact if_congr (by omega)

theorem run_ite {e : Expr} {p : Prop} [Decidable p] {a b : Stmt}
    (h : e.eval env = if p then 1 else 0) :
    (Stmt.ite e a b).run env = if p then a.run env else b.run env := by
  rw [Stmt.run, h]
  split <;> split <;> simp_all

theorem byte_eq {b c : Byte} : b.toNat = c.toNat ↔ b = c := BitVec.toNat_inj

variable {b : Byte}

theorem eval_space (here : env byte = b.toNat) :
    space.eval env = if isSpace b = true then 1 else 0 := by
  rw [space, eval_either eval_eq eval_within]
  simp [Expr.eval, here, isSpace]

/-! ## Matching a word -/

def same (name : Bool) (w b : Byte) : Bool := (if name then lower b else b) == w

theorem eval_isByte {name : Bool} {w : Byte} (here : env byte = b.toNat)
    (low : name = true → lower w = w) :
    (isByte name w).eval env = if same name w b = true then 1 else 0 := by
  have hb := b.isLt
  have hw := w.isLt
  cases name with
  | false =>
    rw [isByte, Bool.false_and, if_neg Bool.false_ne_true, eval_eq]
    simp [Expr.eval, here, same, byte_eq]
  | true =>
    replace low := byte_eq.2 (low rfl)
    have key : same true w b = true ↔ (lower b).toNat = w.toNat := by simp [same, byte_eq]
    simp only [lower] at low key
    rw [isByte]
    split
    · rename_i letter
      rw [eval_either eval_eq eval_eq]
      simp only [Expr.eval, here, key]
      refine if_congr ?_
      simp only [Bool.true_and, Bool.and_eq_true, leb_iff] at letter
      split <;> rename_i h <;> simp at h ⊢ <;> omega
    · rename_i letter
      rw [eval_eq]
      simp only [Expr.eval, here, key]
      refine if_congr ?_
      simp only [Bool.true_and, Bool.and_eq_true, leb_iff] at letter
      split at low <;> rename_i h' <;> split <;> rename_i h <;> simp at h h' low ⊢ <;> omega

def matchNext (name : Bool) (failed i : Nat) : Text → Nat → Byte → Nat
  | [], p, b => if name = true ∧ p = i then if isSpace b then p else failed else p
  | w :: rest, p, b =>
    if p = i then if same name w b then i + 1 else if i = 0 ∧ isSpace b then p else failed
    else matchNext name failed (i + 1) rest p b

theorem Env.set_same {env : Env} {i : Nat} : env.set i (env i) = env := by
  funext j
  rw [Env.set]
  split <;> simp_all

theorem run_matches {name : Bool} {p failed i : Nat} {word : Text} (here : env byte = b.toNat)
    (low : name = true → word.map lower = word) :
    (matches_ name p failed i word).run env =
      env.set p (matchNext name failed i word (env p) b) := by
  induction word generalizing i with
  | nil =>
    cases name
    · simp [matches_, matchNext, Stmt.run, Env.set_same]
    · rw [matches_, if_pos rfl, run_ite eval_is, matchNext]
      by_cases at_end : env p = i
      · rw [if_pos at_end, if_pos ⟨rfl, at_end⟩, run_ite (eval_space here)]
        split <;> simp [Stmt.run, Expr.eval, Env.set_same]
      · rw [if_neg at_end, if_neg (at_end ·.2), Env.set_same]
        rfl
  | cons w word ih =>
    have lows (h : name = true) : lower w = w ∧ word.map lower = word := by simpa using low h
    rw [matches_, matchNext, run_ite eval_is, run_ite (eval_isByte here fun h => (lows h).1),
      ih fun h => (lows h).2]
    by_cases at_i : env p = i
    · rw [if_pos at_i, if_pos at_i]
      split
      · simp [Stmt.run, Expr.eval]
      · by_cases zero : i = 0
        · subst zero
          simp only [beq_self_eq_true, if_true, run_ite (eval_space here), true_and]
          split <;> simp [Stmt.run, Expr.eval, Env.set_same]
        · simp [zero, Stmt.run, Expr.eval]
    · rw [if_neg at_i, if_neg at_i]

theorem matchNext_at {name : Bool} {failed i k : Nat} {word : Text} (inside : k < word.length) :
    matchNext name failed i word (i + k) b =
      if same name word[k] b then i + k + 1 else if i + k = 0 ∧ isSpace b then i + k else failed := by
  induction word generalizing i k with
  | nil => cases inside
  | cons w word ih =>
    cases k with
    | zero => simp [matchNext]
    | succ k =>
      have := ih (i := i + 1) (k := k) (by simpa using inside)
      rw [matchNext, if_neg (by omega), show i + (k + 1) = i + 1 + k by omega, this]
      simp

theorem matchNext_end {name : Bool} {failed i : Nat} {word : Text} :
    matchNext name failed i word (i + word.length) b =
      if name = true then if isSpace b then i + word.length else failed else i + word.length := by
  induction word generalizing i with
  | nil => simp [matchNext]
  | cons w word ih =>
    rw [matchNext, if_neg (by simp), List.length_cons,
      show i + (word.length + 1) = i + 1 + word.length by omega, ih]

theorem matchNext_past {name : Bool} {failed i p : Nat} {word : Text} (past : i + word.length < p) :
    matchNext name failed i word p b = p := by
  induction word generalizing i with
  | nil =>
    simp at past
    rw [matchNext, if_neg (by omega)]
  | cons w word ih =>
    simp at past
    rw [matchNext, if_neg (by omega), ih (by omega)]

/-- The phase after a whole cell. -/
def matchAll (name : Bool) (word cell : Text) : Nat :=
  cell.foldl (matchNext name (word.length + 1) 0 word) 0

theorem matchAll_snoc {name : Bool} {word cell : Text} :
    matchAll name word (cell ++ [b]) =
      matchNext name (word.length + 1) 0 word (matchAll name word cell) b := by
  rw [matchAll, List.foldl_append]
  rfl

/-- The text that counts for the match. -/
def shape (name : Bool) (cell : Text) : Text :=
  (trimStart cell).map fun b => if name then lower b else b

def verdict (name : Bool) (word v : Text) : Nat :=
  if v <+: word then v.length
  else if word <+: v ∧ (name = true → (v.drop word.length).all isSpace = true) then word.length
  else word.length + 1

theorem isSpace_lower : isSpace (lower b) = isSpace b := by
  revert b
  decide +kernel

theorem trimStart_space {a : Byte} {cell : Text} (blank : isSpace a = true) :
    trimStart (a :: cell) = trimStart cell := by simp [trimStart, blank]

theorem trimStart_text {a : Byte} {cell : Text} (text : isSpace a = false) :
    trimStart (a :: cell) = a :: cell := by simp [trimStart, text]

theorem trimStart_snoc {cell : Text} : trimStart (cell ++ [b]) =
    if trimStart cell = [] ∧ isSpace b = true then [] else trimStart cell ++ [b] := by
  induction cell with
  | nil =>
    by_cases blank : isSpace b = true
    · rw [List.nil_append, trimStart_space blank, if_pos ⟨rfl, blank⟩]
      rfl
    · rw [List.nil_append, trimStart_text (by simpa using blank), if_neg (blank ·.2)]
      rfl
  | cons a cell ih =>
    by_cases blank : isSpace a = true
    · rw [List.cons_append, trimStart_space blank, trimStart_space blank, ih]
    · have text : isSpace a = false := by simpa using blank
      rw [List.cons_append, trimStart_text text, trimStart_text text, if_neg (by simp)]
      rfl

theorem verdict_snoc {name : Bool} {word v : Text} {x : Byte} (more : v ≠ [] ∨ isSpace x = false)
    (sharp : ∀ w rest, word = w :: rest → isSpace w = false) (some : word ≠ [])
    (spaces : isSpace b = isSpace x) (reads : (if name then lower b else b) = x) :
    matchNext name (word.length + 1) 0 word (verdict name word v) b = verdict name word (v ++ [x]) := by
  by_cases part : v <+: word
  · obtain ⟨t, rfl⟩ := part
    have start : verdict name (v ++ t) v = v.length := by simp [verdict]
    rw [start]
    cases t with
    | nil =>
      have long : ¬ v ++ [x] <+: v := fun h => by
        have := h.length_le
        rw [List.length_append, List.length_singleton] at this
        omega
      have at_end := matchNext_end (b := b) (name := name) (failed := v.length + 1) (i := 0) (word := v)
      rw [Nat.zero_add] at at_end
      simp only [List.append_nil, at_end, verdict, if_neg long]
      cases name <;> simp [spaces]
    | cons y t =>
      have at_k := matchNext_at (b := b) (name := name) (failed := (v ++ y :: t).length + 1) (i := 0)
        (k := v.length) (word := v ++ y :: t) (by simp)
      rw [Nat.zero_add] at at_k
      rw [at_k]
      have short : v ++ y :: t <+: v ++ [x] → x = y := by
        rw [List.prefix_append_right_inj]
        simp +contextual
      have same_x : same name (v ++ y :: t)[v.length] b = (x == y) := by simp [same, reads]
      have goes_on : v ++ [x] <+: v ++ y :: t ↔ x = y := by simp [List.prefix_append_right_inj]
      rw [same_x, verdict]
      by_cases hit : x = y
      · rw [if_pos (beq_iff_eq.2 hit), if_pos (goes_on.2 hit)]
        simp
      · rw [if_neg (mt beq_iff_eq.1 hit), if_neg (mt goes_on.1 hit)]
        rw [if_neg (c := _ ∧ (_ → _)) (hit <| short ·.1), if_neg]
        rintro ⟨empty, blank⟩
        rcases more with more | more
        · exact more (List.length_eq_zero_iff.1 empty)
        · simp [spaces, more] at blank
  · have longer : ¬ v ++ [x] <+: word := fun h => part ((List.prefix_append ..).trans h)
    rw [verdict, if_neg part, verdict, if_neg longer]
    have grows : word <+: v ++ [x] → word <+: v := fun h => by
      rcases List.prefix_concat_iff.1 h with same | less
      · exact absurd (same ▸ List.prefix_append ..) part
      · exact less
    by_cases full : word <+: v ∧ (name = true → (v.drop word.length).all isSpace = true)
    · have at_end := matchNext_end (b := b) (name := name) (failed := word.length + 1) (i := 0)
        (word := word)
      rw [Nat.zero_add] at at_end
      rw [if_pos full, at_end]
      have onward : word <+: v ++ [x] := full.1.trans (List.prefix_append ..)
      have rest : (v ++ [x]).drop word.length = v.drop word.length ++ [x] :=
        List.drop_append_of_le_length full.1.length_le
      cases name
      · simp [onward]
      · have := full.2 rfl
        simp only [rest, List.all_append, this, onward, spaces]
        simp
    · rw [if_neg full, matchNext_past (by omega), if_neg]
      rintro ⟨onward, blank⟩
      refine full ⟨grows onward, fun h => ?_⟩
      have := blank h
      rw [List.drop_append_of_le_length (grows onward).length_le, List.all_append,
        Bool.and_eq_true] at this
      exact this.1

theorem snoc_induction {P : Text → Prop} (nil : P []) (snoc : ∀ cell b, P cell → P (cell ++ [b]))
    (cell : Text) : P cell := by
  have := List.reverse_reverse cell
  generalize cell.reverse = back at this
  subst this
  induction back with
  | nil => exact nil
  | cons b back ih => exact List.reverse_cons ▸ snoc _ _ ih

theorem matchAll_eq {name : Bool} {word cell : Text} (is : isWord word = true) :
    matchAll name word cell = verdict name word (shape name cell) := by
  have ⟨w, rest, eq, sharp⟩ : ∃ w rest, word = w :: rest ∧ isSpace w = false := by
    cases word with
    | nil => simp [isWord] at is
    | cons w rest => exact ⟨w, rest, rfl, by simpa [isWord] using is⟩
  subst eq
  induction cell using snoc_induction with
  | nil => simp [matchAll, verdict, shape, trimStart]
  | snoc cell b ih =>
    rw [matchAll_snoc, ih]
    have after : shape name (cell ++ [b]) = (trimStart (cell ++ [b])).map
      fun b => if name then lower b else b := rfl
    rw [after, trimStart_snoc]
    by_cases h : trimStart cell = [] ∧ isSpace b = true
    · rw [if_pos h]
      have none : shape name cell = [] := by simp [shape, h.1]
      have start : verdict name (w :: rest) [] = 0 := by simp [verdict]
      rw [none, List.map_nil, start]
      have differs : same name w b = false := by
        have := h.2
        cases name <;> simp only [same, if_true, Bool.false_eq_true, if_false, beq_eq_false_iff_ne]
        · rintro rfl
          simp [sharp] at this
        · rintro rfl
          simp [isSpace_lower, this] at sharp
      simp [matchNext, differs, h.2]
    · rw [if_neg h, List.map_append]
      refine verdict_snoc ?_ (by simp [sharp]) (by simp) ?_ rfl
      · by_cases none : trimStart cell = []
        · right
          have : isSpace b = false := by simpa [none] using h
          cases name <;> simp [this, isSpace_lower]
        · left
          simpa [shape] using none
      · cases name <;> simp [isSpace_lower]

theorem dropWhile_all {l : Text} (all : l.all isSpace = true) : l.dropWhile isSpace = [] := by
  induction l with
  | nil => rfl
  | cons a l ih =>
    rw [List.all_cons, Bool.and_eq_true] at all
    rw [List.dropWhile_cons, if_pos all.1, ih all.2]

/-- A name matches a cell if spaces around it and capitals are all that differ. -/
theorem trim_eq {name cell : Text} (is : isName name = true) : (trim cell).map lower = name ↔
    name <+: shape true cell ∧ ((shape true cell).drop name.length).all isSpace = true := by
  simp only [isName, isWord, Bool.and_eq_true] at is
  obtain ⟨⟨⟨some, -⟩, ends⟩, -⟩ := is
  have ⟨front, last, eq⟩ : ∃ front last, name = front ++ [last] := by
    induction name using snoc_induction with
    | nil => simp at some
    | snoc front last _ => exact ⟨front, last, rfl⟩
  have sharp : isSpace last = false := by simpa [eq] using ends
  have spaces : ∀ l : Text, (l.map lower).all isSpace = l.all isSpace := fun l => by
    simp [List.all_map, Function.comp_def, isSpace_lower]
  simp only [shape, if_true, trim, trimStart]
  generalize cell.dropWhile isSpace = u
  constructor
  · intro same
    have parts : u = (u.reverse.dropWhile isSpace).reverse ++ (u.reverse.takeWhile isSpace).reverse := by
      rw [← List.reverse_append, List.takeWhile_append_dropWhile, List.reverse_reverse]
    rw [parts, List.map_append, same]
    refine ⟨List.prefix_append .., ?_⟩
    rw [List.drop_left, spaces, List.all_reverse]
    exact List.all_takeWhile
  · rintro ⟨⟨t, split⟩, blank⟩
    rw [← split, List.drop_left] at blank
    have ⟨u1, u2, whole, one, two⟩ := List.map_eq_append_iff.1 split.symm
    rw [← two, spaces] at blank
    rw [whole, List.reverse_append, List.dropWhile_append,
      if_pos (by rw [dropWhile_all (by rwa [List.all_reverse])]; rfl)]
    rw [eq] at one
    have ⟨v1, v2, whole', one', two'⟩ := List.map_eq_append_iff.1 one
    have ⟨c, only⟩ : ∃ c, v2 = [c] := List.length_eq_one_iff.1 (by simpa using congrArg List.length two')
    subst only
    have hard : isSpace c = false := by
      rw [← isSpace_lower, show lower c = last by simpa using two', sharp]
    rw [whole', List.reverse_append, List.reverse_singleton, List.singleton_append,
      List.dropWhile_cons, if_neg (by simp [hard]), List.reverse_cons, List.reverse_reverse,
      List.map_append, one', two', eq]

theorem name_matches {name cell : Text} (is : isName name = true) :
    matchAll true name cell = name.length ↔ (trim cell).map lower = name := by
  have word : isWord name = true := by simp only [isName, Bool.and_eq_true] at is; exact is.1.1
  rw [matchAll_eq word, trim_eq is, verdict]
  by_cases part : shape true cell <+: name
  · rw [if_pos part]
    constructor
    · intro whole
      rw [part.eq_of_length whole]
      simp
    · exact fun ⟨whole, _⟩ => Nat.le_antisymm part.length_le whole.length_le
  · rw [if_neg part]
    split
    · simp_all
    · simp_all

/-! ## Reading a number -/

def figureNext (n places p v : Nat) (b : Byte) : Nat × Nat :=
  if isDigit b = true then
    if p ≤ 1 then (1, min (v * 10 + digit b * 10 ^ places) n)
    else if p ≤ 3 + places then
      if p - 3 < places then (4 + (p - 3), min (v + digit b * 10 ^ (places - 1 - (p - 3))) n)
      else (3 + places, v)
    else (failed places, v)
  else if b = point ∧ p ≤ 1 then (if p = 0 then 2 else 3, v)
  else if isSpace b = true then
    if p = 0 then (p, v) else if p = 2 ∨ p = failed places then (failed places, v) else (ended places, v)
  else (failed places, v)

theorem set_two {p v x y : Nat} (apart : p ≠ v) :
    (env.set v y).set p x = (env.set p x).set v y := by
  funext j
  simp only [Env.set]
  by_cases h1 : j = p <;> by_cases h2 : j = v <;> simp_all

theorem set_one {p v x : Nat} (apart : p ≠ v) : env.set p x = (env.set p x).set v (env v) := by
  funext j
  simp only [Env.set]
  by_cases h1 : j = p <;> by_cases h2 : j = v <;> simp_all

theorem eval_low {p k : Nat} :
    (Expr.isZero (.sub (.var p) (.const k))).eval env = if env p ≤ k then 1 else 0 := by
  simp only [Expr.eval]
  exact if_congr (by omega)

theorem run_decimal {p v n k left : Nat} (here : env byte = b.toNat) (from_ : k ≤ env p - 3)
    (upto : env p ≤ 3 + (k + left)) : (decimal p v n k left).run env =
      if env p - 3 < k + left then
        (env.set v (min (env v + digit b * 10 ^ (k + left - 1 - (env p - 3))) n)).set p (4 + (env p - 3))
      else env.set p (3 + (k + left)) := by
  induction left generalizing k with
  | zero => rw [if_neg (by omega)]; rfl
  | succ left ih =>
    rw [decimal, run_ite eval_low]
    by_cases h : env p ≤ 3 + k
    · have : env p - 3 = k := by omega
      rw [if_pos h, if_pos (by omega), this, show k + (left + 1) - 1 - k = left by omega]
      simp only [Stmt.run, Expr.eval, here, digit]
    · rw [if_neg h, ih (by omega) (by omega), show k + 1 + left = k + (left + 1) by omega]

theorem run_figure {p v n places : Nat} (here : env byte = b.toNat) (apart : p ≠ v) :
    (figure p v n places).run env = (env.set p (figureNext n places (env p) (env v) b).1).set v
      (figureNext n places (env p) (env v) b).2 := by
  have is_digit : (within 48 57 (.var byte)).eval env = if isDigit b = true then 1 else 0 := by
    rw [eval_within]
    exact if_congr (by simp [Expr.eval, here, isDigit])
  have is_point : (eq (.var byte) (.const 46)).eval env = if b = point then 1 else 0 := by
    rw [eval_is, here]
    exact if_congr (byte_eq (c := point))
  rw [figure, run_ite is_digit, run_ite eval_low, run_ite eval_low,
    run_ite (eval_both is_point eval_low), run_ite (eval_space here), figureNext]
  by_cases h1 : isDigit b = true
  · rw [if_pos h1, if_pos h1]
    by_cases h2 : env p ≤ 1
    · rw [if_pos h2, if_pos h2, ← set_two apart]
      simp only [Stmt.run, Expr.eval, here, digit]
    rw [if_neg h2, if_neg h2]
    by_cases h3 : env p ≤ 3 + places
    · rw [if_pos h3, if_pos h3, run_decimal here (Nat.zero_le _) (by omega), Nat.zero_add]
      by_cases h4 : env p - 3 < places
      · rw [if_pos h4, if_pos h4, set_two apart]
      · rw [if_neg h4, if_neg h4]
        exact set_one apart
    · rw [if_neg h3, if_neg h3]
      exact set_one apart
  rw [if_neg h1, if_neg h1]
  by_cases h2 : b = point ∧ env p ≤ 1
  · rw [if_pos h2, if_pos h2, run_ite_zero]
    split <;> exact set_one apart
  rw [if_neg h2, if_neg h2]
  by_cases h3 : isSpace b = true
  · rw [if_pos h3, if_pos h3, run_ite_zero, run_ite (eval_either eval_is eval_is)]
    by_cases h4 : env p = 0
    · rw [if_pos h4, if_pos h4, Env.set_same]
      exact (Env.set_same ..).symm
    rw [if_neg h4, if_neg h4]
    split <;> exact set_one apart
  · rw [if_neg h3, if_neg h3]
    exact set_one apart

/-! ## Tests -/

namespace Test

/-- What a test does with one byte of text. -/
def next : Test → Nat × Nat → Byte → Nat × Nat
  | .begins word, (p, v), b => (matchNext false (word.length + 1) 0 word p b, v)
  | .atLeast n places, (p, v), b => figureNext n places p v b

def isGood : Test → Nat × Nat → Bool
  | .begins word, (p, _) => p == word.length
  | .atLeast n places, (p, v) => n ≤ v ∧ (p = 1 ∨ 3 ≤ p ∧ p ≤ ended places)

def readAll (q : Test) (cell : Text) : Nat × Nat := cell.foldl q.next (0, 0)

theorem run_text {q : Test} {p v : Nat} (here : env byte = b.toNat) (apart : p ≠ v) :
    (Steps.Test.text p v q).run env =
      (env.set p (q.next (env p, env v) b).1).set v (q.next (env p, env v) b).2 := by
  cases q with
  | begins word =>
    rw [Steps.Test.text, run_matches (name := false) here nofun]
    funext j
    simp only [next, Env.set]
    split <;> rename_i h
    · subst h
      rw [if_neg apart]
    · split
      · simp_all
      · rfl
  | atLeast n places => exact run_figure here apart

theorem eval_good {q : Test} {p v : Nat} :
    (Steps.Test.good p v q).eval env = if q.isGood (env p, env v) = true then 1 else 0 := by
  cases q with
  | begins word =>
    rw [Steps.Test.good, eval_is]
    exact if_congr (by simp [isGood])
  | atLeast n places =>
    have enough : (Expr.isZero (.sub (.const n) (.var v))).eval env = if n ≤ env v then 1 else 0 := by
      simp only [Expr.eval]
      exact if_congr (by omega)
    exact (eval_both enough (eval_either eval_is eval_within)).trans (if_congr (by simp [isGood, Expr.eval]))

section
variable {n places v : Nat} {rest : Text}

/-- Reading on from a phase and a value. -/
abbrev on (n places p v : Nat) (rest : Text) : Bool :=
  (Test.atLeast n places).isGood (rest.foldl (Test.atLeast n places).next (p, v))

theorem on_nil {p : Nat} : on n places p v [] = true ↔ n ≤ v ∧ (p = 1 ∨ 3 ≤ p ∧ p ≤ 4 + places) :=
  decide_eq_true_iff

theorem on_cons {p : Nat} : on n places p v (b :: rest) =
    on n places (figureNext n places p v b).1 (figureNext n places p v b).2 rest := rfl

theorem digit_apart (h : isDigit b = true) : isSpace b = false ∧ b ≠ point := by
  constructor
  · simp [isDigit] at h
    have h1 : b.toNat ≠ 32 := by omega
    have h2 : (b.toNat ≤ᵇ 13) = false := by
      cases low : b.toNat ≤ᵇ 13 with
      | false => rfl
      | true => have := of_decide_eq_true low; omega
    simp [isSpace, h1, h2]
  · rintro rfl
    exact absurd h (by decide)

theorem on_failed : on n places (failed places) v rest = false := by
  induction rest generalizing v with
  | nil =>
    rw [← Bool.not_eq_true, on_nil]
    simp only [failed]
    omega
  | cons b rest ih =>
    have : figureNext n places (failed places) v b = (failed places, v) := by
      have h1 : ¬ failed places ≤ 1 := by simp only [failed]; omega
      have h2 : ¬ failed places ≤ 3 + places := by simp only [failed]; omega
      have h3 : failed places ≠ 0 := by simp only [failed]; omega
      unfold figureNext
      rw [if_neg h1, if_neg h2, if_neg (c := b = point ∧ _) (fun h => h1 h.2), if_neg h3,
        if_pos (c := failed places = 2 ∨ _) (.inr rfl)]
      split
      · rfl
      · split <;> rfl
    rw [on_cons, this]
    exact ih

theorem on_ended : on n places (ended places) v rest = (rest.all isSpace && decide (n ≤ v)) := by
  induction rest generalizing v with
  | nil =>
    rw [Bool.eq_iff_iff, on_nil, List.all_nil, Bool.true_and, decide_eq_true_iff]
    simp only [ended]
    omega
  | cons b rest ih =>
    have : figureNext n places (ended places) v b =
        (if isSpace b = true then ended places else failed places, v) := by
      have h1 : ¬ ended places ≤ 1 := by simp only [ended]; omega
      have h2 : ¬ ended places ≤ 3 + places := by simp only [ended]; omega
      have h3 : ended places ≠ 0 := by simp only [ended]; omega
      have h4 : ¬ (ended places = 2 ∨ ended places = failed places) := by simp only [ended, failed]; omega
      unfold figureNext
      rw [if_neg h1, if_neg h2, if_neg (c := b = point ∧ _) (fun h => h1 h.2), if_neg h3, if_neg h4]
      by_cases h : isDigit b = true
      · rw [if_pos h, (digit_apart h).1]
        rfl
      · rw [if_neg h]
        split <;> rfl
    rw [on_cons, this, List.all_cons]
    by_cases h : isSpace b = true
    · rw [if_pos h, h, Bool.true_and]
      exact ih
    · rw [if_neg h]
      simp only [Bool.not_eq_true] at h
      rw [h, Bool.false_and, Bool.false_and]
      exact on_failed

theorem enough : decide (n ≤ min v n) = decide (n ≤ v) := by
  rw [decide_eq_decide]
  omega

theorem on_decimals {left p : Nat} {seen : Bool} (few : left ≤ places)
    (is : if seen = true then p = 3 + (places - left) else p = 2 ∧ left = places) :
    on n places p (min v n) rest = (decimalsFrom left v seen rest).any (n ≤ ·) := by
  induction rest generalizing v left p seen with
  | nil =>
    cases seen
    · simp only [Bool.false_eq_true, if_false] at is
      simp only [on, List.foldl_nil, isGood, is.1, decimalsFrom]
      simp
    · simp only [if_true] at is
      rw [Bool.eq_iff_iff, on_nil, decimalsFrom, if_pos rfl, Option.any_some, decide_eq_true_iff]
      omega
  | cons b rest ih =>
    have low : 2 ≤ p ∧ p ≤ 3 + places ∧ p - 3 = places - left := by
      cases seen
      · simp only [Bool.false_eq_true, if_false] at is; omega
      · simp only [if_true] at is; omega
    rw [on_cons, figureNext, decimalsFrom]
    by_cases h : isDigit b = true
    · rw [if_pos h, if_neg (by omega), if_pos low.2.1, if_pos h]
      by_cases h0 : left = 0
      · rw [if_neg (by omega), if_pos h0]
        exact ih (by omega) (by rw [if_pos rfl]; omega)
      · rw [if_pos (by omega), if_neg h0, show places - 1 - (p - 3) = left - 1 by omega,
          show min (min v n + digit b * 10 ^ (left - 1)) n = min (v + digit b * 10 ^ (left - 1)) n by omega]
        exact ih (by omega) (by rw [if_pos rfl]; omega)
    rw [if_neg h, if_neg (show ¬ (b = point ∧ p ≤ 1) by omega), if_neg h]
    by_cases space : isSpace b = true
    · rw [if_pos space, if_neg (by omega), space, Bool.and_true]
      cases seen
      · simp only [Bool.false_eq_true, if_false] at is
        rw [if_pos (.inl is.1)]
        exact on_failed
      · simp only [if_true] at is
        rw [if_neg (by simp only [failed]; omega), Bool.true_and]
        refine on_ended.trans ?_
        rw [enough]
        cases rest.all isSpace <;> rfl
    · rw [if_neg space]
      simp only [Bool.not_eq_true] at space
      rw [space, Bool.and_false, Bool.false_and]
      exact on_failed

theorem on_whole {p : Nat} {seen : Bool} (is : p = seen.toNat)
    (first : seen = false → ∀ b t, rest = b :: t → isSpace b = false) :
    on n places p (min v n) rest = (wholeFrom places v seen rest).any (n ≤ ·) := by
  induction rest generalizing v p seen with
  | nil =>
    subst is
    cases seen
    · simp [on, isGood, wholeFrom]
    · rw [Bool.eq_iff_iff, on_nil, wholeFrom, if_pos rfl, Option.any_some, decide_eq_true_iff,
        Bool.toNat_true]
      omega
  | cons b rest ih =>
    have low : p ≤ 1 := by subst is; cases seen <;> decide
    rw [on_cons, figureNext, wholeFrom]
    by_cases h : isDigit b = true
    · rw [if_pos h, if_pos low, if_pos h]
      generalize digit b * 10 ^ places = more
      rw [show min (min v n * 10 + more) n = min (v * 10 + more) n by omega]
      exact ih rfl nofun
    rw [if_neg h, if_neg h]
    by_cases dot : b = point
    · rw [if_pos ⟨dot, low⟩, if_pos dot]
      refine on_decimals (Nat.le_refl _) ?_
      subst is
      cases seen <;> simp
    rw [if_neg (dot ·.1), if_neg dot]
    by_cases space : isSpace b = true
    · cases seen
      · exact absurd (first rfl b rest rfl) (by simp [space])
      · subst is
        rw [if_pos space, if_neg (by decide), if_neg (by simp only [failed, Bool.toNat_true]; omega), space,
          Bool.true_and, Bool.true_and]
        refine on_ended.trans ?_
        rw [enough]
        cases rest.all isSpace <;> rfl
    · rw [if_neg space]
      simp only [Bool.not_eq_true] at space
      rw [space, Bool.and_false, Bool.false_and]
      exact on_failed

theorem on_spaces {cell : Text} : on n places 0 0 cell = on n places 0 0 (trimStart cell) := by
  induction cell with
  | nil => rfl
  | cons b cell ih =>
    by_cases space : isSpace b = true
    · rw [trimStart_space space, ← ih, on_cons]
      have : figureNext n places 0 0 b = (0, 0) := by
        have apart : isDigit b = false ∧ b ≠ point := by
          constructor
          · cases h : isDigit b
            · rfl
            · simp [(digit_apart h).1] at space
          · rintro rfl
            exact absurd space (by decide)
        simp [figureNext, apart, space]
      rw [this]
    · rw [trimStart_text (by simpa using space)]

theorem figure_good {cell : Text} :
    (Test.atLeast n places).isGood ((Test.atLeast n places).readAll cell) = (Test.atLeast n places).holds cell := by
  refine on_spaces.trans ?_
  refine Eq.trans ?_ (on_whole (v := 0) (seen := false) rfl fun _ b t starts => ?_)
  · rw [Nat.zero_min]
    rfl
  · have : trimStart cell = [] ∨ ∀ b t, trimStart cell = b :: t → isSpace b = false := by
      clear starts
      induction cell with
      | nil => exact .inl rfl
      | cons a cell ih =>
        by_cases space : isSpace a = true
        · rwa [trimStart_space space]
        · rw [trimStart_text (by simpa using space)]
          refine .inr fun b t same => ?_
          cases same
          simpa using space
    rcases this with none | some
    · simp [none] at starts
    · exact some b t starts

end

theorem good_eq {q : Test} {name cell : Text} (ok : sound (name, q) = true) :
    q.isGood (q.readAll cell) = q.holds cell := by
  cases q with
  | begins word =>
    simp only [sound, Bool.and_eq_true] at ok
    have run : (Test.begins word).readAll cell = (matchAll false word cell, 0) := by
      induction cell using snoc_induction with
      | nil => rfl
      | snoc cell b ih =>
        rw [readAll, List.foldl_append, ← readAll, ih, matchAll_snoc]
        rfl
    rw [run, isGood, matchAll_eq ok.2, holds, Bool.eq_iff_iff, beq_iff_eq, List.isPrefixOf_iff_prefix,
      verdict]
    simp only [shape, Bool.false_eq_true, if_false, List.map_id', false_implies, and_true]
    by_cases part : trimStart cell <+: word
    · rw [if_pos part]
      exact ⟨fun h => part.eq_of_length h ▸ List.prefix_rfl,
        fun h => Nat.le_antisymm part.length_le h.length_le⟩
    · rw [if_neg part]
      split <;> simp_all
  | atLeast n places => exact figure_good

end Test

/-! ## One byte -/

/-- What a byte is, then whether a quote is open and whether one was just closed. -/
def lexed (inside closed : Bool) (b : Byte) : Nat × Bool × Bool :=
  if b = newline then (3, false, false)
  else if b = quote then
    if inside then (0, false, true) else (closed.toNat, true, false)
  else if b = comma ∧ inside = false then (2, inside, false)
  else (1, inside, false)

theorem run_ite_flag {i : Nat} {q : Bool} {a b : Stmt} (h : env i = q.toNat) :
    (Stmt.ite (.var i) a b).run env = if q = true then a.run env else b.run env := by
  rw [Stmt.run, Expr.eval, h]
  cases q <;> rfl

theorem run_lex {q c : Bool} (here : env byte = b.toNat) (hq : env inside = q.toNat)
    (hc : env closed = c.toNat) :
    lex.run env = ((env.set kind (lexed q c b).1).set inside (lexed q c b).2.1.toNat).set closed
      (lexed q c b).2.2.toNat := by
  have is {n : Nat} {w : Byte} (e : w.toNat = n) : (eq (.var byte) (.const n)).eval env =
      if b = w then 1 else 0 := by
    rw [eval_is, here, ← e]
    exact if_congr byte_eq
  rw [lex, run_ite (is (n := 10) (w := newline) rfl),
    run_ite (is (n := 34) (w := quote) rfl), run_ite_flag hq, lexed]
  by_cases h1 : b = newline
  · rw [if_pos h1, if_pos h1]
    rfl
  rw [if_neg h1, if_neg h1]
  by_cases h2 : b = quote
  · rw [if_pos h2, if_pos h2]
    cases q
    · simp [Stmt.run, Expr.eval, hc]
    · simp [Stmt.run, Expr.eval]
  rw [if_neg h2, if_neg h2, Stmt.run]
  have open_ : (Steps.not (.var inside)).eval ((Stmt.set closed (.const 0)).run env) =
      if q = false then 1 else 0 := by
    rw [eval_not]
    simp only [Stmt.run, Expr.eval, Env.set, hq]
    cases q <;> rfl
  have is' : (eq (.var byte) (.const 44)).eval ((Stmt.set closed (.const 0)).run env) =
      if b = comma then 1 else 0 := by
    rw [eval_is]
    refine if_congr ?_
    show env byte = 44 ↔ _
    rw [here]
    exact byte_eq (c := comma)
  rw [run_ite (eval_both is' open_)]
  have swap (k : Nat) : (env.set closed 0).set kind k =
      ((env.set kind k).set inside q.toNat).set closed 0 := by
    rw [← hq]
    funext j
    by_cases h : j = kind
    · subst h; rfl
    by_cases h : j = inside
    · subst h; rfl
    · simp [Env.set, *]
  split
  · exact swap 2
  · exact swap 1

/-- What a test keeps: where its column is, how the text went, and whether it held. -/
abbrev Block := Nat × (Nat × Nat) × Nat

def Env.block (env : Env) (t : Nat) : Block :=
  (env (found t), (env (phase t), env (value t)), env (hit t))

def Env.setBlock (env : Env) (t : Nat) (x : Block) : Env :=
  (((env.set (found t) x.1).set (phase t) x.2.1.1).set (value t) x.2.1.2).set (hit t) x.2.2

def blockNext (name : Text) (q : Test) (b : Byte) (kind column below : Nat) : Block → Block
  | (f, s, h) =>
    if kind = 0 then (f, s, h)
    else if kind = 1 then
      if below = 0 then (f, (matchNext true (name.length + 1) 0 name s.1 b, s.2), h)
      else (f, if column + 1 = f then q.next s b else s, h)
    else if below = 0 then
      (if f = 0 ∧ s.1 = name.length then min (column + 1) most else f, (0, 0), h)
    else (f, (0, 0), if column + 1 = f then (q.isGood s).toNat else h)

theorem run_seq {a b : Stmt} : (Stmt.seq a b).run env = b.run (a.run env) := rfl

theorem run_set {i : Nat} {e : Expr} : (Stmt.set i e).run env = env.set i (e.eval env) := rfl

theorem setBlock_get {t j : Nat} {x : Block} : env.setBlock t x j =
    if j = found t then x.1 else if j = phase t then x.2.1.1 else if j = value t then x.2.1.2
    else if j = hit t then x.2.2 else env j := by
  simp only [Env.setBlock, Env.set]
  by_cases h1 : j = found t <;> by_cases h2 : j = phase t <;> by_cases h3 : j = value t <;>
    by_cases h4 : j = hit t <;> simp [h1, h2, h3, h4] <;> omega

theorem setBlock_eq {t : Nat} {x : Block} {env' : Env} (h1 : env' (found t) = x.1)
    (h2 : env' (phase t) = x.2.1.1) (h3 : env' (value t) = x.2.1.2) (h4 : env' (hit t) = x.2.2)
    (rest : ∀ j, j ≠ found t → j ≠ phase t → j ≠ value t → j ≠ hit t → env' j = env j) :
    env' = env.setBlock t x := by
  funext j
  rw [setBlock_get]
  split
  · simp_all
  split
  · simp_all
  split
  · simp_all
  split
  · simp_all
  · exact rest j ‹_› ‹_› ‹_› ‹_›

theorem run_test {t : Nat} {name : Text} {q : Test} (here : env byte = b.toNat)
    (low : name.map lower = name) : (Steps.test t name q).run env =
      env.setBlock t (blockNext name q b (env kind) (env column) (env below) (env.block t)) := by
  have mine : (eq (.add (.var column) (.const 1)) (.var (found t))).eval env =
      if env column + 1 = env (found t) then 1 else 0 := eval_eq
  have free : (both (Steps.not (.var (found t)))
      (eq (.var (phase t)) (.const name.length))).eval env =
        if env (found t) = 0 ∧ env (phase t) = name.length then 1 else 0 :=
    eval_both eval_not eval_is
  rw [Steps.test, run_ite eval_is, run_ite eval_is, run_seq, run_ite_zero, run_ite_zero,
    run_ite mine, run_ite mine, run_ite free, Test.run_text here (by simp),
    run_matches here fun _ => low, blockNext, Env.block]
  simp only [run_seq, run_set]
  split
  · exact setBlock_eq rfl rfl rfl rfl fun _ _ _ _ _ => rfl
  split
  · split
    · refine setBlock_eq ?_ ?_ ?_ ?_ fun j _ _ _ _ => ?_ <;> simp_all [Env.set]
    · split
      · refine setBlock_eq ?_ ?_ ?_ ?_ fun j _ _ _ _ => ?_ <;> simp_all [Env.set]
      · refine setBlock_eq ?_ ?_ ?_ ?_ fun j _ _ _ _ => ?_ <;> simp_all [Stmt.run]
  · split
    · split
      · refine setBlock_eq ?_ ?_ ?_ ?_ fun j _ _ _ _ => ?_ <;> simp_all [Env.set, Expr.eval]
      · refine setBlock_eq ?_ ?_ ?_ ?_ fun j _ _ _ _ => ?_ <;> simp_all [Env.set, Expr.eval, Stmt.run]
    · split
      · refine setBlock_eq ?_ ?_ ?_ ?_ fun j _ _ _ _ => ?_ <;>
          simp_all [Env.set, Expr.eval, Test.eval_good]
        cases q.isGood _ <;> rfl
      · refine setBlock_eq ?_ ?_ ?_ ?_ fun j _ _ _ _ => ?_ <;> simp_all [Env.set, Expr.eval, Stmt.run]

/-- Arithmetic about the places of variables. -/
macro "slots" : tactic => `(tactic| (
  try simp only [found, phase, value, hit, byte, inside, closed, kind, column, below, count, filled,
    rows, ne_eq] at *
  omega))

/-- Two different places, perhaps with more after them. -/
macro "slot_ne" : tactic => `(tactic| first | decide | exact fun h => absurd h.1 (by decide))

theorem block_setBlock {t : Nat} {x : Block} : (env.setBlock t x).block t = x := by
  simp only [Env.block, setBlock_get]
  simp

theorem block_other {t k : Nat} {x : Block} (other : k ≠ t) :
    (env.setBlock t x).block k = env.block k := by
  have at_f := setBlock_get (env := env) (t := t) (j := found k) (x := x)
  have at_p := setBlock_get (env := env) (t := t) (j := phase k) (x := x)
  have at_v := setBlock_get (env := env) (t := t) (j := value k) (x := x)
  have at_h := setBlock_get (env := env) (t := t) (j := hit k) (x := x)
  rw [if_neg (by slots), if_neg (by slots), if_neg (by slots), if_neg (by slots)] at at_f at_p at_v at_h
  simp only [Env.block, at_f, at_p, at_v, at_h]

theorem run_tests {t : Nat} {leaves : List (Text × Test)} (here : env byte = b.toNat)
    (low : ∀ leaf ∈ leaves, leaf.1.map lower = leaf.1) :
    (∀ j, j < found t → (tests t leaves).run env j = env j) ∧
    ∀ k leaf, leaves[k]? = some leaf → ((tests t leaves).run env).block (t + k) =
      blockNext leaf.1 leaf.2 b (env kind) (env column) (env below) (env.block (t + k)) := by
  induction leaves generalizing t env with
  | nil => exact ⟨fun _ _ => rfl, nofun⟩
  | cons first leaves ih =>
    obtain ⟨name, q⟩ := first
    let x := blockNext name q b (env kind) (env column) (env below) (env.block t)
    have run : (tests t ((name, q) :: leaves)).run env =
        (tests (t + 1) leaves).run (env.setBlock t x) := by
      rw [tests, run_seq, run_test here (low _ (.head _))]
    have small {j : Nat} (h : j < found t) : env.setBlock t x j = env j := by
      rw [setBlock_get, if_neg (by slots), if_neg (by slots),
        if_neg (by slots), if_neg (by slots)]
    have ⟨below_, blocks⟩ := ih (t := t + 1) (env := env.setBlock t x)
      ((small (by slots)).trans here) fun leaf h => low leaf (.tail _ h)
    refine ⟨fun j h => ?_, fun k leaf at_k => ?_⟩
    · rw [run, below_ j (by slots), small h]
    · cases k with
      | zero =>
        cases at_k
        simp only [Nat.add_zero]
        rw [run, Env.block, below_ _ (by slots), below_ _ (by slots),
          below_ _ (by slots), below_ _ (by slots), ← Env.block, block_setBlock]
      | succ k =>
        have := blocks k leaf at_k
        rw [small (by slots), small (by slots), small (by slots),
          block_other (by omega)] at this
        rw [run, show t + (k + 1) = t + 1 + k by omega, this]

theorem run_clear {t n : Nat} : (∀ j, (∀ k, j ≠ hit k) → (clear t n).run env j = env j) ∧
    ∀ k, (clear t n).run env (hit k) = if t ≤ k ∧ k < t + n then 0 else env (hit k) := by
  induction n generalizing t env with
  | zero => exact ⟨fun _ _ => rfl, fun k => by rw [if_neg (by omega)]; rfl⟩
  | succ n ih =>
    have ⟨others, hits⟩ := ih (t := t + 1) (env := env.set (hit t) 0)
    refine ⟨fun j h => ?_, fun k => ?_⟩
    · rw [clear, run_seq, run_set]
      exact (others j h).trans (if_neg (h t))
    · rw [clear, run_seq, run_set]
      refine (hits k).trans ?_
      by_cases h : k = t
      · subst h
        rw [if_neg (by omega), if_pos ⟨Nat.le_refl _, by omega⟩, Env.set, if_pos rfl]
      · rw [show env.set (hit t) 0 (hit k) = env (hit k) from if_neg (by slots)]
        exact if_congr (by omega)

/-- What a rule says once each of its tests is known. -/
def Cond.with (f : Text × Test → Bool) : Cond → Bool
  | test column t => f (column, t)
  | and a b => a.with f && b.with f
  | or a b => a.with f || b.with f

theorem eval_holds {t : Nat} {c : Cond} {f : Text × Test → Bool}
    (hits : ∀ k leaf, (leaves c)[k]? = some leaf → env (hit (t + k)) = (f leaf).toNat) :
    (holds t c).eval env = if c.with f = true then 1 else 0 := by
  induction c generalizing t with
  | test column q =>
    have := hits 0 _ rfl
    rw [Nat.add_zero] at this
    rw [holds, Expr.eval, this, Cond.with]
    cases f (column, q) <;> rfl
  | and a b iha ihb =>
    refine (eval_both (iha fun k leaf h => hits k leaf ?_)
      (ihb fun k leaf h => Nat.add_assoc .. ▸ hits _ leaf ?_)).trans (if_congr (by simp [Cond.with]))
    · rw [leaves, List.getElem?_append_left (List.getElem?_eq_some_iff.1 h).1, h]
    · rw [leaves, List.getElem?_append_right (by omega), Nat.add_sub_cancel_left, h]
  | or a b iha ihb =>
    refine (eval_either (iha fun k leaf h => hits k leaf ?_)
      (ihb fun k leaf h => Nat.add_assoc .. ▸ hits _ leaf ?_)).trans (if_congr (by simp [Cond.with]))
    · rw [leaves, List.getElem?_append_left (List.getElem?_eq_some_iff.1 h).1, h]
    · rw [leaves, List.getElem?_append_right (by omega), Nat.add_sub_cancel_left, h]

/-! ## Where the program is in the file -/

structure At where
  /-- The lines that have ended. -/
  past : List Text
  /-- The line so far, its cells that have ended, and the text of the cell so far. -/
  raw : Text
  done : List Text
  cell : Text
  (open_ shut : Bool)

namespace At

def start : At := ⟨[], [], [], [], false, false⟩

def read (s : At) (b : Byte) : At :=
  if b = newline then ⟨s.past ++ [s.raw], [], [], [], false, false⟩
  else if b = quote then
    if s.open_ then ⟨s.past, s.raw ++ [b], s.done, s.cell, false, true⟩
    else ⟨s.past, s.raw ++ [b], s.done, if s.shut then s.cell ++ [b] else s.cell, true, false⟩
  else if b = comma ∧ s.open_ = false then
    ⟨s.past, s.raw ++ [b], s.done ++ [s.cell], [], s.open_, false⟩
  else ⟨s.past, s.raw ++ [b], s.done, s.cell ++ [b], s.open_, false⟩

/-- The place agrees with what `lines` and `cells` say. -/
structure Fits (s : At) (seen : Text) : Prop where
  lines : ∀ rest, lines (seen ++ rest) = s.past ++ linesFrom s.raw rest
  cells : ∀ rest, cells (s.raw ++ rest) = s.done ++ cellsFrom s.open_ s.shut s.cell rest

theorem fits_start : start.Fits [] := ⟨fun _ => rfl, fun _ => rfl⟩

theorem Fits.read {s : At} {seen : Text} (fits : s.Fits seen) : (s.read b).Fits (seen ++ [b]) := by
  have hl := fun rest => fits.lines (b :: rest)
  have hc := fun rest => fits.cells (b :: rest)
  unfold At.read
  split
  · rename_i h
    refine ⟨fun rest => ?_, fun _ => rfl⟩
    rw [List.append_assoc, List.singleton_append, hl, linesFrom, if_pos h, List.append_assoc]
    rfl
  rename_i line
  have hl' : ∀ rest, X86.Count.lines (seen ++ [b] ++ rest) = s.past ++ linesFrom (s.raw ++ [b]) rest := by
    intro rest
    rw [List.append_assoc, List.singleton_append, hl, linesFrom, if_neg line]
  split
  · rename_i h
    split <;> refine ⟨hl', fun rest => ?_⟩ <;>
      rw [List.append_assoc, List.singleton_append, hc, cellsFrom, if_pos h]
    · simp_all
    · subst h
      cases s.shut <;> simp_all
  rename_i text
  split
  · rename_i h
    refine ⟨hl', fun rest => ?_⟩
    rw [List.append_assoc, List.singleton_append, hc, cellsFrom, if_neg text, if_pos h, h.2]
    simp
  · rename_i h
    refine ⟨hl', fun rest => ?_⟩
    rw [List.append_assoc, List.singleton_append, hc, cellsFrom, if_neg text, if_neg h]

end At

/-! ## One byte keeps the program in step with the file -/

def placed : Option Nat → Nat
  | none => 0
  | some i => i + 1

def leafHolds (header row : List Text) (leaf : Text × Test) : Bool :=
  (place header leaf.1).any fun i => (row[i]?).any leaf.2.holds

theorem with_leafHolds {header row : List Text} {c : Cond} :
    c.with (leafHolds header row) = c.holds header row := by
  induction c <;> simp_all [Cond.with, Cond.holds, leafHolds]

/-- The cells of the first line. -/
def headerOf (past : List Text) : List Text := cells (past.headD [])

/-- What a test should have kept by now. -/
def At.block (s : At) (leaf : Text × Test) : Block :=
  if s.past = [] then (placed (place s.done leaf.1), (matchAll true leaf.1 s.cell, 0), 0)
  else (placed (place (headerOf s.past) leaf.1),
    if s.done.length + 1 = placed (place (headerOf s.past) leaf.1) then leaf.2.readAll s.cell else (0, 0),
    (leafHolds (headerOf s.past) s.done leaf).toNat)

def fill (line : Text) : Nat := if line = [] then 0 else if line = [13#8] then 1 else 2

theorem place_snoc {done : List Text} {cell name : Text} : placed (place (done ++ [cell]) name) =
    if placed (place done name) = 0 ∧ (trim cell).map lower = name then done.length + 1
    else placed (place done name) := by
  have key : place (done ++ [cell]) name =
      (place done name).or (if (trim cell).map lower = name then some done.length else none) := by
    simp only [place, List.findIdx?_append]
    by_cases h : (trim cell).map lower = name <;> simp [List.findIdx?_cons, h]
  rw [key]
  cases place done name with
  | some i => simp [placed]
  | none =>
    by_cases h : (trim cell).map lower = name
    · simp [placed, h]
    · simp [placed, h]

theorem leafHolds_snoc {header done : List Text} {cell : Text} {leaf : Text × Test} :
    leafHolds header (done ++ [cell]) leaf =
      if done.length + 1 = placed (place header leaf.1) then leaf.2.holds cell
      else leafHolds header done leaf := by
  simp only [leafHolds]
  cases place header leaf.1 with
  | none => simp [placed]
  | some i =>
    simp only [placed, Option.any_some, Nat.add_right_cancel_iff]
    split
    · rename_i h
      subst h
      simp
    · rename_i h
      by_cases before : i < done.length
      · rw [List.getElem?_append_left before]
      · rw [List.getElem?_eq_none (by simp; omega), List.getElem?_eq_none (by omega)]

/-- The program's variables agree with the place in the file. -/
structure Agrees (r : Rule) (s : At) (env : Env) : Prop where
  open_ : env inside = s.open_.toNat
  shut : env closed = s.shut.toNat
  column : env column = s.done.length
  below : env below = if s.past = [] then 0 else 1
  count : env count = (s.past.tail.filter fun line => r.rows.holds (headerOf s.past) (cells line)).length
  filled : env filled = fill s.raw
  rows : env rows = (s.past.tail.filter (!isBlank ·)).length
  blocks : ∀ k leaf, (leaves r.rows)[k]? = some leaf → env.block k = s.block leaf

variable {r : Rule} {s : At}

theorem block_text {leaf : Text × Test} :
    blockNext leaf.1 leaf.2 b 1 s.done.length (if s.past = [] then 0 else 1) (s.block leaf) =
      ({ s with cell := s.cell ++ [b] } : At).block leaf := by
  simp only [At.block]
  by_cases head : s.past = []
  · simp only [if_pos head, blockNext]
    simp [matchAll_snoc]
  · simp only [if_neg head, blockNext]
    simp only [Nat.one_ne_zero, if_false, if_true]
    by_cases mine : s.done.length + 1 = placed (place (headerOf s.past) leaf.1)
    · rw [if_pos mine, if_pos mine, if_pos mine, Test.readAll, Test.readAll, List.foldl_append]
      rfl
    · rw [if_neg mine, if_neg mine, if_neg mine]

theorem block_end {leaf : Text × Test} {k : Nat} (is : k ≠ 0 ∧ k ≠ 1) (ok : sound leaf = true)
    (room : s.done.length + 1 ≤ most) :
    blockNext leaf.1 leaf.2 b k s.done.length (if s.past = [] then 0 else 1) (s.block leaf) =
      ({ s with done := s.done ++ [s.cell], cell := [] } : At).block leaf := by
  obtain ⟨name, q⟩ := leaf
  have name_ok : isName name = true := by
    cases q <;> simp_all [sound]
  simp only [At.block]
  by_cases head : s.past = []
  · simp only [if_pos head, blockNext]
    rw [if_neg is.1, if_neg is.2, if_pos trivial, place_snoc, Nat.min_eq_left room]
    refine Prod.ext ?_ rfl
    exact if_congr (and_congr_right fun _ => name_matches name_ok)
  · simp only [if_neg head, blockNext]
    rw [if_neg is.1, if_neg is.2, if_neg (by decide), leafHolds_snoc]
    refine Prod.ext rfl (Prod.ext ?_ ?_)
    · exact (ite_self _).symm
    · by_cases mine : s.done.length + 1 = placed (place (headerOf s.past) name)
      · rw [if_pos mine, if_pos mine, if_pos mine, Test.good_eq ok]
      · rw [if_neg mine, if_neg mine]

/-- A test takes one byte as the file says. At the end of a line it still knows the row. -/
theorem block_step {leaf : Text × Test} (ok : sound leaf = true) (room : s.done.length + 1 ≤ most) :
    blockNext leaf.1 leaf.2 b (lexed s.open_ s.shut b).1 s.done.length
        (if s.past = [] then 0 else 1) (s.block leaf) =
      if b = newline then ({ s with done := s.done ++ [s.cell], cell := [] } : At).block leaf
      else (s.read b).block leaf := by
  unfold lexed At.read
  by_cases h1 : b = newline
  · rw [if_pos h1, if_pos h1]
    exact block_end (by decide) ok room
  rw [if_neg h1, if_neg h1, if_neg h1]
  by_cases h2 : b = quote
  · rw [if_pos h2, if_pos h2]
    cases s.open_
    · cases h : s.shut
      · exact rfl
      · exact block_text
    · exact rfl
  rw [if_neg h2, if_neg h2]
  split
  · exact block_end ⟨nofun, nofun⟩ ok room
  · exact block_text

structure At.Small (s : At) (n : Nat) : Prop where
  done : s.done.length ≤ n
  past : s.past.length ≤ n

theorem At.Small.read {n : Nat} (small : s.Small n) : (s.read b).Small (n + 1) := by
  have h1 := small.done
  have h2 := small.past
  unfold At.read
  split
  · exact ⟨Nat.zero_le _, by simpa using h2⟩
  split
  · split <;> exact ⟨by simp only; omega, by simp only; omega⟩
  split
  · exact ⟨by simpa using h1, by simp only; omega⟩
  · exact ⟨by simp only; omega, by simp only; omega⟩

theorem fill_snoc {raw : Text} : fill (raw ++ [b]) = if fill raw = 0 ∧ b = 13#8 then 1 else 2 := by
  cases raw with
  | nil => simp [fill]
  | cons a raw =>
    have : fill (a :: raw) ≠ 0 := by
      unfold fill
      split
      · simp_all
      · split <;> decide
    rw [if_neg (this ·.1)]
    simp [fill]

theorem fill_blank {line : Text} : fill line = 2 ↔ (!isBlank line) = true := by
  unfold fill isBlank
  by_cases h1 : line = []
  · simp [h1]
  · by_cases h2 : line = [13#8] <;> simp [h1, h2]

theorem tail_filter {past : List Text} {line : Text} {p : Text → Bool} (body : past ≠ []) :
    ((past ++ [line]).tail.filter p).length =
      (past.tail.filter p).length + if p line = true then 1 else 0 := by
  rw [List.tail_append_of_ne_nil body, List.filter_append, List.length_append]
  by_cases h : p line = true <;> simp [h]

theorem run_next {i : Nat} (small : env i + 1 ≤ most) : (next i).run env = env.set i (env i + 1) := by
  rw [next, run_set]
  exact congrArg _ (Nat.min_eq_left small)

theorem lexed_line {q c : Bool} : (lexed q c b).1 = 3 ↔ b = newline := by
  unfold lexed
  split
  · simp_all
  split
  · split
    · simp_all
    · cases c <;> simp_all
  split <;> simp_all

theorem block_head {leaf : Text × Test} (head : s.past = []) :
    s.block leaf = (placed (place s.done leaf.1), (matchAll true leaf.1 s.cell, 0), 0) := if_pos head

theorem block_body {leaf : Text × Test} (body : s.past ≠ []) :
    s.block leaf = (placed (place (headerOf s.past) leaf.1),
      if s.done.length + 1 = placed (place (headerOf s.past) leaf.1) then leaf.2.readAll s.cell else (0, 0),
      (leafHolds (headerOf s.past) s.done leaf).toNat) := if_neg body

theorem read_text (text : b ≠ newline) : (s.read b).past = s.past ∧ (s.read b).raw = s.raw ++ [b] ∧
    (s.read b).open_ = (lexed s.open_ s.shut b).2.1 ∧ (s.read b).shut = (lexed s.open_ s.shut b).2.2 ∧
    (s.read b).done.length = s.done.length + if (lexed s.open_ s.shut b).1 = 2 then 1 else 0 := by
  rw [At.read, lexed, if_neg text, if_neg text]
  by_cases h : b = quote
  · rw [if_pos h, if_pos h]
    cases s.open_
    · cases s.shut <;> exact ⟨rfl, rfl, rfl, rfl, rfl⟩
    · exact ⟨rfl, rfl, rfl, rfl, rfl⟩
  · rw [if_neg h, if_neg h]
    split
    · exact ⟨rfl, rfl, rfl, rfl, by simp⟩
    · exact ⟨rfl, rfl, rfl, rfl, rfl⟩

theorem agrees_step {seen : Text} (ok : ∀ leaf ∈ leaves r.rows, sound leaf = true)
    (here : env byte = b.toNat) (agrees : Agrees r s env) (fits : s.Fits seen)
    (small : s.Small seen.length) (room : seen.length < most) :
    Agrees r (s.read b) ((Steps.step r.rows).run env) := by
  have names : ∀ leaf ∈ leaves r.rows, leaf.1.map lower = leaf.1 := fun leaf h => by
    have := ok leaf h
    obtain ⟨name, q⟩ := leaf
    cases q <;> simp only [sound, isName, Bool.and_eq_true, beq_iff_eq] at this
    · exact this.1.2
    · exact this.2
  have cap1 := small.done
  have cap2 := small.past
  have cap3 : (s.past.tail.filter fun line => r.rows.holds (headerOf s.past) (cells line)).length ≤
      s.past.length := Nat.le_trans (List.length_filter_le ..) (by simp)
  have cap4 : (s.past.tail.filter (!isBlank ·)).length ≤ s.past.length :=
    Nat.le_trans (List.length_filter_le ..) (by simp)
  -- After the lexer and the tests.
  generalize hx : lexed s.open_ s.shut b = x
  have lex_run := run_lex here agrees.open_ agrees.shut
  rw [hx] at lex_run
  let env1 := lex.run env
  have other1 : ∀ j, j ≠ kind → j ≠ inside → j ≠ closed → env1 j = env j := fun j h1 h2 h3 => by
    show lex.run env j = _
    rw [lex_run]
    exact (if_neg h3).trans ((if_neg h2).trans (if_neg h1))
  have kind1 : env1 kind = x.1 := by show lex.run env kind = _; rw [lex_run]; rfl
  have in1 : env1 inside = x.2.1.toNat := by show lex.run env inside = _; rw [lex_run]; rfl
  have closed1 : env1 closed = x.2.2.toNat := by show lex.run env closed = _; rw [lex_run]; rfl
  have ⟨keep, blocks⟩ := run_tests (t := 0) (leaves := leaves r.rows) (env := env1) (b := b)
    ((other1 _ (by decide) (by decide) (by decide)).trans here) names
  generalize h2 : (tests 0 (leaves r.rows)).run env1 = env2 at keep blocks
  have run : (Steps.step r.rows).run env = (shared r.rows).run env2 := by rw [← h2]; rfl
  have kind2 : env2 kind = x.1 := (keep _ (by decide)).trans kind1
  have in2 : env2 inside = x.2.1.toNat := (keep _ (by decide)).trans in1
  have closed2 : env2 closed = x.2.2.toNat := (keep _ (by decide)).trans closed1
  have keep2 (j : Nat) (h1 : j ≠ kind) (h2 : j ≠ inside) (h3 : j ≠ closed) (h4 : j < 9) :
      env2 j = env j := (keep _ (by slots)).trans (other1 _ h1 h2 h3)
  have byte2 : env2 byte = b.toNat := (keep2 _ (by decide) (by decide) (by decide) (by decide)).trans here
  have column2 : env2 column = s.done.length :=
    (keep2 _ (by decide) (by decide) (by decide) (by decide)).trans agrees.column
  have below2 : env2 below = if s.past = [] then 0 else 1 :=
    (keep2 _ (by decide) (by decide) (by decide) (by decide)).trans agrees.below
  have count2 := (keep2 count (by decide) (by decide) (by decide) (by decide)).trans agrees.count
  have filled2 := (keep2 filled (by decide) (by decide) (by decide) (by decide)).trans agrees.filled
  have rows2 := (keep2 rows (by decide) (by decide) (by decide) (by decide)).trans agrees.rows
  have blocks2 : ∀ k leaf, (leaves r.rows)[k]? = some leaf → env2.block k =
      if b = newline then ({ s with done := s.done ++ [s.cell], cell := [] } : At).block leaf
      else (s.read b).block leaf := fun k leaf at_k => by
    have := blocks k leaf at_k
    rw [Nat.zero_add] at this
    rw [this, kind1, other1 column (by decide) (by decide) (by decide),
      other1 below (by decide) (by decide) (by decide), agrees.column, agrees.below, ← hx, ←
      block_step (ok leaf (List.mem_of_getElem? at_k)) (by omega), ← agrees.blocks k leaf at_k]
    congr 1
    simp only [Env.block]
    rw [other1 _ (by slots) (by slots) (by slots), other1 _ (by slots) (by slots) (by slots),
      other1 _ (by slots) (by slots) (by slots), other1 _ (by slots) (by slots) (by slots)]
  clear blocks keep h2 other1 kind1 in1 closed1 lex_run
  rw [run]
  by_cases line : b = newline
  · -- The end of a line.
    have three : env2 kind = 3 := by rw [kind2, ← hx]; exact lexed_line.2 line
    have xs : x.2 = (false, false) := by rw [← hx, lexed, if_pos line]
    have row : cells s.raw = s.done ++ [s.cell] := by simpa [cellsFrom] using fits.cells []
    have read : s.read b = ⟨s.past ++ [s.raw], [], [], [], false, false⟩ := by rw [At.read, if_pos line]
    simp only [if_pos line] at blocks2
    rw [read]
    -- The count and the rows, then what is cleared.
    let counted := (Stmt.ite (.var below)
        (.seq (.ite (holds 0 r.rows) (next count) .skip)
          (.ite (eq (.var filled) (.const 2)) (next rows) .skip)) (.set below (.const 1))).run env2
    have counted_eq : counted count = env2 count +
          (if s.past ≠ [] ∧ r.rows.holds (headerOf s.past) (cells s.raw) = true then 1 else 0) ∧
        counted rows = env2 rows + (if s.past ≠ [] ∧ isBlank s.raw = false then 1 else 0) ∧
        counted below = 1 ∧
        ∀ j, j ≠ count → j ≠ rows → j ≠ below → counted j = env2 j := by
      show (Stmt.ite _ _ _).run env2 _ = _ ∧ (Stmt.ite _ _ _).run env2 _ = _ ∧
        (Stmt.ite _ _ _).run env2 _ = _ ∧ ∀ j, _ → _ → _ → (Stmt.ite _ _ _).run env2 _ = _
      by_cases head : s.past = []
      · simp only [run_ite_zero, below2, if_pos head, if_true]
        rw [if_neg (·.1 head), if_neg (·.1 head)]
        exact ⟨rfl, rfl, rfl, fun j _ _ h => if_neg h⟩
      · have hits := eval_holds (t := 0) (c := r.rows) (env := env2)
          (f := leafHolds (headerOf s.past) (cells s.raw)) fun k leaf at_k => by
            have := congrArg (·.2.2) (blocks2 k leaf at_k)
            simp only [At.block, if_neg head] at this
            rw [Nat.zero_add, row]
            exact this
        rw [with_leafHolds] at hits
        simp only [run_ite_zero, below2, if_neg head, Nat.one_ne_zero, if_false, run_seq, run_ite hits]
        have less1 : env2 count + 1 ≤ most := by omega
        have less2 : env2 rows + 1 ≤ most := by omega
        have one : env2 below = 1 := by rw [below2, if_neg head]
        have full (e : Env) (same1 : e filled = env2 filled) (same2 : e rows = env2 rows) :
            (Stmt.ite (eq (.var filled) (.const 2)) (next rows) .skip).run e =
              if isBlank s.raw = false then e.set rows (env2 rows + 1) else e := by
          rw [run_ite eval_is, same1, filled2]
          have : fill s.raw = 2 ↔ isBlank s.raw = false := by rw [fill_blank]; simp
          by_cases h : fill s.raw = 2
          · rw [if_pos h, if_pos (this.1 h), run_next (by rw [same2]; exact less2), same2]
          · rw [if_neg h, if_neg (mt this.2 h)]
            rfl
        have both1 {p : Prop} [Decidable p] : (if s.past ≠ [] ∧ p then 1 else 0) = if p then 1 else 0 :=
          if_congr (and_iff_right head)
        rw [both1, both1]
        by_cases holds : r.rows.holds (headerOf s.past) (cells s.raw) = true
        · rw [if_pos holds, if_pos holds, run_next less1, full (env2.set count (env2 count + 1)) rfl rfl]
          split
          · exact ⟨rfl, rfl, one, fun j h1 h2 _ => (if_neg h2).trans (if_neg h1)⟩
          · exact ⟨rfl, rfl, one, fun j h1 _ _ => if_neg h1⟩
        · rw [if_neg holds, if_neg holds, Stmt.run, full env2 rfl rfl]
          split
          · exact ⟨rfl, rfl, one, fun j _ h2 _ => if_neg h2⟩
          · exact ⟨rfl, rfl, one, fun _ _ _ _ => rfl⟩
    generalize hc : counted = env3 at counted_eq
    have ⟨count3, rows3, below3, keep3⟩ := counted_eq
    have cleared := run_clear (env := (env3.set column 0).set filled 0) (t := 0)
      (n := (leaves r.rows).length)
    have run3 : (shared r.rows).run env2 =
        (clear 0 (leaves r.rows).length).run ((env3.set column 0).set filled 0) := by
      rw [shared, run_ite eval_is, if_pos three, ← hc]
      rfl
    rw [run3]
    generalize (clear 0 (leaves r.rows).length).run ((env3.set column 0).set filled 0) = env4 at cleared
    have at4 (j : Nat) (h : j < 9) : env4 j = ((env3.set column 0).set filled 0) j :=
      cleared.1 j fun k => by slots
    have plain (j : Nat) (h1 : j ≠ column) (h2 : j ≠ filled) : ((env3.set column 0).set filled 0) j =
        env3 j := (if_neg h2).trans (if_neg h1)
    have same_header (body : s.past ≠ []) : headerOf (s.past ++ [s.raw]) = headerOf s.past := by
      cases h : s.past with
      | nil => exact absurd h body
      | cons => rfl
    refine ⟨?_, ?_, ?_, ?_, ?_, ?_, ?_, fun k leaf at_k => ?_⟩
    · rw [at4 _ (by decide), plain _ (by decide) (by decide), keep3 _ (by decide) (by decide) (by decide),
        in2, xs]
    · rw [at4 _ (by decide), plain _ (by decide) (by decide), keep3 _ (by decide) (by decide) (by decide),
        closed2, xs]
    · rw [at4 _ (by decide)]; rfl
    · rw [at4 _ (by decide), plain _ (by decide) (by decide), below3, if_neg (by simp)]
    · rw [at4 _ (by decide), plain _ (by decide) (by decide), count3, count2]
      by_cases head : s.past = []
      · rw [if_neg (·.1 head), head]
        rfl
      · simp only [same_header head]
        rw [tail_filter head]
        exact congrArg _ (if_congr (and_iff_right head))
    · rw [at4 _ (by decide)]; rfl
    · rw [at4 _ (by decide), plain _ (by decide) (by decide), rows3, rows2]
      by_cases head : s.past = []
      · rw [if_neg (·.1 head), head]
        rfl
      · simp only []
        rw [tail_filter head]
        exact congrArg _ (if_congr ((and_iff_right head).trans (by simp)))
    · have before := blocks2 k leaf at_k
      have small : k < (leaves r.rows).length := (List.getElem?_eq_some_iff.1 at_k).1
      have same (j : Nat) (h : 9 ≤ j) : env3 j = env2 j := by
        exact keep3 j (by slots) (by slots) (by slots)
      have now : env4.block k = ((env2.block k).1, (env2.block k).2.1, 0) := by
        simp only [Env.block]
        rw [cleared.1 (found k) (by slots), cleared.1 (phase k) (by slots),
          cleared.1 (value k) (by slots), cleared.2 k, if_pos ⟨Nat.zero_le _, by omega⟩,
          plain _ (by slots) (by slots), plain _ (by slots) (by slots), plain _ (by slots) (by slots),
          same _ (by slots), same _ (by slots), same _ (by slots)]
      rw [now, before]
      have later : (⟨s.past ++ [s.raw], [], [], [], false, false⟩ : At).block leaf =
          (placed (place (headerOf (s.past ++ [s.raw])) leaf.1), (0, 0), 0) := by
        refine (if_neg (by simp)).trans (Prod.ext rfl (Prod.ext (ite_self _) ?_))
        simp [leafHolds]
      rw [later]
      by_cases head : s.past = []
      · rw [block_head (s := { s with done := s.done ++ [s.cell], cell := [] }) head, head]
        refine Prod.ext ?_ rfl
        show placed (place (s.done ++ [s.cell]) leaf.1) = placed (place (cells s.raw) leaf.1)
        rw [row]
      · rw [block_body (s := { s with done := s.done ++ [s.cell], cell := [] }) head, same_header head]
        exact Prod.ext rfl (Prod.ext (ite_self _) rfl)
  · -- Anything else.
    have not3 : env2 kind ≠ 3 := by rw [kind2, ← hx]; exact mt lexed_line.1 line
    have ⟨past', raw', open', shut', done'⟩ := read_text (s := s) line
    rw [hx] at open' shut' done'
    simp only [if_neg line] at blocks2
    let env3 := (Stmt.ite (eq (.var kind) (.const 2)) (next column) .skip).run env2
    have column3 : env3 column = (s.read b).done.length := by
      show (Stmt.ite _ _ _).run env2 _ = _
      rw [run_ite eval_is, kind2, done']
      split
      · rw [run_next (by omega), column2]
        exact if_pos rfl
      · exact column2
    have keep3 (j : Nat) (h : j ≠ column) : env3 j = env2 j := by
      show (Stmt.ite _ _ _).run env2 _ = _
      rw [run_ite eval_is]
      split
      · rw [run_next (by omega)]
        exact if_neg h
      · rfl
    have run3 : (shared r.rows).run env2 = env3.set filled (fill (s.raw ++ [b])) := by
      have : (both (eq (.var filled) (.const 0)) (eq (.var byte) (.const 13))).eval env3 =
          if fill s.raw = 0 ∧ b = 13#8 then 1 else 0 := by
        refine eval_both (eval_is.trans (if_congr ?_)) (eval_is.trans (if_congr ?_))
        · rw [keep3 _ (by decide), filled2]
        · rw [keep3 _ (by decide), byte2]
          exact byte_eq (c := 13#8)
      rw [shared, run_ite eval_is, if_neg not3, run_seq, show (Stmt.ite _ _ _).run env2 = env3 from rfl,
        run_ite this, fill_snoc]
      split <;> rfl
    rw [run3]
    have at4 (j : Nat) (h1 : j ≠ filled) (h2 : j ≠ column) :
        (env3.set filled (fill (s.raw ++ [b]))) j = env2 j := (if_neg h1).trans (keep3 j h2)
    refine ⟨?_, ?_, ?_, ?_, ?_, ?_, ?_, fun k leaf at_k => ?_⟩
    · rw [at4 _ (by decide) (by decide), in2, open']
    · rw [at4 _ (by decide) (by decide), closed2, shut']
    · exact (if_neg (by decide)).trans column3
    · rw [at4 _ (by decide) (by decide), below2, past']
    · rw [at4 _ (by decide) (by decide), count2, past']
    · rw [raw']
      exact if_pos rfl
    · rw [at4 _ (by decide) (by decide), rows2, past']
    · rw [← blocks2 k leaf at_k]
      simp only [Env.block]
      rw [at4 _ (by slots) (by slots), at4 _ (by slots) (by slots), at4 _ (by slots) (by slots),
        at4 _ (by slots) (by slots)]

/-! ## The whole file -/

theorem agrees_start : Agrees r .start r.machine.start := by
  refine ⟨rfl, rfl, rfl, rfl, rfl, rfl, rfl, fun k leaf _ => ?_⟩
  have zero (j : Nat) : r.machine.start j = 0 := by
    have all : ∀ v ∈ vars r.rows, v.1 = 0 := by
      intro v h
      simp only [vars, List.mem_append, List.mem_flatMap] at h
      rcases h with h | ⟨_, _, h⟩
      · revert v; decide
      · simp only [List.mem_cons, List.not_mem_nil, or_false] at h
        rcases h with rfl | rfl | rfl | rfl <;> rfl
    show ((vars r.rows).getD j (0, 0)).1 = 0
    rw [List.getD_eq_getElem?_getD]
    cases h : (vars r.rows)[j]? with
    | none => rfl
    | some v => exact all v (List.mem_of_getElem? h)
  simp only [Env.block, zero]
  rfl

theorem Agrees.byte {v : Nat} (agrees : Agrees r s env) : Agrees r s (env.set 0 v) :=
  { agrees with
    blocks := fun k leaf at_k => by
      rw [← agrees.blocks k leaf at_k]
      simp only [Env.block]
      have other (j : Nat) (h : j ≠ 0) : env.set 0 v j = env j := if_neg h
      rw [other _ (by slots), other _ (by slots), other _ (by slots), other _ (by slots)] }

theorem agrees_all (ok : ∀ leaf ∈ leaves r.rows, sound leaf = true) (input : List Byte)
    (room : input.length ≤ most) : ∃ s : At, s.Fits input ∧ s.Small input.length ∧
      Agrees r s (input.foldl r.machine.onByte r.machine.start) := by
  induction input using snoc_induction with
  | nil => exact ⟨.start, At.fits_start, ⟨Nat.le_refl _, Nat.le_refl _⟩, agrees_start⟩
  | snoc seen b ih =>
    rw [List.length_append, List.length_singleton] at room
    have ⟨s, fits, small, agrees⟩ := ih (by omega)
    refine ⟨s.read b, fits.read, ?_, ?_⟩
    · rw [List.length_append]
      exact small.read
    · rw [List.foldl_append]
      exact agrees_step ok rfl agrees.byte fits small (by omega)

theorem eval_lost {t n : Nat} : (lost t n).eval env =
    if ∃ k, k < n ∧ env (found (t + k)) = 0 then 1 else 0 := by
  induction n generalizing t with
  | zero => exact (if_neg (by simp)).symm
  | succ n ih =>
    refine (eval_either eval_not ih).trans (if_congr ?_)
    constructor
    · rintro (h | ⟨k, h1, h2⟩)
      · exact ⟨0, by omega, h⟩
      · exact ⟨k + 1, by omega, by rwa [show t + (k + 1) = t + 1 + k by omega]⟩
    · rintro ⟨k, h1, h2⟩
      cases k with
      | zero => exact .inl h2
      | succ k => exact .inr ⟨k, by omega, by rwa [show t + 1 + k = t + (k + 1) by omega]⟩

theorem eval_full {limit : Option Nat} : (full limit).eval env =
    if limit.any (· ≤ env rows) = true then 1 else 0 := by
  cases limit with
  | none => rfl
  | some n =>
    simp only [full, Expr.eval, Option.any_some, decide_eq_true_eq]
    exact if_congr (by omega)

theorem eval_reply {ask : Ask} : (reply ask).eval env = ask.reply (env count) := by
  cases ask with
  | count => rfl
  | atLeast n =>
    simp only [reply, Expr.eval, Ask.reply]
    exact if_congr (by omega)

theorem columns_eq {c : Cond} : c.columns = (leaves c).map (·.1) := by
  induction c <;> simp_all [Cond.columns, leaves]

theorem placed_zero {i : Option Nat} : placed i = 0 ↔ i = none := by cases i <;> simp [placed]

/-- The program gives the rule's answer, for every file smaller than 2^61 bytes. -/
theorem run_eq_answer (ok : ∀ leaf ∈ leaves r.rows, sound leaf = true) (input : List Byte)
    (room : input.length < 2 ^ 61) : r.machine.run input = r.answer input := by
  have ⟨s, fits, small, agrees⟩ := agrees_all ok input (Nat.le_of_lt room)
  have final := agrees_step (b := newline) ok rfl (agrees.byte (v := 10)) fits small room
  have past : (s.read newline).past = lines input := by
    simpa [At.read, linesFrom] using (fits.lines []).symm
  have run : r.machine.finish.run (input.foldl r.machine.onByte r.machine.start) =
      (Steps.step r.rows).run ((input.foldl r.machine.onByte r.machine.start).set 0 10) := rfl
  rw [Machine.run, run]
  generalize (Steps.step r.rows).run _ = env at final
  generalize s.read newline = s at final past
  obtain ⟨first, rest, eq⟩ : ∃ first rest, s.past = first :: rest := by
    rw [past, lines]
    cases input with
    | nil => exact ⟨_, _, rfl⟩
    | cons b input =>
      have some : ∀ (line : Text) (file : Text), ∃ first rest, linesFrom line file = first :: rest := by
        intro line file
        induction file generalizing line with
        | nil => exact ⟨_, _, rfl⟩
        | cons b file ih =>
          rw [linesFrom]
          split
          · exact ⟨_, _, rfl⟩
          · exact ih _
      exact some ..
  have count := final.count
  have rows := final.rows
  rw [eq] at count rows
  have missing : (∃ k, k < (leaves r.rows).length ∧ env (found (0 + k)) = 0) ↔
      (r.rows.columns.any fun c => place (cells first) c == none) = true := by
    have at_ (k : Nat) (leaf : Text × Test) (h : (leaves r.rows)[k]? = some leaf) :
        env (found (0 + k)) = placed (place (cells first) leaf.1) := by
      have := congrArg (·.1) (final.blocks k leaf h)
      rw [block_body (by simp [eq]), eq] at this
      rw [Nat.zero_add]
      exact this
    rw [columns_eq, List.any_map, List.any_eq_true]
    constructor
    · rintro ⟨k, h, zero⟩
      refine ⟨(leaves r.rows)[k], List.getElem_mem h, ?_⟩
      rw [at_ k _ (List.getElem?_eq_getElem h), placed_zero] at zero
      simp [zero]
    · rintro ⟨leaf, mem, zero⟩
      have ⟨k, h, same⟩ := List.getElem_of_mem mem
      refine ⟨k, h, ?_⟩
      rw [at_ k leaf (by rw [List.getElem?_eq_getElem h, same]), placed_zero]
      simpa using zero
  have answer : r.answer input = if r.tooMany.any (· ≤ (rest.filter (!isBlank ·)).length) = true then -2
      else if (r.rows.columns.any fun c => place (cells first) c == none) = true then -1
      else (r.ask.reply (rest.filter fun line => r.rows.holds (cells first) (cells line)).length : Int) := by
    rw [Rule.answer, ← past, eq]
  rw [answer]
  simp only [Rule.machine, Expr.eval, eval_lost, eval_full, eval_reply, missing, count, rows, headerOf,
    List.headD_cons, List.tail_cons]
  by_cases h1 : r.tooMany.any (· ≤ (rest.filter (!isBlank ·)).length) = true
  · simp only [if_pos h1]
    split <;> simp
  · simp only [if_neg h1]
    split <;> simp

/-- **The result.** If a rule compiles to an executable file, then that file, run on Linux on the
modelled processor with any input smaller than 2^61 bytes, reads all of the input, writes the rule's
answer for it and a newline to standard output, writes nothing else, and exits with status zero. If a
read fails, it writes nothing and exits with status one. -/
theorem rule_correct (r : Rule) (file input : List Byte) (made : r.compile = some file)
    (room : input.length < 2 ^ 61) : AnswersWhenRun file input s!"{r.answer input}\n" := by
  unfold Rule.compile at made
  split at made
  · rename_i ok
    rw [← run_eq_answer (List.all_eq_true.1 ok) input room]
    exact compile_correct r.machine file input made
  · cases made

end X86.Count
