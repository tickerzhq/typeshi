-- typeshi seal v1: sha256 and ML-DSA-65 (FIPS 204) over every byte after these six lines.
-- sha256 82c916cfcdf622b2fbe94e76df06631ba4a868e9f09977b49e70c7288be9f5d5
-- context typeshi-lean-replay-v1
-- public_key_sha256 none
-- public_key none
-- signature none
-- New Orleans, October 2026. Check with Lean 4.36.0.
-- A day is an October day of month. The supplied lists contain one day per filing.
-- Lean checks the tally against all archived readings, including which days are absent.
-- The source files, JSON parsing, date extraction and hashes are outside this proof.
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

namespace NewOrleansOctober2026
set_option maxRecDepth 30000
set_option maxHeartbeats 8000000

namespace PERM

-- SHA-256 of the two files in /recount/ for independent comparison.
-- perm.rows.json  b5e4d569ce758989d808fccf39977ee75cf7c8bf6a0458849052377d800600fb
-- perm.json  127e5ed77b86f2f8403476f4ec39071dc59501e1e1872b5522dd1d9038803af1

def days : List Int := [
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2,
  2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
  2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 4, 4, 4, 4, 4, 4,
  4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5,
  5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6,
  6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6,
  6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7,
  7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7,
  7, 7, 7, 7, 7, 7, 7, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8,
  8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 9, 9, 9, 9, 9, 9,
  9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 10, 10, 10, 10, 10, 10, 10, 11, 11,
  12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12,
  12, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13,
  13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14,
  14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14,
  14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15,
  15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15,
  15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16,
  16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 17, 17, 17, 17, 17, 17, 17, 17, 17, 18, 18, 18, 18, 18, 18, 18, 18,
  18, 18, 18, 18, 18, 18, 18, 18, 18, 18, 18, 18, 18, 18, 18, 18, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19,
  19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19,
  19, 19, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20,
  20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21,
  21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 22, 22, 22,
  22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22,
  22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23,
  23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 24, 24, 24, 25, 25, 25, 25, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26,
  26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26,
  26, 26, 26, 26, 26, 26, 26, 26, 26, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27,
  27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27,
  27, 27, 27, 27, 27, 27, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28,
  28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28,
  28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29,
  29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29,
  29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 29, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
  30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 31, 31, 31, 31]

def reported : List (Int × Nat) := [(1, 55), (2, 64), (3, 3), (4, 7), (5, 41), (6, 65), (7, 60), (8, 51), (9, 29), (10, 7), (11, 2), (12, 33), (13, 45), (14, 65), (15, 62), (16, 34), (17, 9), (18, 24), (19, 50), (20, 40), (21, 51), (22, 47), (23, 31), (24, 3), (25, 4), (26, 55), (27, 61), (28, 71), (29, 70), (30, 32), (31, 4)]

theorem readingsAgree :
    TypeshiDailyRows.ordered days = true ∧
    TypeshiDailyRows.replay 1 32 days = reported ∧
    TypeshiDailyRows.total reported = days.length ∧
    days.length = 1175 ∧ reported.length = 31 := by decide

end PERM

namespace STRPA

-- SHA-256 of the two files in /recount/ for independent comparison.
-- strpa.rows.json  2bfb2d1aff845e5b45fdd3e9a7c187866885f46c446be8fdf0b25676bfa279a1
-- strpa.json  c5cbc228ba3e96cc31c47d6a5bfe1fb27c06f2ecf221dc60f513cb39c86f461e

def days : List Int := [
  1, 1, 1, 1, 1, 1, 2, 2, 2, 5, 5, 5, 5, 6, 6, 6, 6, 7, 7, 7, 7, 8, 8, 8, 9, 9, 9, 9, 9, 9, 9, 10,
  11, 11, 11, 11, 11, 11, 11, 11, 11, 12, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15, 15, 15, 15, 16, 16, 17, 17, 19, 19, 19, 19, 19,
  21, 21, 21, 21, 21, 21, 22, 22, 23, 24, 24, 24, 24, 24, 24, 26, 26, 26, 26, 27, 27, 27, 27, 27, 27, 27, 27, 27, 28, 28, 28, 28,
  28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 29, 29, 29, 29, 30, 30, 30, 30]

def reported : List (Int × Nat) := [(1, 6), (2, 3), (5, 4), (6, 4), (7, 4), (8, 3), (9, 7), (10, 1), (11, 9), (12, 3), (13, 2), (14, 2), (15, 7), (16, 2), (17, 2), (19, 5), (21, 6), (22, 2), (23, 1), (24, 6), (26, 4), (27, 9), (28, 17), (29, 4), (30, 4)]

theorem readingsAgree :
    TypeshiDailyRows.ordered days = true ∧
    TypeshiDailyRows.replay 1 32 days = reported ∧
    TypeshiDailyRows.total reported = days.length ∧
    days.length = 117 ∧ reported.length = 25 := by decide

end STRPA

end NewOrleansOctober2026
