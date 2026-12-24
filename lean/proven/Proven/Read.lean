-- Copyright 2026 Anthropic PBC
-- SPDX-License-Identifier: Apache-2.0
-- Changed from x86-demo/X86Demo/ProofInfra/Proofs/Calls.lean of Rattle: its rule for `write`,
-- made into a rule for `read`.
module

public import X86Demo.ProofInfra.Proofs.Program

/-! The rule for `read`, which the program logic of `x86-demo` does not have. It follows that
logic's own rule for `write`. The model of the call is Rattle's; nothing here changes it. -/

@[expose] public section
namespace X86.User.Linux
open X86.User
variable {κ ω : Type} {f : Footprint} {W : World interface ω} {goal : TraceSpec interface} {i : Nat}
variable {Q : UserRegs → View interface State → Prop} {u : UserRegs} {v : View interface State}
  {pins : List Pin} {S : Scope} {fd start count : U64}

abbrev readRow : Signature :=
  ⟨.read, .wide, [Signature.fd .readable, .outReceived 2, .long], .always, [], .reads⟩

theorem unwatched_read {x : State} (f : x.Inherits i fd.toNat)
    (found : x.Has i fd.toNat) {args ask} :
    readRow.onTable i x [fd, start, count] args ask =
      readingSignals i fd.toNat x (x.recordRoom args) ask := by
  simp [Signature.onTable, FdUse.around, keepingPromises,
    Signature.fdPromises, Signature.transferPromises, Signature.fd, Param.fdRefusal,
    State.notFound, FdNeed.refusal, FdInfo.lacks, Param.goodFd, State.goodFd, Signature.success,
    FdUse.closesOne, argNat, f.1, f.2, beq_eq_false_iff_ne.1 found, Signature.onFiles,
    FdUse.placing, fileUses, FileUse.reads, FileUse.writes, FileUse.moving, FileUse.onBody,
    FileUse.atStart, Answered.number, Answered.word]

def roomFor (start : U64) (size : Nat) : Marshalled :=
  ⟨.output size, some (outAtLeast [⟨start, size, .write⟩] (min · size)), some size⟩

theorem send_read {x : State} (low : start.toNat ≤ taskSize)
    (f : x.Inherits i fd.toNat) (found : x.Has i fd.toNat)
    (unfreed : x.mm.freedUnder ⟨start, count.toNat, .write⟩ = []) :
    (readRow.invoke i x [fd, start, count] (fun _ => true)
      (marshalArg [fd, start, count])).bind (syscallReturn i u) =
          .ask (.pinLoose ⟨start, count.toNat, .write⟩) fun _ => .ask (.unpin (·.kind == .write)) fun _ =>
          ((readingSignals i fd.toNat x (x.recordRoom [lentWord fd, roomFor start count.toNat, lentWord count]) 
          (drainThenSend i readRow anyResult [lentWord fd, roomFor start count.toNat, lentWord count])).bind
        fun a => (forM (raiseOnSelf i none) (a.signal.filter (readRow.mayRaise [])).toList).bind
          fun _ => .ret a.result).bind (syscallReturn i u) := by
  have fresh : ([⟨start, count.toNat, .write⟩] : List Buffer).flatMap x.mm.freedUnder = [] := by
    simp [unfreed]
  have lent : pinOutputs [lentWord fd, roomFor start count.toNat, lentWord count] =
      .ask (.pinLoose ⟨start, count.toNat, .write⟩) fun _ => .ret () := by
    show forM (fun x => void (pinData x)) [⟨start, count.toNat, .write⟩] = _
    simp only [forM, void, pinData, demandUserStart, (leb_iff ..).2 low]
    rfl
  simp only [Signature.invoke, unwatched_read f found]
  show ((fillingFreed x.mm [⟨start, count.toNat, .write⟩] _ _).bind _).bind _ = _
  simp only [fillingFreed, fresh]
  show ((KernelProg.bind (pinOutputs [lentWord fd, roomFor start count.toNat, lentWord count]) _).bind _).bind _ = _
  rw [lent]
  exact rfl

/-- What a reply to `read` may be: one buffer, no longer than the room, and on success at least as
many bytes as the result says. -/
structure Got (size : Nat) (a : SyscallReply) : Prop where
  one : ∃ got, a.outputs = [got] ∧ got.length ≤ size ∧
    (isErrno a.result = true ∨ a.result.toNat ≤ got.length)
  most : isErrno a.result = true ∨ a.result.toNat ≤ size

theorem fits_got {size : Nat} : (a : SyscallReply) →
    (wellFormedReply anyResult [lentWord fd, roomFor start size, lentWord count] a = true ↔
      Got size a)
  | ⟨_, [], _⟩ => ⟨nofun, fun ⟨⟨_, e, _⟩, _⟩ => nomatch e⟩
  | ⟨_, _ :: _ :: _, _⟩ => by
    refine ⟨fun h => ?_, fun ⟨⟨_, e, _⟩, _⟩ => nomatch e⟩
    simp [wellFormedReply, lentWord, roomFor] at h
  | ⟨result, [got], raised⟩ => by
    simp only [wellFormedReply, lentWord, roomFor, anyResult, OutBuffer.fits, outAtLeast, totalSize,
      List.filterMap, List.zip, List.zipWith, List.all, List.length, List.map, List.sum_cons,
      List.sum_nil, Bool.and_true, Bool.true_and, Bool.and_eq_true, Bool.or_eq_true, leb_iff,
      Bool.not_false, Bool.true_or, Nat.add_zero, beq_self_eq_true]
    constructor
    · rintro ⟨⟨a, b⟩, c⟩
      exact ⟨⟨got, rfl, a, by rcases c with c | c <;> rcases b with b | b <;> simp_all <;> omega⟩, c⟩
    · rintro ⟨⟨_, ⟨⟩, a, b⟩, c⟩
      exact ⟨⟨a, by rcases c with c | c <;> rcases b with b | b <;> simp_all <;> omega⟩, c⟩

theorem setReading_undone {x : State} {new : List Reading} (unread : x.readings = [])
    (own : ∀ r ∈ new, r.thread = i) : setReading i [] (setReading i new x) = x := by
  have gone : new.filter (·.thread != i) = [] :=
    List.filter_eq_nil_iff.2 fun r held => by simp [own r held]
  have all : (setReading i new x).readings.filter (·.thread != i) = x.readings := by
    simp [setReading, gone, unread]
  unfold setReading at all ⊢
  rw [all]
  rfl

/-- What the thread needs of the kernel's state to read, beyond `Plain`. -/
structure State.MayRead (x : State) (i : Nat) (fd : Nat) : Prop where
  passes : (x.task i).seccomp.Passes .read
  found : x.Has i fd

theorem modify_wp {g : State → State} {k : State → M UserRegs} {x : State} (new : g v.kernel = x)
    (keeps : v.Keeps S.linux i { v with kernel := x } pins)
    (rest : KernelProgWp f S.linux W goal i Q (k v.kernel) pins { v with kernel := x }) :
    KernelProgWp f S.linux W goal i Q (.ask (.getModify g) k) pins v :=
  ⟨new ▸ keeps, new ▸ rest⟩

/-- `Exchange.wp` for a request that marks the state, and a reply that unmarks it. -/
theorem marked_wp {q : Request} {Fits : q.Reply → Prop} {g : State → State}
    {admit : q.Reply → State → Option State} {ready : State → Bool}
    {k : Option q.Reply → M UserRegs} {P : q.Reply → View interface State → Prop}
    (x : Exchange W goal i q Fits v P) (granted : v.Intact S.linux pins)
    (there : (v.Current S.linux i → { v with kernel := g v.kernel }.Current S.linux i) ∧
      ({ v with kernel := g v.kernel }.Current S.linux i → v.Current S.linux i))
    (space : S.linux.space (g v.kernel) = S.linux.space v.kernel)
    (waits : ready (g v.kernel) = false)
    (admits : ∀ a z, admit a (g v.kernel) = some z ↔ Fits a ∧ v.kernel = z)
    (rest : ∀ a, Fits a → P a (v.answered i q a) →
      KernelProgWp f S.linux W goal i Q (k (some a)) pins (v.answered i q a)) :
    KernelProgWp f S.linux W goal i Q
      (.ask (.send q g) fun _ => .ask (.receive q admit ready) k) pins v := by
  have held : View.Intact S.linux { v with kernel := g v.kernel } pins := by
    unfold View.Intact at granted ⊢
    exact space ▸ granted
  refine ⟨⟨x.asked, held, there.1⟩, waits, fun w after =>
    ⟨x.due w after, fun due => ?_, fun a _ _ fitting replies => ?_⟩⟩
  · have ⟨a, fitting, _, replies⟩ := x.offered w after due
    exact ⟨a, _, _, (admits a _).2 ⟨fitting, rfl⟩, replies⟩
  · obtain ⟨fits, rfl⟩ := (admits a _).1 fitting
    refine (x.answered a fits ⟨_, _, after, replies⟩).imp (⟨·, granted, there.2⟩) fun p => ?_
    have := rest a fits p
    simp only [KernelReq.pinnedAfter]
    exact this

def stored (v : View interface State) (start : U64) (got : List Byte) : View interface State :=
  { v with mem := v.kernel.space.store v.mem start.toNat got }

theorem reading_wp {lent : List Marshalled} {room : Option Nat} {k : SyscallReply → M UserRegs}
    {Fits P}
    (plain : v.kernel.Plain i) (granted : v.Intact S.linux pins)
    (x : Exchange W goal i (.syscall .read (lent.map (·.arg)) false) Fits v P)
    (tests : ∀ a, wellFormedReply anyResult lent a = true ↔ Fits a)
    (rest : ∀ a after F, Fits a → after.kernel = v.kernel → after.mem = v.mem → P a after →
      KernelProgWp f S.linux W goal i Q
        (((unmarshal lent unmodelled (some a)).interpret (onReply F)).bind k) pins after) :
    KernelProgWp f S.linux W goal i Q
      ((readingSignals i fd.toNat v.kernel room (drainThenSend i readRow anyResult lent)).bind k)
      pins v := by
  unfold readingSignals drainThenSend
  refine modify_wp rfl ⟨granted, id⟩ ?_
  simp only [KernelProg.bind, plain.singleThreaded, plain.stores.1, sendAndReceive,
    Bool.not_false, Bool.and_true, ↓reduceIte, Result.interruptible, Bool.not_true]
  refine modify_wp (if_pos (beq_iff_eq.2 plain.single)) ⟨granted, id⟩ ?_
  simp only [KernelProg.bind, plain.uncut]
  let new : Reading := ⟨i, fd.toNat, v.kernel.fds, room, []⟩
  have undone : setReading i [] (setReading i [new] v.kernel) = v.kernel :=
    setReading_undone plain.unread (by simp [new])
  refine marked_wp (g := setReading i [new]) x granted ⟨switchTo_kept rfl rfl rfl, switchTo_kept rfl rfl rfl⟩ rfl
    plain.calm (fun a z => ?_) fun a fitting => rest a _ _ fitting rfl rfl
  have kind : new.kind (setReading i [new] v.kernel) = none := (plain.inherited fd.toNat).1
  have mine : (setReading i [new] v.kernel).readings.find? (·.thread == i) = some new := by
    simp [setReading, new]
  have fine : new.fits (setReading i [new] v.kernel) a = true := by simp [Reading.fits, kind]
  show (admitIf (wellFormedReply anyResult lent) a _).bind (orRefusal _ a) = _ ↔ _
  rw [← tests a, admitIf]
  cases wellFormedReply anyResult lent a
  · simp
  · have pass : admitIf (fun a => ((List.find? (·.thread == i) (setReading i [new] v.kernel).readings).getD
        new).fits (setReading i [new] v.kernel) a || room.isNone ||
        (setReading i [new] v.kernel).dying || (setReading i [new] v.kernel).refuses a.result) a
        (setReading i [] (setReading i [new] v.kernel)) = some v.kernel := by
      rw [mine, undone, admitIf, Option.getD_some, fine]
      rfl
    simp only [↓reduceIte, Option.bind_some, orRefusal, true_and]
    rw [pass]
    simp

theorem read_wp {old : List Byte} (t : Transfer u.gpr 0#64 fd start count)
    (plain : v.kernel.Plain i) (may : v.kernel.MayRead i fd.toNat)
    (unfreed : v.kernel.mm.freedUnder ⟨start, count.toNat, .write⟩ = [])
    (buffer : PointsTo v.kernel.space f v.mem .write start.toNat old)
    (size : count.toNat = old.length)
    (x : Exchange W goal i (.syscall .read [.value fd, .output old.length, .value count] false)
      (Got old.length) v fun a after => ∀ got, a.outputs = [got] → got.length ≤ old.length →
        Resumed Q (returned u a.result) (stored after start got)) :
    KernelProgWp f S.linux W goal i Q (syscall .any S i u) [] v := by
  refine systemCall_wp t.rax may.passes rfl ?_
  obtain ⟨number, rfl, rfl, rfl, low⟩ := t
  rw [dispatch, callNumber, number]
  refine toWord_wp (perform_wp (use := .outReceived 2) (size ▸ refuses_held buffer :) ?_)
  erw [send_read low (plain.inherited _) may.found unfreed, size]
  have granted := (grants_one (S := S) buffer).pin (pins := []) rfl
  refine ⟨grants_one buffer, fun seen same => ?_⟩
  refine (show KernelProgWp _ _ _ _ _ _ _ [_] v from ?_)
  rw [KernelProg.bind_assoc]
  refine reading_wp (Fits := Got old.length) plain ?_ x fits_got ?_
  · exact granted
  · rintro ⟨result, _, raised⟩ after F ⟨⟨got, rfl, short, _⟩, _⟩ same memory post
    obtain ⟨_, _, trace⟩ := after
    cases same
    cases memory
    have quiet : (raised.filter (readRow.mayRaise [])) = none := by cases raised <;> rfl
    have cut : got.take old.length = got := List.take_of_length_le short
    have small := buffer.take got.length
    have size' : (old.take got.length).length = got.length := List.length_take_of_le short
    have grants := grants_one (S := S) small
    have writes := small.writes
    rw [size'] at grants writes
    show KernelProgWp _ _ _ _ _ _ (.ask (.store (u.gpr.get .rsi) (got.take old.length)) fun _ =>
      ((forM (raiseOnSelf i none) (Option.filter (readRow.mayRaise []) raised).toList).bind
        fun _ => .ret result).bind (syscallReturn i u)) _ _
    rw [cut, quiet]
    refine ⟨grants, ?_, ?_⟩
    · rw [View.loc, Buffer.loc_eq]
      exact writes
    rw [View.loc, Buffer.loc_eq]
    exact finish_wp (v := stored ⟨_, _, _⟩ _ _) plain granted (post got rfl short)

theorem Program.Steps.read {σ : Type} {h : UserConfig} {p : Program σ} {y : σ}
    {subset : InstrSet} {a : IntRegs} {next : U64} {code old : List Byte}
    (fetches : Fetches subset h f a v code (.far .syscall) next)
    (t : Transfer a.gpr 0#64 fd start count) (may : v.kernel.MayRead i fd.toNat)
    (unfreed : v.kernel.mm.freedUnder ⟨start, count.toNat, .write⟩ = [])
    (buffer : PointsTo v.kernel.space f v.mem .write start.toNat old)
    (size : count.toNat = old.length)
    (exchange : Exchange W goal i (.syscall .read [.value fd, .output old.length, .value count] false)
      (Got old.length) v fun reply after => ∀ got, reply.outputs = [got] → got.length ≤ old.length →
        ∀ b, Returns a next reply.result b → p.After y b (stored after start got)) :
    p.Steps subset h f W goal i y a v :=
  .call fetches fun _ _ _ plain idle entry => read_wp (t.call entry) idle may unfreed buffer size
    { exchange with
      answered := fun reply sent allowed => (exchange.answered reply sent allowed).imp_right
        fun after got one short => back (v := stored _ start got) plain idle entry (after got one short) }

end X86.User.Linux
