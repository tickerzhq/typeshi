import Std

-- A result can be accepted only when the proposed strict win agrees
-- with exact integer losses and the selected method beats the fixed control.
def accept (base selected fixed : Nat) (proposal : Bool) : Bool :=
  proposal && decide (selected < base) && decide (selected < fixed)

theorem sound (b s f : Nat) (p : Bool) (h : accept b s f p = true) :
    s < b ∧ s < f := by
  simp [accept] at h
  exact ⟨h.1.2, h.2⟩

theorem tieBlocks (b s : Nat) (p : Bool) : accept b s s p = false := by
  simp [accept]

-- A shared nondecreasing rendering preserves strict order when pixels differ.
theorem pixelOrder (render : Nat → Nat)
    (mono : ∀ x y, x ≤ y → render x ≤ render y)
    (a b : Nat) (visible : render a < render b) : a < b := by
  by_cases h : b ≤ a
  · exact False.elim ((Nat.not_le_of_lt visible) (mono b a h))
  · omega

-- No deterministic decoder can distinguish reversed strict order at a collision.
theorem collision (r : Nat → Nat) (a b : Nat) (lt : a < b) (eq : r a = r b)
    (decode : Nat → Nat → Bool) :
    ¬ (decode (r a) (r b) = decide (a < b) ∧ decode (r b) (r a) = decide (b < a)) := by
  intro h
  have ne : ¬ b < a := by omega
  simp [eq, lt, ne] at h
