// A message is eight bits. Each bit is one stroke, always in the same place, so a mark is its message and there are 256 of them.
// The same eight places are the eight dots of a braille cell, which is how the wordless programs in bench/wordless were written.
export type Stroke = { x: number; y: number; r: number; a: number; round?: boolean };
const T = Math.PI;
export const STROKES: Stroke[] = [
  { x: -0.62, y: 0.02, r: 0.60, a: -T / 2 },
  { x: 0.02, y: 0.74, r: 0.56, a: 0 },
  { x: 0.62, y: 0.02, r: 0.60, a: -T / 2 },
  { x: 0.02, y: -0.74, r: 0.56, a: 0 },
  { x: 0.04, y: 0.20, r: 0.38, a: -T / 5 },
  { x: -0.02, y: -0.26, r: 0.38, a: T + T / 5 },
  { x: 0.86, y: 0.80, r: 0.17, a: 0.2, round: true },
  { x: -0.86, y: -0.80, r: 0.17, a: 0.2, round: true },
];
export const cellOf = (glyph: string) => glyph.codePointAt(0)! - 0x2800;

/** The outline of one stroke for flat drawings, in the mark's own units with y down. */
export function strokePath({ x, y, r, a, round }: Stroke) {
  const at = (u: number, v: number) => {
    const px = x + r * (u * Math.cos(a) - v * Math.sin(a)), py = y + r * (u * Math.sin(a) + v * Math.cos(a));
    return `${px.toFixed(3)} ${(-py).toFixed(3)}`;
  };
  if (round) return "M" + Array.from({ length: 16 }, (_, i) => at(0.62 * Math.cos((i * T) / 8), 0.62 * Math.sin((i * T) / 8))).join("L") + "Z";
  return `M${at(-0.86, 0)}L${at(-1, 0.34)}L${at(-0.45, 0.17)}L${at(1, 0.05)}L${at(1, -0.05)}L${at(-0.45, -0.17)}L${at(-1, -0.34)}Z`;
}

// The answers of one learner in bench/wordless (runs/ada/veiled-1.raw.md), one program a row, and the row that fails.
export const ANSWERS = ["⠘⠯", "⠝⢾", "⣩⣌", "⡐⢈", "⡠⠘⠯", "⢾⣩⣌", "⠝⡠⢈", "⣩⠸⡊", "⡐⣩⠸⡊", "⠘⡊⡐⠯", "⢾⣩⣌⠘", "⣌⡊⡠⠘⠯"];
export const FAILED = 11;
// Two marks of the same language that its learners saw alone: one sorts a list, one doubles it.
export const SORT = cellOf("⢾"), DOUBLE = cellOf("⠸");
