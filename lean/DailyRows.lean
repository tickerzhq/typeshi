import Lean

namespace TypeshiDailyRows

/-- Check that adjacent dates are nondecreasing. Equal dates remain separate rows. -/
def orderedFrom (day : Int) : List Int → Bool
  | [] => true
  | date :: dates => decide (day ≤ date) && orderedFrom date dates

def ordered : List Int → Bool
  | [] => true
  | day :: dates => orderedFrom day dates

/-- Group consecutive equal dates in one pass. -/
def tally (day : Int) (count : Nat) : List Int → List (Int × Nat)
  | [] => [(day, count)]
  | date :: dates =>
    if date == day then tally day (count + 1) dates
    else (day, count) :: tally date 1 dates

def total : List (Int × Nat) → Nat
  | [] => 0
  | (_, count) :: dates => count + total dates

theorem tally_conserves_rows (day : Int) (count : Nat) (dates : List Int) :
    total (tally day count dates) = count + dates.length := by
  induction dates generalizing day count with
  | nil => simp [tally, total]
  | cons date dates ih =>
    by_cases same : (date == day) = true
    · simp [tally, same, ih, Nat.add_assoc, Nat.add_comm, Nat.add_left_comm]
    · simp [tally, same, total, ih, Nat.add_assoc, Nat.add_comm, Nat.add_left_comm]

/-- Replay all reported days from `since` up to but excluding `today`. -/
def replay (since today : Int) (datedRows : List Int) : List (Int × Nat) :=
  match datedRows.filter fun day => decide (since ≤ day ∧ day < today) with
  | [] => []
  | day :: days => tally day 1 days

end TypeshiDailyRows
