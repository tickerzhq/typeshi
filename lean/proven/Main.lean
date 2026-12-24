-- SPDX-License-Identifier: Apache-2.0
import Proven.Rule

/-! The command. It reads a rule as one sentence, and writes the program for it, a certificate, or the
answer that Lean gets from the meaning alone. Nothing here is proved. The program is not trusted: the
certificate spells out the rule and the bytes, and Lean's kernel checks those. That the rule is what the
sentence says is trusted, so read the rule in the certificate. -/

open X86 X86.Count

def toBytes (b : ByteArray) : Text := b.toList.map fun x => BitVec.ofNat 8 x.toNat
def text (s : String) : Text := toBytes s.toUTF8
def ofBytes (b : Text) : ByteArray := ⟨(b.map fun x => UInt8.ofNat x.toNat).toArray⟩

/-- Words, with `"` around a word that holds spaces. The second half says whether it was quoted. -/
partial def words (cs : List Char) : Except String (List String) :=
  match cs with
  | [] => .ok []
  | c :: rest =>
    if c.isWhitespace then words rest
    else if c = '"' then do
      let word := rest.takeWhile (· ≠ '"')
      match rest.dropWhile (· ≠ '"') with
      | [] => .error "a quote is not closed"
      | _ :: rest => return String.ofList word :: (← words rest)
    else do
      let word := cs.takeWhile (!·.isWhitespace)
      return String.ofList word :: (← words (cs.dropWhile (!·.isWhitespace)))

def natural (s : String) : Except String Nat :=
  match s.toNat? with
  | some n => .ok n
  | none => .error s!"`{s}` is not a whole number"

/-- `6.05` is 605 with two places. -/
def decimal (s : String) : Except String (Nat × Nat) :=
  match s.splitOn "." with
  | [whole] => return (← natural whole, 0)
  | [whole, part] => return (← natural (whole ++ part), part.length)
  | _ => .error s!"`{s}` is not a number"

def test : List String → Except String (Cond × List String)
  | name :: "begins" :: word :: rest => .ok (.test (text name.toLower) (.begins (text word)), rest)
  | name :: "at" :: "least" :: number :: rest => do
    let (n, places) ← decimal number
    return (.test (text name.toLower) (.atLeast n places), rest)
  | ws => .error s!"expected a column, then `begins` and a text or `at least` and a number, at `{" ".intercalate ws}`"

/-- `and` binds tighter than `or`. -/
partial def ands (ws : List String) : Except String (Cond × List String) := do
  match ← test ws with
  | (a, "and" :: rest) => let (b, rest) ← ands rest; return (.and a b, rest)
  | other => return other

partial def ors (ws : List String) : Except String (Cond × List String) := do
  match ← ands ws with
  | (a, "or" :: rest) => let (b, rest) ← ors rest; return (.or a b, rest)
  | other => return other

def rule (s : String) : Except String Rule := do
  let (ask, ws) ← match ← words s.toList with
    | "count" :: "rows" :: "where" :: rest => pure (Ask.count, rest)
    | "at" :: "least" :: n :: "rows" :: "where" :: rest => pure (Ask.atLeast (← natural n), rest)
    | _ => .error "a rule starts with `count rows where` or `at least 3 rows where`"
  match ← ors ws with
  | (rows, []) => return ⟨rows, ask, none⟩
  | (rows, ["refuse", n, "rows"]) => return ⟨rows, ask, some (← natural n)⟩
  | (_, rest) => .error s!"did not expect `{" ".intercalate rest}`"

def program (r : Rule) : Except String Text :=
  match r.compile with
  | some file => .ok file
  | none => .error "the compiler refuses this rule: a column is written in lower case with no space at its ends, and the numbers must be small enough"

def hex (b : Text) : String :=
  let digit (n : Nat) : Char := "0123456789abcdef".toList.getD n '0'
  String.ofList (b.flatMap fun x => [digit (x.toNat / 16), digit (x.toNat % 16)])

/-- Rows of 48 bytes, each one hexadecimal number. -/
partial def hexRows (s : List Char) : List String :=
  if s.isEmpty then [] else s!"  0x{String.ofList (s.take 96)}" :: hexRows (s.drop 96)

def leanBytes (b : Text) : String := s!"[{", ".intercalate (b.map fun x => toString x.toNat)}]"

def leanCond : Cond → String
  | .test column (.begins word) => s!".test (ofNats {leanBytes column}) (.begins (ofNats {leanBytes word}))"
  | .test column (.atLeast n places) => s!".test (ofNats {leanBytes column}) (.atLeast {n} {places})"
  | .and a b => s!".and ({leanCond a}) ({leanCond b})"
  | .or a b => s!".or ({leanCond a}) ({leanCond b})"

def leanRule (r : Rule) : String :=
  let ask := match r.ask with | .count => ".count" | .atLeast n => s!".atLeast {n}"
  let many := match r.tooMany with | none => "none" | some n => s!"some {n}"
  s!"⟨{leanCond r.rows}, {ask}, {many}⟩"

/-- A certificate holds the rule, the whole program and the theorem about them. -/
def certificate (sentence : String) (r : Rule) (file : Text) : String :=
  "import Proven.Certificate\n\n" ++
  "/-! Written by `proven build`. The rule: " ++ sentence ++ " -/\n\n" ++
  "open X86 X86.Count\n\n" ++
  s!"def rule : Rule :=\n  {leanRule r}\n\n" ++
  s!"/-- The program, all {file.length} bytes of it. -/\n" ++
  s!"def program : List Byte := bytes {(file.length - 1) % 48 + 1} [\n{",\n".intercalate (hexRows (hex file).toList)}]\n\n" ++
  "set_option maxRecDepth 100000 in\n" ++
  "theorem made : rule.compile = some program := compiled (by decide +kernel)\n\n" ++
  "/-- For every input smaller than 2^61 bytes, the program prints the rule's answer. If a read fails,
it prints nothing and exits with 1. -/\n" ++
  "theorem program_answers (input : List Byte) (small : input.length < 2 ^ 61) :\n" ++
  "    AnswersWhenRun program input s!\"{rule.answer input}\\n\" :=\n" ++
  "  rule_correct rule program input made small\n\n" ++
  "#print axioms program_answers\n"

def usage : String := "proven build SENTENCE PROGRAM CERTIFICATE.lean  write the program and its certificate
proven answer SENTENCE < FILE                   count with the meaning alone, without the program
proven batch < CASES                            many answers: a sentence, a tab, a file as hexadecimal"

def unhexByte (a b : Char) : UInt8 :=
  let d (c : Char) : Nat := if c.isDigit then c.toNat - 48 else c.toNat - 87
  UInt8.ofNat (d a * 16 + d b)

partial def unhexFile : List Char → List UInt8
  | a :: b :: rest => unhexByte a b :: unhexFile rest
  | _ => []

partial def readAll (h : IO.FS.Stream) (so_far : ByteArray) : IO ByteArray := do
  let more ← h.read 65536
  if more.isEmpty then return so_far else readAll h (so_far ++ more)

def main (args : List String) : IO UInt32 := do
  let get {α} (e : Except String α) : IO α := IO.ofExcept (e.mapError fun m => m)
  try
    match args with
    | ["build", s, out, lean] =>
      let r ← get (rule s)
      let file ← get (program r)
      IO.FS.writeBinFile out (ofBytes file)
      IO.setAccessRights out ⟨⟨true, true, true⟩, ⟨true, false, true⟩, ⟨true, false, true⟩⟩
      IO.FS.writeFile lean (certificate s r file)
      return 0
    | ["answer", s] =>
      let r ← get (rule s)
      IO.println s!"{r.answer (toBytes (← readAll (← IO.getStdin) .empty))}"
      return 0
    | ["batch"] =>
      for line in (← (← IO.getStdin).lines) do
        match line.splitOn "\t" with
        | [s, file] =>
          let r ← get (rule s)
          IO.println s!"{r.answer (toBytes ⟨(unhexFile file.toList).toArray⟩)}"
        | _ => throw (.userError "a case is a sentence, a tab and hexadecimal")
      return 0
    | _ => IO.eprintln usage; return 2
  catch e => IO.eprintln s!"proven: {e}"; return 1
