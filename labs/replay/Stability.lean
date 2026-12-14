import Std
-- Twice the target avoids rounding the midpoint. Forecasts and outcomes may be negative.
def closer (y s b : Int) : Prop :=
  (s < b ∧ 2*y < s+b) ∨ (b < s ∧ s+b < 2*y)
theorem exactBoundary (y s b : Int) :
    closer y s b ↔ (if y ≥ s then y-s else s-y) < (if y ≥ b then y-b else b-y) := by
  unfold closer
  split <;> split <;> omega

theorem interval (lo hi s b : Int) (ordered : lo ≤ hi) :
    (closer lo s b ∧ closer hi s b) ↔ (∀ y : Int, lo ≤ y → y ≤ hi → closer y s b) := by
  constructor
  · intro h y h1 h2
    unfold closer at *
    omega
  · intro h
    exact ⟨h lo (by omega) ordered, h hi ordered (by omega)⟩

theorem stableWin (lo hi s b f y : Int)
    (left : closer lo s b ∧ closer lo s f)
    (right : closer hi s b ∧ closer hi s f)
    (l : lo ≤ y) (r : y ≤ hi) :
    closer y s b ∧ closer y s f := by
  exact ⟨(interval lo hi s b (by omega)).mp ⟨left.1,right.1⟩ y l r,
         (interval lo hi s f (by omega)).mp ⟨left.2,right.2⟩ y l r⟩
