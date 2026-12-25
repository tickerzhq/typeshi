// tock's site-local web target. Only the typed constructors below can become React
// elements. Read the Rust emitted by the real compiler, never evaluate source strings.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readShi } from "./web-ast.mjs";
import { webProof } from "./web-proof.mjs";

const script = fileURLToPath(import.meta.url);
const site = dirname(dirname(script));
const read = (file) => readFileSync(join(site, file), "utf8");
export const sources = () => Object.fromEntries(
  readdirSync(join(site, "web")).filter((name) => name.endsWith(".shi")).sort().map((name) => [name, read("web/" + name)]),
);

function check(condition, message) {
  if (!condition) throw new Error("tock web: " + message);
}

function ctor(node, name, arity) {
  check(node?.call === name && node.args.length === arity, `expected ${name} with ${arity} arguments`);
  return node.args;
}

const list = (values, transform) => {
  check(Array.isArray(values) && values.length > 0, "expected a nonempty array");
  return values.map(transform);
};

const iconNames = new Set(["Route", "ChartColumn", "BookOpen", "SquareTerminal", "FileCheck2", "Code"]);

// Check the bindings once at build time. The final type check also verifies the generated
// props against each screen. Rust names and user strings never supply import paths.
function bindings(paths, values) {
  function text(value) {
    check(typeof value === "string" && value.trim(), "expected nonempty text");
    return value.replace(/\{(\w+)\}/g, (_, key) => {
      check(Object.hasOwn(values, key), "unknown data field " + key);
      return values[key];
    });
  }
  function href(value) {
    const url = text(value);
    const path = url.split("#")[0];
    check(!/[\s\\]/.test(url) && (paths.has(path) || ["/llms.txt", "/tokens/tock.resolver.json", "/lab/join.json"].includes(path)
      || /^https:\/\/(github\.com|tickerz\.com|labs\.tickerz\.com)(\/|$)/.test(url)), "unknown link " + url);
    return url;
  }
  function link(node) {
    const [url, label] = ctor(node, "Link::new", 2);
    return { href: href(url), label: text(label) };
  }
  function navigation(node) {
    const [main, more, groups] = ctor(node, "Navigation::new", 3);
    return {
      main: list(main, (item) => {
        const [url, label, line, icon] = ctor(item, "Nav::new", 4);
        check(iconNames.has(icon), "unknown icon " + icon);
        return { href: href(url), label: text(label), line: text(line), icon };
      }),
      more: list(more, link),
      groups: list(groups, (group) => {
        const [label, links] = ctor(group, "Group::new", 2);
        return { label: text(label), links: list(links, link) };
      }),
    };
  }
  function ideas(nodes) {
    return list(nodes, (node) => {
      const [title, line] = ctor(node, "Idea::new", 2);
      return { title: text(title), line: text(line) };
    });
  }
  function indexes(nodes, allowed = ["PERM", "STRPA"]) {
    const indexes = list(nodes, (node) => {
      const [ticker, label] = ctor(node, "Index::new", 2);
      check(allowed.includes(ticker), "unknown Tickerz index");
      return { ticker, label: text(label) };
    });
    check(new Set(indexes.map(i => i.ticker)).size === allowed.length && indexes.length === allowed.length, "incomplete or repeated indexes");
    return indexes;
  }
  const section = { title: text, href };
  const more = { ...section, description: text, more: link };
  const heading = { title: text, description: text };
  const signatures = {
    HOME: {
      Hero: { title: text, accent: text, description: text, world: link, primary: link, secondary: link },
      Symbols: heading,
      Findings: { ...heading, later: text, takeaway: text, explore: link, guest: link },
      Language: { ...heading, install: text, source: link, trial: link, lab: link },
      Vision: { ...section, ideas },
      Recount: { ...heading, period: text, indexes, series: (nodes) => indexes(nodes, ["JOBS", "UNEMP", "CPI", "CORECPI"]), csv: link, sources: link },
      History: { ...section, description: text },
    },
    HISTORY: { Intro: heading, Compiler: more, Cases: more, Checks: section, Tour: section },
    LAB: { Agents: { ...heading, joinLink: link }, Signals: { ...heading, prompt: text, source: link, results: link } },
    GENESIS: { Invention: { ...heading, contact: link }, Participate: heading },
    ORIGIN: {
      Opening: { ...heading, next: link }, Understood: { title: text, after: text, description: text }, Stranger: { ...heading, clock: text }, Listener: heading,
      Taught: { ...heading, source: link }, Next: { ...heading, primary: link, secondary: link },
    },
    WORLD: { World: { ...heading, source: link }, Evidence: { ...heading, runs: link } },
    LIVE: { Learning: { ...heading, source: link } },
    LEAN: { Heading: { ...heading, linkText: text, href }, Proof: {} },
    TOUR: { Heading: heading, Lessons: {} },
    PLAY: { Title: { text }, Editor: {} },
    LESSON: { Lesson: {} },
    SHARED: { Shared: {} },
    BUILT: { Source: {}, Flow: {}, Stack: {}, Design: {}, Checks: {}, Open: {} },
    EXPLOITS: { Ledger: {}, Cases: {}, Limits: {} },
    OPINIONS: { Banned: {}, Says: {}, Diagnostics: {}, Confessions: {} },
    KEYWORDS: { Words: {}, How: {} },
    ROADMAP: { Vision: {}, Horizons: {} },
    SCOREBOARD: { Pilot: {}, Signals: {}, Repair: {}, Refusals: {}, Views: {}, Speed: {}, Targets: {}, Tools: {}, Models: {} },
  };
  function block(page, node) {
    const name = node?.call?.split("::")[1];
    const types = signatures[page];
    check(Object.hasOwn(signatures, page) && Object.hasOwn(types, name), `unknown block ${page}.${name}`);
    const fields = Object.entries(types[name]);
    const args = ctor(node, "Block::" + name, fields.length);
    const props = fields.map(([key, convert], i) => `${key}={${JSON.stringify(convert(args[i]))}}`);
    return { name, jsx: "<" + [name, ...props].join(" ") + " />" };
  }
  return { text, navigation, block };
}

function render({ file, name, path, title, description, blocks }) {
  const header = `// @generated from web/${file} by npm run web. Edit the .shi source.\n`;
  if (name === "LESSON" || name === "SHARED") {
    const lesson = name === "LESSON";
    check(path === (lesson ? "/tour/[slug]" : "/p/[code]"), "unexpected parameterized route");
    const config = lesson ? "dynamicParams = false" : 'dynamic = "force-dynamic"';
    return header + `export const ${config};\nexport { ${blocks[0].name} as default, generateMetadata${lesson ? ", generateStaticParams" : ""} } from "./Screen";\n`;
  }
  check(!path.includes("["), "unsupported parameterized route");
  const meta = path === "/" ? "" : 'import { pageMeta } from "@/lib/meta";\n\n' +
    "export const metadata = pageMeta(" + JSON.stringify({ path, title, description }, null, 2) + ");\n";
  return header + `import { Layout, ${blocks.map((b) => b.name).join(", ")} } from "./Screen";
${meta}
export default function Page() {
  return (
    <Layout>
${blocks.map((b) => "      " + b.jsx).join("\n")}
    </Layout>
  );
}
`;
}

export function compileSite(files) {
  const content = JSON.parse(read("src/generated/content.json"));
  const sorted = Object.keys(files).sort();
  const sourceHash = createHash("sha256").update(sorted.map((file) => files[file]).join("\n")).digest("hex");
  const paths = new Set();
  const names = new Set();
  const pages = [];
  let menu;
  for (const file of sorted) {
    check(/^[a-z0-9-]+\.shi$/.test(file), "unexpected source filename");
    for (const { name, type, value } of readShi(files[file], file)) {
      check(!names.has(name), "duplicate declaration " + name);
      names.add(name);
      if (name === "SITE" && type === "Navigation") {
        menu = value;
        continue;
      }
      check(type === "Page", "expected Page");
      const [path, weight, title, description, body] = ctor(value, "Page::new", 5);
      check(typeof path === "string" && (path === "/" || /^(?:\/(?:[a-z0-9-]+|\[[a-z]+\]))+$/.test(path)), "invalid route");
      check(!paths.has(path), "duplicate route " + path);
      check(Number.isInteger(weight) && weight >= 0 && weight <= 100 && (name === "SHARED") === (weight === 0), "invalid sitemap priority");
      paths.add(path);
      pages.push({ file, name, path, priority: weight / 100, title, description, body });
    }
  }
  const { A, B } = JSON.parse(read("src/app/scoreboard/pilot.json")).outputs;
  check(A.total === B.total && A.correct === B.correct && JSON.stringify(A.misses) === JSON.stringify(B.misses) && A.tokens > B.tokens, "refresh the homepage pilot comparison");
  const { text, navigation, block } = bindings(paths, {
    correct: B.correct, tasks: B.total, saved: ((1 - B.tokens / A.tokens) * 100).toFixed(1),
    lessonCount: content.tour.length, chapterCount: new Set(content.tour.map((l) => l.chapter)).size,
    exploitCount: content.exploits.length, keywords: content.keywords.length,
    exploitTotal: `$${content.exploitTotal.usdM}M and ${content.exploitTotal.sol.toLocaleString("en-US")} SOL`,
  });
  const home = pages.find((p) => p.name === "HOME");
  check(home?.path === "/", "missing homepage");
  const manifest = { sourceHash, home: { title: text(home.title), description: text(home.description) },
    pages: pages.map(({ name, path, priority, title, description }) => ["LESSON", "SHARED"].includes(name)
      ? { path, priority } : { path, priority, title: text(title), description: text(description) }),
    nav: navigation(menu) };
  const output = new Map();
  for (const page of pages) {
    const blocks = list(page.body, (node) => block(page.name, node));
    check(new Set(blocks.map((b) => b.name)).size === blocks.length, "repeated block on " + page.path);
    const dynamic = ["LESSON", "SHARED"].includes(page.name);
    const title = dynamic ? "" : text(page.title);
    const description = dynamic ? "" : text(page.description);
    output.set(join("src/app", page.path, "page.tsx"), render({ ...page, title, description, blocks }));
  }
  const screens = readdirSync(join(site, "src/app"), { recursive: true })
    .filter((file) => /(^|\/)Screen\.tsx$/.test(file));
  check(screens.length === pages.length && screens.every((file) =>
    output.has(join("src/app", dirname(file), "page.tsx"))), "each React screen needs exactly one .shi route");
  output.set("src/generated/web.json", JSON.stringify(manifest, null, 2) + "\n");
  output.set("public/site.lean", webProof(manifest, content));
  return output;
}

if (process.argv[1] && resolve(process.argv[1]) === script) {
  const files = sources();
  const output = compileSite(files);
  for (const [name, code] of output) writeFileSync(join(site, name), code);
  console.log(`web: ${Object.keys(files).length} .shi programs, ${output.size - 2} Next.js routes, navigation and a Lean certificate`);
}
