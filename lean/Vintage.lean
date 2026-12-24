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

/-- What a copy says about the newest closed period it has a row for (`held`): the period, the number if it
    can be counted, and the day recorded. -/
def newest {α : Type} (held : α → Option Int) (read : α → List (Int × Int)) (copies : List (Copy α)) :
    List (Int × Option Int × Int) :=
  copies.filterMap fun c =>
    (held c.body).map fun p => (p, ((read c.body).find? (·.1 == p)).map (·.2), c.recorded)

/-- The numbers whose period is after every period kept before them. A newest period that can't be counted
    yet stays open and closes every period before it. -/
def keepRising (seen : Option Int) : List (Int × Option Int × Int) → List (Int × Int × Int)
  | [] => []
  | (p, some v, d) :: rest =>
    if seen.all (· < p) then (p, v, d) :: keepRising (some p) rest else keepRising seen rest
  | (p, none, _) :: rest => keepRising (if seen.all (· < p) then some (p - 1) else seen) rest

/-- `vintage first_published`: each period from the first copy that counts it while no copy has shown a
    newer one. -/
def firstPublished {α : Type} (held : α → Option Int) (read : α → List (Int × Int))
    (copies : List (Copy α)) : List (Int × Int × Int) :=
  keepRising none (newest held read copies)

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

theorem keepRising_append (seen : Option Int) (xs ys : List (Int × Option Int × Int)) :
    ∃ more, keepRising seen (xs ++ ys) = keepRising seen xs ++ more := by
  induction xs generalizing seen with
  | nil => exact ⟨keepRising seen ys, rfl⟩
  | cons x rest ih =>
    obtain ⟨p, v, d⟩ := x
    cases v with
    | none => simpa only [List.cons_append, keepRising] using ih _
    | some v =>
      by_cases h : seen.all (· < p)
      · obtain ⟨more, e⟩ := ih (some p)
        exact ⟨more, by simp [keepRising, h, e]⟩
      · obtain ⟨more, e⟩ := ih seen
        exact ⟨more, by simp [keepRising, h, e]⟩

/-- A copy recorded after all the others can add a period to the numbers as first published. It never
    changes one. A copy filed late under an earlier day is not covered: it can be the first one. -/
theorem firstPublished_only_grows {α : Type} (held : α → Option Int) (read : α → List (Int × Int))
    (copies later : List (Copy α)) :
    ∃ more, firstPublished held read (copies ++ later) = firstPublished held read copies ++ more := by
  simpa [firstPublished, newest] using keepRising_append none (newest held read copies) (newest held read later)

theorem keepRising_from (seen : Option Int) (xs : List (Int × Option Int × Int)) :
    ∀ y ∈ keepRising seen xs, (y.1, some y.2.1, y.2.2) ∈ xs := by
  induction xs generalizing seen with
  | nil => simp [keepRising]
  | cons x rest ih =>
    obtain ⟨p, v, d⟩ := x
    intro y hy
    cases v with
    | none => exact List.mem_cons_of_mem _ (ih _ y (by simpa only [keepRising] using hy))
    | some v =>
      by_cases h : seen.all (· < p)
      · simp only [keepRising, h, ite_true, List.mem_cons] at hy
        rcases hy with rfl | hy
        · exact List.mem_cons_self
        · exact List.mem_cons_of_mem _ (ih _ y hy)
      · simp only [keepRising, h] at hy
        exact List.mem_cons_of_mem _ (ih _ y hy)

/-- Every number as first published is read from a copy whose newest closed period is the number's own. A copy
    whose newest period can't be counted never lends the one before it, revised by then. -/
theorem firstPublished_is_newest {α : Type} (held : α → Option Int) (read : α → List (Int × Int))
    (copies : List (Copy α)) :
    ∀ y ∈ firstPublished held read copies, ∃ c ∈ copies, held c.body = some y.1 ∧ c.recorded = y.2.2 := by
  intro y hy
  have m := keepRising_from none _ y hy
  simp only [newest, List.mem_filterMap, Option.map_eq_some_iff, Prod.mk.injEq] at m
  obtain ⟨c, hc, p, hp, rfl, _, hd⟩ := m
  exact ⟨c, hc, hp, hd⟩

theorem keepRising_after (seen : Option Int) (xs : List (Int × Option Int × Int)) :
    ∀ y ∈ keepRising seen xs, seen.all (· < y.1) := by
  induction xs generalizing seen with
  | nil => simp [keepRising]
  | cons x rest ih =>
    obtain ⟨p, v, d⟩ := x
    intro y hy
    cases seen with
    | none => rfl
    | some s =>
      cases v with
      | none =>
        have := ih _ y (by simpa only [keepRising] using hy)
        by_cases h : s < p <;> simp [h] at this ⊢ <;> omega
      | some v =>
        by_cases h : s < p
        · simp only [keepRising, Option.all_some, h, decide_true, ite_true, List.mem_cons] at hy
          rcases hy with rfl | hy
          · simpa using h
          · have := ih _ y hy
            simp at this ⊢
            omega
        · simp [keepRising, h] at hy
          exact ih _ y hy

theorem keepRising_rises (seen : Option Int) (xs : List (Int × Option Int × Int)) :
    (keepRising seen xs).Pairwise fun a b => a.1 < b.1 := by
  induction xs generalizing seen with
  | nil => simp [keepRising]
  | cons x rest ih =>
    obtain ⟨p, v, d⟩ := x
    cases v with
    | none => simpa only [keepRising] using ih _
    | some v =>
      by_cases h : seen.all (· < p)
      · simp only [keepRising, h, ite_true, List.pairwise_cons]
        exact ⟨fun y hy => by simpa using keepRising_after (some p) rest y hy, ih _⟩
      · simp only [keepRising, h]
        exact ih seen

/-- Every period first published comes after the ones before it, so a copy that drops its newest period
    can't pass the period before it, revised by then, off as new. -/
theorem firstPublished_rises {α : Type} (held : α → Option Int) (read : α → List (Int × Int))
    (copies : List (Copy α)) : (firstPublished held read copies).Pairwise fun a b => a.1 < b.1 :=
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
