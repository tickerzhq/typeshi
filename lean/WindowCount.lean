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

/-! ## Cases written by tests/window.rs: `TYPESHI_BLESS=1 cargo test --test window` rewrites them. -/
namespace TypeshiWindowCases
open TypeshiWindow

/-- $HOURS70 (rule aeb530fd49568d9f2d54a2905842a0c5b86ffc4bc88528cc36d6a51aaf206995) on tests/fixtures/rules/asset-btc-2026-12-24.json, read 2026-12-24. -/
def btcRows : List (Int × Int) := [(20781, 3), (20781, 1), (20781, 2), (20781, 4), (20781, 2), (20781, 0), (20781, 1), (20782, 4), (20782, 5), (20782, 0), (20782, 0), (20782, 1), (20782, 3), (20782, 1), (20782, 3), (20782, 0), (20782, 0), (20782, 0), (20782, 6), (20782, 5), (20782, 3), (20782, 15), (20782, 2), (20782, 0), (20782, 0), (20782, 0), (20782, 0), (20782, 0), (20782, 0), (20782, 0), (20782, 0), (20783, 0), (20783, 3), (20783, 5), (20783, 1), (20783, 7), (20783, 7), (20783, 0), (20783, 6), (20783, 1), (20783, 7), (20783, 4), (20783, 9), (20783, 10), (20783, 16), (20783, 13), (20783, 8), (20783, 7), (20783, 0), (20783, 0), (20783, 0), (20783, 0), (20783, 0), (20783, 0), (20783, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20784, 0), (20785, 0), (20785, 0), (20785, 1), (20785, 3), (20785, 2), (20785, 7), (20785, 6), (20785, 6), (20785, 8), (20785, 8), (20785, 10), (20785, 11), (20785, 11), (20785, 11), (20785, 0), (20785, 0), (20785, 0), (20785, 0), (20785, 0), (20785, 0), (20785, 0), (20785, 0), (20785, 0), (20785, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 1), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20786, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 1), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 0), (20787, 9), (20787, 10), (20787, 8), (20787, 0), (20787, 0), (20787, 0), (20788, 0), (20788, 0), (20788, 0), (20788, 1), (20788, 1), (20788, 2), (20788, 3), (20788, 4), (20788, 5), (20788, 11), (20788, 9), (20788, 12), (20788, 11), (20788, 10), (20788, 8), (20788, 12), (20788, 11), (20788, 12), (20788, 17), (20788, 19), (20788, 13), (20788, 4), (20788, 2), (20788, 1), (20789, 0), (20789, 0), (20789, 0), (20789, 0), (20789, 0), (20789, 0), (20789, 0), (20789, 0), (20789, 0), (20789, 0), (20789, 5), (20789, 2), (20789, 1), (20789, 0), (20789, 4), (20789, 4), (20789, 0), (20789, 0), (20789, 1), (20789, 0), (20789, 0), (20789, 0), (20789, 0), (20789, 0), (20790, 0), (20790, 0), (20790, 0), (20790, 0), (20790, 1), (20790, 13), (20790, 14), (20790, 24), (20790, 27), (20790, 46), (20790, 48), (20790, 61), (20790, 77), (20790, 87), (20790, 87), (20790, 98), (20790, 98), (20790, 100), (20790, 100), (20790, 100), (20790, 100), (20790, 100), (20790, 98), (20790, 100), (20791, 96), (20791, 98), (20791, 100), (20791, 100), (20791, 100), (20791, 89), (20791, 86), (20791, 87), (20791, 89), (20791, 68), (20791, 63), (20791, 59), (20791, 55), (20791, 52), (20791, 53), (20791, 61), (20791, 56), (20791, 51), (20791, 47), (20791, 48), (20791, 64), (20791, 69), (20791, 77), (20791, 76), (20792, 72), (20792, 82), (20792, 83), (20792, 85), (20792, 84), (20792, 83), (20792, 85), (20792, 77), (20792, 80), (20792, 77), (20792, 82), (20792, 85), (20792, 92), (20792, 92), (20792, 91), (20792, 97), (20792, 96), (20792, 84), (20792, 88), (20792, 91), (20792, 88), (20792, 74), (20792, 62), (20792, 62), (20793, 29), (20793, 29), (20793, 27), (20793, 23), (20793, 23), (20793, 23), (20793, 22), (20793, 21), (20793, 20), (20793, 19), (20793, 19), (20793, 23), (20793, 49), (20793, 32), (20793, 30), (20793, 35), (20793, 26), (20793, 16), (20793, 16), (20793, 19), (20793, 24), (20793, 19), (20793, 19), (20793, 20), (20794, 20), (20794, 13), (20794, 18), (20794, 13), (20794, 18), (20794, 21), (20794, 28), (20794, 22), (20794, 28), (20794, 23), (20794, 17), (20794, 17), (20794, 6), (20794, 6), (20794, 4), (20794, 3), (20794, 4), (20794, 4), (20794, 10), (20794, 5), (20794, 6), (20794, 5), (20794, 12), (20795, 5), (20795, 5), (20795, 5), (20795, 3), (20795, 3), (20795, 3), (20795, 2), (20795, 2), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20795, 0), (20796, 0), (20796, 0), (20796, 0), (20796, 0), (20796, 0), (20796, 0), (20796, 0), (20796, 0), (20796, 0), (20796, 0), (20796, 0), (20796, 0), (20796, 3), (20796, 5), (20796, 13), (20796, 19), (20796, 20), (20796, 16), (20796, 12), (20796, 5), (20796, 7), (20796, 8), (20796, 9), (20796, 13), (20797, 9), (20797, 2), (20797, 4), (20797, 2), (20797, 1), (20797, 1), (20797, 1), (20797, 1), (20797, 1), (20797, 1), (20797, 1), (20797, 1), (20797, 1), (20797, 1), (20797, 5), (20797, 8), (20797, 10), (20797, 10), (20797, 11), (20797, 6), (20797, 7), (20797, 6), (20797, 9), (20797, 10), (20798, 6), (20798, 1), (20798, 3), (20798, 3), (20798, 2), (20798, 3), (20798, 3), (20798, 2), (20798, 0), (20798, 0), (20798, 0), (20798, 0), (20798, 0), (20798, 0), (20798, 2), (20798, 0), (20798, 0), (20798, 0), (20798, 0), (20798, 0), (20798, 0), (20798, 0), (20798, 0), (20798, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 7), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20799, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20800, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 0), (20801, 1), (20801, 5), (20801, 4), (20802, 3), (20802, 1), (20802, 5), (20802, 5), (20802, 7), (20802, 10), (20802, 15), (20802, 10), (20802, 8), (20802, 5), (20802, 1), (20802, 1), (20802, 0), (20802, 0), (20802, 2), (20802, 4), (20802, 4), (20802, 2), (20802, 1), (20802, 1), (20802, 1), (20802, 1), (20802, 1), (20802, 1), (20803, 0), (20803, 0), (20803, 0), (20803, 0), (20803, 0), (20803, 0), (20803, 0), (20803, 0), (20803, 0), (20803, 0), (20803, 2), (20803, 1), (20803, 1), (20803, 4), (20803, 1), (20803, 7), (20803, 7), (20803, 5), (20803, 7), (20803, 3), (20803, 2), (20803, 0), (20803, 0), (20803, 0), (20804, 0), (20804, 0), (20804, 0), (20804, 0), (20804, 0), (20804, 0), (20804, 0), (20804, 0), (20804, 0), (20804, 0), (20804, 3), (20804, 3), (20804, 2), (20804, 3), (20804, 4), (20804, 9), (20804, 11), (20804, 16), (20804, 10), (20804, 6), (20804, 7), (20804, 4), (20804, 4), (20804, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 2), (20805, 1), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20805, 0), (20806, 0), (20806, 5), (20806, 8), (20806, 6), (20806, 7), (20806, 6), (20806, 6), (20806, 7), (20806, 8), (20806, 9), (20806, 8), (20806, 10), (20806, 10), (20806, 12), (20806, 8), (20806, 5), (20806, 3), (20806, 0), (20806, 0), (20806, 0), (20806, 0), (20806, 0), (20806, 0), (20806, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20807, 0), (20808, 0), (20808, 0), (20808, 0), (20808, 0), (20808, 0), (20808, 0), (20808, 0), (20808, 0), (20808, 0), (20808, 0), (20808, 0), (20808, 1), (20808, 0), (20808, 4), (20808, 0), (20808, 0), (20808, 2), (20808, 2), (20808, 5), (20808, 5), (20808, 4), (20808, 2), (20808, 0), (20808, 1), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 0), (20809, 5), (20809, 10), (20809, 14), (20809, 11), (20810, 8), (20810, 5), (20810, 1), (20810, 0), (20810, 2), (20810, 6), (20810, 6), (20810, 6), (20810, 2), (20810, 3), (20810, 2), (20810, 3), (20810, 5), (20810, 3), (20810, 0), (20810, 0), (20810, 0), (20810, 3), (20810, 1), (20810, 1), (20810, 0), (20810, 0), (20810, 1), (20810, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 0), (20811, 2), (20811, 3), (20811, 8), (20811, 11), (20811, 11)]

set_option maxRecDepth 200000 in
set_option maxHeartbeats 40000000 in
theorem btcAgrees : sorted btcRows = true ∧
    counter .atLeast (70) 7 (-2305843009213693952) (20811) btcRows = [(20787, 0), (20788, 0), (20789, 0), (20790, 12), (20791, 23), (20792, 45), (20793, 45), (20794, 45), (20795, 45), (20796, 45), (20797, 33), (20798, 22), (20799, 0), (20800, 0), (20801, 0), (20802, 0), (20803, 0), (20804, 0), (20805, 0), (20806, 0), (20807, 0), (20808, 0), (20809, 0), (20810, 0)] := by
  decide

def seed0Rows : List (Int × Int) := [(20758, 700), (20758, 700), (20758, -30), (20758, 695), (20758, 710), (20758, 0), (20758, 700), (20759, -30), (20759, 700), (20761, 0), (20763, 700), (20764, 700), (20765, 1000), (20766, -30), (20766, 5), (20766, 5), (20766, 710), (20766, -25), (20766, -30), (20766, 700), (20767, 0), (20768, 695), (20768, 710), (20769, 0), (20769, -25), (20770, 695), (20770, -30), (20770, 0), (20772, 1000), (20773, 5), (20773, 5), (20774, 710), (20774, 700), (20774, -30), (20774, 0), (20774, -25), (20775, 700), (20777, 700), (20778, 700), (20778, 0), (20778, 0), (20778, 700), (20781, 710), (20781, 1000), (20782, 700), (20782, -25), (20782, 700)]

set_option maxRecDepth 200000 in
set_option maxHeartbeats 40000000 in
theorem seed0Agrees : sorted seed0Rows = true ∧
    counter .atLeast (700) 1 (-2305843009213693952) (20779) seed0Rows = [(20758, 4), (20759, 1), (20761, 0), (20763, 1), (20764, 1), (20765, 1), (20766, 2), (20767, 0), (20768, 1), (20769, 0), (20770, 0), (20772, 1), (20773, 0), (20774, 2), (20775, 1), (20777, 1), (20778, 2)] := by
  decide

def seed1Rows : List (Int × Int) := [(20758, 695), (20758, 695), (20758, 700), (20759, 0), (20759, 700), (20759, 710), (20761, 700), (20761, 700), (20761, 700), (20761, 0), (20762, 695), (20762, 5), (20763, -25), (20763, 5), (20764, 0), (20765, -30), (20765, 700), (20766, -25), (20766, 700), (20766, 710), (20767, 700), (20767, 5), (20769, -30), (20769, -25), (20770, 700), (20771, 700), (20772, 0), (20773, 700), (20773, 1000), (20773, 695), (20773, 5), (20774, 695), (20777, 0), (20777, 0), (20777, 710), (20777, -30), (20779, -25), (20779, 700), (20779, 5), (20780, 695), (20781, -30), (20781, -30), (20781, 710), (20782, 695), (20782, 1000), (20782, -25)]

set_option maxRecDepth 200000 in
set_option maxHeartbeats 40000000 in
theorem seed1Agrees : sorted seed1Rows = true ∧
    counter .moreThan (-25) 3 (20762) (20779) seed1Rows = [(20764, 4), (20765, 3), (20766, 4), (20767, 5), (20769, 2), (20770, 1), (20771, 2), (20772, 3), (20773, 6), (20774, 6), (20777, 3)] := by
  decide

def seed2Rows : List (Int × Int) := [(20758, 0), (20758, 695), (20759, 1000), (20760, 700), (20760, 700), (20761, 0), (20761, 710), (20761, -25), (20762, 700), (20762, 0), (20762, -25), (20763, 1000), (20763, 5), (20765, 1000), (20765, 710), (20766, 695), (20766, 0), (20767, 695), (20767, 700), (20767, 710), (20767, -30), (20767, 0), (20768, -30), (20768, 695), (20768, -30), (20768, 710), (20768, 695), (20769, 1000), (20771, 700), (20771, 700), (20773, 1000), (20773, -25), (20774, 710), (20774, 710), (20775, 700), (20775, 5), (20775, 700), (20776, 0), (20776, 1000), (20776, 700), (20778, -30), (20778, 700), (20778, -30), (20780, -25), (20780, 700), (20780, 695), (20781, -25), (20781, 700), (20781, 5), (20782, -30), (20782, 710), (20782, 1000), (20782, 0)]

set_option maxRecDepth 200000 in
set_option maxHeartbeats 40000000 in
theorem seed2Agrees : sorted seed2Rows = true ∧
    counter .atMost (5) 7 (-2305843009213693952) (20779) seed2Rows = [(20765, 5), (20766, 6), (20767, 8), (20768, 8), (20769, 6), (20771, 5), (20773, 5), (20774, 3), (20775, 2), (20776, 3), (20778, 5)] := by
  decide

def seed3Rows : List (Int × Int) := [(20758, 5), (20758, 1000), (20758, 5), (20759, 5), (20759, 0), (20759, 700), (20759, 0), (20759, 0), (20760, 5), (20761, 700), (20761, 1000), (20761, 700), (20762, 700), (20762, 1000), (20763, 5), (20763, 700), (20764, 700), (20766, 700), (20766, 700), (20766, 0), (20767, -30), (20767, 700), (20768, -30), (20770, 700), (20771, 700), (20771, 0), (20771, -25), (20772, 700), (20773, -30), (20773, -25), (20773, 695), (20773, -30), (20774, 695), (20775, -30), (20775, 700), (20776, 710), (20777, 700), (20777, 0), (20778, 0), (20778, 700), (20779, 1000), (20779, -30), (20779, 1000), (20780, 1000), (20780, 700), (20780, 700), (20781, 700), (20782, 710), (20782, 1000), (20782, 700), (20782, 700)]

set_option maxRecDepth 200000 in
set_option maxHeartbeats 40000000 in
theorem seed3Agrees : sorted seed3Rows = true ∧
    counter .lessThan (700) 10 (20762) (20779) seed3Rows = [(20771, 6), (20772, 6), (20773, 9), (20774, 10), (20775, 11), (20776, 10), (20777, 10), (20778, 10)] := by
  decide

def seed4Rows : List (Int × Int) := [(20758, 5), (20758, -30), (20758, 700), (20759, -30), (20761, 700), (20761, -25), (20762, 695), (20762, 710), (20764, -25), (20764, 695), (20765, -25), (20766, 695), (20766, 695), (20766, 5), (20767, 0), (20767, 700), (20768, 695), (20768, 695), (20769, 5), (20769, -25), (20769, 700), (20770, 5), (20770, 700), (20770, 710), (20771, 0), (20772, 700), (20773, 700), (20773, -30), (20773, -25), (20774, 695), (20774, -25), (20774, -25), (20775, -30), (20775, 0), (20777, -30), (20777, 710), (20777, -25), (20778, 5), (20779, 700), (20780, 700), (20780, 700), (20780, 700), (20781, 695), (20781, 700), (20782, 700), (20782, 700), (20782, 700)]

set_option maxRecDepth 200000 in
set_option maxHeartbeats 40000000 in
theorem seed4Agrees : sorted seed4Rows = true ∧
    counter .exactly (-25) 30 (-2305843009213693952) (20779) seed4Rows = [] := by
  decide

def seed5Rows : List (Int × Int) := [(20758, 700), (20758, 700), (20758, 700), (20760, 695), (20761, 0), (20763, 0), (20763, 1000), (20765, 695), (20766, 695), (20766, 700), (20767, 695), (20767, -25), (20767, 1000), (20767, 5), (20768, 5), (20768, 0), (20768, 700), (20769, 1000), (20770, 0), (20770, -25), (20770, 710), (20770, 1000), (20771, 0), (20771, 695), (20771, 710), (20772, 700), (20772, 700), (20772, 0), (20772, 5), (20773, -30), (20773, 5), (20773, 0), (20774, 5), (20774, 695), (20775, 5), (20775, 700), (20775, 695), (20776, 710), (20776, -30), (20776, 5), (20776, -25), (20777, 1000), (20777, 710), (20777, 695), (20778, -30), (20779, 5), (20780, 700), (20780, -30), (20781, -30), (20781, 700), (20782, -25), (20782, 0)]

set_option maxRecDepth 200000 in
set_option maxHeartbeats 40000000 in
theorem seed5Agrees : sorted seed5Rows = true ∧
    counter .atLeast (5) 1 (20762) (20779) seed5Rows = [(20763, 1), (20765, 1), (20766, 2), (20767, 3), (20768, 2), (20769, 1), (20770, 2), (20771, 2), (20772, 3), (20773, 1), (20774, 2), (20775, 3), (20776, 2), (20777, 3), (20778, 0)] := by
  decide

def seed6Rows : List (Int × Int) := [(20758, -30), (20759, 1000), (20759, 1000), (20760, 700), (20760, 5), (20761, 710), (20762, 710), (20763, 5), (20763, 695), (20764, 0), (20764, 0), (20765, 700), (20767, 700), (20767, -25), (20767, 5), (20767, 695), (20767, 700), (20767, -30), (20768, -30), (20769, -30), (20769, 1000), (20769, 695), (20769, 700), (20770, -30), (20770, -30), (20771, 695), (20772, 700), (20773, -25), (20773, 710), (20774, 700), (20774, -25), (20774, 700), (20775, 700), (20776, 700), (20776, -25), (20776, 700), (20777, 710), (20778, 700), (20778, 700), (20778, -25), (20779, 5), (20779, 700), (20779, -25), (20780, 1000), (20780, 1000), (20780, 695)]

set_option maxRecDepth 200000 in
set_option maxHeartbeats 40000000 in
theorem seed6Agrees : sorted seed6Rows = true ∧
    counter .moreThan (700) 3 (-2305843009213693952) (20779) seed6Rows = [(20760, 2), (20761, 3), (20762, 2), (20763, 2), (20764, 1), (20765, 0), (20767, 0), (20768, 0), (20769, 1), (20770, 1), (20771, 1), (20772, 0), (20773, 1), (20774, 1), (20775, 1), (20776, 0), (20777, 1), (20778, 1)] := by
  decide

def seed7Rows : List (Int × Int) := [(20758, 700), (20758, 0), (20758, 700), (20759, -25), (20759, -25), (20759, 710), (20760, 700), (20761, 700), (20761, 0), (20762, 0), (20762, -25), (20763, 710), (20763, -30), (20764, 1000), (20764, 695), (20764, -25), (20765, -25), (20765, 5), (20765, 700), (20766, 700), (20766, 700), (20766, -30), (20767, 1000), (20768, 1000), (20768, 700), (20772, 1000), (20773, 0), (20773, 700), (20775, 695), (20775, 700), (20776, -25), (20776, 700), (20777, 700), (20777, 710), (20777, 1000), (20778, 700), (20778, 710), (20778, 700), (20778, 710), (20778, 700), (20780, 695), (20781, 700), (20781, 0)]

set_option maxRecDepth 200000 in
set_option maxHeartbeats 40000000 in
theorem seed7Agrees : sorted seed7Rows = true ∧
    counter .atMost (-25) 7 (20762) (20779) seed7Rows = [(20768, 5), (20772, 1), (20773, 0), (20775, 0), (20776, 1), (20777, 1), (20778, 1)] := by
  decide

def seed8Rows : List (Int × Int) := [(20758, 5), (20759, -30), (20759, 700), (20760, -25), (20760, -30), (20761, 0), (20761, -30), (20761, 5), (20761, 1000), (20761, 695), (20761, 700), (20762, 700), (20762, 700), (20762, 5), (20762, -30), (20763, 710), (20764, 0), (20764, 1000), (20765, 5), (20765, 700), (20765, -25), (20767, 1000), (20767, 700), (20768, 1000), (20768, 700), (20768, -25), (20769, 5), (20770, 700), (20770, -25), (20771, 700), (20771, 0), (20773, 1000), (20773, 5), (20773, 700), (20773, 0), (20773, 700), (20774, 1000), (20775, -30), (20775, 700), (20775, 700), (20776, -25), (20777, 700), (20778, 5), (20778, 710), (20779, 5), (20779, 695), (20781, 1000), (20782, 0), (20782, 700)]

set_option maxRecDepth 200000 in
set_option maxHeartbeats 40000000 in
theorem seed8Agrees : sorted seed8Rows = true ∧
    counter .lessThan (5) 10 (-2305843009213693952) (20779) seed8Rows = [(20767, 8), (20768, 9), (20769, 8), (20770, 7), (20771, 6), (20773, 6), (20774, 5), (20775, 5), (20776, 6), (20777, 6), (20778, 5)] := by
  decide

def seed9Rows : List (Int × Int) := [(20759, 700), (20759, -30), (20761, 700), (20762, 700), (20762, 710), (20763, 700), (20763, 5), (20764, 710), (20764, 710), (20765, -25), (20765, -30), (20766, 1000), (20766, 700), (20766, 700), (20767, -25), (20769, 700), (20771, 700), (20771, 700), (20771, -30), (20771, -25), (20773, 710), (20773, 0), (20775, -25), (20775, -30), (20776, -25), (20777, 695), (20778, 1000), (20778, 700), (20778, 695), (20778, 700), (20779, 700), (20779, 700), (20780, 700), (20781, 5), (20781, 1000), (20781, 695), (20781, 5), (20782, -30), (20782, 695), (20782, -30), (20782, -30), (20782, -30), (20782, 1000)]

set_option maxRecDepth 200000 in
set_option maxHeartbeats 40000000 in
theorem seed9Agrees : sorted seed9Rows = true ∧
    counter .exactly (700) 30 (20762) (20779) seed9Rows = [] := by
  decide

end TypeshiWindowCases
-- End of the cases written by tests/window.rs.

#print axioms TypeshiWindow.window_length
#print axioms TypeshiWindow.length_filter_le_of_imp
#print axioms TypeshiWindow.mem_window
#print axioms TypeshiWindow.filter_le_window
#print axioms TypeshiWindow.atLeast_antitone
#print axioms TypeshiWindow.moreThan_antitone
#print axioms TypeshiWindow.atMost_monotone
#print axioms TypeshiWindow.lessThan_monotone
#print axioms TypeshiWindow.window_monotone
#print axioms TypeshiWindow.window_split
#print axioms TypeshiWindow.window_rows_le
#print axioms TypeshiWindow.count_le_per_period
#print axioms TypeshiWindow.atPeriod_le_one
#print axioms TypeshiWindow.count_le_window
