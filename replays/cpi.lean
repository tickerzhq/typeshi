-- typeshi seal v1: sha256 and ML-DSA-65 (FIPS 204) over every byte after these six lines.
-- sha256 2010ce8452880827b0eeec0304c50661d6ad899f13f6837f0f45f150f116be86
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

def ruleHash : String := "ae4f1facc1c55ad77e63ed5de980c7e9750ba102540610755a1a0886db6469e6"
def codeHash : String := "8c592e3772536cd67ea4b571168c4af538e3e0e2371589eafdf649e5d27d4128"
def sourceHash : String := "469f04645170cd8d44e8eab79ff7fcc2be234692f9cd4daaa6641fe02f8fa2df"
def levels : List (Int × Int) := [(24288, 309698), (24289, 310967), (24290, 312345), (24291, 313023), (24292, 313175), (24293, 313044), (24294, 313569), (24295, 314062), (24296, 314732), (24297, 315631), (24298, 316528), (24299, 317604), (24300, 318961), (24301, 319679), (24302, 319785), (24303, 320302), (24304, 320620), (24305, 321435), (24306, 322169), (24307, 323291), (24308, 324245), (24310, 325063), (24311, 326031), (24312, 326588), (24313, 327460), (24314, 330293), (24315, 332407), (24316, 333979), (24317, 332568), (24318, 332813), (24319, 334131), (24320, 336298), (24321, 337476), (24322, 337196)]
def reported : List (Int × Int) := [(24289, 4), (24290, 4), (24291, 2), (24292, 0), (24293, 0), (24294, 2), (24295, 2), (24296, 2), (24297, 3), (24298, 3), (24299, 3), (24300, 4), (24301, 2), (24302, 0), (24303, 2), (24304, 1), (24305, 3), (24306, 2), (24307, 3), (24308, 3), (24311, 3), (24312, 2), (24313, 3), (24314, 9), (24315, 6), (24316, 5), (24317, -4), (24318, 1), (24319, 4), (24320, 6), (24321, 4), (24322, -1)]

set_option maxRecDepth 20000 in
theorem readingsAgree : TypeshiMonthly.increasing levels = true ∧
    TypeshiMonthly.replay 2 (0) (24323) levels = reported := by
  decide

end TypeshiReplay
