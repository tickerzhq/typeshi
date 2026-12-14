-- typeshi seal v1: sha256 and ML-DSA-65 (FIPS 204) over every byte after these six lines.
-- sha256 75bb092d23f1b632d639353286633ef79b7b4a329019afb66cc15285525cdec0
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

def ruleHash : String := "fa58c024b1fe9b6d85f9784ebbed8c4574c203a4940306369de01a56e54038b3"
def codeHash : String := "03bfaceda17ed0a6e5d934d3f1862edc5de2f12998f62ba6a888f91f3a8424f5"
def sourceHash : String := "469f04645170cd8d44e8eab79ff7fcc2be234692f9cd4daaa6641fe02f8fa2df"
def levels : List (Int × Int) := [(24288, 157032000), (24289, 157238000), (24290, 157466000), (24291, 157530000), (24292, 157608000), (24293, 157695000), (24294, 157748000), (24295, 157757000), (24296, 157912000), (24297, 157945000), (24298, 158079000), (24299, 158316000), (24300, 158268000), (24301, 158310000), (24302, 158377000), (24303, 158485000), (24304, 158498000), (24305, 158478000), (24306, 158542000), (24307, 158472000), (24308, 158548000), (24309, 158408000), (24310, 158449000), (24311, 158432000), (24312, 158592000), (24313, 158436000), (24314, 158650000), (24315, 158798000), (24316, 158861000), (24317, 158892000), (24318, 158882000), (24319, 159068000), (24320, 159071000), (24321, 159215000), (24322, 159209000)]
def reported : List (Int × Int) := [(24289, 206000), (24290, 228000), (24291, 64000), (24292, 78000), (24293, 87000), (24294, 53000), (24295, 9000), (24296, 155000), (24297, 33000), (24298, 134000), (24299, 237000), (24300, -48000), (24301, 42000), (24302, 67000), (24303, 108000), (24304, 13000), (24305, -20000), (24306, 64000), (24307, -70000), (24308, 76000), (24309, -140000), (24310, 41000), (24311, -17000), (24312, 160000), (24313, -156000), (24314, 214000), (24315, 148000), (24316, 63000), (24317, 31000), (24318, -10000), (24319, 186000), (24320, 3000), (24321, 144000), (24322, -6000)]

set_option maxRecDepth 20000 in
theorem readingsAgree : TypeshiMonthly.increasing levels = true ∧
    TypeshiMonthly.replay 1 (0) (24323) levels = reported := by
  decide

end TypeshiReplay
