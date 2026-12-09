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

# How they are built: read from source and from the live builds

Source read on Dec 9 2026 from public repos: tailwindlabs/tailwindcss.com, reactjs/react.dev, Effect-TS/website,
sveltejs/svelte.dev, gleam-lang/website, rust-lang/www.rust-lang.org, biomejs/website (lean-lang.org's repo is only a
redirect). Live numbers are from one load at 1280 px in headless Chromium, so read them as orders of magnitude.

## Stacks

| site | stack | code highlighting | playground |
|---|---|---|---|
| tailwindcss.com | Next 16 App Router, Tailwind 4.3, Headless UI, motion 12 | Shiki at build in a server component, theme colors are CSS variables, `// [!code ++]` notation transformers | none |
| react.dev | Next 15 Pages Router, React Compiler, Tailwind 3 | Lezer `highlightTree` at runtime, lazy, `<pre>` fallback; numbered "steps" in fence meta | Sandpack |
| effect.website | Astro 7, React islands, Tailwind 4, Base UI | Expressive Code at build, "Open in Playground" on every block, doc snippets run as tests | Monaco + WebContainer + xterm |
| svelte.dev | SvelteKit 3, Svelte 5 | build-time with twoslash type hovers, cached on disk, JS/TS toggle | Rollup in a worker, CodeMirror 6, sandboxed iframe |
| biomejs.dev | Astro + Starlight | static | the Rust tool as wasm in a worker, CodeMirror 6, state in the URL, axe tests |
| gleam.run | a Gleam program (Lustre), no SSG | build-time, zero JS | the Rust compiler as wasm in a worker (separate repo) |
| rust-lang.org | Rust + Handlebars + Sass, Fluent i18n in 15 locales | highlight.js 10 (2020) | none on the site |

## Live builds

| site | JS | fonts | LCP | CLS | CSS variables | reduced-motion rules | view transitions |
|---|---|---|---|---|---|---|---|
| typeshi | 1,098 KB | 64 KB | 400 ms | 0 | 239 | 2 | yes |
| astro.build | 14 KB | 191 KB | 736 ms | 0 | 190 | 4 | yes |
| svelte.dev | 292 KB | 69 KB | 576 ms | 0 | 100 | 1 | no |
| bun.sh | 660 KB | 37 KB | 880 ms | 0 | 197 | 12 | yes |
| nextjs.org | 1,839 KB | 91 KB | 456 ms | 0 | 704 | 5 | yes |
| effect.website | 2,011 KB | 230 KB | 888 ms | 0.096 | 288 | 6 | yes |
| linear.app | 4,110 KB | 501 KB | 2,508 ms | 0 | 772 | 52 | yes |

typeshi's site is already fast (best LCP here, no shift, the smallest font payload but Bun's). The gap is design, not
engineering.

## Techniques worth taking, and where they live

1. **The hero runs the real thing.** Effect's operator tabs are a typed catalog (`features/visual-effect/catalog`),
   each example's code runs in the browser and lights up the span executing. typeshi already ships its compiler as
   wasm: the hero's tabs should run it and highlight the line it refuses or the Rust it writes.
2. **Hover a line, see what it became.** react.dev's `useCodeHover` measures the matching element in the preview and
   draws an overlay. For typeshi: hover a `.shi` line, light the Anchor Rust it compiled to.
3. **Build-time highlighting with a CSS-variable theme and notation.** Tailwind's Shiki theme uses CSS variables and
   `[!code ++]` transformers. typeshi already has a TextMate grammar (`editors/vscode`) that Shiki can load directly.
4. **Every code block opens in the playground, and every example is a test.** Effect's expressive-code plugin and
   doctest; Biome's docs generated from the tool's source with asserted diagnostics. typeshi's `sync.mjs` already fails
   the build on stale output; extend it to every snippet on the site.
5. **Tutorial: start and solution, checked live, with a solve toggle; on a phone, two panes that slide.** svelte.dev's
   `app-a`/`app-b` and `ScreenToggle`. typeshi has `start.shi`/`solution.shi` already.
6. **An engineered frame.** Tailwind's full-bleed hairlines (`grid-container.tsx`, pseudo-elements 200vw wide) and
   hatched gutters, from a few lines of CSS.
7. **A mark with moods.** Gleam's Lucy has 33 SVG variants (error, happy, sleep) and turns on hover. typeshi's `fn`
   tile can have a few: idle, compiling, refused, passed, used in the playground, the 404 and the favicon.
8. **Agents as readers.** react.dev serves any page as Markdown on `Accept: text/markdown`; svelte.dev generates
   `llms-full.txt`. typeshi has `llms.txt`; add the Markdown route and a copy-the-prompt install.
9. **Motion with a brake.** Effect checks reduced motion in about 47 files and disables every hero keyframe under it.
   Tailwind and react.dev never check it. typeshi already does; keep it on every new animation.
