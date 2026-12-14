import Std

theorem certify (answer guess : Nat) (inRange : answer ≤ 255)
    (pass : guess ≤ answer) (fail : guess = 255 ∨ ¬ guess + 1 ≤ answer) :
    ∀ x : Nat, x ≤ guess ↔ x ≤ answer := by
  intro x
  omega

-- A cut inside this window keeps the answer and halves the capacity budget.
theorem split (lo hi cut answer cap : Nat)
    (a : lo ≤ answer) (b : answer ≤ hi)
    (l : hi + 1 ≤ cut + cap) (r : cut ≤ lo + cap) :
    (cut ≤ answer → cut ≤ answer ∧ answer ≤ hi ∧ hi + 1 ≤ cut + cap) ∧
    (¬ cut ≤ answer → answer ≤ cut - 1 ∧ cut ≤ lo + cap) := by
  omega
#print axioms certify
#print axioms split
