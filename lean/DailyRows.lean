import Lean

namespace TypeshiDailyRows

/-- Count each normalized event on the requested day once, including duplicates. -/
def rowCount (day : Int) : List Int → Nat
  | [] => 0
  | date :: dates => (if date == day then 1 else 0) + rowCount day dates

theorem rowCount_eq_filter_length (day : Int) (dates : List Int) :
    rowCount day dates = (dates.filter fun date => date == day).length := by
  induction dates with
  | nil => rfl
  | cons date dates ih =>
    cases h : (date == day) <;> simp [rowCount, List.filter, h, ih, Nat.add_comm]

/-- Insert a unique day into a sorted list of reporting days. -/
def insertDay (day : Int) : List Int → List Int
  | [] => [day]
  | date :: dates =>
    if day < date then day :: date :: dates
    else if day == date then date :: dates
    else date :: insertDay day dates

/-- Replay all reported days from `since` up to but excluding `today`. -/
def replay (since today : Int) (datedRows : List Int) : List (Int × Nat) :=
  let closed := datedRows.filter fun day => decide (since ≤ day ∧ day < today)
  let days := closed.foldl (fun days day => insertDay day days) []
  days.map fun day => (day, rowCount day closed)

end TypeshiDailyRows
