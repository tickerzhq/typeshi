# What the best language and framework sites do

Read live on Dec 9 2026 at 1280 and 390 px: bun.sh, deno.com, linear.app, vercel.com, nextjs.org, tailwindcss.com,
astro.build, vite.dev, effect.website, convex.dev, react.dev, biomejs.dev, gleam.run, rust-lang.org,
typescriptlang.org, svelte.dev, ziglang.org, go.dev, elm-lang.org, roc-lang.org, unison-lang.org, modular.com/mojo,
moonbitlang.com and lean-lang.org. Fonts, sizes and colors below are computed values read from the pages, not guesses.

## The headline

| site | face | size, weight, tracking |
|---|---|---|
| bun.sh | Archivo (condensed) | 76 px, 900, -0.015 em |
| tailwindcss.com | Inter | 96 px, 400, -0.05 em |
| vercel.com, nextjs.org | Geist | 64 px, 400 to 450, -0.06 em |
| convex.dev | Neue Haas Grotesk Display | 60 px, 900, -0.04 em, all caps |
| linear.app | Inter | 64 px, 510, -0.02 em |
| moonbitlang.com | system | 54 px, 800, -0.03 em |
| astro.build | Obviously (wide) | 48 px, 700 |
| vite.dev | APK Protocol | 60 px, 500, -0.05 em |

Two ways work. Very large and light with very tight tracking (Tailwind, Vercel), or heavy with a face that has a
point of view (Bun's condensed Archivo, Convex's 900 caps, Astro's wide Obviously). What fails is the middle: a
default face at a default size and weight (Biome, Lean, Go, Elm). The sites that read as themselves all chose a
display face or used a common one at an extreme.

## The hero is the claim beside the proof

The product does its thing in the first screen, with real output, not an illustration of it:

- Bun: the claim on the left, a live benchmark (install times, Bun against yarn, pnpm, npm) on the right, with tabs.
- TypeScript: an editor showing the type error the language exists to catch, with tabs (Editor Checks, Auto-complete).
- MoonBit and Lean: real code in tabs beside the claim (Lean's tabs are Powerful Automation, Mathematics, Program
  Verification).
- Deno: a list of everything the binary does, one item lit at a time.
- Effect: under the hero, tabs of real operators (concurrency, schedule, error handling) with the code.

Where the hero is only a sentence and a button (React, Roc, Elm, Go), the page feels like documentation.

## The install, and now the agent

Every strong page puts the install in the hero with a copy button: Bun (with an OS switch), Next, Astro, Vite
(tabs for npm, yarn, pnpm, bun, deno), Effect. The new move is install for agents: Convex's hero leads with "Copy
the setup prompt for your agent", Deno has "Or let your agent do it", Effect has "Write Effect code with AI".

## One owned color, used without fear

Bun's pink fills a whole closing band. Convex's yellow, red and purple stripes run through the page. Astro is
purple from edge to edge. Rust's yellow button is the only color on its first screen. Deno owns mint. The weak sites
use a generic blue (TypeScript, Biome, Lean, Go). A color is only owned when it appears at scale at least once.

## A mark with a face

Bun's bun, Gleam's star, Go's gopher, Deno's dinosaur: the mark is a character, repeated in the 404, the footer
and the share card. Bun ends its page with the mascot peeking from the footer.

## Below the hero

- Real product at scale: Linear shows its whole app, full width, then one screen per job (intake, planning,
  AI, review), each with a short paragraph and a link.
- Comparison: Bun's table of features against Node and Deno, row by row, with ticks.
- Numbers: benchmarks with the method under them (Bun prints the machine, cache state and medians).
- People: Effect puts named engineers and the companies they ship at, with photos; Linear and Bun use logo rows.
- A closing band in the owned color with the install again (Bun: "Try it on the repo you have right now").

## On a phone

The headline fills the width at 40 to 48 px, the main action is full width, and the proof comes right after it.
Bun and Convex keep their heavy type; Tailwind keeps its tracking. Announcement bars and cookie banners take a
third of the first screen on Deno, Convex, Mojo and Biome: none of that.

## What this means for typeshi

- Keep typeshi's own identity: near-black, the lime `fn` tile, heavy tight type, the compiler's real output as the
  picture. Use lime at scale once (a closing band, like Bun's pink), and as the one action elsewhere.
- The hero is the claim beside the proof: the real compiler refusing a rule whose words and code disagree, in tabs
  (the rule, the exploit, units, the contract), the way TypeScript and Bun do it.
- Install in the hero with a copy button, and a second way in for agents: a prompt to copy, and `llms.txt`.
- Below: the exploits as a ledger with real numbers (Bun's benchmark discipline: method under the number), one file
  compiled to every copy (Linear's one screen per job), a comparison against Anchor, Solidity and Lean that says
  where typeshi loses, then the closing band.
- Choose the display face on purpose. Geist alone is Vercel's look; either use it at an extreme or pick a face with a
  point of view, tested beside the `fn` tile.
