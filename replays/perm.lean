-- typeshi seal v1: sha256 and ML-DSA-65 (FIPS 204) over every byte after these six lines.
-- sha256 47f37ca4a008f034d5d43d84d2ba343907a14b177aace8d3a14e05eabaef6b91
-- context typeshi-lean-replay-v1
-- public_key_sha256 none
-- public_key none
-- signature none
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
    · simp [tally, same, ih, Nat.add_comm, Nat.add_left_comm]
    · simp [tally, same, total, ih, Nat.add_comm]

/-- Replay all reported days from `since` up to but excluding `today`. -/
def replay (since today : Int) (datedRows : List Int) : List (Int × Nat) :=
  match datedRows.filter fun day => decide (since ≤ day ∧ day < today) with
  | [] => []
  | day :: days => tally day 1 days

end TypeshiDailyRows

namespace TypeshiReplay

def ruleHash : String := "78bfc772d3bfee3543a064d23f26d9dc8bbd52d368087ab9d58732ba46629098"
def codeHash : String := "15af2257a9361880c1a0a4bec9f423f17e87b14f0453a1370b0ff77ce89c33b6"
def sourceHash : String := "c7a122e6011dea6c5c7f21e8c7b7e9dd0b1dbfe3be142f07ede3f12b3c3e7d90"
def datedRows : List Int := [20792, 20792, 20792, 20792, 20792, 20792, 20792, 20792, 20792, 20794, 20794, 20794, 20794, 20794, 20794, 20794, 20794, 20794, 20794, 20794, 20794, 20794, 20794, 20794, 20794, 20794, 20794, 20794, 20794, 20794, 20794, 20794]
def reported : List (Int × Nat) := [(20792, 9), (20794, 23)]

set_option maxRecDepth 20000 in
set_option maxHeartbeats 5000000 in
theorem readingsAgree : TypeshiDailyRows.ordered datedRows = true ∧
    TypeshiDailyRows.replay (20792) (20795) datedRows = reported := by
  decide

end TypeshiReplay
