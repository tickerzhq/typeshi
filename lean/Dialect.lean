/-!
# A dialect read back is the program it was written from

A model of `src/dialect.rs`, in Lean 4 core with no imports.

A dialect is a finite table of entries: a word, the slang keyword the compiler reads for it, and the
place where that keyword counts (`program name { }`, `get!(..)`, `#[mints]`, ...). Writing a
program in the dialect (`rename`, `dialect::to_dialect`) replaces each slang keyword at a place
where it counts by the table's word for it. Reading it back (`canonical`,
`dialect::canonical_with`) replaces each table word at such a place by its slang keyword. Every
other token, and every token's span, passes through both unchanged.

Proved here, for the model: if no two entries give the same word at the same place (`Injective`),
and at every place where a keyword counts the program has no word of the table that the table did
not write (`ReadsBack`, implied by `Disjoint`: no word of the table is any token of the program),
then reading back what was written gives the program back, token for token and span for span
(`read_back`, `read_back_of_disjoint`). So whatever the compiler does after reading, it does the
same to both (`same_output`).

Not proved here: that the Rust implements this model. In particular, that `place_of` in
`src/dialect.rs` depends only on the kinds of the neighbouring tokens (identifier, `!`, a brace or
bracket group, `;`, `=`) and on the keyword `fn`, so that renaming one identifier to another, never
to or from `fn`, leaves every place where a keyword counts where it was; that is the reason the
model can fix `place` on each token. The search in `bench/native/neuralese.mjs` checks the side
conditions with `Table::check` and `Table::check_program` and then compiles every program both
ways; `tests/dialect.rs` checks the committed table against every shipped program.
-/
namespace TypeshiDialect

inductive Place where
  | block | bareBlock | alias | fn | macro | attr
  deriving DecidableEq, Repr

/-- A token as the dialect sees it: its text, its span, and the place where a keyword would count
at its position (`none` everywhere else: names, fields, paths, punctuation, literals). -/
structure Tok where
  text : String
  span : Nat
  place : Option Place
  deriving DecidableEq, Repr

/-- One row of a table: `word` is read as `slang` at `place`. -/
structure Entry where
  word : String
  slang : String
  place : Place
  deriving DecidableEq, Repr

abbrev Table := List Entry

/-- The slang keyword the first entry with this word at this place stands for. -/
def slangOf : Table → Place → String → Option String
  | [], _, _ => none
  | e :: es, p, w => if e.word = w ∧ e.place = p then some e.slang else slangOf es p w

/-- The word the first entry for this slang keyword at this place writes. -/
def wordOf : Table → Place → String → Option String
  | [], _, _ => none
  | e :: es, p, s => if e.slang = s ∧ e.place = p then some e.word else wordOf es p s

/-- Reading one token: a table word at a place where a keyword counts becomes its slang keyword. -/
def canonTok (t : Table) (k : Tok) : Tok :=
  match k.place with
  | none => k
  | some p =>
    match slangOf t p k.text with
    | some s => { k with text := s }
    | none => k

/-- Writing one token: a slang keyword at a place where it counts becomes the table's word. -/
def renameTok (t : Table) (k : Tok) : Tok :=
  match k.place with
  | none => k
  | some p =>
    match wordOf t p k.text with
    | some w => { k with text := w }
    | none => k

def canonical (t : Table) (prog : List Tok) : List Tok := prog.map (canonTok t)

def rename (t : Table) (prog : List Tok) : List Tok := prog.map (renameTok t)

/-- No two entries give the same word at the same place. -/
def Injective (t : Table) : Prop :=
  t.Pairwise (fun a b => ¬(a.word = b.word ∧ a.place = b.place))

/-- At every place where a keyword counts, a word the table has no word for is not one of the
table's words there. -/
def ReadsBack (t : Table) (prog : List Tok) : Prop :=
  ∀ k ∈ prog, ∀ p, k.place = some p → wordOf t p k.text = none → slangOf t p k.text = none

/-- No word of the table is the text of any token of the program. -/
def Disjoint (t : Table) (prog : List Tok) : Prop :=
  ∀ e ∈ t, ∀ k ∈ prog, e.word ≠ k.text

theorem wordOf_mem {t : Table} {p : Place} {s v : String} (h : wordOf t p s = some v) :
    ∃ e ∈ t, e.word = v ∧ e.place = p := by
  induction t with
  | nil => simp [wordOf] at h
  | cons e es ih =>
    by_cases c : e.slang = s ∧ e.place = p
    · simp only [wordOf, c, and_self, ite_true, Option.some.injEq] at h
      exact ⟨e, List.mem_cons_self .., h, c.2⟩
    · simp only [wordOf, c, ite_false] at h
      obtain ⟨x, hx, hw, hp⟩ := ih h
      exact ⟨x, List.mem_cons_of_mem _ hx, hw, hp⟩

/-- Injectivity is what makes the word written for a keyword read back as that keyword. -/
theorem slangOf_wordOf {t : Table} (inj : Injective t) {p : Place} {s v : String}
    (h : wordOf t p s = some v) : slangOf t p v = some s := by
  induction t with
  | nil => simp [wordOf] at h
  | cons e es ih =>
    have ⟨head, tail⟩ := List.pairwise_cons.mp inj
    by_cases c : e.slang = s ∧ e.place = p
    · simp only [wordOf, c, and_self, ite_true, Option.some.injEq] at h
      simp [slangOf, h, c.2, c.1]
    · simp only [wordOf, c, ite_false] at h
      by_cases d : e.word = v ∧ e.place = p
      · obtain ⟨x, hx, hw, hp⟩ := wordOf_mem h
        exact absurd ⟨d.1.trans hw.symm, d.2.trans hp.symm⟩ (head x hx)
      · simp only [slangOf, d, ite_false]
        exact ih tail h

theorem slangOf_none {t : Table} {p : Place} {w : String} (h : ∀ e ∈ t, e.word ≠ w) :
    slangOf t p w = none := by
  induction t with
  | nil => rfl
  | cons e es ih =>
    have ne : ¬(e.word = w ∧ e.place = p) := fun c => h e (List.mem_cons_self ..) c.1
    simp only [slangOf, ne, ite_false]
    exact ih (fun x hx => h x (List.mem_cons_of_mem _ hx))

theorem canonTok_renameTok {t : Table} (inj : Injective t) (k : Tok)
    (back : ∀ p, k.place = some p → wordOf t p k.text = none → slangOf t p k.text = none) :
    canonTok t (renameTok t k) = k := by
  obtain ⟨text, span, place⟩ := k
  cases place with
  | none => rfl
  | some p =>
    cases hw : wordOf t p text with
    | none => simp [renameTok, canonTok, hw, back p rfl hw]
    | some v => simp [renameTok, canonTok, hw, slangOf_wordOf inj hw]

/-- Writing a program in an injective dialect and reading it back gives the program back, token
for token and span for span, when the program has no word of the table where a keyword counts
that the table did not write. -/
theorem read_back (t : Table) (prog : List Tok) (inj : Injective t) (back : ReadsBack t prog) :
    canonical t (rename t prog) = prog := by
  induction prog with
  | nil => rfl
  | cons k ks ih =>
    simp only [canonical, rename, List.map_cons, List.map_map] at ih ⊢
    rw [canonTok_renameTok inj k (back k (List.mem_cons_self ..))]
    rw [ih (fun x hx => back x (List.mem_cons_of_mem _ hx))]

/-- The form the search checks: the table's words are disjoint from the program's identifiers. -/
theorem read_back_of_disjoint (t : Table) (prog : List Tok) (inj : Injective t)
    (disj : Disjoint t prog) : canonical t (rename t prog) = prog :=
  read_back t prog inj (fun k hk _ _ _ => slangOf_none (fun e he => disj e he k hk))

/-- The compiler reads (`canonical`, then the plain words, `pre`) and then compiles (`compile`):
a program written in the dialect gets exactly the output of the program it was written from. -/
theorem same_output {α : Type} (t : Table) (prog : List Tok) (inj : Injective t)
    (back : ReadsBack t prog) (pre : List Tok → List Tok) (compile : List Tok → α) :
    compile (pre (canonical t (rename t prog))) = compile (pre prog) := by
  rw [read_back t prog inj back]

end TypeshiDialect

#print axioms TypeshiDialect.read_back
#print axioms TypeshiDialect.read_back_of_disjoint
#print axioms TypeshiDialect.same_output
