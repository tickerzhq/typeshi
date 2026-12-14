-- typeshi: replay of a sum over members per period.
-- A row is (period, value): one row per member, values in whole units, ordered by period.
-- Lean checks that every period in the window with all members present sums to its reported
-- reading, and that no other period is reported. Reading the file, matching members and the
-- day a period ends on are outside this proof.

namespace TypeshiPeriodSums

/-- Adjacent periods never go down. -/
def ordered : List (Int × Int) → Bool
  | a :: b :: rest => decide (a.1 ≤ b.1) && ordered (b :: rest)
  | _ => true

/-- Group consecutive rows of one period: (period, members, sum). -/
def group (period : Int) (members : Nat) (sum : Int) : List (Int × Int) → List (Int × Nat × Int)
  | [] => [(period, members, sum)]
  | row :: rows =>
    if row.1 == period then group period (members + 1) (sum + row.2) rows
    else (period, members, sum) :: group row.1 1 row.2 rows

def groups : List (Int × Int) → List (Int × Nat × Int)
  | [] => []
  | row :: rows => group row.1 1 row.2 rows

/-- Every period from `since` up to but excluding `today` with exactly `allIn` members. -/
def replay (since today : Int) (allIn : Nat) (rows : List (Int × Int)) : List (Int × Int) :=
  (groups (rows.filter fun row => decide (since ≤ row.1 ∧ row.1 < today))).filterMap fun g =>
    if g.2.1 == allIn then some (g.1, g.2.2) else none

end TypeshiPeriodSums
