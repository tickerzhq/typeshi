---
name: typeshi
description: Write, check and explain typeshi (.shi) code. Use for .shi files, for a Solana program whose compiler should refuse missing owners, mixed units and lost money, and for a counting rule (no_cap) that turns a CSV or JSON source into one number with a hash.
---

# typeshi

typeshi reads `.shi` files and writes plain Anchor 1.2 Rust. Its checks stop bugs that drain money: an account nobody owns, two units added together, money that appears or disappears. A `no_cap` file holds a counting rule and compiles to its words, its hash and its counter.

## Set up

Needs Rust 1.85 or later. `check`, `rule` and `count` need nothing else. `typeshi build` and `typeshi test` also need Anchor 1.2 and the Solana CLI.

```sh
cargo install --locked --git https://github.com/tickerzhq/typeshi
typeshi demo
```

## Loop

1. Edit the `.shi`. Never edit the `.rs` beside it: it is written from the `.shi`.
2. Run `typeshi check --json`: one JSON object per problem, with its code, file and line. Exit 0 means it passed, 1 means it did not.
3. On a code such as `SHI001`, run `typeshi explain SHI001`. It gives the bug, an example and the fix. Fix the cause. Do not add `public` to get past SHI001 unless anyone at all may make that write.
4. When it passes, run `typeshi expand <file>` and read the Rust before anyone deploys it. A passing check is not an audit.

## Write a program

Use the plain dialect. `typeshi plain <file>` rewrites a slang file into it, and both give the same Rust.

```shi
declare_id!("7PxhmDuhhe394QJgKyW1P7Ce4dPCfFPN2yKq4KCCj7Vj");

program counter {
    account Counter {
        owner: Pubkey,
        total: u64,
    }

    accounts Add {
        #[account(mut, has_one = owner)]
        counter: Account<Counter>,
        owner: Signer,
    }

    instruction fn add(ctx, amount: u64) -> Result<()> {
        add!(counter.total, amount);
        Ok(())
    }
}
```

`has_one = owner` ties the stored owner to the signer. Without it, any wallet can write the account, and the compiler refuses the file with SHI001:

```shi,fail=SHI001
declare_id!("7PxhmDuhhe394QJgKyW1P7Ce4dPCfFPN2yKq4KCCj7Vj");

program counter {
    account Counter {
        owner: Pubkey,
        total: u64,
    }

    accounts Add {
        #[account(mut)]
        counter: Account<Counter>,
        owner: Signer,
    }

    instruction fn add(ctx, amount: u64) -> Result<()> {
        add!(counter.total, amount);
        Ok(())
    }
}
```

## Count a number

Start from a rule in [`rules/`](https://github.com/tickerzhq/typeshi/tree/main/rules) and change it. From a checkout:

```sh
typeshi rule rules/layoffs.shi
typeshi rule rules/layoffs.shi --emit hash
typeshi count rules/jobs.shi tests/fixtures/rules/bls-2026-12-13.json --since 2026-01-01 --today 2026-12-13 --json
```

`rule` prints the words a person approves. The hash changes when the rule does. `count --json` gives scaled integers: divide by 10 to the rule's `decimals`. A source revises its past, so say which version of a number the rule means (`vintage`). Matching a count does not make it settle a market.

## Read next

- [Plain dialect](https://github.com/tickerzhq/typeshi/blob/main/docs/plain.md): every keyword
- [Counting rules](https://github.com/tickerzhq/typeshi/blob/main/docs/rules.md)
- [What is proven, and what is not](https://github.com/tickerzhq/typeshi/blob/main/docs/proven.md)
- [Language reference in one file](https://typeshi.tickerz.com/llms.txt)
