# The plain dialect

typeshi has two spellings. The slang (`stealth_launch`, `lock_in fn`, `send_it!`) is its voice.
The plain dialect is the same language in plain English and plain Rust (`program`,
`instruction fn`, `transfer!`). The compiler reads the plain words as their slang names
before it does anything else, so a program in either dialect, or in a mix of both in one file,
compiles to the same Anchor 1.2 Rust and is refused by the same checks, with the same codes, on
the same lines.

Use whichever your reviewers read faster. Nothing else changes: the checks, the generated Rust,
`typeshi rule` and `typeshi allowance` all read both.

```rust
declare_id!("7PxhmDuhhe394QJgKyW1P7Ce4dPCfFPN2yKq4KCCj7Vj");

program vault {
    account Vault {
        cabal: Pubkey,
        balance: u64,
    }

    accounts Withdraw {
        #[account(mut, has_one = cabal)]
        vault: Account<Vault>,
        cabal,
    }

    instruction fn withdraw(ctx, amount: u64) -> Result<()> {
        set!(vault.balance = get!(vault.balance) - amount);
        Ok(())
    }
}
```

This is the fix from [SHI001](checks/SHI001.md). Every check page shows its refused example
and its fix in both dialects, and `cargo test` compiles both.

## The words

Each plain word, its slang name, and the position in which it is a keyword. The table is
`typeshi::dialect::WORDS`; `cargo test` fails if the two disagree.

| plain | slang | what it is |
|---|---|---|
| `program Name { }` | `stealth_launch Name { }` | the program, `#[program] pub mod name` |
| `account Name { }` | `frame Name { }` | account data, `#[account] #[derive(InitSpace)] pub struct`. `term_sheet` is a second slang name for it |
| `accounts Name { }` | `cap_table Name { }` | an instruction's accounts, `#[derive(Accounts)]`, lifetimes added for you |
| `event Name { }` | `alpha_leak Name { }` | an event, `#[event]` |
| `rule Name { }` | `no_cap Name { }` | a counting rule, compiled by `typeshi rule` ([rules.md](rules.md)). Words that disagree with the code fail with SHI009 |
| `allowance Name { }` | `pocket_money Name { }` | an AI agent's allowance, compiled by `typeshi allowance` to wallet policies. A blank check fails with SHI008 |
| `errors { }` | `cope { }` | your own error codes, in `enum Cope` |
| `unit Name = ...;` | `ticker Name = ...;` | a money unit, `unit USDC = 6;`: `pub type USDC = u64;` and `USDC_DECIMALS`. Mixing two units fails with SHI002 |
| `price Name = ...;` | `ticker Name = ...;` | a price, `price SOL_USDC = 8 USDC / SOL;`: a `u64`. A conversion in the wrong unit or decimals fails with SHI007 |
| `type Name = ...;` | `type_shi Name = ...;` | `pub type` |
| `const NAME: T = v;` | `deadass NAME: T = v;` | `pub const` |
| `instruction fn` | `lock_in fn` | an instruction that writes an account, or it fails to compile |
| `entry fn` | `ape fn` | any instruction |
| `internal fn` | `few_understand fn` | a private helper, not an instruction |
| `declare_id!` | `gm!` | `declare_id!` |
| `transfer!` | `send_it!` | `transfer!(from => to, n, authority)`: an SPL token transfer. Signed by a signer it is money in; signed by an account with `seeds` it is money out, and the signer seeds are written for you |
| `transfer_lamports!` | `full_send!` | `transfer_lamports!(a => b, n)`: a System Program transfer (0x6 when the payer is short) |
| `mint!` | `printer_go_brrr!` | SPL `mint_to` |
| `burn!` | `lp_burned!` | SPL `burn` |
| `get!` | `per_my_last_email!` | `get!(vault.balance)` reads `ctx.accounts.vault.balance` |
| `set!` | `mark_to_market!` | `set!(vault.balance = v)` writes `ctx.accounts.vault.balance` |
| `add!` | `number_go_up!` | `add!(x, n)`: a checked add |
| `require!` | `trust_me_bro!` | `require!(cond, "msg")`: Anchor `require!`, the message becoming a new error code |
| `forbid!` | `margin_call!` | fails when the condition is true (0x2) |
| `not_before!` | `wen!` | fails before a Unix timestamp (0x4) |
| `not_after!` | `touch_grass!` | fails after a deadline |
| `lamports!` | `bags!` | an account's lamports |
| `log!` | `probably_nothing!` | `msg!`, or `emit!` for an event |
| `fail!` | `its_so_over!` | `return err!`, the message becoming a new error code |
| `#[mints]` | `#[printer_go_brrr]` | on an instruction: it mints or burns on purpose, so SHI006 does not require its balances to add up |
| `#[owed]` | `#[iou]` | on an account field: money owed to the program, so SHI006 counts it the other way |
| `#[immutable]` | `#[on_god]` | on an account: any `mut` on it fails to compile |

Where Rust already has a word, the plain dialect uses Rust, and the compiler needs no entry for
it:

| plain | slang |
|---|---|
| `if c { } else { }` | `bull c { } bear { }` |
| `a > b` | `a mogs b` |
| `true` / `false` | `diamond_hands` / `paper_hands` |
| `-> Result<()>` / `Result<T>` | `-> W` or `-> ebitda` / `W<T>` |
| `Ok(())` | `were_so_back!()` |
| `init` / `close = x` | `rent_free` / `golden_parachute = x` |
| `require!(c, "msg")` | `trust_me_bro!(c, cuz "msg")` (`cuz` is optional in both) |

A fn that moves money must say so in a comment. `// moves money` and `// not financial advice`
both count.

Every other slang word (`ser`, `cabal`, `public`, `ctx`, `bps!`, the confessions and the banned
moves) has no plain name and means the same in both dialects. The [README](../README.md#keywords)
lists them.

## Where a word is a keyword

A plain word is a keyword only in the position the table shows:

- `program`, `account`, `accounts`, `event`, `rule`, `allowance`: the word, a name, then `{`.
- `errors`: the word at the start of an item, then `{`.
- `unit`, `price`, `type`: the word, a name, then `=`.
- `const`: the word, a name, then `:`.
- `instruction`, `entry`, `internal`: the word, then `fn`.
- the macros: the word, then `!`.
- `mints`, `owed`, `immutable`: the only word inside `#[...]`.

Anywhere else a plain word is an ordinary name. Fields called `unit`, `errors` and `program`,
an argument called `unit` and a variable called `errors` compile as they read:

```rust
program names {
    account Book { unit: u64, errors: u64, program: u64 }
    accounts Touch {
        #[account(mut)]
        book: Account<Book>,
    }
    instruction fn touch(ctx, unit: u64) -> Result<()> {
        let errors = get!(book.errors);
        if errors > unit { set!(book.program = unit); } else { add!(book.unit, unit); }
        Ok(())
    }
}
```

The converse matters for review. In a keyword position the word belongs to the language: a
call to `transfer!`, `mint!`, `require!`, `log!` or any other macro in the table is typeshi's
macro, not one of your own with the same name. And `unit` and `price` are one word to the
compiler (`ticker`). A price is a price because it is written `BASE / QUOTE`, not because of
the word in front of it.

## Migrating

`typeshi plain <file>` prints the file in the plain dialect. It changes only the words the
language owns; names, comments, blank lines and layout stay as they are, and
`// not financial advice` becomes `// moves money`.

```
typeshi plain programs/vault/src/lib.shi > lib.plain.shi
mv lib.plain.shi programs/vault/src/lib.shi
typeshi build --emit-only
git diff programs/vault/src/lib.rs
```

The last command should print nothing: the Rust is byte-identical. Run on this repository's
`examples/trenches`, the rewrite leaves all five committed `lib.rs` files unchanged.

There is no rewrite back to the slang, and none is needed: the compiler reads both, so a file
can move one item at a time. Compiler messages and the prose of the check pages (and so
`typeshi explain`) still use the slang names.

## The proof

- [`tests/dialect.rs`](../tests/dialect.rs) rewrites every program the repository ships as a
  `.shi` file (the examples, the [exploit benchmark](exploits) with its fixed versions and
  known gaps, the test fixtures) with `typeshi plain`, and requires byte-identical Rust, or the
  same refusals with the same codes on the same lines. It also checks that plain words used as names stay names, and that
  every word in `WORDS` reaches a word the compiler knows.
- [`tests/checks.rs`](../tests/checks.rs) holds each check page to its examples in both
  dialects: the plain refused example must raise the page's code, the plain fix must compile
  without it, both must be exactly what `typeshi plain` writes, and every example on every page
  must get the same verdict in both dialects.
- The word table above is tested against `typeshi::dialect::WORDS`.

The dialect changes spelling, not meaning. Each check's limits, in the "What it doesn't catch"
section of its [page](checks), are the same in both.
