const marker = "typeshi-signal-v1=";

/** The sender must be a non-identity permutation of the 256 possible bytes. */
export function checkContribution(table: number[]): boolean {
  if (!Array.isArray(table) || table.length !== 256) return false;
  const seen = new Set<number>();
  for (const value of table) {
    if (!Number.isInteger(value) || value < 0 || value > 255 || seen.has(value)) return false;
    seen.add(value);
  }
  return table.some((value, input) => value !== input);
}

/** Keep only an exact, unique marker line. Never return any surrounding PR text. */
export function parseContribution(body: string): number[] | null {
  if (typeof body !== "string" || body.length > 65_536) return null;
  const start = body.indexOf(marker);
  if (start < 0 || start !== body.lastIndexOf(marker) || (start > 0 && body[start - 1] !== "\n")) return null;
  const hex = body.slice(start + marker.length, start + marker.length + 512);
  if (hex.length !== 512 || /[^0-9a-f]/.test(hex)) return null;
  const end = start + marker.length + 512;
  if (end !== body.length && body[end] !== "\n" && !body.startsWith("\r\n", end)) return null;
  const table = Array.from({ length: 256 }, (_, i) => parseInt(hex.slice(2 * i, 2 * i + 2), 16));
  return checkContribution(table) ? table : null;
}
