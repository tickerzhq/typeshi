/-! What "Second Try" (runs/g1b) promises: a program holds several attempts, and the one that gets the most examples right is run, the later one on a tie. A model of the rule, not of the JavaScript. -/

variable {α β : Type} [DecidableEq β]

/-- How many examples an attempt gets right. An attempt that stops with an error gives `none`. -/
def score (examples : List (α × β)) (f : α → Option β) : Nat :=
  (examples.filter fun e => f e.1 = some e.2).length

/-- The first attempt, unless one after it does at least as well. -/
def choose (examples : List (α × β)) : (α → Option β) → List (α → Option β) → (α → Option β)
  | f, [] => f
  | f, g :: rest => if score examples f ≤ score examples g then choose examples g rest else choose examples f rest

/-- No attempt gets more examples right than the chosen one. -/
theorem choose_best (examples : List (α × β)) (f : α → Option β) (rest : List (α → Option β)) :
    ∀ g ∈ f :: rest, score examples g ≤ score examples (choose examples f rest) := by
  induction rest generalizing f with
  | nil => intro g hg; simp at hg; subst hg; exact Nat.le_refl _
  | cons h rest ih =>
    intro g hg
    unfold choose
    split
    · next le =>
      rcases List.mem_cons.mp hg with rfl | hg
      · exact Nat.le_trans le (ih h h (List.mem_cons_self ..))
      · exact ih h g hg
    · next lt =>
      rcases List.mem_cons.mp hg with rfl | hg
      · exact ih g g (List.mem_cons_self ..)
      · rcases List.mem_cons.mp hg with rfl | hg
        · exact Nat.le_trans (Nat.le_of_lt (Nat.lt_of_not_le lt)) (ih f f (List.mem_cons_self ..))
        · exact ih f g (List.mem_cons_of_mem _ hg)

/-- It is no more than that: a second attempt can lose an answer the first had right, on an input no example shows. -/
theorem choice_can_lose : ∃ (first second : Nat → Option Nat) (examples : List (Nat × Nat)) (input : Nat),
    first input = some 1 ∧ choose examples first [second] input = none :=
  ⟨fun _ => some 1, fun n => if n = 0 then some 1 else none, [(0, 1)], 1, rfl, by decide⟩
