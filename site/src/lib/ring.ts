export const initial = [0,21,46,47];
export const length = 97;

// The leftmost cell is the high bit, the rightmost is the low bit.
export function evolveRing(outputs: string, lights: number[]) {
  if (!/^[01]{32}$/.test(outputs)) throw new RangeError("Expected 32 output bits");
  const rows = [Array.from({length},(_,x) => Number(lights.includes(x)))];
  for (let t=0; t<38; t++) {
    const previous = rows[t];
    rows.push(previous.map((_,x) => {
      let view = 0;
      for (let j=-2;j<=2;j++) view = 2*view + previous[(x+j+length)%length];
      return Number(outputs[view]);
    }));
  }
  return rows;
}
