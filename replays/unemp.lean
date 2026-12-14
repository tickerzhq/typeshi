-- typeshi seal v1: sha256 and ML-DSA-65 (FIPS 204) over every byte after these six lines.
-- sha256 9625d5af9f38a343c7f1e31aa26c14a5082e2ba490ee1d25c56e816619166f83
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

def ruleHash : String := "4b17d1f22013f9b44f044929eed136f4e108854a087e6b34620edbdf915ad556"
def codeHash : String := "009b57a21f1e7dc5060e7a78d2441f0bce1cf3be7790e3b057271fbc5bb48b6c"
def sourceHash : String := "469f04645170cd8d44e8eab79ff7fcc2be234692f9cd4daaa6641fe02f8fa2df"
def levels : List (Int × Int) := [(24288, 3700), (24289, 3900), (24290, 3900), (24291, 3900), (24292, 3900), (24293, 4100), (24294, 4200), (24295, 4200), (24296, 4100), (24297, 4100), (24298, 4200), (24299, 4100), (24300, 4000), (24301, 4200), (24302, 4200), (24303, 4200), (24304, 4300), (24305, 4100), (24306, 4300), (24307, 4300), (24308, 4400), (24310, 4500), (24311, 4400), (24312, 4300), (24313, 4400), (24314, 4300), (24315, 4300), (24316, 4300), (24317, 4200), (24318, 4100), (24319, 4100), (24320, 4200), (24321, 4100), (24322, 4000)]
def reported : List (Int × Int) := [(24288, 37), (24289, 39), (24290, 39), (24291, 39), (24292, 39), (24293, 41), (24294, 42), (24295, 42), (24296, 41), (24297, 41), (24298, 42), (24299, 41), (24300, 40), (24301, 42), (24302, 42), (24303, 42), (24304, 43), (24305, 41), (24306, 43), (24307, 43), (24308, 44), (24310, 45), (24311, 44), (24312, 43), (24313, 44), (24314, 43), (24315, 43), (24316, 43), (24317, 42), (24318, 41), (24319, 41), (24320, 42), (24321, 41), (24322, 40)]

set_option maxRecDepth 20000 in
theorem readingsAgree : TypeshiMonthly.increasing levels = true ∧
    TypeshiMonthly.replay 0 (0) (24323) levels = reported := by
  decide

end TypeshiReplay
