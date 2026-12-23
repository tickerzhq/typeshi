-- typeshi seal v1: sha256 and ML-DSA-65 (FIPS 204) over every byte after these six lines.
-- sha256 237715fbfee1d659031fb6928aad5d095cba5de3e221af70d6bf64d6e0802385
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

namespace TypeshiReplay

def ruleHash : String := "adf3a6bb07f785ee428d2c57cf46c2c22c070076fa679015993c132a6dace10e"
def codeHash : String := "30047931c45ce9b9fe05ea515a86d6d363ee888bbffeead11938f0698686de8c"
def sourceHashes : List String := ["557d955fdd6db898c278d2196c05fc20f4e503e4c6d8f50a33d4f70544478c70", "469f04645170cd8d44e8eab79ff7fcc2be234692f9cd4daaa6641fe02f8fa2df"]
/-- Each copy: the day it was recorded, the month that day is in, and its levels. -/
def copies : List (TypeshiVintage.Copy (Int × List (Int × Int))) := [⟨20731, (24321, [(24288, 157032000), (24289, 157238000), (24290, 157466000), (24291, 157530000), (24292, 157608000), (24293, 157695000), (24294, 157748000), (24295, 157757000), (24296, 157912000), (24297, 157945000), (24298, 158079000), (24299, 158316000), (24300, 158268000), (24301, 158310000), (24302, 158377000), (24303, 158485000), (24304, 158498000), (24305, 158478000), (24306, 158542000), (24307, 158472000), (24308, 158548000), (24309, 158408000), (24310, 158449000), (24311, 158432000), (24312, 158592000), (24313, 158436000), (24314, 158650000), (24315, 158798000), (24316, 158861000), (24317, 158892000), (24318, 158882000), (24319, 159015000), (24320, 159044000)])⟩, ⟨20800, (24323, [(24288, 157032000), (24289, 157238000), (24290, 157466000), (24291, 157530000), (24292, 157608000), (24293, 157695000), (24294, 157748000), (24295, 157757000), (24296, 157912000), (24297, 157945000), (24298, 158079000), (24299, 158316000), (24300, 158268000), (24301, 158310000), (24302, 158377000), (24303, 158485000), (24304, 158498000), (24305, 158478000), (24306, 158542000), (24307, 158472000), (24308, 158548000), (24309, 158408000), (24310, 158449000), (24311, 158432000), (24312, 158592000), (24313, 158436000), (24314, 158650000), (24315, 158798000), (24316, 158861000), (24317, 158892000), (24318, 158882000), (24319, 159068000), (24320, 159071000), (24321, 159215000), (24322, 159209000)])⟩]
def read (body : Int × List (Int × Int)) : List (Int × Int) := TypeshiMonthly.replay 1 0 body.1 body.2
/-- Each reading: the month, the number, and the day its copy was recorded. -/
def reported : List (Int × Int × Int) := [(24320, 29000, 20731), (24322, -6000, 20800)]

set_option maxRecDepth 20000 in
theorem readingsAgree : TypeshiVintage.increasing copies = true ∧
    (copies.all fun c => TypeshiMonthly.increasing c.body.2) = true ∧
    (TypeshiVintage.firstPublished read copies).filter (fun r => decide ((24318 : Int) ≤ r.1)) = reported := by
  decide

end TypeshiReplay
