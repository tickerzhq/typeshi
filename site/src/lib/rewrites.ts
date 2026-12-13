// A rewrite is data. Digits 0..4 select a bit of the input byte. 5 means
// constant one. Operators associate left. No model output is executed.
export function validRecipe(code: unknown): code is string {
  return typeof code === "string" && /^[0-5](?:[&|^][0-5]){0,4}$/.test(code);
}

export function library(raw: unknown): string[] {
  if (!Array.isArray(raw) || raw.length > 1024 || !raw.every(validRecipe)) return [];
  return [...new Set(raw)];
}

const bit = (digit: number, x: number) => (digit === 5 ? 1 : (x >> digit) & 1);
export function evaluate(code: string, x: number) {
  let y = bit(Number(code[0]), x);
  for (let i = 1; i < code.length; i += 2) {
    const z = bit(Number(code[i + 1]), x);
    y = code[i] === "&" ? y & z : code[i] === "|" ? y | z : y ^ z;
  }
  return y;
}

export function recipe(code: string) {
  if (!validRecipe(code)) throw new RangeError("Invalid expression");
  function print(lean: boolean) {
    const atom = (d: string) => (d === "5" ? "1" : d === "0" ? "x" : "(x " + (lean ? ">>>" : ">>") + " " + d + ")");
    let out = atom(code[0]);
    for (let i = 1; i < code.length; i += 2) {
      const op = code[i].repeat(lean ? 3 : 1);
      out = "(" + out + " " + op + " " + atom(code[i + 1]) + ")";
    }
    return out + (lean ? " &&& 1" : " & 1");
  }
  return {
    kind: "Learned expression",
    body: print(false),
    lean: print(true),
    predict: (x: number) => evaluate(code, x),
  };
}

export function signature(outputs: number[]) {
  return outputs.reduce((m, b, i) => m | (b << i), 0) >>> 0;
}

// Independent bit-parallel execution for indexing all 32 inputs in one word.
const columns = [0xaaaaaaaa, 0xcccccccc, 0xf0f0f0f0, 0xff00ff00, 0xffff0000, 0xffffffff];
export function fingerprint(code: string) {
  let bits = columns[Number(code[0])];
  for (let i = 1; i < code.length; i += 2) {
    const arg = columns[Number(code[i + 1])];
    switch (code[i]) {
      case "&":
        bits &= arg;
        break;
      case "|":
        bits |= arg;
        break;
      case "^":
        bits ^= arg;
        break;
      default:
        throw new RangeError("Invalid operator");
    }
  }
  return bits >>> 0;
}
