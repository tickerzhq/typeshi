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
