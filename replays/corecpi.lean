-- typeshi seal v1: sha256 and ML-DSA-65 (FIPS 204) over every byte after these six lines.
-- sha256 228adba2557c3bb99c86ae53e92b560dd3adfdac8c1019bd5a4e0aeab04240a2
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

namespace TypeshiReplay

def ruleHash : String := "0a4181a3cc2f94ebafcc3ee9892aa0705161dca2f5be0f97b60b70aa52e5b81f"
def codeHash : String := "104c3abd233e683a0a5a4a42f65711818e1c76217758a3cf8fa8102538082c5e"
def sourceHash : String := "469f04645170cd8d44e8eab79ff7fcc2be234692f9cd4daaa6641fe02f8fa2df"
def levels : List (Int × Int) := [(24288, 314319), (24289, 315564), (24290, 316792), (24291, 317649), (24292, 318095), (24293, 318390), (24294, 318940), (24295, 319750), (24296, 320732), (24297, 321731), (24298, 322657), (24299, 323259), (24300, 324638), (24301, 325465), (24302, 325690), (24303, 326467), (24304, 326893), (24305, 327658), (24306, 328682), (24307, 329700), (24308, 330418), (24310, 331043), (24311, 331814), (24312, 332793), (24313, 333512), (24314, 334165), (24315, 335423), (24316, 336121), (24317, 336065), (24318, 336789), (24319, 337765), (24320, 338896), (24321, 339900), (24322, 340732)]
def reported : List (Int × Int) := [(24289, 4), (24290, 4), (24291, 3), (24292, 1), (24293, 1), (24294, 2), (24295, 3), (24296, 3), (24297, 3), (24298, 3), (24299, 2), (24300, 4), (24301, 3), (24302, 1), (24303, 2), (24304, 1), (24305, 2), (24306, 3), (24307, 3), (24308, 2), (24311, 2), (24312, 3), (24313, 2), (24314, 2), (24315, 4), (24316, 2), (24317, 0), (24318, 2), (24319, 3), (24320, 3), (24321, 3), (24322, 2)]

set_option maxRecDepth 20000 in
theorem readingsAgree : TypeshiMonthly.increasing levels = true ∧
    TypeshiMonthly.replay 2 (0) (24323) levels = reported := by
  decide

end TypeshiReplay
