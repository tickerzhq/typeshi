import Glyph from "@/components/ui/Glyph";
import { Drawer, Drawers, PageEnd, Plate } from "@/components/Plate";
import content from "@/generated/content.json";
import web from "@/generated/web.json";
import { builtSource, fontKB, npm, PAGES, tokenCount, wasmGzipKB, wasmKB } from "@/lib/built";
import s from "./built.module.css";

const { crates, edition, msrv } = content.stack;

const STEPS = [
  {
    name: "Write a program",
    text: <>tock reads <code>.shi</code> as Rust tokens, so errors point to the line and column you wrote.</>,
    n: `${content.keywords.length} keywords`,
  },
  {
    name: "Check the units",
    text: <>Add SOL to USDC and <code>tock check</code> points out the two different units before you build.</>,
    n: "SHI002",
  },
  {
    name: "Generate Anchor Rust",
    text: <><code>tock build</code> writes <code>lib.rs</code> beside your source and runs <code>anchor build</code>.</>,
    n: `tock v${content.version}`,
  },
  {
    name: "Try it in the playground",
    text: "The same compiler runs in a web worker. You can edit a program and see its Rust output locally.",
    n: `${wasmGzipKB} KB gzipped`,
  },
];

type Row = { name: string; v?: string; what: string; href?: string };
const STACK: { title: string; rows: Row[] }[] = [
  {
    title: "the compiler",
    rows: [
      { name: "Rust", v: `${edition} edition`, what: `builds on Rust ${msrv} and up, checked on every pull request.`, href: "https://www.rust-lang.org" },
      { name: "proc-macro2", v: crates["proc-macro2"], what: "reads .shi as Rust tokens, with real lines and columns.", href: "https://crates.io/crates/proc-macro2" },
      { name: "syn", v: crates.syn, what: "parses the Rust it writes.", href: "https://crates.io/crates/syn" },
      { name: "prettyplease", v: crates.prettyplease, what: "prints it like a human wrote it.", href: "https://crates.io/crates/prettyplease" },
      { name: "Anchor", v: "1.2", what: "the Solana framework the output is for.", href: "https://www.anchor-lang.com" },
    ],
  },
  {
    title: "the browser",
    rows: [
      { name: "wasm-bindgen", v: crates["wasm-bindgen"], what: `the same crate as the CLI, as ${wasmKB} KB of WebAssembly.`, href: "https://github.com/wasm-bindgen/wasm-bindgen" },
      { name: "Web Worker", what: "the compiler runs off the main thread. no worker, it falls back to the page.", href: "https://developer.mozilla.org/docs/Web/API/Web_Workers_API" },
      { name: "CodeMirror", v: npm("@codemirror/view"), what: "the editor. its keyword lists come from the VS Code grammar in the repo.", href: "https://codemirror.net" },
    ],
  },
  {
    title: "the site",
    rows: [
      { name: "Next.js", v: npm("next"), what: "renders the public pages at build time.", href: "https://nextjs.org" },
      { name: "React", v: npm("react"), what: "renders the blocks and handles interactions.", href: "https://react.dev" },
      { name: "Phosphor", v: npm("@phosphor-icons/react"), what: "the same interface icons as Tickerz.", href: "https://phosphoricons.com/" },
      { name: "Tailwind CSS", v: npm("tailwindcss"), what: "lays out the pages using the site’s design tokens.", href: "https://tailwindcss.com" },
      { name: "Base UI", v: npm("@base-ui/react"), what: "provides accessible tabs and dialogs.", href: "https://base-ui.com" },
      { name: "TypeScript", v: npm("typescript"), what: "strict, everywhere in the site.", href: "https://www.typescriptlang.org" },
      { name: "Geist, Geist Mono", what: `the reading and code faces, self-hosted, ${fontKB} KB with the headlines.`, href: "https://vercel.com/font" },
      { name: "Marcellus", what: "every headline, from letters cut in Roman stone.", href: "https://fonts.google.com/specimen/Marcellus" },
      { name: "Blender", v: "5.3", what: "the carved objects, drawn by code with the language’s own marks.", href: "https://www.blender.org" },
      { name: "next/og", what: "draws the share cards for page links.", href: "https://nextjs.org/docs/app/api-reference/functions/image-response" },
    ],
  },
  {
    title: "checks and shipping",
    rows: [
      { name: "Playwright", v: npm("@playwright/test"), what: "the built site on a desktop and a phone.", href: "https://playwright.dev" },
      { name: "axe-core", v: npm("@axe-core/playwright"), what: "checks accessibility in both themes.", href: "https://github.com/dequelabs/axe-core" },
      { name: "GitHub Actions", what: "every check below, on every pull request.", href: "https://github.com/tickerzhq/tock/actions" },
      { name: "Dependabot", what: "crates, npm packages and actions, bumped as pull requests.", href: "https://docs.github.com/code-security/dependabot" },
      { name: "Vercel", what: "hosts the site.", href: "https://vercel.com" },
    ],
  },
];

const COLORS = [
  { token: "accent-fill", name: "teal", job: "primary actions and successful builds." },
  { token: "state-error", name: "red", job: "ngmi. errors and banned moves." },
  { token: "state-warning", name: "amber", job: "a warning." },
  { token: "syntax-keyword", name: "text", job: "keywords in the editor." },
] as const;

const CHECKS = [
  { name: <code>cargo fmt</code>, text: "Check Rust formatting." },
  { name: <code>cargo clippy</code>, text: "Treat warnings as errors." },
  { name: <code>cargo test</code>, text: "Test the compiler, CLI, editor grammar and examples." },
  { name: <>Rust {msrv}</>, text: "Build with the oldest supported compiler." },
  { name: <>Anchor 1.2</>, text: "Compile the generated Solana programs against Anchor." },
  { name: <>Lean 4.8</>, text: "Check a daily row count and reject a replay with a missing day." },
  { name: <>Content sync</>, text: "Compare WebAssembly output with the saved Rust and test every lesson before and after the fix." },
  { name: <code>npm test</code>, text: "Check design tokens, contrast, icons and the Tickerz recounts." },
  { name: <code>npm run e2e</code>, text: "Test accessibility, phone layouts and the live compiler in Chromium." },
];

const OPEN = [
  { href: "/llms.txt", name: "llms.txt", text: "the language and examples for agents." },
  { href: "/tokens/tock.resolver.json", name: "/tokens/", text: "the design tokens, in their W3C format." },
  { href: "/manifest.webmanifest", name: "manifest", text: "add it to a home screen. the icon is the fn tile." },
  { href: "https://github.com/tickerzhq/tock", name: "github", text: "the compiler, the site, all of it. MIT." },
];

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Plate page="/built" title="Built with itself." action={{ href: "#source-h", label: "Read this page’s source" }}>
        tock writes the pages of this site. The same compiler runs in your browser.
      </Plate>
      <Drawers><div className={s.page}>{children}</div></Drawers>
      <PageEnd from="/built" />
    </>
  );
}

export function Source() {
  return (
    <Drawer id="source-h" title="This page, in tock">
      <p className={s.sub}>
        In <a href="https://github.com/tickerzhq/tock/tree/main/site/web">site/web</a>, <code>deadass</code> declares
        a constant. This one sets the URL, sitemap priority, title, description and section order for the page you’re reading.
      </p>
      <figure className="m-0 mb-6 overflow-hidden rounded-card border border-line-strong bg-raised">
        <figcaption className="flex flex-wrap justify-between gap-2 border-b border-line px-4 py-3 font-mono text-label">
          <span className="text-brand-text">built.shi</span>
          <span className="text-ink-2">/built</span>
        </figcaption>
        <pre className="m-0 whitespace-pre-wrap p-4 text-code leading-relaxed">{builtSource}</pre>
      </figure>
      <p className={s.sub}>
        At build time, <code>tock.wasm</code> turns these declarations into Rust.{" "}
        <a href="https://github.com/tickerzhq/tock/blob/main/site/scripts/web.mjs">This site’s web adapter</a>{" "}
        reads the Rust and generates Next.js <code>page.tsx</code> files, navigation and the sitemap.
      </p>
      <p className={s.sub}>React handles interactions. Tailwind and design tokens control how each section looks.</p>
      <p className={s.sub}>
        <a href="/site.lean" download>Download the Lean proof</a> that the generated list has unique paths and every
        internal menu link points to a listed page. Check it with <code>lean site.lean</code>.
      </p>
      <p className="m-0 text-small text-ink-2">
        <span>{PAGES.length} pages</span> · Web sources · SHA-256 <code title={web.sourceHash}>{web.sourceHash.slice(0, 12)}…</code>
      </p>
    </Drawer>
  );
}

export function Flow() {
  return (
    <Drawer id="flow-h" title="The compiler">
      <ol className={s.steps}>
        {STEPS.map((st, i) => (
          <li key={st.name}>
            <span className={s.stepN} aria-hidden="true">
              {String(i + 1).padStart(2, "0")}
            </span>
            <b>{st.name}</b>
            <span>{st.text}</span>
            <span className={s.fact}>{st.n}</span>
          </li>
        ))}
      </ol>
    </Drawer>
  );
}

export function Stack() {
  return (
    <Drawer id="stack-h" title="What it stands on">
      <div className={s.groups}>
        {STACK.map((g) => (
          <div key={g.title} className={s.group}>
            <h3 className={s.h3}>{g.title}</h3>
            <dl className={s.rows}>
              {g.rows.map((r) => (
                <div key={r.name} className={s.row}>
                  <dt>
                    {r.href ? <a href={r.href}>{r.name}</a> : r.name}
                    {r.v ? <span className={s.v}>{r.v}</span> : null}
                  </dt>
                  <dd>{r.what}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </Drawer>
  );
}

export function Design() {
  return (
    <Drawer id="system-h" title="The design system">
      <p className={s.sub}>
        The site turns W3C design tokens into {tokenCount} CSS variables. Both themes support higher contrast
        when your system requests it.
      </p>
      <div className={s.system}>
        <ul className={s.colors} aria-label="colors, each with a job">
          {COLORS.map((c) => (
            <li key={c.token}>
              <span className={s.swatch} data-color={c.token} aria-hidden="true" />
              <b>{c.name}</b>
              <span>{c.job}</span>
            </li>
          ))}
        </ul>
        <div className={s.type}>
          <figure className={s.spec}>
            <span className={s.sans} aria-hidden="true">
              Aa
            </span>
            <figcaption>
              <b>Geist</b> reading. Headlines are Marcellus, from letters cut in stone.
            </figcaption>
          </figure>
          <figure className={s.spec}>
            <span className={s.mono} aria-hidden="true">
              {"{}"}
            </span>
            <figcaption>
              <b>Geist Mono</b> what you type and what it prints.
            </figcaption>
          </figure>
          <figure className={s.spec}>
            <span className={s.tile} aria-hidden="true">
              fn
            </span>
            <figcaption>
              <b>the mark</b> the header&apos;s fn, drawn from Geist Mono&apos;s own outlines into every icon a browser or
              phone asks for.
            </figcaption>
          </figure>
        </div>
      </div>
    </Drawer>
  );
}

export function Checks() {
  return (
    <Drawer id="checks-h" title="Checked on every change">
      <ol className={s.checks}>
        {CHECKS.map((c, i) => (
          <li key={i}>
            <b>{c.name}</b>
            <span>{c.text}</span>
          </li>
        ))}
      </ol>
    </Drawer>
  );
}

export function Open() {
  return (
    <Drawer id="open-h" title="Open files">
      <ul className={s.open}>
        {OPEN.map((o) => (
          <li key={o.href}>
            <a href={o.href}>
              <span className={s.openName}>
                {o.name} <Glyph name="next" />
              </span>
              <span className={s.openText}>{o.text}</span>
            </a>
          </li>
        ))}
      </ul>
    </Drawer>
  );
}
