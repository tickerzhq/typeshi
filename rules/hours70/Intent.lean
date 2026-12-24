/-
Written by `typeshi intent rules/hours70.intent`: do not edit. Each claim of the intent is a theorem about the
program as the compiler read it from rules/hours70.shi. Figures are at 10^-0.
The definitions and lemmas below are lean/WindowCount.lean's, without its cases.
-/
/-
`count rows where "label" OP c over n days;`: the filter and the trailing window of a typeshi rule
(src/rule/window.rs, docs/rules.md, Filters and windows).

A row is a period and a figure. Periods are day numbers since 1970-01-01, and figures are exact
integers at 10^-18, as both counters hold them, so the model compares exactly what the code does.
The window that ends on day `d` and holds `n` days is the half-open range `(d - n, d]`.

What is proved, for any rows:
- `window_length`, `mem_window`: the window holds exactly `n` periods, and a period is in it
  exactly when `d - n < p ≤ d`.
- `filter_le_window`: a filter never adds a row: the count is at most the rows in the window.
- `atLeast_antitone`, `moreThan_antitone`, `atMost_monotone`, `lessThan_monotone`: the filter is
  monotone in its bar. Raising the bar of `>=` or `>` never raises a count; for `<=` and `<`
  raising it never lowers one.
- `window_monotone`: a longer window never counts less.
- `count_le_window`: in a series with at most one row per period, a count is at most `n`.
- `count_le_per_period`: with at most `k` rows in any one period, a count is at most `k * n`
  (24 hourly readings a day over 7 days is at most 168).

`counter` is what both counters report: every period read from `since` up to `today`, except one
whose window starts before the first period read. The cases at the end are written by the Rust
counter (tests/window.rs), and Lean recomputes each one from the rows with `decide`.

Not covered: reading the file (dates, JSON, CSV and plain numbers stop at the rows given here),
weekly and monthly periods beyond their index (a week or month is one step of the same `Int`),
and whether the source's rows are true.
-/
namespace TypeshiWindow

inductive Cmp where
  | atLeast | moreThan | atMost | lessThan | exactly
  deriving DecidableEq, Repr

/-- Whether a figure passes the bar `c`. -/
def Cmp.holds : Cmp → Int → Int → Bool
  | .atLeast, v, c => decide (c ≤ v)
  | .moreThan, v, c => decide (c < v)
  | .atMost, v, c => decide (v ≤ c)
  | .lessThan, v, c => decide (v < c)
  | .exactly, v, c => decide (v = c)

/-- Whether period `p` is in the window of `n` periods that ends on `d`. -/
def inWindow (n : Nat) (d p : Int) : Bool := decide (d - n < p) && decide (p ≤ d)

/-- The periods of the window, newest first: `d`, `d - 1`, ..., `d - (n - 1)`. -/
def window (n : Nat) (d : Int) : List Int := (List.range n).map fun i : Nat => d - (i : Int)

theorem window_length (n : Nat) (d : Int) : (window n d).length = n := by
  simp [window]

theorem mem_window (n : Nat) (d p : Int) : p ∈ window n d ↔ inWindow n d p = true := by
  simp only [window, List.mem_map, List.mem_range, inWindow, Bool.and_eq_true, decide_eq_true_eq]
  constructor
  · rintro ⟨i, hi, rfl⟩
    omega
  · rintro ⟨h1, h2⟩
    refine ⟨(d - p).toNat, ?_, ?_⟩ <;> omega

/-- The rows in the window that pass the filter. -/
def passing (op : Cmp) (c : Int) (n : Nat) (d : Int) (rows : List (Int × Int)) : List (Int × Int) :=
  rows.filter fun r => inWindow n d r.1 && op.holds r.2 c

/-- The number the rule prints for the window ending on `d`. -/
def countAt (op : Cmp) (c : Int) (n : Nat) (d : Int) (rows : List (Int × Int)) : Nat :=
  (passing op c n d rows).length

/-- Filtering by a stronger test keeps fewer rows. -/
theorem length_filter_le_of_imp {α : Type} (p q : α → Bool) (h : ∀ a, p a = true → q a = true) :
    ∀ l : List α, (l.filter p).length ≤ (l.filter q).length
  | [] => by simp
  | a :: l => by
    have ih := length_filter_le_of_imp p q h l
    by_cases hp : p a = true
    · simp [hp, h a hp, ih]
    · by_cases hq : q a = true
      · simp [hp, hq]; omega
      · simp [hp, hq, ih]

theorem filter_le_window (op : Cmp) (c : Int) (n : Nat) (d : Int) (rows : List (Int × Int)) :
    countAt op c n d rows ≤ (rows.filter fun r => inWindow n d r.1).length :=
  length_filter_le_of_imp _ _ (fun r h => by simp_all) rows

theorem atLeast_antitone (c c' : Int) (h : c ≤ c') (n : Nat) (d : Int) (rows : List (Int × Int)) :
    countAt .atLeast c' n d rows ≤ countAt .atLeast c n d rows :=
  length_filter_le_of_imp _ _ (fun r hr => by
    simp only [Cmp.holds, Bool.and_eq_true, decide_eq_true_eq] at hr ⊢; exact ⟨hr.1, by omega⟩) rows

theorem moreThan_antitone (c c' : Int) (h : c ≤ c') (n : Nat) (d : Int) (rows : List (Int × Int)) :
    countAt .moreThan c' n d rows ≤ countAt .moreThan c n d rows :=
  length_filter_le_of_imp _ _ (fun r hr => by
    simp only [Cmp.holds, Bool.and_eq_true, decide_eq_true_eq] at hr ⊢; exact ⟨hr.1, by omega⟩) rows

theorem atMost_monotone (c c' : Int) (h : c ≤ c') (n : Nat) (d : Int) (rows : List (Int × Int)) :
    countAt .atMost c n d rows ≤ countAt .atMost c' n d rows :=
  length_filter_le_of_imp _ _ (fun r hr => by
    simp only [Cmp.holds, Bool.and_eq_true, decide_eq_true_eq] at hr ⊢; exact ⟨hr.1, by omega⟩) rows

theorem lessThan_monotone (c c' : Int) (h : c ≤ c') (n : Nat) (d : Int) (rows : List (Int × Int)) :
    countAt .lessThan c n d rows ≤ countAt .lessThan c' n d rows :=
  length_filter_le_of_imp _ _ (fun r hr => by
    simp only [Cmp.holds, Bool.and_eq_true, decide_eq_true_eq] at hr ⊢; exact ⟨hr.1, by omega⟩) rows

theorem window_monotone (op : Cmp) (c : Int) (n n' : Nat) (h : n ≤ n') (d : Int) (rows : List (Int × Int)) :
    countAt op c n d rows ≤ countAt op c n' d rows :=
  length_filter_le_of_imp _ _ (fun r hr => by
    simp only [inWindow, Bool.and_eq_true, decide_eq_true_eq] at hr ⊢; exact ⟨⟨by omega, hr.1.2⟩, hr.2⟩) rows

/-- Rows of period `p`. -/
def atPeriod (p : Int) (rows : List (Int × Int)) : List (Int × Int) := rows.filter fun r => r.1 == p

/-- The rows in a window split by period: the window of `n + 1` is its newest period plus the window of `n`
that ends one period earlier. -/
theorem window_split (n : Nat) (d : Int) (rows : List (Int × Int)) :
    (rows.filter fun r => inWindow (n + 1) d r.1).length
      = (atPeriod d rows).length + (rows.filter fun r => inWindow n (d - 1) r.1).length := by
  induction rows with
  | nil => simp [atPeriod]
  | cons r rows ih =>
    simp only [atPeriod] at ih ⊢
    have iff1 : inWindow (n + 1) d r.1 = true ↔ (r.1 = d ∨ inWindow n (d - 1) r.1 = true) := by
      simp only [inWindow, Bool.and_eq_true, decide_eq_true_eq]; omega
    have excl : r.1 = d → inWindow n (d - 1) r.1 = false := by
      intro h; simp only [inWindow, Bool.and_eq_false_iff, decide_eq_false_iff_not]; omega
    by_cases h1 : r.1 = d
    · have hb : (r.1 == d) = true := by simp [h1]
      rw [List.filter_cons, List.filter_cons, List.filter_cons, ite_eq_left (iff1.2 (Or.inl h1)), ite_eq_left hb,
        ite_eq_right (by simp [excl h1])]
      simp only [List.length_cons]; omega
    · have hb : ¬ (r.1 == d) = true := by simp [h1]
      by_cases hw' : inWindow n (d - 1) r.1 = true
      · rw [List.filter_cons, List.filter_cons, List.filter_cons, ite_eq_left (iff1.2 (Or.inr hw')), ite_eq_right hb,
          ite_eq_left hw']
        simp only [List.length_cons]; omega
      · have hw : ¬ inWindow (n + 1) d r.1 = true := fun h => by
          rcases iff1.1 h with h' | h'
          · exact h1 h'
          · exact hw' h'
        rw [List.filter_cons, List.filter_cons, List.filter_cons, ite_eq_right hw, ite_eq_right hb, ite_eq_right hw']
        exact ih

/-- At most `k` rows in any one period: the rows in a window of `n` are at most `k * n`. -/
theorem window_rows_le (k : Nat) (rows : List (Int × Int)) (hk : ∀ p, (atPeriod p rows).length ≤ k) :
    ∀ (n : Nat) (d : Int), (rows.filter fun r => inWindow n d r.1).length ≤ k * n
  | 0, d => by
    have : ∀ r : Int × Int, inWindow 0 d r.1 = false := fun r => by
      simp only [inWindow, Bool.and_eq_false_iff, decide_eq_false_iff_not]; omega
    simp [this]
  | n + 1, d => by
    rw [window_split]
    have := window_rows_le k rows hk n (d - 1)
    have := hk d
    rw [Nat.mul_succ]; omega

theorem count_le_per_period (op : Cmp) (c : Int) (k n : Nat) (d : Int) (rows : List (Int × Int))
    (hk : ∀ p, (atPeriod p rows).length ≤ k) : countAt op c n d rows ≤ k * n :=
  Nat.le_trans (filter_le_window op c n d rows) (window_rows_le k rows hk n d)

/-- One row per period: a period's rows are at most one. -/
theorem atPeriod_le_one (rows : List (Int × Int)) (h : (rows.map Prod.fst).Nodup) (p : Int) :
    (atPeriod p rows).length ≤ 1 := by
  induction rows with
  | nil => simp [atPeriod]
  | cons r rows ih =>
    simp only [List.map_cons, List.nodup_cons, List.mem_map] at h
    have ih := ih h.2
    simp only [atPeriod] at ih ⊢
    by_cases hr : r.1 = p
    · have none : (rows.filter fun r => r.1 == p) = [] := by
        rw [List.filter_eq_nil_iff]
        intro x hx hxp
        exact h.1 ⟨x, hx, by simp at hxp; rw [hxp, hr]⟩
      simp [hr, none]
    · simp [hr, ih]

theorem count_le_window (op : Cmp) (c : Int) (n : Nat) (d : Int) (rows : List (Int × Int))
    (h : (rows.map Prod.fst).Nodup) : countAt op c n d rows ≤ n := by
  have := count_le_per_period op c 1 n d rows (atPeriod_le_one rows h)
  omega

/-! ## The counter -/

/-- Adjacent equal periods once each, from rows sorted by period. -/
def periodsOf : List (Int × Int) → List Int
  | [] => []
  | r :: rows =>
    match periodsOf rows with
    | [] => [r.1]
    | p :: ps => if r.1 == p then p :: ps else r.1 :: p :: ps

def sorted : List (Int × Int) → Bool
  | [] => true
  | [_] => true
  | a :: b :: rows => decide (a.1 ≤ b.1) && sorted (b :: rows)

/-- What the counters print: rows from `since` up to `today` (a day is over once today is past it), each period
read, and its count over the window, unless that window starts before the first period read. -/
def counter (op : Cmp) (c : Int) (n : Nat) (since today : Int) (rows : List (Int × Int)) : List (Int × Nat) :=
  let read := rows.filter fun r => decide (since ≤ r.1) && decide (r.1 < today)
  let periods := periodsOf read
  let floor : Int := match periods with
    | [] => since
    | p :: _ => max since p
  (periods.filter fun d => decide (floor ≤ d - (n : Int) + 1)).map fun d => (d, countAt op c n d read)

end TypeshiWindow

namespace TypeshiIntent
open TypeshiWindow

/-- The program as the compiler read it: its filter, its bar and its window. -/
def programOp : Cmp := .atLeast
def programBar : Int := 70
def programWindow : Nat := 7
def program (d : Int) (rows : List (Int × Int)) : Nat := countAt programOp programBar programWindow d rows

set_option maxRecDepth 200000 in
set_option maxHeartbeats 40000000 in
theorem intent_counts : ∀ (d : Int) (rows : List (Int × Int)), program d rows = countAt .atLeast 70 7 d rows :=
  by intro d rows; rfl

set_option maxRecDepth 200000 in
set_option maxHeartbeats 40000000 in
theorem intent_at_most : ∀ (d : Int) (rows : List (Int × Int)), (∀ p, (atPeriod p rows).length ≤ 24) → program d rows ≤ 168 :=
  by intro d rows h; exact Nat.le_trans (count_le_per_period programOp programBar 24 programWindow d rows h) (by decide)

set_option maxRecDepth 200000 in
set_option maxHeartbeats 40000000 in
theorem intent_higher_bar : ∀ (c c' : Int) (d : Int) (rows : List (Int × Int)), c ≤ c' → countAt programOp c' programWindow d rows ≤ countAt programOp c programWindow d rows :=
  by intro c c' d rows h; exact atLeast_antitone c c' h programWindow d rows

set_option maxRecDepth 200000 in
set_option maxHeartbeats 40000000 in
theorem intent_longer_window : ∀ (n n' : Nat) (d : Int) (rows : List (Int × Int)), n ≤ n' → countAt programOp programBar n d rows ≤ countAt programOp programBar n' d rows :=
  by intro n n' d rows h; exact window_monotone programOp programBar n n' h d rows

set_option maxRecDepth 200000 in
set_option maxHeartbeats 40000000 in
theorem intent_replays : counter programOp programBar programWindow (-2305843009213693952) 20811 [(20781, 3), (20781, 1), (20781, 2), (20781, 4), (20781, 2), (20781, 0), (20781, 1), (20782, 4), (20782, 5), (20782, 0), (20782, 0), (20782, 1), (20782, 3), (20782, 1), (20782, 3), (20782, 0), (20782, 0), (20782, 0), (20782, 6), (20782, 5), (20782, 3), (20782, 15), (20782, 2), (20782, 0), (20782, 0), (20782, 0), (20782, 0), (20782, 0), (20782, 0), (20782, 0), (20782, 0), (20783, 0), (20783, 3), (20783, 5), (20783, 1), (20783, 7), (20783, 7), (20783, 0), (20783, 6), (20783, 1), (20783, 7), (20783, 4), (20783, 9), (20783, 10), (20783, 16), (20783, 13), (20783, 8), (20783, 7), (20783, 0), (20783, 0), (20783, 0), (20783, 0), (20783, 0), (20783, 0), (20783, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20785, 0), (20785, 0), (20785, 1), (20785, 3), (20785, 2), (20785, 7), (20785, 6), (20785, 6), (20785, 8), (20785, 8), (20785, 10), (20785, 11), (20785, 11), (20785, 11), (20785, 0), (20785, 0), (20785, 0), (20785, 0), (20785, 0), (20785, 0), (20785, 0), (20785, 0), (20785, 0), (20785, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 1), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 1), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 9), (20787, 10), (20787, 8), (20787, 0), (20787, 0), (20787, 0), (20788, 0), (20788, 0), (20788, 0), (20788, 1), (20788, 1), (20788, 2), (20788, 3), (20788, 4), (20788, 5), (20788, 11), (20788, 9), (20788, 12), (20788, 11), (20788, 10), (20788, 8), (20788, 12), (20788, 11), (20788, 12), (20788, 17), (20788, 19), (20788, 13), (20788, 4), (20788, 2), (20788, 1), (20789, 0), (20789, 0), (20789, 0), (20789, 0), (20789, 0), (20789, 0), (20789, 0), (20789, 0), (20789, 0), (20789, 0), (20789, 5), (20789, 2), (20789, 1), (20789, 0), (20789, 4), (20789, 4), (20789, 0), (20789, 0), (20789, 1), (20789, 0), (20789, 0), (20789, 0), (20789, 0), (20789, 0), (20790, 0), (20790, 0), (20790, 0), (20790, 0), (20790, 1), (20790, 13), (20790, 14), (20790, 24), (20790, 27), (20790, 46), (20790, 48), (20790, 61), (20790, 77), (20790, 87), (20790, 87), (20790, 98), (20790, 98), (20790, 100), (20790, 100), (20790, 100), (20790, 100), (20790, 100), (20790, 98), (20790, 100), (20791, 96), (20791, 98), (20791, 100), (20791, 100), (20791, 100), (20791, 89), (20791, 86), (20791, 87), (20791, 89), (20791, 68), (20791, 63), (20791, 59), (20791, 55), (20791, 52), (20791, 53), (20791, 61), (20791, 56), (20791, 51), (20791, 47), (20791, 48), (20791, 64), (20791, 69), (20791, 77), (20791, 76), (20792, 72), (20792, 82), (20792, 83), (20792, 85), (20792, 84), (20792, 83), (20792, 85), (20792, 77), (20792, 80), (20792, 77), (20792, 82), (20792, 85), (20792, 92), (20792, 92), (20792, 91), (20792, 97), (20792, 96), (20792, 84), (20792, 88), (20792, 91), (20792, 88), (20792, 74), (20792, 62), (20792, 62), (20793, 29), (20793, 29), (20793, 27), (20793, 23), (20793, 23), (20793, 23), (20793, 22), (20793, 21), (20793, 20), (20793, 19), (20793, 19), (20793, 23), (20793, 49), (20793, 32), (20793, 30), (20793, 35), (20793, 26), (20793, 16), (20793, 16), (20793, 19), (20793, 24), (20793, 19), (20793, 19), (20793, 20), (20794, 20), (20794, 13), (20794, 18), (20794, 13), (20794, 18), (20794, 21), (20794, 28), (20794, 22), (20794, 28), (20794, 23), (20794, 17), (20794, 17), (20794, 6), (20794, 6), (20794, 4), (20794, 3), (20794, 4), (20794, 4), (20794, 10), (20794, 5), (20794, 6), (20794, 5), (20794, 12), (20795, 5), (20795, 5), (20795, 5), (20795, 3), (20795, 3), (20795, 3), (20795, 2), (20795, 2), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20796, 0), (20796, 0), (20796, 0), (20796, 0), (20796, 0), (20796, 0), (20796, 0), (20796, 0), (20796, 0), (20796, 0), (20796, 0), (20796, 0), (20796, 3), (20796, 5), (20796, 13), (20796, 19), (20796, 20), (20796, 16), (20796, 12), (20796, 5), (20796, 7), (20796, 8), (20796, 9), (20796, 13), (20797, 9), (20797, 2), (20797, 4), (20797, 2), (20797, 1), (20797, 1), (20797, 1), (20797, 1), (20797, 1), (20797, 1), (20797, 1), (20797, 1), (20797, 1), (20797, 1), (20797, 5), (20797, 8), (20797, 10), (20797, 10), (20797, 11), (20797, 6), (20797, 7), (20797, 6), (20797, 9), (20797, 10), (20798, 6), (20798, 1), (20798, 3), (20798, 3), (20798, 2), (20798, 3), (20798, 3), (20798, 2), (20798, 0), (20798, 0), (20798, 0), (20798, 0), (20798, 0), (20798, 0), (20798, 2), (20798, 0), (20798, 0), (20798, 0), (20798, 0), (20798, 0), (20798, 0), (20798, 0), (20798, 0), (20798, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 7), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 1), (20801, 5), (20801, 4), (20802, 3), (20802, 1), (20802, 5), (20802, 5), (20802, 7), (20802, 10), (20802, 15), (20802, 10), (20802, 8), (20802, 5), (20802, 1), (20802, 1), (20802, 0), (20802, 0), (20802, 2), (20802, 4), (20802, 4), (20802, 2), (20802, 1), (20802, 1), (20802, 1), (20802, 1), (20802, 1), (20802, 1), (20803, 0), (20803, 0), (20803, 0), (20803, 0), (20803, 0), (20803, 0), (20803, 0), (20803, 0), (20803, 0), (20803, 0), (20803, 2), (20803, 1), (20803, 1), (20803, 4), (20803, 1), (20803, 7), (20803, 7), (20803, 5), (20803, 7), (20803, 3), (20803, 2), (20803, 0), (20803, 0), (20803, 0), (20804, 0), (20804, 0), (20804, 0), (20804, 0), (20804, 0), (20804, 0), (20804, 0), (20804, 0), (20804, 0), (20804, 0), (20804, 3), (20804, 3), (20804, 2), (20804, 3), (20804, 4), (20804, 9), (20804, 11), (20804, 16), (20804, 10), (20804, 6), (20804, 7), (20804, 4), (20804, 4), (20804, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 2), (20805, 1), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20806, 0), (20806, 5), (20806, 8), (20806, 6), (20806, 7), (20806, 6), (20806, 6), (20806, 7), (20806, 8), (20806, 9), (20806, 8), (20806, 10), (20806, 10), (20806, 12), (20806, 8), (20806, 5), (20806, 3), (20806, 0), (20806, 0), (20806, 0), (20806, 0), (20806, 0), (20806, 0), (20806, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20808, 0), (20808, 0), (20808, 0), (20808, 0), (20808, 0), (20808, 0), (20808, 0), (20808, 0), (20808, 0), (20808, 0), (20808, 0), (20808, 1), (20808, 0), (20808, 4), (20808, 0), (20808, 0), (20808, 2), (20808, 2), (20808, 5), (20808, 5), (20808, 4), (20808, 2), (20808, 0), (20808, 1), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 5), (20809, 10), (20809, 14), (20809, 11), (20810, 8), (20810, 5), (20810, 1), (20810, 0), (20810, 2), (20810, 6), (20810, 6), (20810, 6), (20810, 2), (20810, 3), (20810, 2), (20810, 3), (20810, 5), (20810, 3), (20810, 0), (20810, 0), (20810, 0), (20810, 3), (20810, 1), (20810, 1), (20810, 0), (20810, 0), (20810, 1), (20810, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 2), (20811, 3), (20811, 8), (20811, 11), (20811, 11)] = [(20787, 0), (20788, 0), (20789, 0), (20790, 12), (20791, 23), (20792, 45), (20793, 45), (20794, 45), (20795, 45), (20796, 45), (20797, 33), (20798, 22), (20799, 0), (20800, 0), (20801, 0), (20802, 0), (20803, 0), (20804, 0), (20805, 0), (20806, 0), (20807, 0), (20808, 0), (20809, 0), (20810, 0)] :=
  by decide

end TypeshiIntent
