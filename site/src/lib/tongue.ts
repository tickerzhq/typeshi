// Two small networks and one alphabet nobody gave them. The sender sees a letter and may only send eight yes or no answers.
// The receiver sees only those eight and has to name the letter. Nothing tells them which mark should mean what.
export const LETTERS = "abcdefghijklmnopqrstuvwxyz0123456789.,?'";
const N = LETTERS.length, BITS = 8, RATE = 0.12;

function random(seed: number) {
  let a = Math.imul(seed + 1, 0x9e3779b1) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Tongue = { send: Float64Array; hear: Float64Array };

// How many times the pair had practised every letter at each step a visitor sees.
export const STEPS = [0, 1, 2, 3, 4, 6, 9, 14, 30, 110];

/** The pair at each of STEPS, the untrained pair first. */
export function invent(seed: number): Tongue[] {
  const next = random(seed), send = Float64Array.from({ length: N * BITS }, () => next() - 0.5), hear = Float64Array.from({ length: BITS * N }, () => 0.2 * (next() - 0.5));
  const keep = () => ({ send: send.slice(), hear: hear.slice() }), out = [keep()], last = STEPS[STEPS.length - 1], order = Array.from({ length: N }, (_, i) => i), guess = new Float64Array(N);
  for (let round = 1; round <= last; round++) {
      for (let i = N - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      for (const letter of order) {
        const at = letter * BITS;
        let sum = 0, top = -Infinity;
        for (let c = 0; c < N; c++) { let v = 0; for (let b = 0; b < BITS; b++) v += (send[at + b] >= 0 ? 1 : -1) * hear[b * N + c]; guess[c] = v; top = Math.max(top, v); }
        for (let c = 0; c < N; c++) sum += guess[c] = Math.exp(guess[c] - top);
        for (let c = 0; c < N; c++) guess[c] = guess[c] / sum - (c === letter ? 1 : 0);
        // Backpropagate the wrong guess through the listener, then straight through the sender's yes or no.
        for (let b = 0; b < BITS; b++) {
          const s = send[at + b] >= 0 ? 1 : -1;
          let g = 0;
          for (let c = 0; c < N; c++) { g += hear[b * N + c] * guess[c]; hear[b * N + c] -= RATE * guess[c] * s; }
          send[at + b] = Math.max(-1, Math.min(1, send[at + b] - RATE * g));
        }
      }
    if (STEPS.includes(round)) out.push(keep());
  }
  return out;
}

export function mark(t: Tongue, letter: string) {
  const at = LETTERS.indexOf(letter) * BITS;
  let bits = 0;
  if (at >= 0) for (let b = 0; b < BITS; b++) if (t.send[at + b] >= 0) bits |= 1 << b;
  return bits;
}

export function hears(t: Tongue, bits: number) {
  let best = 0, top = -Infinity;
  for (let c = 0; c < N; c++) {
    let v = 0;
    for (let b = 0; b < BITS; b++) v += ((bits >> b) & 1 ? 1 : -1) * t.hear[b * N + c];
    if (v > top) { top = v; best = c; }
  }
  return LETTERS[best];
}

export const clean = (text: string) => [...text.toLowerCase().replace(/[\u2018\u2019]/g, "'")].filter(c => c === " " || LETTERS.includes(c)).join("").replace(/ +/g, " ").trimStart();
export const read = (speaker: Tongue, listener: Tongue, text: string) => [...text].map(c => (c === " " ? " " : hears(listener, mark(speaker, c)))).join("");
export const agreed = (speaker: Tongue, listener: Tongue) => [...LETTERS].filter(c => hears(listener, mark(speaker, c)) === c).length;

/** Which answers to press. A yes is a stroke only by convention, so take the one whose plainest letter leaves the most, a dot counting as a third. */
export function hand(t: Tongue) {
  const strokes = (n: number) => { let c = 0; for (let b = 0; b < BITS; b++) if ((n >> b) & 1) c += b < 6 ? 3 : 1; return c; };
  let best = 0, most = -1;
  for (let flip = 0; flip < 256; flip++) {
    const least = Math.min(...[...LETTERS].map(c => strokes(mark(t, c) ^ flip)));
    if (least > most) { most = least; best = flip; }
  }
  return best;
}
