// Runs a counting program in the page: the real bytes of the Linux file, one instruction at a time.
// It knows only the instructions these programs use and stops on anything else. It is not part of the
// proof, which is about a model of the whole processor. tests/proven.test.mjs runs every program on the
// page through it and compares what the same program printed on a real processor.
//
// Registers are kept as signed numbers, which are exact up to 2^53. Of a larger result only the sign is
// kept, as an infinity. That is enough to compare with a limit, and any other use of it stops the run.

const RAX = 0, RCX = 1, RDX = 2, RSP = 4, RSI = 6, RDI = 7, R11 = 11;

/** `value`, computed from `a` and `b`, or only its sign when it is large. */
const whole = (value, a, b) => {
  if (Math.abs(value) <= Number.MAX_SAFE_INTEGER) return value;
  if (!Number.isFinite(a) || !Number.isFinite(b) || !(Math.abs(value) < 2 ** 63)) throw Error("a number too large for this page");
  return value > 0 ? Infinity : -Infinity;
};

const exact = (big) => {
  if (BigInt(Number(big)) !== big) throw Error("a number too large for this page");
  return Number(big);
};

/** The code of an ELF file, decoded once. `at` maps an address to its place in `code`. */
export function load(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0) !== 0x7f454c46) throw Error("not a Linux program");
  const u64 = (i) => Number(view.getBigUint64(i, true));
  const table = u64(32);
  const base = u64(table + 16);
  const stack = u64(table + 56 + 16);
  const top = stack + u64(table + 56 + 40);
  const code = [], at = new Map();
  let i = u64(24) - base;
  const entry = i;
  while (i < bytes.length) {
    const here = i, op = bytes[i];
    at.set(here, code.length);
    const [a, b] = [bytes[i + 1], bytes[i + 2]];
    const reg = (b >> 3) & 7, rm = b & 7;
    if (op >= 0x50 && op < 0x58) (code.push(["push", op & 7]), (i += 1));
    else if (op >= 0x58 && op < 0x60) (code.push(["pop", op & 7]), (i += 1));
    else if (op === 0x74 || op === 0x75 || op === 0x79) (code.push([{0x74: "je", 0x75: "jne", 0x79: "jns"}[op], i + 2 + view.getInt8(i + 1)]), (i += 2));
    else if (op === 0x0f && a === 0x05) (code.push(["syscall"]), (i += 2));
    else if (op === 0x0f && (a === 0x84 || a === 0x85 || a === 0x89)) (code.push([{0x84: "je", 0x85: "jne", 0x89: "jns"}[a], i + 6 + view.getInt32(i + 2, true)]), (i += 6));
    else if (op === 0x48 && a >= 0xb8 && a < 0xc0) (code.push(["set", a & 7, exact(view.getBigInt64(i + 2, true))]), (i += 10));
    else if (op === 0x48 && a === 0xc7 && b >> 3 === 24) (code.push(["set", rm, view.getInt32(i + 3, true)]), (i += 7));
    else if (op === 0x48 && a === 0x0f && b === 0xaf && bytes[i + 3] >> 6 === 3) (code.push(["mul", (bytes[i + 3] >> 3) & 7, bytes[i + 3] & 7]), (i += 4));
    else if (op === 0x48 && a === 0xf7 && b >> 3 === 27) (code.push(["neg", rm]), (i += 3));
    else if (op === 0x48 && a === 0xf7 && b >> 3 === 30) (code.push(["div", rm]), (i += 3));
    else if (op === 0x48 && b >> 6 === 3 && {0x01: 1, 0x29: 1, 0x85: 1, 0x89: 1}[a]) (code.push([{0x01: "add", 0x29: "sub", 0x85: "test", 0x89: "mov"}[a], rm, reg]), (i += 3));
    else throw Error(`an instruction this page does not know, at byte ${i}`);
  }
  for (const c of code) if (c[0][0] === "j") {
    if (!at.has(c[1])) throw Error("a jump into the middle of an instruction");
    c[1] = at.get(c[1]);
  }
  return {code, start: at.get(entry), top, stack};
}

/** What the program prints when it reads `input`, the status it ends with and how many instructions that
 * took. Read number `failAt` fails, as a disk that stops answering would make it. */
export function run({code, start, top, stack}, input, {most = 4e9, failAt = Infinity} = {}) {
  const r = new Float64Array(16), memory = new Float64Array((top - stack) / 8);
  const low = (i) => {
    if (!Number.isFinite(memory[i])) throw Error("a number too large for this page");
    return ((memory[i] % 256) + 256) % 256;
  };
  const slot = (address) => {
    const i = (top - address) / 8 - 1;
    if (!(Number.isInteger(i) && i >= 0 && i < memory.length)) throw Error("a read or write outside the stack");
    return i;
  };
  let flag = 0, pc = start, steps = 0, taken = 0, reads = 0, printed = "";
  for (;;) {
    if (++steps > most) throw Error("the program ran too long for this page");
    const c = code[pc++];
    switch (c[0]) {
      case "mov": r[c[1]] = r[c[2]]; break;
      case "set": r[c[1]] = c[2]; break;
      case "push": { const v = r[c[1]]; r[RSP] -= 8; memory[slot(r[RSP])] = v; break; }
      case "pop": { const v = memory[slot(r[RSP])]; r[RSP] += 8; r[c[1]] = v; break; }
      case "test": flag = c[1] === c[2] ? r[c[1]] : NaN; break;
      case "add": { const a = r[c[1]], b = r[c[2]]; flag = r[c[1]] = whole(a + b, a, b); break; }
      case "sub": { const a = r[c[1]], b = r[c[2]]; flag = r[c[1]] = whole(a - b, a, b); break; }
      case "mul": { const a = r[c[1]], b = r[c[2]]; r[c[1]] = whole(a * b, a, b); flag = NaN; break; }
      case "neg": flag = r[c[1]] = -r[c[1]]; break;
      case "div": {
        const by = r[c[1]], n = r[RAX];
        if (r[RDX] !== 0 || !Number.isFinite(n) || n < 0 || by <= 0) throw Error("a division this page does not do");
        r[RAX] = Math.floor(n / by); r[RDX] = n % by; flag = NaN; break;
      }
      case "je": if (Number.isNaN(flag)) throw Error("no flag"); if (flag === 0) pc = c[1]; break;
      case "jne": if (Number.isNaN(flag)) throw Error("no flag"); if (flag !== 0) pc = c[1]; break;
      case "jns": if (Number.isNaN(flag)) throw Error("no flag"); if (flag >= 0) pc = c[1]; break;
      case "syscall": {
        const what = r[RAX];
        if (what === 231) return {printed, status: r[RDI], steps, read: taken};
        if (r[RDX] !== 1 || r[RSI] !== r[RSP]) throw Error("a call this page does not know");
        const i = slot(r[RSI]);
        if (what === 0 && r[RDI] === 0) {
          // One byte over the low byte of the slot, or nothing at the end of the file.
          // A failed read gives minus 5, Linux's number for an input or output error.
          if (++reads === failAt) r[RAX] = -5;
          else if (taken < input.length) { memory[i] += input[taken++] - low(i); r[RAX] = 1; }
          else r[RAX] = 0;
        } else if (what === 1 && r[RDI] === 1) {
          printed += String.fromCharCode(low(i)); r[RAX] = 1;
        } else throw Error("a call this page does not know");
        // The kernel leaves its own values in these two.
        r[RCX] = r[R11] = 0; flag = NaN; break;
      }
    }
  }
}
