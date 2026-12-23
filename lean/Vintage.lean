-- typeshi: which version of a revised number a rule uses.
-- A source that revises its past is kept as dated copies, oldest first. `asOf` and `firstPublished` are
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

/-- `vintage as_of`: the copy recorded on that day. With none there is no number, never an older one. -/
def asOf {α : Type} (day : Int) (copies : List (Copy α)) : Option (Copy α) :=
  copies.find? fun c => decide (c.recorded = day)

/-- What a copy says about its newest period: the period, the number and the day recorded. -/
def newest {α : Type} (read : α → List (Int × Int)) (copies : List (Copy α)) : List (Int × Int × Int) :=
  copies.filterMap fun c => (read c.body).getLast?.map fun r => (r.1, r.2, c.recorded)

/-- The entries whose period is after every period kept before them. -/
def keepRising (seen : Option Int) : List (Int × Int × Int) → List (Int × Int × Int)
  | [] => []
  | x :: rest => if seen.all (· < x.1) then x :: keepRising (some x.1) rest else keepRising seen rest

/-- `vintage first_published`: each period from the first copy where it is newer than all before it. -/
def firstPublished {α : Type} (read : α → List (Int × Int)) (copies : List (Copy α)) : List (Int × Int × Int) :=
  keepRising none (newest read copies)

/-- `vintage latest`: the newest copy there is. -/
def latest {α : Type} (copies : List (Copy α)) : Option (Copy α) := copies.getLast?

/-- The copy `asOf` reads is one of the copies given and was recorded on that day. -/
theorem asOf_only_that_day {α : Type} {day : Int} {copies : List (Copy α)} {c : Copy α}
    (h : asOf day copies = some c) : c ∈ copies ∧ c.recorded = day :=
  ⟨List.mem_of_find?_eq_some h, by simpa using List.find?_some h⟩

/-- A copy of any other day changes nothing, whatever it says and whenever it is filed: between older
    copies or after them. -/
theorem asOf_ignores_others {α : Type} (day : Int) (before after : List (Copy α)) (c : Copy α)
    (h : c.recorded ≠ day) : asOf day (before ++ c :: after) = asOf day (before ++ after) := by
  simp [asOf, List.find?_append, h]

theorem keepRising_append (seen : Option Int) (xs ys : List (Int × Int × Int)) :
    ∃ more, keepRising seen (xs ++ ys) = keepRising seen xs ++ more := by
  induction xs generalizing seen with
  | nil => exact ⟨keepRising seen ys, rfl⟩
  | cons x rest ih =>
    by_cases h : seen.all (· < x.1)
    · obtain ⟨more, e⟩ := ih (some x.1)
      exact ⟨more, by simp [keepRising, h, e]⟩
    · obtain ⟨more, e⟩ := ih seen
      exact ⟨more, by simp [keepRising, h, e]⟩

/-- A copy recorded after all the others can add a period to the numbers as first published. It never
    changes one. A copy filed late under an earlier day is not covered: it can be the first one. -/
theorem firstPublished_only_grows {α : Type} (read : α → List (Int × Int)) (copies later : List (Copy α)) :
    ∃ more, firstPublished read (copies ++ later) = firstPublished read copies ++ more := by
  simpa [firstPublished, newest] using keepRising_append none (newest read copies) (newest read later)

theorem keepRising_after (seen : Option Int) (xs : List (Int × Int × Int)) :
    ∀ y ∈ keepRising seen xs, seen.all (· < y.1) := by
  induction xs generalizing seen with
  | nil => simp [keepRising]
  | cons x rest ih =>
    intro y hy
    by_cases h : seen.all (· < x.1)
    · simp only [keepRising, h, ite_true, List.mem_cons] at hy
      rcases hy with rfl | hy
      · exact h
      · have := ih (some x.1) y hy
        cases seen with
        | none => rfl
        | some s =>
          simp only [Option.all_some, decide_eq_true_eq] at h this ⊢
          exact Int.lt_trans h this
    · simp only [keepRising, h] at hy
      exact ih seen y hy

theorem keepRising_rises (seen : Option Int) (xs : List (Int × Int × Int)) :
    (keepRising seen xs).Pairwise fun a b => a.1 < b.1 := by
  induction xs generalizing seen with
  | nil => simp [keepRising]
  | cons x rest ih =>
    by_cases h : seen.all (· < x.1)
    · simp only [keepRising, h, ite_true, List.pairwise_cons]
      exact ⟨fun y hy => by simpa using keepRising_after (some x.1) rest y hy, ih _⟩
    · simp only [keepRising, h]
      exact ih seen

/-- Every period first published comes after the ones before it, so a copy that drops its newest period
    can't pass the period before it, revised by then, off as new. -/
theorem firstPublished_rises {α : Type} (read : α → List (Int × Int)) (copies : List (Copy α)) :
    (firstPublished read copies).Pairwise fun a b => a.1 < b.1 :=
  keepRising_rises none _

/-- Whatever the latest copy says today, one more copy can say anything else. -/
theorem latest_can_change {α : Type} (copies : List (Copy α)) (c : Copy α) :
    latest (copies ++ [c]) = some c := by
  simp [latest]

/-- One print on a feed for the market's period. The status is 0 provisional, 1 final or 2 corrected. `due`
    is false for a print published before the `as_of` day was over. -/
structure Print where
  status : Nat
  due : Bool
  value : Int

def Print.closes (p : Print) : Bool := p.status != 0 && p.due

/-- The settlement program's choice on a period's prints, oldest first: the first one that closes it. A
    correction closes it only when `isOpen`, that is when a print that did not is still on the feed. -/
def settled (isOpen : Bool) : List Print → Option Int
  | [] => none
  | p :: rest =>
    if p.closes then (if p.status = 1 ∨ isOpen = true then some p.value else none) else settled true rest

/-- Prints that come later never change an answer. -/
theorem settled_ignores_later (isOpen : Bool) (prints later : List Print) (v : Int)
    (h : settled isOpen prints = some v) : settled isOpen (prints ++ later) = some v := by
  induction prints generalizing isOpen with
  | nil => simp [settled] at h
  | cons p rest ih =>
    by_cases c : p.closes
    · simpa [settled, c] using h
    · simp only [settled, c] at h
      simpa [settled, c] using ih true h

/-- A provisional period the oracle can no longer finalize settles on the correction that closes it. -/
theorem settled_on_the_closing_correction (first value : Int) (due : Bool) (later : List Print) :
    settled false (⟨0, due, first⟩ :: ⟨2, true, value⟩ :: later) = some value := by
  simp [settled, Print.closes]

/-- The feed drops its oldest prints. That can take an answer away and never gives another one: after a print
    that closes a period the oracle takes only corrections (`h`). -/
theorem settled_survives_eviction (p : Print) (rest : List Print) (v : Int)
    (h : p.closes → ∀ q ∈ rest, q.status = 2 ∧ q.due = true)
    (s : settled false rest = some v) : settled false (p :: rest) = some v := by
  by_cases c : p.closes
  · cases rest with
    | nil => simp [settled] at s
    | cons q more =>
      have := h c q (by simp)
      simp [settled, Print.closes, this] at s
  · cases rest with
    | nil => simp [settled] at s
    | cons q more =>
      by_cases d : q.closes
      · simp only [settled, d, c] at s ⊢
        simp_all
      · simpa [settled, d, c] using s

end TypeshiVintage
