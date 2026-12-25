// Three programs shown to every learner, in the language it is taught. They are never scored.
import { byText } from "./kit.mjs";
export default [
  {
    id: "podium", kind: "grouping and order",
    text: `Input: a list of [name, points]. Add up the points of each name. Leave out names whose total is zero or less. Return a list of [name, total], highest total first; equal totals in alphabetical order of name.`,
    gen: (d) => d.list(0, 9, () => [d.pick(["ann", "bo", "cy", "di", "ed"]), d.int(-4, 9)]),
    edge: [[], [["bo", 0]], [["bo", 3], ["ann", 3]]],
    solve: (xs) => { const m = {}; for (const [n, p] of xs) m[n] = (m[n] ?? 0) + p; return Object.entries(m).filter(([, t]) => t > 0).sort((a, b) => b[1] - a[1] || byText(a[0], b[0])); },
  },
  {
    id: "gate", kind: "state across steps",
    text: `Input: a list of texts, each "coin", "push" or "kick". A gate starts locked. "coin" on a locked gate unlocks it; on an unlocked gate the coin is wasted. "push" on an unlocked gate lets one person in and locks it; on a locked gate nothing happens. Two "kick"s in a row, with nothing between them, break the gate, and everything after that is ignored. Return {"in": people let in, "wasted": coins wasted, "broken": true or false}.`,
    gen: (d) => d.list(0, 12, () => d.pick(["coin", "coin", "push", "push", "kick"])),
    edge: [[], ["kick", "kick", "coin", "push"], ["kick", "coin", "kick", "push"]],
    solve: (xs) => { let open = false, n = 0, w = 0, last = "", broken = false; for (const x of xs) { if (broken) break; if (x === "coin") { if (open) w++; open = true; } else if (x === "push") { if (open) n++; open = false; } else if (last === "kick") broken = true; last = x; } return { in: n, wasted: w, broken }; },
  },
  {
    id: "unpack", kind: "reading text",
    text: `Input: a text such as "3a2bc". A whole number before a letter repeats that letter that many times; a letter with no number stands once. Numbers can have several digits, and 0 drops the letter. Return the unpacked text, or null if the text ends in a digit.`,
    gen: (d) => d.list(0, 6, () => (d.chance(0.6) ? String(d.pick([0, 1, 2, 3, 10, 12])) : "") + d.pick(["a", "b", "c"])).join("") + (d.chance(0.15) ? "4" : ""),
    edge: ["", "7", "0a", "12ab"],
    solve: (s) => { let n = "", out = ""; for (const c of s) if (c >= "0" && c <= "9") n += c; else { out += c.repeat(n === "" ? 1 : +n); n = ""; } return n === "" ? out : null; },
  },
];
