# The frontier, and the plan to beat it

Read 2026-12-24. Every claim about another project is from its own docs, repo, release notes or a dated post,
with the URL and the day it was read, in the two source sections at the end ("Sources: proofs and agent
languages", "Sources: general languages"). "Not checked live" marks anything that could not be read that day.
Wikipedia was not used. GitHub star counts mostly could not be read through this session's proxy and are marked so.
What tock itself does is measured in this repo on 2026-12-24 by the commands named, and labeled **measured**.

## What tock has that we did not find in any of them

**One loop from intent to receipt, and additions gated by proof.** An agent writes a program (`rules/hours70.shi`)
and, apart from it, what the program is meant to do (`rules/hours70.intent`). `tock intent` states each claim as a
Lean theorem about what the compiler read, tries a short fixed list of proofs, and searches for a counterexample when
none checks. The receipt binds the sha256 of the program, the intent and the Lean file to each verdict. `tock evolve`
gates an addition on Lean, a differential test and a benchmark against a plain baseline, and keeps rejected proposals
with their reason. Measured: all five $HOURS70 claims proved; three wrong claims refuted with cases Lean checked.
Details in [intent.md](intent.md).

This is narrow today. It covers one family of programs, daily `count rows where ...` rules. Proposals are written by
agents, not by the compiler. "Did not find" means in the sources below, not that no such project exists.

Who is closest, from the sources below:

- **Zerolang** (v0.17.0, 2026-12-23) is the closest. An artifact is hex bytes plus an intent file, every accepted
  revision has an HMAC receipt, and its experimental prover emits its own proof receipts from SMT. It covers far more
  programs than tock does. The differences are the judge (an SMT solver against Lean's kernel, with a proof file
  anyone can recheck) and the language: Zerolang's catalog grows by release, and we found no proposal loop in it.
- **Rattle** (anthropics/rattle, research preview, 2026-12-17) proves contracts down to x86-64 bytes in AnTT. It is the
  strongest proof story of the set, but x86-64 Linux only, unmaintained by design, no receipts, no web or chain target,
  and no growth loop found.
- **Lean 4** (latest v4.37.1; tock pins v4.36.0) is the kernel tock uses. Provers built on it (AlphaProof, DeepSeek-Prover-V2, Goedel-Prover-V2,
  Seed-Prover 1.5, Aristotle) prove theorems people state; we found none that reads a program's meaning from its compiler
  and ships a receipt.
- **Verus, Dafny, F\*** prove programs against specs (Verus with an LLM-agent page in its guide; Dafny with no release
  since 2025-08-25). We found no Solana target, receipt or proof-gated proposal loop in the sources read.
- **Self-improving work** (LEGO-Prover's growing lemma library, Meta's ProofEvolve, AlphaEvolve) is the nearest idea.
  LEGO-Prover and ProofEvolve grow proof libraries, not a language; AlphaEvolve grades by evaluator scores, not proofs.
- **Blood** (v0.0.22, 2026-12-24) has refinement types, property tests, a bounded model checker (`pkg/verify`), JSON
  diagnostics and an MCP package. It has no kernel-checked proofs and no chain target. `tock rule --emit blood`
  writes a counter in Blood, tested against Blood 0.0.22 (#125).

## Compared, by what matters here

| | proofs | Solana / Anchor | WASM and the web | native | agent loop | grows itself |
|---|---|---|---|---|---|---|
| **tock** | Lean kernel: intent theorems, row replays, window model (measured) | Anchor 1.2 programs, checked in CI | the compiler runs in the browser as wasm; site routes are .shi | via Rust; Blood counters for rules (#125) | coded errors (`SHI001`..), `--json`, receipts | `tock evolve`, proof + benchmark gated (measured) |
| Zerolang | experimental SMT with proof receipts; static checks | none | wasm32/64 targets | ELF64 x86-64, AArch64 | JSON reports, LSP, MCP, HMAC receipts | catalog grows by hand |
| Rattle | AnTT down to x86 bytes | none | none | x86-64 Linux | two Agent Skills | no |
| Lean 4 | its own kernel | none | wasm32 builds fixed in 4.37 | C | provers, MCP via Aristotle | mathlib grows by review |
| Dafny | Boogie + Z3 | none | JS | C#, Java, Go, Python | CLI | no |
| Verus | Z3 over Rust | none | as Rust | as Rust | LLM-agent guide page | no |
| F\* | SMT + tactics; Low\* to C proved | none | HACL\* to wasm | C, OCaml, Rust | CLI | no |
| Blood | refinement types, property tests, bounded model checks | none | wasm32; WASI links no file syscalls | native | `--json check`, LSP, MCP package | no |
| Rust 1.101 | none built in (Kani, Verus outside) | Anchor 1.2.2 | wasm32 targets | yes | `--error-format=json` (not checked live) | no |
| TypeScript 7.1 | none | none | the web's language | no | fast checker (8x to 12x from the Go port) | no |
| Mojo 1.3 | none | none | not checked live | yes, GPU | not checked live | no |
| Koka, Unison, Roc, Gleam | none (Koka: effect types) | none | Gleam JS; Koka wasm future | yes | Unison MCP | no |

A cell that says "none" or "no" means none was found in the sources below.

Speed: Blood publishes 2.37x faster than ripgrep; Mojo publishes 1.07x to 1.84x over Unsloth's CUDA kernels. tock's
own counter, measured today on 1,000,000 generated hourly rows: about 355 ms against 172 ms for hand-written Rust, so
2x slower than Rust. It was 6.5x slower before this change. We have not measured tock against Blood.

## The ranked plan, per use case

Each line names the leader to beat and the test that says we beat it. Nothing here is claimed until its test runs.

1. **Agents.** Leader to beat: Zerolang. Test: one benchmark of 50 programs, each with a stated
   intent, written by the same model three ways (tock with `tock intent`, Zerolang with its verifier, raw Rust
   with tests). Score intent violations that ship, measured by held-out counterexamples. We beat it when tock ships
   fewer violations with every receipt rechecking under `lean`. First step shipped: `tock intent`, `tock evolve`.
2. **Rust interop.** Leader: Verus. Test: the vericoding benchmark's Verus tasks (44% with off-the-shelf models)
   restated as tock intents over generated Rust; we beat it when tock's pass rate is higher on the same model
   and the same tasks. Next step: intent claims over `tock expand` output, not only counting rules.
3. **Math.** Leader: Lean 4 with mathlib. We do not try to beat Lean; we stand on it. Test: a rule cites a mathlib
   theorem by name and `tock intent` uses it in a proof, checked by `lake env lean` on CI.
4. **Web.** Leader: TypeScript 7 with React and Next.js. Test: one `.shi` rule file generates the API route, the
   TypeScript client and the on-chain program, and a Playwright test plus a Lean receipt pass together on the site;
   compared on lines written and bugs found by the same e2e suite against a hand-written TypeScript version.
5. **Neural nets.** Leader: PyTorch 2.16 (and JAX, Mojo for kernels). We will not beat them at training. Test: the
   signal lab's eight-bit translations, already exported as tock and checked across all 256 inputs in Lean, become
   intents with receipts; we lead when a trained network's exported table carries a receipt no framework issues.
6. **Native speed.** Leader: hand-written Rust, and Blood. Test: proposal 0001's benchmark gate, rerun by
   `tock evolve proposals --locked` in CI. It passes now, at about 2x. We beat Rust
   only if tock's generated Blood beats it, measured on the same rows.

## The name

**Superseded on 2026-12-25: the language is now called tock.** The study below is kept as it was written.

Checked live on crates.io, npm, PyPI and GitHub on 2026-12-24 (raw evidence: section "Sources: names" below):
shi, meant, avow, vow, writ, tenet, oath, troth, sooth, kept, and typeshi itself.

- **meant**: taken on npm as `meant-lang`, described as a "checkable language for coding agents", with `.meant` files.
- **vow, oath, tenet**: each already a verified language or rule checker for agents (vow-lang/vow and kranzky/vow on
  Z3; oath-lang.org "Verified code"; tenet-lang on npm, Z3 rules for agents, published 2026-12-24).
- **avow**: avowprotocol.dev already sells "receipts for AI agents".
- **troth** (a pledge of truth): no language uses it and PyPI is free, but the crate is taken and troth.dev runs
  "verification gates" for coding agents. **sooth**: a crate of that name already "proves which tests are flaky".
- **typeshi**: free on crates.io, and we found no language, verifier or agent-proof tool of that name. It is taken on
  npm (TypeScript utility modules) and on PyPI (a TypedDict tool).

The three proposed, in order: **typeshi**, **troth**, **sooth**. GitHub account names could only be partly checked.

**Decided on 2026-12-25: tock.** The founder picked it after this survey, so the pick below no longer holds. A clock
repeats one identical sound and people hear two, tick and tock: the difference is made in the listener, not in the
signal ([Brochard et al. 2003](https://pubmed.ncbi.nlm.nih.gov/12807411/)). That is what this language is after. Known costs: Tock is also an operating system written
in Rust (tock/tock) and a chat toolkit, and the plain name is taken on npm, PyPI and crates.io. Files keep the `.shi`
ending, and sealed records, proof namespaces and on-chain addresses keep the old name.

**Pick on 2026-12-24: keep typeshi.** Every alternative checked collides on at least one registry, and most collide with a project
making the same promise. The costs are real: the slang reading, "shi" as a homophone for unpleasant words in Chinese
and Japanese, and no unscoped npm or PyPI name. This is a recommendation for the founder. No rename PR is opened.

## Sources: proofs and agent languages


Method: every claim below was read on the live web on 2026-12-24 unless marked "(not checked live)". GitHub stars and `pushed_at` could not be read: `gh api` and unauthenticated `api.github.com` were both refused by this session's proxy (HTTP 403), so every star count is **not checked live**. Commit counts and release dates come from the GitHub pages themselves.

### 1. Zerolang (Vercel Labs)

- **What it is.** "The toolchain for agent-written machine code." You write programs directly as x86-64, AArch64 or WebAssembly hex bytes. There is no compiler or assembler, and a verifier checks every edit. Vercel Labs calls it a research project. (https://zerolang.ai, read 2026-12-24)
- **Latest version.** v0.17.0, published 2026-12-23T15:10:35Z. It adds WebAssembly Threads/Atomics targets, `zero symbols`, SSE2 double decoding and `zero mcp`. (https://github.com/vercel-labs/zerolang/releases/latest, read 2026-12-24). The docs say `zero 0.17.0` (lastUpdated 2026-12-24) (https://zerolang.ai/docs, read 2026-12-24).
- **It changed direction.** v0.2.0 to v0.3.3 had a `.0` source language, a ProgramGraph, stdlib modules and an experimental LLVM backend. The v1 artifact contract in v0.10.0 redefined a program as "hex bytes plus an intent file, with no compiler, assembler or linker". (https://github.com/vercel-labs/zerolang/releases, read 2026-12-24)
- **What it checks.** Two independent in-process decoders must agree on every byte. It also checks ISA-profile allowlists and builds a reducible CFG with loop, memory and call proofs. Whole ELF64 images are checked for W^X, NX stack, CET and BTI/PAC. Syscall allowlists are capped at 128 names, and direct calls are checked against pinned contracts. In CI, Zydis, wasm-tools, Wasmtime and V8 cross-check the decoders. (https://github.com/vercel-labs/zerolang, read 2026-12-24)
- **Proofs (experimental).** `--experimental=prove` runs SMT-LIB2 proofs of functional correctness, constant time and secret erasure. Targets are x86-64 (scalar through AVX-512), AArch64 (including NEON), wasm32/wasm64 and unshared wasm threads. Z3 and Bitwuzla are named in the release notes. (https://github.com/vercel-labs/zerolang, read 2026-12-24; https://github.com/vercel-labs/zerolang/releases/latest, read 2026-12-24)
- **Receipts.**
  - Each accepted revision stores `revisions/<sha256>/receipt.json`, described as an "evaluator-authenticated HMAC receipt". `zero receipt` checks it against the project's artifacts. (https://zerolang.ai/docs, read 2026-12-24; https://github.com/vercel-labs/zerolang/releases, read 2026-12-24)
  - Proofs emit frozen `zerolang-proof-receipt-v2` reports. (https://github.com/vercel-labs/zerolang, read 2026-12-24)
- **Compile targets.** Native static PIE ELF64 for linux-x86_64 and linux-aarch64. WebAssembly targets are wasm32-core, wasm32-wasi, wasm32-browser, wasm64-* and four threads targets. No Solana or smart-contract target is listed. (https://github.com/vercel-labs/zerolang, read 2026-12-24)
- **Agent loop.**
  - 32 stable CLI commands with JSON reports and named failure codes such as `decoder-disagreement` and `opcode-not-allowed`.
  - Also an LSP server, `zero skills`, and `zero mcp`, which serves verify, prove, test and lint over stdio.
  - (https://github.com/vercel-labs/zerolang, read 2026-12-24; https://github.com/vercel-labs/zerolang/releases/latest, read 2026-12-24)
- **Self-improvement.**
  - The routine catalog grows: 108 bundles in 12 domains, 104 verified statically without exception and 4 pinned exceptions. v0.17.0 added 6 bundles with Z3 functional proofs. (https://github.com/vercel-labs/zerolang/releases/latest, read 2026-12-24)
  - I found nothing saying agents propose catalog entries automatically (not checked live).
- **Speed.** No published runtime benchmark numbers were found. The repo has 1,475 commits and was created 2026-05-15. (https://github.com/vercel-labs/zerolang, read 2026-12-24). Stars: not checked live.

### 2. "Rattle"

- **Most likely the one meant: anthropics/rattle.**
  - A "Rust-like, dependently-typed language" for "end-to-end verification of general-purpose programs, all the way down to their executable's bytes running on the target processor".
  - Created 2026-12-17 with 1 commit, Apache-2.0. It is labeled "Research preview. Not maintained and not accepting contributions" and "not security audited".
  - (https://github.com/anthropics/rattle, read 2026-12-24)
- **Proofs.**
  - Contracts are written in AnTT, Anthropic's own dependent type theory and proof assistant (inspired by Cubical Agda and cooltt). They become proof obligations over the compiler's MIR, and each verified backend proves that it preserves semantics. (https://github.com/anthropics/rattle, read 2026-12-24; https://github.com/anthropics/rattle/blob/main/antt/README.md, read 2026-12-24)
  - What is trusted: the frontend from source to MIR, and AnTT itself, which is unverified. The x86 and Linux model is tested against real hardware, not proved. The `rattle` binary statically links AnTT and musl. (https://github.com/anthropics/rattle, read 2026-12-24)
- **Targets.** x86-64 Linux only, no glibc. More targets are listed as an open question. There is no WASM and no smart-contract target. (https://github.com/anthropics/rattle, read 2026-12-24; https://github.com/anthropics/rattle/blob/main/rattle/README.md, read 2026-12-24)
- **Speed (goals, not measurements).**
  - Aims for 10x faster debug builds than Rust and under 100 ms from edit to binary in incremental mode. Its "fully verified, self-hosted O3 backend" is claimed "competitive with LLVM O3". (https://github.com/anthropics/rattle, read 2026-12-24)
  - Building the compiler itself takes 4 to 6 hours on 12 cores with 32 GiB of memory. (https://github.com/anthropics/rattle/blob/main/rattle/README.md, read 2026-12-24)
  - One third-party report: on a user's 7,000-line game, the proved build ran 0.5 to 4.4% slower than the unproved one. (https://latent.tokyo/en/articles/2026-12-20-anthropic-rattle-verified-language, read 2026-12-24)
- **Agent loop.** Ships two Agent Skills (`rattle`, `antt`). The README says the design scales "with increasing model intelligence, where smarter models can assist with mechanizing the proofs". No MCP server was found. (https://github.com/anthropics/rattle, read 2026-12-24)
- **Demos.** A verified compiler for a small expression language, and a verified ray tracer. The x86 model, written in Lean and AnTT, boots Linux and runs GCC, Python, Java and Doom. (https://github.com/anthropics/rattle, read 2026-12-24)
- **Press dates.** Posted to GitHub on 17 December (https://thenextweb.com/news/anthropic-rattle-programming-language-formal-verification, read 2026-12-24). Also covered by https://the-decoder.com/anthropic-built-rattle-a-rust-inspired-language-that-formally-verifies-code-down-to-machine-level (dated 2026-12-19, read 2026-12-24).
- **Other "Rattle" results.** All are community projects around the Anthropic release, not separate languages:
  - rattle.org, a proposed open source foundation (https://rattle.org/, read 2026-12-24).
  - openrattle.org / openrattleorg/rattle, a community fork that says it targets many platforms; that claim was not verified (https://openrattle.org/, read 2026-12-24).
  - rattleagents.dev, a guide to Claude Code setup (https://rattleagents.dev/, read 2026-12-24).
  - wantedvikas/rattle-agent, a Codespaces wrapper (https://github.com/wantedvikas/rattle-agent, read 2026-12-24).
  - Any older unrelated project named "Rattle": not checked live.
  - Stars: not checked live.

### 3. Lean 4

- **Latest stable.** v4.37.1 (2026-12-17). v4.37.0 came out 2026-12-14, and v4.38.0-rc2 (2026-12-19) is a pre-release. (https://lean-lang.org/doc/reference/latest/releases/, read 2026-12-24; https://github.com/leanprover/lean4/releases, read 2026-12-24)
- **Proofs.** Dependent type theory with a small kernel. On grind and automation, the 4.37 notes report cheaper kernel checking of `grind ring` proofs, `lia` up to 2.8x faster in elaboration and up to 200x faster in the kernel on goals with many case splits, and `vcgen` dropping from 3.2 s to 28 ms on a chain of 16 `if`s. (https://lean-lang.org/doc/reference/latest/releases/v4.37.0/, read 2026-12-24)
- **Compile targets.**
  - "Compiles to native code." (https://lean-lang.org/, read 2026-12-24)
  - The 4.37 notes include fixes for wasm32/Emscripten and wasm32-wasip1 builds, so a WASM path exists. (https://lean-lang.org/doc/reference/latest/releases/v4.37.0/, read 2026-12-24)
  - The C-emission pipeline was not read in a primary doc today (not checked live).
- **Lake.** 4.37 adds artifact cache services (`cache_service`, `downloadCacheService`, `lake cache get --service`). (https://lean-lang.org/doc/reference/latest/releases/v4.37.0/, read 2026-12-24)
- **Mathlib size.** 143,138 definitions, 299,028 theorems and 772 contributors, updated 2026-12-13. (https://leanprover-community.github.io/mathlib_stats.html, read 2026-12-24)
- **Agent and LLM provers on Lean.**
  - AlphaProof, published in Nature 2025-11-12: reinforcement learning in Lean, solved 3 of 5 IMO 2024 problems. (https://www.nature.com/articles/s41586-025-09833-y, read 2026-12-24)
  - DeepSeek-Prover-V2-671B (2025-04-30): 88.9% on miniF2F-test, 49 of 658 PutnamBench. (https://arxiv.org/abs/2504.21801, read 2026-12-24)
  - Goedel-Prover-V2-32B: 88.1% pass@32 on miniF2F and 90.4% with self-correction. Kimina-Prover-70B is listed at 84.0% pass@32. (https://proceedings.iclr.cc/paper_files/paper/2026/file/13e8be77982beb73d7ed0bbf122f9f3c-Paper-Conference.pdf, read 2026-12-24)
  - Seed-Prover 1.0 (2025-07-31): solved 4 of 6 IMO 2025 problems during the contest. Seed-Prover 1.5 solves 88% of PutnamBench and 11 of 12 Putnam 2025 problems. (https://github.com/ByteDance-Seed/Seed-Prover, read 2026-12-24)
  - Harmonic Aristotle: gold-medal-equivalent at IMO 2025 with Lean proofs. It now verifies C, C++, Rust and Verilog code through Lean, and has a hosted MCP server. (https://github.com/harmonic-ai/aristotle, read 2026-12-24; https://docs.harmonic.fun/overview, read 2026-12-24)
- **Solana/Anchor.** None found (not checked live).

### 4. Dafny

- **Latest release.** 4.11.0, published 2025-08-25 and still marked Latest on 2026-12-24. Its new standard libraries include parser combinators proven to terminate. (https://github.com/dafny-lang/dafny/releases/tag/v4.11.0, read 2026-12-24)
- **Verifier.** Boogie plus an SMT solver, typically Z3. (https://dafny.org/latest/DafnyRef/DafnyRef, read 2026-12-24)
- **Compile targets.**
  - C# (.NET), Java (Java 8 source), JavaScript (Node 16), Python (3.7) and Go (1.18). (https://dafny.org/latest/Installation, read 2026-12-24)
  - Rust has "partial and growing support"; the integration doc says it is "not an officially supported backend yet". C++ support is rudimentary. (https://dafny.org/latest/Installation, read 2026-12-24; https://github.com/dafny-lang/dafny/blob/master/docs/DafnyRef/integration-rust/IntegrationRust.md, read 2026-12-24)
  - No WASM or smart-contract target is listed.
- **Agent loop.** An LSP-compliant language server (fixed in 4.11). No official MCP server was found (not checked live).
- **LLM evidence.** Off-the-shelf LLMs reach 82% vericoding success in Dafny, against 44% in Verus and 27% in Lean. (https://arxiv.org/abs/2509.22908, read 2026-12-24)

### 5. Verus

- **What it proves.** Full functional correctness of Rust code against `requires`/`ensures` specs, checked statically with Z3 and erased before compilation. Memory and aliasing reasoning goes through linear types and borrowing rather than SMT. (https://verus-lang.github.io/verus/guide/overview.html, read 2026-12-24; https://dl.acm.org/doi/10.1145/3586037, read 2026-12-24)
- **Status.** "Under active development." 5,093 commits. (https://github.com/verus-lang/verus, read 2026-12-24)
- **Releases.** Weekly-ish rolling releases; the latest is 0.2026.12.13.c2ee748. (https://github.com/verus-lang/verus/releases, read 2026-12-24)
- **Compile target.** Ordinary Rust through rustc, so wherever rustc goes (inferred; no WASM claim read).
- **Agent loop.**
  - The official guide page "Using LLMs to develop proofs" recommends a coding agent plus a Verus binary for error messages, plus a "cheat checker". (https://verus-lang.github.io/verus/guide/llmforverusproof.html, read 2026-12-24)
  - Microsoft's verus-proof-synthesis repo holds AutoVerus (Verus-Bench, 150 tasks; OOPSLA 2025) and VeruSAGE (849 repository-level tasks). (https://github.com/microsoft/verus-proof-synthesis, read 2026-12-24)
- **Speed.** Amazon reports feedback loops under one second. (https://www.amazon.science/blog/developing-provably-correct-rust-code-with-verus, read 2026-12-24)

### 6. F\*

- **Latest release.** v2026.12.20; releases come weekly. (https://github.com/FStarLang/FStar/releases, read 2026-12-24)
- **Proofs.** Dependent types plus SMT automation (Z3) and manual proofs. (https://dl.acm.org/doi/10.1145/3110261, read 2026-12-24)
- **Extraction.**
  - Custard extracts to OCaml and F#, to C directly, and through KaRaMeL to C or Rust (`--codegen KrmlC`, `KrmlRust`). The experimental `--codegen Cherry` adds reference-counted C.
  - Pulse code extracts to C or Rust, and Vale extracts to assembly.
  - (https://github.com/FStarLang/FStar, read 2026-12-24)
- **Low\*/KaRaMeL.** A first-order Low\* subset extracts to readable C. The Low\*-to-C translation is proved to preserve semantics and side-channel resistance. (https://github.com/FStarLang/karamel, read 2026-12-24; https://dl.acm.org/doi/10.1145/3110261, read 2026-12-24)
- **HACL\*.** Verified for memory safety, functional correctness and secret independence. "HACL\* can also be compiled to WebAssembly." (https://github.com/hacl-star/hacl-star, read 2026-12-24). The HACL API reaches WebAssembly through a "dedicated, formalized codepath". (https://hacl-star.github.io/HaclValeEverCrypt.html, read 2026-12-24)
- **Agent loop / self-improvement.** None found (not checked live).

### 7. Agent-native and self-improving work, 2025-2026

- **Libraries that grow by proof-gated proposals.**
  - LEGO-Prover (ICLR 2024): a prover/evolver pair around a growing library of verified lemmas. It produced 20,000+ skills, and those skills raised the success rate by 4.9%. (https://proceedings.iclr.cc/paper_files/paper/2024/file/85dca46374dc0f27b4bb5f265b3d17f0-Paper-Conference.pdf, read 2026-12-24)
  - ProofEvolve (Meta): the Lean kernel verifies every proof transition, and "kernel-checked schema extraction adds newly proved sub-DAGs to a persistent library". Publication date not shown. (https://facebookresearch.github.io/proofevolve, read 2026-12-24)
- **AlphaEvolve.**
  - Announced 2025-05-14: LLMs evolve code, graded by automated evaluators. Its grading is evaluator scoring, not proof. (https://deepmind.google/blog/alphaevolve-a-gemini-powered-coding-agent-for-designing-advanced-algorithms, read 2026-12-24)
  - A public repo with the code behind its matrix-multiplication exponent bound was created 2026-11-04. (https://github.com/google-deepmind/alphaevolve, read 2026-12-24)
- **Vericoding.** 12,504 specs across Dafny, Verus and Lean, with success rates of 82%, 44% and 27%. Pure Dafny verification went from 68% to 96% in a year. Submitted 2025-09-26. (https://arxiv.org/abs/2509.22908, read 2026-12-24)
- **AlgoVeri.** 77 algorithms with identical contracts in all three languages: Gemini-3 Flash scores 40.3% in Dafny, 24.7% in Verus and 7.8% in Lean. Dated 2026-09-29. (https://proceedings.mlr.press/v306/zhao26bm.html, read 2026-12-24)
- **VerifyThisBench.** Models must write the spec, the code and the proof. Across 1,078 tool-task pairs, only 42 solutions were judged by humans to match the intended task. Accepted at NeurIPS 2026; v3 dated 2026-12-14. (https://arxiv.org/abs/2505.19271, read 2026-12-24)
- **Clover.** A Dafny consistency check across code, docstrings and annotations; v1 2023-10-26. (https://arxiv.org/abs/2310.17807, read 2026-12-24)
- **Kimina, Goedel, Seed, DeepSeek, AlphaProof, Aristotle.** See Lean above.
- **Pattern.** Zerolang (verifier and receipts), Rattle (proof checker down to the bytes), Aristotle (Lean plus MCP) and Verus (agent guidance) all put a mechanical checker, not the model, in charge of accepting code. Among these projects, no shipping language has a standard library that grows by agent proposals gated by proofs. The closest are research provers (LEGO-Prover, ProofEvolve) and Zerolang's catalog, which grows by hand.

## Sources: general languages


Every bullet names the page it came from. "(not checked live)" means I did not read a source for it today. GitHub stars and last push all come from one GitHub repository search run today (https://github.com/search?type=repositories&q=repo%3Aanomalyco%2Fblood, read 2026-12-24). `gh api` was refused for these repos in this session, so I used the search instead.

---

### 1. Blood (anomalyco/blood)

**Status**
- Pre-alpha. The README says: "Blood is early pre-alpha and will change a lot, with no backward compatibility before 1.0". The ownership checker has known gaps, and the crypto and TLS code are unaudited (https://raw.githubusercontent.com/anomalyco/blood/dev/README.md, read 2026-12-24).
- The latest release is v0.0.22, published 24 Dec 05:33. v0.0.21 came out on 23 Dec. The assets are archives for linux-arm64, linux-x86_64, macos-arm64 and windows-x86_64, plus SHA256SUMS.txt, UPGRADE.md and api-diff.txt (https://github.com/anomalyco/blood/releases, read 2026-12-24).
- 9,329 stars, 318 forks, MIT license. The repo was created 2026-12-12 and last pushed 2026-12-24T19:15:59Z. The default branch is `dev` and the page shows 2,083 commits (https://github.com/anomalyco/blood, read 2026-12-24). The full compiler source is now public. A cached copy of the README from 2026-12-20 still said "source drops next week".
- The compiler is self-hosting. It reports "Blood's own 3.6 million lines", and checking a one-line change took "about 0.2 seconds" (README, read 2026-12-24).

**Syntax a code generator must emit** (SKILL.md "Write this" table, https://github.com/anomalyco/blood/blob/dev/skills/blood/SKILL.md, read 2026-12-24; language card https://github.com/anomalyco/blood/blob/dev/docs/guide/language.md, read 2026-12-24)
- Files and names: each file starts with `namespace a.b`. There are no imports; you write the full dot path `p.thing`, never `::`. Comments are `//` and `///` only, and `/* */` is refused. Write one statement per line with no trailing `;`. An empty block is `{}`.
- Variables: `let` is already mutable, so there is no `let mut`. Write `let i: u64 = 0` and `i += 1`. Leave out types the compiler can infer.
- Functions: `fn f(x: T) -> U needs { S } fails { E }`. The return type comes **before** `needs` and `fails`. Optional clauses are `requires cond` and `ensures { r => cond }`. Exported items are `pub`; hidden ones are `priv`.
- Parameters are read borrows unless marked `mut` or `move`. Call sites repeat the mode: `f(mut x)`, `f(move x)`.
- Enum values are written `.Some(x)`, `.None`, `.Ok(x)`, `.Err(e)`. Bare `Some(x)` is not allowed. Raising an error is `fail .NotFound`.
- Errors: `?` propagates, `??` supplies a default, and `try { .. } catch { E { .. } => v }` handles. `main` may return a `u8` exit status.
- There is no `as` cast. Write `x.to_u64()`. Strings interpolate with `"$name"` and `"${expr}"`, and `s.push(t)` appends because there is no `+` on `str`.
- Loops: `for i in 0..n`, `for x in xs`, `for x in mut xs`, and `loop (i: u64 = 0) { ... continue(i + 1) }`.
- Closures are inline only: `xs.filter { x => x.ok }`. Function types are written `A -> B`.
- Refinement types use `type Month = u8 where self >= 1 && self <= 12`. The compiler rejects a literal outside the range, so "`quarter(13)` does not compile", and `.check` validates input at runtime (https://blood-lang.org, read 2026-12-24). The language card adds that `type Percent = u64 where self <= 100` traps on violation and that `Percent.check(n)` returns an `Option`.

**Signatures for file I/O, lines, split and parsing** (from the generated std block in SKILL.md)
- `std.sys.Fs.read_text(str)->str fails { std.sys.IoError, Malformed }` (needs `std.sys.Fs`)
- `.lines()->Vec<str>`, `.split(str)->Vec<str>`, `.trim()->str`
- `std.num.parse_u64(str)->u64 / parse_i64(str)->i64 fails { Malformed, std.Overflow }`, `parse_f64(str)->f64 fails { Malformed }`
- I found no verbatim float-parse example in the docs I read. The only source is the `parse_f64` signature above.
- For CSV, `pkg/csv` is a byte-oriented RFC 4180/TSV reader with `csv.Cursor`, `csv.OwnedRecord` and `csv.StreamReader` (https://github.com/anomalyco/blood/blob/dev/pkg/csv/README.md, read 2026-12-24).
- To scan lines without allocating, use `std.bytes.next_line(src, mut at)` (https://github.com/anomalyco/blood/blob/dev/docs/guide/bytes.md, read 2026-12-24).

**Verbatim example 1: read a file, loop over lines, split, parse an integer** (https://github.com/anomalyco/blood/blob/dev/skills/blood/examples/top3.blood, read 2026-12-24)
```blood
pub fn totals(text: str) -> Map<str, i64> fails { std.Malformed, std.Overflow, std.NotFound } {
    let m = Map.new()
    for line in text.lines() {
        let l = line.trim()
        if !l.is_empty() {
            let kv = l.split_once(",")?
            let score = std.num.parse_i64(kv.after.trim())?
            let name = kv.before.trim()
            let old = m.lookup(name) ?? 0
            m.insert(name, old + score)
        }
    }
    m
}

pub fn main() -> u8 needs { std.sys.Env, std.sys.Fs, std.sys.Stdio } {
    let path = std.sys.Env.var("SCORES") ?? "scores.csv"
    try {
        let text = std.sys.Fs.read_text(path)?
        std.sys.Stdio.write_out(top3(text)?)?
        0
    } catch {
        std.sys.IoError { path: p, .. } => {
            std.sys.Stdio.eprintln("I/O error: $p")
            1
        },
        std.Malformed { .. } => 2,
        std.Overflow {} => 2,
        std.NotFound {} => 2,
    }
}
```

**Verbatim example 2: swap in a service for a test, then a property test** (README, read 2026-12-24)
```rust
fn page_size() -> u64 needs { std.sys.Fs } {
    let text = std.sys.Fs.read_text("page_size.txt") ?? ""
    std.num.parse_u64(text.trim()) ?? 25
}

test "read the page size from a file" {
    provide { std.sys.MemFs } {
        std.sys.write_text("page_size.txt", "50\n")?
        assert page_size() == 50
    }
}
```
```rust
fn page_count(rows: u64) -> u64 { rows / 25 }

test "all rows fit on the pages" (seed: u64, mut random: std.Tape) {
    let rows = random.pick(1000)
    assert page_count(rows) * 25 >= rows
}
```

**Verbatim example 3: refinement type** (https://blood-lang.org, read 2026-12-24)
```blood
type Month = u8 where self >= 1 && self <= 12
fn quarter(m: Month) -> str {
    match m {
        1 | 2 | 3 => "Q1"
        4 | 5 | 6 => "Q2"
        7 | 8 | 9 => "Q3"
        10 | 11 | 12 => "Q4"
    }
}
```

**Effects** (https://github.com/anomalyco/blood/blob/dev/docs/guide/effects.md, read 2026-12-24)
- `needs` lists the services a function uses and `fails` lists its error types.
- Only roots (`main` and tests) wire services, with `provide { L } { .. }`. Layers include `std.sys.MemFs`, `Clock.Fixed`, `Stdio.Capture` and `std.sys.Host`.
- Named diagnostic codes include `unhandled_failure`, `service_wiring` and `missing_provider`.

**Tests, property tests and model checking** (https://github.com/anomalyco/blood/blob/dev/docs/guide/testing.md, read 2026-12-24; https://github.com/anomalyco/blood/blob/dev/pkg/verify/README.md, read 2026-12-24)
- Test syntax is `test "name" { assert ... }`. Tests go in `*_tests.blood` files or beside the code.
- `(seed: u64)` runs seeds 0 to 7. Adding `mut t: std.Tape` draws input from a tape. Those tests run only in the VM, which shrinks failures and prints a `--replay` token.
- Run with `blood test [-k TEXT] [--seeds N] [--fuzz N] [--engine vm|native]`. The command exits 2 when no test matches.
- The model checker is `pkg/verify`. You bind a spec with `verify.spec<M, S, A>(model)` and run drivers such as `explore`, `liveness`, `conform` and `linearizable`. A result is a `Proof` that is one of `Proved`, `Bounded`, `Sampled`, `Violated` or `Unknown`.
- Exploration is breadth-first and capped by `max_states` and `max_depth`. That makes it bounded model checking, not theorem proving.

**Compile targets** (https://github.com/anomalyco/blood/blob/dev/docs/targets.md, read 2026-12-24)
- Native targets go through LLVM. macOS arm64 and Linux x64 are tested in CI, and Linux arm64 is in release CI. Windows is experimental. musl, iOS, tvOS, watchOS, visionOS and Android are cross-compile only.
- `wasm32-unknown-unknown` is tested in CI and needs `wasm-ld`.
- `wasm32-wasip1` (alias `wasi`) is "Cross-compile (no syscalls linked)". The ffi card says "WASI: `std.sys.Stdio` only" and that wasm runs one thread (https://github.com/anomalyco/blood/blob/dev/docs/guide/ffi.md, read 2026-12-24). A WASI build therefore cannot use `std.sys.Fs` and has to read from stdin.
- There is no Solana or smart-contract target. The crypto packages (`pkg/secp256k1`, `pkg/bls`, `pkg/merkle`) are unaudited (SKILL.md).

**Speed** (numbers Blood published on https://blood-lang.org, read 2026-12-24; full results linked at github.com/anomalyco/blood-benchmarks, not checked live)
- 2.37x faster than ripgrep 14 on a 50 MB log regex (36.3 ms vs 86.2 ms)
- 15x faster than jq
- 1.42x faster than simdjson
- 1.38x faster than libdeflate at level 6
- 1.40x faster than fast_float
- 1.23x faster than libjpeg-turbo
- WebAssembly is "1.36× smaller than Rust". The README instead says "25% to 27% smaller than the Rust version" after gzip.

**Agent loop**
- `blood --json check` prints `{ ok, diagnostics }` (https://github.com/anomalyco/blood/blob/dev/docs/guide/traps.md, read 2026-12-24).
- Global flags include `--json`, `--format=tty|compact|json` and `blood lint --json`. `blood lsp` is the language server and `blood daemon` keeps a resident process (SKILL.md).
- Agent instructions ship as `skills/blood/SKILL.md`, and the README's suggested agent prompt is "Set up Blood from https://github.com/anomalyco/blood and read its skill". `blood guide <topic>` prints the reference cards offline.
- `pkg/mcp` is a pure-Blood MCP server core that supports protocol versions 2025-06-18, 2025-11-25 and 2026-07-28 (https://github.com/anomalyco/blood/blob/dev/pkg/mcp/README.md, read 2026-12-24).
- Self-improvement: the repo's AGENTS.md calls for "Eval-gated DX", meaning diagnostic and syntax changes are tested on agent evals. `skill_drift_tests.blood` keeps the skill in sync with the compiler (https://github.com/anomalyco/blood/blob/dev/AGENTS.md, read 2026-12-24). The incremental, definition-addressed store reruns only affected tests (README).

---

### 2. Rust
- The latest stable is 1.101.0, released 2026-12-24. It stabilizes `#[optimize]` (https://blog.rust-lang.org/2026/12/24/Rust-1.101.0/, read 2026-12-24).
- The newest stable edition is 2024. No 2027 edition has been approved. That comes from a third-party summary (https://vibecodai.com/blog/rust-2027-edition-preview-2026-nj0m, read 2026-12-24); the official edition guide page I read does not list editions newer than 2024.
- Stars: 121,999; last push 2026-12-24T19:04:27Z.
- Wasm: `wasm32-unknown-unknown` and `wasm32-wasip2` are Tier 2. `wasm32-wasip3` is documented as Tier 2 on nightly docs (https://doc.rust-lang.org/beta/rustc/platform-support.html, https://doc.rust-lang.org/nightly/rustc/platform-support/wasm32-wasip3.html, read 2026-12-24).
- Solana: Anchor's latest is 1.2.2 (2026-10-22). Its changelog adds `NO_DNA` mode, which turns off prompts for agent runs (https://v2.anchor-lang.com/docs/updates/changelog, read 2026-12-24). The repo moved to otter-sec/anchor (5,178 stars, last push 2026-12-24).
- sBPFv3 is now the only format Solana accepts for deploys. SIMD-0500 activated on mainnet on 2026-12-10, and Anchor 1.2.0+ builds v3 by default (https://docs.chainstack.com/docs/solana-sbpfv3-program-migration, read 2026-12-24; https://solana.com/upgrades/sbpfv3-programs, read 2026-12-24).
- Proofs and verification tools (Kani, Verus, Prusti): not checked live.
- Agent loop (rustc `--error-format=json`, rust-analyzer): not checked live. The search for it was rate-limited.

### 3. TypeScript
- The latest is 7.1.2, released 2026-12-17 (https://github.com/microsoft/TypeScript/releases/tag/v7.1.2, read 2026-12-24).
- TypeScript 7 is the Go native port and shipped 2026-07-08 (https://devblogs.microsoft.com/typescript/announcing-typescript-7-0, read 2026-12-24).
  - Microsoft reports full builds "typically" 8x to 12x faster. Examples: vscode 125.7 s to 10.6 s (11.9x), sentry 8.9x, tldraw 7.7x.
  - With `--checkers 8`, vscode reaches 16.7x.
  - Time to first error in the editor drops from 17.5 s to under 1.3 s.
- TypeScript 7.1 cuts time against 7.0 by 16.9% to 54.2% and memory by 26.6% to 49.2% (https://devblogs.microsoft.com/typescript/announcing-typescript-7-1, read 2026-12-24).
- 7.1 also ships an experimental WebAssembly package for browsers and WASI runtimes (same page).
- `microsoft/typescript-go` is archived (26,002 stars, last push 2026-08-31). `microsoft/TypeScript` now lists Go as its language (112,165 stars, last push 2026-12-23).
- Proofs: none. Targets: emits JavaScript. There is no Solana target.

### 4. Mojo
- The latest is Mojo 1.3.0 with MAX 26.8, released 2026-12-17. It adds sum types (`union`, `enum`) and `guard` (https://www.modular.com/blog/max-26-8-20-new-models-across-13-architectures-and-mojo-1-3-sum-types, read 2026-12-24; https://pypi.org/project/mojo, read 2026-12-24).
- Open source: the compiler was open-sourced on 2026-08-18 under Apache 2.0 with LLVM exceptions, after 1.0 the week before (https://www.modular.com/blog/mojo-open-source, read 2026-12-24). The PyPI wheel license still reads "LicenseRef-MAX-Platform-Software-License".
- Stars: 30,323 for modular/modular; last push 2026-12-24.
- GPU: NVIDIA Turing (`sm_75`) through Blackwell, plus AMD and Apple silicon. 1.3 adds Apple M6 GPUs (https://docs.modular.com/gpu/hardware-compatibility, read 2026-12-24; https://github.com/modular/modular/releases/tag/max/v26.8.0, read 2026-12-24).
- Speed numbers Modular published:
  - A Mojo kernel beat Unsloth's CUDA kernel by 1.07x on T4, 1.25x on L4 and 1.84x on A100-40GB (https://www.modular.com/blog/how-to-beat-unsloth-s-cuda-kernel-using-mojo-with-zero-gpu-experience, excerpt read 2026-12-24).
  - MAX 26.8 cold-cache compilation is "up to 3.85x faster" (release page above).
- Proofs, wasm target, Solana target, MCP: none found. LSP: not checked live.

### 5. Koka
- The latest is v3.2.9, released 2026-09-17. It adds an initial `std/async` and mimalloc v3.5.3 (https://github.com/koka-lang/koka/blob/master/doc/spec/news.mdk, read 2026-12-24).
- Typed effects and effect handlers. Perceus reference counting compiles to C "without needing a garbage collector or runtime system", and reuse analysis turns updates into in-place writes (https://koka-lang.github.io/, read 2026-12-24).
- The Perceus paper proves soundness and that programs are "garbage free" (PLDI'21, https://dl.acm.org/doi/10.1145/3453483.3454032, read 2026-12-24).
- Targets: C (primary), JavaScript and C#. The README lists "Compile to WASM (using emscripten)" as future work (https://github.com/koka-lang/koka, read 2026-12-24).
- Stars: 4,170; last push 2026-12-19. Agent tooling: not checked live.

### 6. Unison
- The latest is release/2.0.2, published 2026-11-22. It adds `ucm bundle` standalone executables (~25 MB) and a rebuilt MCP server with 5 tools. Four of them run UCM transcripts at increasing permission levels; the fifth, `learn`, serves help topics (https://github.com/unisonweb/unison/releases/tag/release/2.0.2, read 2026-12-24).
- Content-addressed: "Each Unison definition is identified by a hash of its syntax tree" (https://www.unison-lang.org/docs/the-big-idea, read 2026-12-24).
- Unison Cloud was open-sourced under MIT on 2026-10-08. That includes the Nimbus worker node (https://www.unison-lang.org/blog/unison-cloud-open-source, read 2026-12-24).
- LSP and MCP docs are in the repo (https://github.com/unisonweb/unison/blob/trunk/docs/mcp.md, read 2026-12-24).
- Stars: 6,850; last push 2026-12-22. A wasm target: not checked live.

### 7. Roc
- 0.1.0 was published 2026-11-30, "eight years in the making". It compiles to standalone binaries or WebAssembly (https://rtfeldman.com/roc-0.1.0, read 2026-12-24; https://github.com/roc-lang/roc/releases/tag/0.1.0, read 2026-12-24).
- The compiler was rewritten from about 300K lines of Rust to Zig. It reached parity after 487 days (https://rtfeldman.com/rust-to-zig, read 2026-12-24).
- CHANGELOG.md has a 0.1.1 section, but I did not see a 0.1.1 release (https://github.com/roc-lang/roc/blob/main/CHANGELOG.md, read 2026-12-24).
- Speed claims are goals, not measurements: "build faster than Go", "nearly as fast as Rust" (announcement).
- Stars: 6,375; last push 2026-12-24.

### 8. Gleam
- The latest stable is v1.19.2, released Oct 12 (https://github.com/gleam-lang/gleam/releases, read 2026-12-24). v1.20.0-rc1 followed on 2026-12-19 (https://github.com/gleam-lang/gleam/blob/main/CHANGELOG.md, read 2026-12-24).
- Since v1.19, Gleam compiles to Erlang abstract forms instead of Erlang source (https://gleam.run/news/gleam-doesnt-compile-to-erlang-source-anymore, read 2026-12-24).
- Targets: Erlang (BEAM) and JavaScript (ES2022) (https://gleam.run/documentation/compatibility-reference, read 2026-12-24).
- The language server ships in the `gleam` binary (https://gleam.run/language-server, read 2026-12-24).
- Stars: 22,146; last push 2026-12-21.

### 9. Neural-net leaders
- PyTorch 2.16.0, 2026-12-17 (https://github.com/pytorch/pytorch/releases/tag/v2.16.0, read 2026-12-24). 106,307 stars.
- JAX 0.12.2, 2026-12-21 (https://docs.jax.dev/en/latest/changelog.html, read 2026-12-24). 36,828 stars.
- tinygrad 0.14.0, Aug 24 2026 (https://github.com/tinygrad/tinygrad/releases, read 2026-12-24). 34,310 stars.
- Mojo/MAX: see section 4.

### 10. Web leaders
- React 19.3, 2026-09-09. The latest patch is 19.3.1 (Oct 14). The repo is now `react/react` (https://react.dev/blog/2026/09/09/react-19-3, read 2026-12-24; https://github.com/react/react/releases, read 2026-12-24). 251,530 stars.
- Next.js 16.5, 2026-12-02. It adds experimental Go route handlers (https://nextjs.org/blog/next-16-5, read 2026-12-24).
  - The latest patch, 16.5.3 (2026-12-16), comes from a third-party tracker (https://latest.md/nextjs, read 2026-12-24).
  - Next.js 17 will remove webpack in early 2027 (https://nextjs.org/blog, read 2026-12-24).
  - The blog mentions "full-app agent evals" and an `llms.txt` docs index (same pages).
  - 144,019 stars.
- TypeScript: see section 3.

## Sources: names


Nothing was registered, claimed, created or posted. Raw registry JSON is in
/tmp/claude-0/s/522611807931/scratchpad/raw/ (crates_*.json, npm_*.json, pypi_*.json, gh.txt).

### Commands
- crates: `curl -s -A "name-check-script" https://crates.io/api/v1/crates/NAME` (and NAME-lang)
- npm: `curl -s https://registry.npmjs.org/NAME` (and NAME-lang)
- PyPI: `curl -s https://pypi.org/pypi/NAME/json` (and NAME-lang)
- GitHub repos: `gh api "search/repositories?q=NAME+language+in:name,description&per_page=5"` and `q=NAME-lang+in:name`
- GitHub account: `gh api users/NAME` was refused by this session (403, "sessions are bound to their configured repositories"); github.com/NAME also 403 via the proxy. Fallback: GitHub MCP `search_users` with `user:NAME` (type:user only), plus `gh api search/repositories?q=user:NAME` (fails "do not exist or no permission" for shi and avow, so those look free, unconfirmed; orgs not fully checkable).
- Web: Parallel web_search, queries "NAME programming language" etc. No Wikipedia.

### Table

| name | crates.io | npm (NAME / NAME-lang) | PyPI | GitHub account | GitHub repos ("NAME language" / NAME-lang) | language/dev-tool collisions (web) | meaning risk |
|---|---|---|---|---|---|---|---|
| shi | taken: "crafting shell interfaces", 8,798 dl, upd 2021-10-04 | taken: date util 0.0.1 (2022-06-26) / **free** | taken: Python dependency mgmt | appears free (search_users 0; repo search "do not exist") | 1,482 / 414; shiika-lang/shiika (240★) | Shiika language (different name); no "Shi" language found | Chinese 屎 shǐ = excrement, 死 sǐ homophone; Japanese し = death (4); generic |
| meant | taken: "Candid DID contract graph", 191 dl, upd 2026-10-27 | taken: "Did you mean" (2022) / **taken: meant-lang 0.1.0, "A small, checkable language for how an application should behave ... coding agents" (2026-10-09)** | free (404) | taken (`meant`, id 6845767) | 786 / 1: teambrilliant/meant-lang | **meant-lang: DSL with deterministic checker, `.meant` files, Zed grammar** (npm.io/package/meant-lang); 0hq/mean proof checker | none |
| avow | taken: test assertions, 8,913 dl, upd 2016-11-07 | taken: deprecated 5.0.1 (2022) / free | **taken: "Avow signs a JSON record into a receipt ... check offline"** | appears free (unconfirmed) | 2 / 0 | **avowprotocol.dev: "verifiable identity and receipts for AI agents", `avow` CLI, Avow Core 0.2 (2026-12-01)** | none |
| vow | taken: Serde file, 4,140 dl, upd 2024-10-09 | taken: promises 0.4.20 (2023) / free | taken: self-signed certs | taken (`vow`) | 89 / 25: vow-lang/vow (10★), JakeBurwick/vow | **Two verified languages: vow-lang/vow (agent-first, ESBMC contracts, 2,580 commits) and kranzky/vow (Z3 contracts, v1.0.0 2026-12-14, vow.kranzky.com)**; Elixir "vow" on hex | none |
| writ | taken: markdown editor, 836 dl, upd 2026-09-28 | taken: Markdown literate programming 0.2.0 (2026-03-18) / free | taken: source file creation tool | taken (`Writ`) | 1,083 / 394 (noise) | Logos "Writ" data substrate (logos-lang.dev/writ); writ-vcs for agents with "seals"; mreinstein/writ literate programming | legal "writ" = court order (neutral-stern) |
| tenet | taken: "godawful JWT", 4,837 dl, upd 2022-01-15 | taken: 0.1.0 (2022) / **taken: tenet-lang 8.0.0, "deterministic language for AI agents ... prove them with Z3" (published 2026-12-24)** | taken: stats.tenet.ua | taken (`Tenet`) | 8 / 6: tenetlang/tenetlang (186★), peterajemba/tenet "requirements language with rule checker" | **tenet-lang (npm), tenetlang, flaviodelgrosso/tenet "verification and control kernel" (Rust), SATOR "TENET proof checker"** | Nolan film |
| oath | taken: OATH TOTP/HOTP, 96,625 dl, upd 2017-06-04 | taken: flow control 1.0.0 (2022) / free | taken: OATH HOTP/TOTP | taken (`oath`) | 9 / 6: oddurs/oath, Jeanlr10/oath "verified ... agents can promise", miclip/oath-lang | **oath-lang.org: "Verified code. Immutable truth.", Z3-proven definitions**; keathley/oath design-by-contract (Elixir); OATH auth standard; Yahoo's "Oath" brand | swearing (profanity sense); OATH/OAuth confusion |
| troth | taken: λ-calculus interpreter, 528 dl, upd 2025-05-31 | taken: Promises/A+ 0.0.1 (2022) / free | free (404) | taken (`troth`, id 8968) | **0 / 0** | **troth.dev: spec decomposition + "verification gates" for AI coding agents (CLI `troth-dev`, MCP)**; Magogi "soothtroth" trust-first systems language (private); azaleacolburn/troth λ-calc | archaic ("plight one's troth" = pledge of fidelity); may read as "broth/trough"; hard to spell for non-native speakers |
| sooth | taken: "The truth about your tests ... proves which tests are flaky", 138 dl, upd 2026-11-21 | taken: Sooth Question Format 1.0.0 (2026-10-13) / free | taken: hallucination detection / fact-checking | taken (`sooth`) | 5 / 0: Istar-Eldritch/sooth (Forth-like language, 0★) | Bramvzw/sooth test-truth CLI (Rust); Magogi "sooth" systems family incl. a language; soothsharp (Viper front end) | archaic "truth"; reads as "soothe" (comforting, not rigorous) |
| kept | taken: "Local semantic memory for coding agents", 34 dl, upd 2026-09-06 | taken: file-exists 0.24.0 (2022) / free | taken: KERI/ESSR TCP | taken (`kept`) | 224 / 4 (noise) | **EmadQureshiKhi/Kept "Every promise your product makes, and continuous proof it's still kept" (`.kept/`)**; kept.works "verifiable work" for agents; kept.do evidence gate; kaviyakumar23/kept obligation ledger; egroup-labs/kept, kept.work chat archive | none; past participle, weak as a noun ("write it in Kept") |
| typeshi (current) | **free (404)** | taken: "TypeScript utility modules" 2.2.3 (2026-04-10) / free | taken: TypedDict generation | taken (`typeshi`, id 139766822; not checked whether it is the owner's) | 2 / 0: tickerzhq/typeshi (this project) | none found as a language | reads as slang "type shi(t)"; same Chinese/Japanese "shi" issue |

### File extensions
- `.meant` is in active use by meant-lang (Zed extension, `.meant/model.meant`).
- `.vow` used by vow-lang and kranzky/vow source files.
- `.kept/` directory used by EmadQureshiKhi/Kept.
- `.shi` is typeshi's own today; no other language found using it.
- No language found using `.troth`, `.sooth`, `.writ`, `.avow`, `.oath`, `.tenet` (tenet-lang uses `.ax`). Absence of evidence, not a registry check.

### People's names
None of the candidates is primarily a person's name. (Shi is a common Chinese surname; worth knowing but it is also the current suffix.)

### Ranking for "proven to do what you meant"
1. **typeshi (keep)**: the only candidate with no language, verifier or agent-proof tool under the same name; crates.io free; repo, site and docs already exist. Risk: the slang reading and "shi" in Chinese/Japanese.
2. **troth**: means a pledge of truth and faithfulness, which fits "do what you meant". Zero GitHub repos for "troth language" or "troth-lang". PyPI free. Collision: troth.dev (verification gates for coding agents) is in the next room over, the crate is taken, and Magogi's private "soothtroth" language is in the same area. Archaic and hard to spell.
3. **sooth**: means truth, short, no `.sooth` extension found. Collisions: a Rust crate that "proves which tests are flaky", PyPI fact-checking, Magogi's "sooth" family. Reads as "soothe".

Ruled out: meant (meant-lang is a checkable language for agents), vow (two verified languages, one shipped 1.0 on 2026-12-14), oath (oath-lang.org, Z3-verified), tenet (tenet-lang on npm, Z3 rules for agents, published today), avow (Avow protocol: receipts for AI agents, plus a PyPI receipt signer, which clashes with typeshi's "receipts"), kept (the best meaning, but five tools about promises kept or verified work for agents), writ (Logos Writ, writ-vcs, npm writ), shi (generic, crowded, negative meanings).
