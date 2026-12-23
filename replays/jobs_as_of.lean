-- typeshi seal v1: sha256 and ML-DSA-65 (FIPS 204) over every byte after these six lines.
-- sha256 330a2eb17a7de6951d5730fb1cba69f8cc725ef5367ad5b4dc17f06d958777f5
-- context typeshi-lean-replay-v1
-- public_key_sha256 none
-- public_key none
-- signature none
-- typeshi: replay of a monthly series from one published release.
-- A month is year * 12 + (month - 1). A level is the published figure in thousandths
-- (the Bureau publishes at most three decimals), so every step below is exact integer math.
-- Lean checks that the reported readings are exactly what the rule's transform gives
-- for every closed month in the window. Parsing the release file is outside this proof.

namespace TypeshiMonthly

/-- Half away from zero: sign(n) * floor((2|n| + d) / 2d), for d > 0. -/
def rounded (n d : Int) : Int :=
  if n < 0 then -((2 * -n + d) / (2 * d)) else (2 * n + d) / (2 * d)

/-- Months strictly increase, so no month carries two levels. -/
def increasing : List (Int × Int) → Bool
  | a :: b :: rest => decide (a.1 < b.1) && increasing (b :: rest)
  | _ => true

def levelAt (levels : List (Int × Int)) (month : Int) : Option Int :=
  (levels.find? fun l => l.1 == month).map (·.2)

/-- 0: the published figure to one decimal. 1: the change from the month before, in units.
    2: the percent change from the month before, to one decimal. -/
def reading (transform : Nat) (levels : List (Int × Int)) (month level : Int) : Option Int :=
  match transform with
  | 0 => some (rounded level 100)
  | 1 => (levelAt levels (month - 1)).map fun base => level - base
  | _ => match levelAt levels (month - 1) with
    | some base => if 0 < base then some (rounded ((level - base) * 1000) base) else none
    | none => none

/-- Every month from `since` up to but excluding `closed` that has a reading. -/
def replay (transform : Nat) (since closed : Int) (levels : List (Int × Int)) : List (Int × Int) :=
  levels.filterMap fun l =>
    if since ≤ l.1 ∧ l.1 < closed then (reading transform levels l.1 l.2).map fun v => (l.1, v) else none

end TypeshiMonthly

-- typeshi: which version of a revised number a rule uses.
-- A source that revises its past is kept as dated copies, oldest first. `asOf` and `keepFirst` are
-- the two choices a market may settle on, and the theorems say why: a copy recorded later cannot
-- change either answer. `latest` is the choice the compiler refuses (SHI010), and `latest_can_change`
-- says why. Whether a copy was really recorded on its day is outside these proofs.

namespace TypeshiVintage

/-- One copy of the source, the day it was recorded and what it held. -/
structure Copy (α : Type) where
  recorded : Int
  body : α

/-- The days strictly increase, so there is one copy a day and the last is the newest. -/
def increasing {α : Type} (copies : List (Copy α)) : Bool :=
  match copies with
  | a :: b :: rest => decide (a.recorded < b.recorded) && increasing (b :: rest)
  | _ => true

/-- `vintage as_of`: the newest copy recorded on or before the cutoff. -/
def asOf {α : Type} (cutoff : Int) (copies : List (Copy α)) : Option (Copy α) :=
  (copies.filter fun c => decide (c.recorded ≤ cutoff)).getLast?

/-- What a copy says about its newest period: the period, the number and the day recorded. -/
def newest {α : Type} (read : α → List (Int × Int)) (copies : List (Copy α)) : List (Int × Int × Int) :=
  copies.filterMap fun c => (read c.body).getLast?.map fun r => (r.1, r.2, c.recorded)

/-- The first entry of each period, in order. -/
def keepFirst : List (Int × Int × Int) → List (Int × Int × Int)
  | [] => []
  | x :: rest => x :: (keepFirst rest).filter fun y => decide (y.1 ≠ x.1)

/-- `vintage first_published`: each period from the first copy where it is the newest one. -/
def firstPublished {α : Type} (read : α → List (Int × Int)) (copies : List (Copy α)) : List (Int × Int × Int) :=
  keepFirst (newest read copies)

/-- `vintage latest`: the newest copy there is. -/
def latest {α : Type} (copies : List (Copy α)) : Option (Copy α) := copies.getLast?

/-- The copy `asOf` reads is one of the copies given and was not recorded after the cutoff. -/
theorem asOf_never_after {α : Type} {cutoff : Int} {copies : List (Copy α)} {c : Copy α}
    (h : asOf cutoff copies = some c) : c ∈ copies ∧ c.recorded ≤ cutoff := by
  have m := List.mem_of_getLast? h
  simpa using m

/-- Copies recorded after the cutoff change nothing, however many there are and whatever they say. -/
theorem asOf_ignores_later {α : Type} (cutoff : Int) (copies later : List (Copy α))
    (h : ∀ c ∈ later, cutoff < c.recorded) : asOf cutoff (copies ++ later) = asOf cutoff copies := by
  have none : later.filter (fun c => decide (c.recorded ≤ cutoff)) = [] := by
    rw [List.filter_eq_nil_iff]
    intro c hc
    have := h c hc
    simp
    omega
  simp [asOf, none]

theorem keepFirst_append (xs ys : List (Int × Int × Int)) :
    ∃ more, keepFirst (xs ++ ys) = keepFirst xs ++ more := by
  induction xs with
  | nil => exact ⟨keepFirst ys, rfl⟩
  | cons x rest ih =>
    obtain ⟨more, h⟩ := ih
    exact ⟨more.filter fun y => decide (y.1 ≠ x.1), by simp [keepFirst, h]⟩

/-- A later copy can add a period to the numbers as first published. It never changes one. -/
theorem firstPublished_only_grows {α : Type} (read : α → List (Int × Int)) (copies later : List (Copy α)) :
    ∃ more, firstPublished read (copies ++ later) = firstPublished read copies ++ more := by
  simpa [firstPublished, newest] using keepFirst_append (newest read copies) (newest read later)

/-- Whatever the latest copy says today, one more copy can say anything else. -/
theorem latest_can_change {α : Type} (copies : List (Copy α)) (c : Copy α) :
    latest (copies ++ [c]) = some c := by
  simp [latest]

/-- The settlement program's choice on a feed's prints for one period, newest first, as (status, value):
    0 provisional, 1 final, 2 corrected. Corrections are passed over. -/
def settled (prints : List (Nat × Int)) : Option Int :=
  match prints.find? fun p => p.1 != 2 with
  | some (1, value) => some value
  | _ => none

/-- A correction published before `settle` runs gives the same answer as one published after it. -/
theorem settled_ignores_corrections (value : Int) (prints : List (Nat × Int)) :
    settled ((2, value) :: prints) = settled prints := by
  simp [settled]

end TypeshiVintage

namespace TypeshiReplay

def ruleHash : String := "6372966736c071c69a27767e1efd8982be73bc87e45c5b12227671114cba0d6e"
def codeHash : String := "ab2ea9360ecb080f9ced3d428e1be5357c1a007caf7e5958621e1c580fe72f78"
def sourceHashes : List String := ["557d955fdd6db898c278d2196c05fc20f4e503e4c6d8f50a33d4f70544478c70", "469f04645170cd8d44e8eab79ff7fcc2be234692f9cd4daaa6641fe02f8fa2df"]
/-- Each copy: the day it was recorded, the month that day is in, and its levels. -/
def copies : List (TypeshiVintage.Copy (Int × List (Int × Int))) := [⟨20731, (24321, [(24288, 157032000), (24289, 157238000), (24290, 157466000), (24291, 157530000), (24292, 157608000), (24293, 157695000), (24294, 157748000), (24295, 157757000), (24296, 157912000), (24297, 157945000), (24298, 158079000), (24299, 158316000), (24300, 158268000), (24301, 158310000), (24302, 158377000), (24303, 158485000), (24304, 158498000), (24305, 158478000), (24306, 158542000), (24307, 158472000), (24308, 158548000), (24309, 158408000), (24310, 158449000), (24311, 158432000), (24312, 158592000), (24313, 158436000), (24314, 158650000), (24315, 158798000), (24316, 158861000), (24317, 158892000), (24318, 158882000), (24319, 159015000), (24320, 159044000)])⟩, ⟨20800, (24323, [(24288, 157032000), (24289, 157238000), (24290, 157466000), (24291, 157530000), (24292, 157608000), (24293, 157695000), (24294, 157748000), (24295, 157757000), (24296, 157912000), (24297, 157945000), (24298, 158079000), (24299, 158316000), (24300, 158268000), (24301, 158310000), (24302, 158377000), (24303, 158485000), (24304, 158498000), (24305, 158478000), (24306, 158542000), (24307, 158472000), (24308, 158548000), (24309, 158408000), (24310, 158449000), (24311, 158432000), (24312, 158592000), (24313, 158436000), (24314, 158650000), (24315, 158798000), (24316, 158861000), (24317, 158892000), (24318, 158882000), (24319, 159068000), (24320, 159071000), (24321, 159215000), (24322, 159209000)])⟩]
def read (body : Int × List (Int × Int)) : List (Int × Int) := TypeshiMonthly.replay 1 0 body.1 body.2
/-- Each reading: the month, the number, and the day its copy was recorded. -/
def reported : List (Int × Int × Int) := [(24318, -10000, 20800), (24319, 186000, 20800), (24320, 3000, 20800), (24321, 144000, 20800), (24322, -6000, 20800)]

set_option maxRecDepth 20000 in
theorem readingsAgree : TypeshiVintage.increasing copies = true ∧
    (copies.all fun c => TypeshiMonthly.increasing c.body.2) = true ∧
    ((TypeshiVintage.asOf (20800) copies).toList.flatMap fun c => (read c.body).map fun r => (r.1, r.2, c.recorded)).filter (fun r => decide ((24318 : Int) ≤ r.1)) = reported := by
  decide

end TypeshiReplay
