// Read declarative site data from the Rust that typeshi emits. Nothing in a .shi file is executed.
import { readFileSync } from "node:fs";
import { rustLanguage } from "@codemirror/lang-rust";
import { initSync, transpile } from "../src/wasm/typeshi_wasm.js";

initSync({ module: readFileSync(new URL("../public/typeshi.wasm", import.meta.url)) });

function compile(source, filename) {
  const result = JSON.parse(transpile(source, false));
  if (!result.ok || result.diags.length) {
    const diagnostic = result.diags.map((d) => d.rendered.replace("lib.shi:", () => `${filename}:`)).join("\n");
    throw new Error(`${filename}: typeshi rejected the web source\n${diagnostic}`);
  }
  return result.rust;
}

function children(node) {
  const list = [];
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (child.name !== "LineComment" && child.name !== "BlockComment") list.push(child);
  }
  return list;
}

function items(text, filename) {
  const tree = rustLanguage.parser.parse(text);
  tree.iterate({ enter(node) {
    if (node.type.isError) throw new Error(`${filename}: unsupported web syntax near ${text.slice(node.from, node.from + 36)}`);
  } });
  return children(tree.topNode);
}

// The compiler always supplies the Anchor prelude and its Cope error enum. Compare them
// to the empty program rather than silently discarding arbitrary imports, enums or attributes.
const boilerplate = (rust, nodes) => nodes.filter((n) => n.name !== "ConstItem").map((n) => rust.slice(n.from, n.to)).join("\n");
const empty = compile("", "empty.shi");
const generated = boilerplate(empty, items(empty, "empty.shi"));

export function readShi(source, filename) {
  const rust = compile(source, filename);
  // Some non-web declarations (no_cap, pocket_money) disappear during transpilation.
  // Check the input's top-level boundaries too, preserving offsets for the original keyword.
  const declarations = items(source.replace(/\bdeadass\b/g, "const  "), filename);
  if (!declarations.length || declarations.some((n) => n.name !== "ConstItem" || !source.startsWith("deadass", n.from)))
    throw new Error(`${filename}: expected only deadass declarations`);

  const nodes = items(rust, filename);
  const constants = nodes.filter((n) => n.name === "ConstItem");
  if (boilerplate(rust, nodes) !== generated || constants.length !== declarations.length)
    throw new Error(`${filename}: unexpected items in the emitted Rust`);

  const text = (node) => rust.slice(node.from, node.to);
  const args = (group) => children(group).slice(1, -1).filter((n) => n.name !== ",").map(value);

  function value(node) {
    const literal = text(node);
    if (node.name === "String") {
      try {
        return JSON.parse(literal);
      } catch {
        throw new Error(`${filename}: use JSON string escapes in ${literal}`);
      }
    }
    if (node.name === "Integer" && /^\d+$/.test(literal) && Number.isSafeInteger(Number(literal))) return Number(literal);
    const parts = children(node);
    if (node.name === "ReferenceExpression" && parts.length === 2 && parts[0].name === "&" && parts[1].name === "ArrayExpression")
      return args(parts[1]);
    const unit = node.name === "ScopedIdentifier";
    if (unit || (node.name === "CallExpression" && parts.length === 2 && parts[0].name === "ScopedIdentifier" && parts[1].name === "ArgList")) {
      const call = unit ? literal : text(parts[0]);
      if (/^[A-Z]\w*::[A-Za-z_]\w*$/.test(call)) return { call, args: unit ? [] : args(parts[1]) };
    }
    throw new Error(`${filename}: unsupported web value ${literal.slice(0, 80)}`);
  }

  const names = new Set();
  return constants.map((item) => {
    const parts = children(item);
    const [, , id, , type, , expression] = parts;
    if (parts.length !== 8 || text(parts[0]) !== "pub" || id.name !== "BoundIdentifier" || type.name !== "TypeIdentifier")
      throw new Error(`${filename}: expected deadass NAME: Type = value;`);
    const name = text(id);
    if (names.has(name)) throw new Error(`${filename}: duplicate declaration ${name}`);
    names.add(name);
    return { name, type: text(type), value: value(expression) };
  });
}
