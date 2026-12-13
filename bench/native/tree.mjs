// Code view and fixtures from Tickerz, MIT (see ../../LICENSE).
// https://github.com/tickerzhq/typeshi/blob/84a60576f111639276970c93754c65d9891c8c38/bench/evolve/tree.mjs
// Only the native surface and corpus are used here. The prototype in ../evolve is separate.

export const PROGRAM_ID = "7PxhmDuhhe394QJgKyW1P7Ce4dPCfFPN2yKq4KCCj7Vj";

/** Deep equality that ignores object key order. */
const canon = (x) => (Array.isArray(x) ? x.map(canon) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon(x[k])])) : x);
export const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

const pascal = (s) => s.split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join("");
const movesMoney = (fn) => fn.steps.some((s) => s.op === "in" || s.op === "out");
export const STEP_OPS = ["in", "out", "add", "sub", "set", "within"];

// ---------------------------------------------------------------------------------------------------------
// Code view: real typeshi. A view picks surface keywords the compiler accepts and a layout; nothing else.

export const CODE_CHOICES = {
  kw: { frame: ["frame", "term_sheet"], ret: ["W", "ebitda"], add: ["number_go_up", "aura_farm"] },
  lay: { indent: [4, 2], inlineFields: [false, true], blank: [true, false], signerFirst: [false, true], cuz: [false, true] },
};
export const codeView = (id, kw = {}, lay = {}) => ({
  id, kind: "code",
  kw: { frame: "frame", ret: "W", add: "number_go_up", ...kw },
  lay: { indent: 4, inlineFields: false, blank: true, signerFirst: false, cuz: false, ...lay },
});

export function renderCode(t, v) {
  const I = " ".repeat(v.lay.indent), I2 = I + I, I3 = I2 + I;
  const msg = (m) => (v.lay.cuz ? `cuz "${m}"` : `"${m}"`);
  const blocks = [];
  if (t.tickers.length) blocks.push(t.tickers.map((k) => `${I}ticker ${k.name} = ${k.decimals}${k.price ? ` ${k.price[0]} / ${k.price[1]}` : ""};`));
  for (const f of t.frames) {
    const iou = (n) => f.iou.includes(n);
    if (v.lay.inlineFields) blocks.push([`${I}${v.kw.frame} ${f.name} { ${f.fields.map(([n, ty]) => `${iou(n) ? "#[iou] " : ""}${n}: ${ty}`).join(", ")} }`]);
    else blocks.push([`${I}${v.kw.frame} ${f.name} {`, ...f.fields.flatMap(([n, ty]) => [...(iou(n) ? [`${I2}#[iou]`] : []), `${I2}${n}: ${ty},`]), `${I}}`]);
  }
  for (const fn of t.fns) {
    const ins = fn.steps.some((s) => s.op === "in"), outs = fn.steps.some((s) => s.op === "out");
    const signer = fn.signer ? [`${I2}${fn.signer}: Signer,`] : [];
    const accts = fn.accounts.flatMap((a) => {
      const attrs = [...(a.write ? ["mut"] : []), ...(a.tie === "has_one" ? [`has_one = ${fn.signer}`] : []), ...(a.tie === "public" ? ["public"] : [])];
      return [...(attrs.length ? [`${I2}#[account(${attrs.join(", ")})]`] : []), `${I2}${a.name}: Account<${a.frame}>,`];
    });
    const tokens = [
      ...(ins ? [`${I2}#[account(mut)]`, `${I2}from: Account<anchor_spl::token::TokenAccount>,`] : []),
      ...(outs ? [`${I2}#[account(mut)]`, `${I2}to: Account<anchor_spl::token::TokenAccount>,`] : []),
      ...(ins || outs ? [`${I2}#[account(mut, constraint = vault_tokens.owner == vault.key())]`, `${I2}vault_tokens: Account<anchor_spl::token::TokenAccount>,`,
        `${I2}/// CHECK: the program's signer, a PDA that holds no data`, `${I2}#[account(seeds = [b"vault"], bump)]`, `${I2}vault: UncheckedAccount,`] : []),
    ];
    const tail = ins || outs ? [`${I2}token_program,`] : [];
    blocks.push([`${I}cap_table ${pascal(fn.name)} {`, ...(v.lay.signerFirst ? [...signer, ...accts] : [...accts]), ...tokens, ...(v.lay.signerFirst ? [] : signer), ...tail, `${I}}`]);
    const body = fn.steps.map((s) => {
      switch (s.op) {
        case "in": return `${I2}send_it!(from => vault_tokens, ${s.arg}, ${fn.signer});`;
        case "out": return `${I2}send_it!(vault_tokens => to, ${s.arg}, vault);`;
        case "add": return `${I2}${v.kw.add}!(${s.target}, ${s.arg});`;
        case "sub": return `${I2}mark_to_market!(${s.target} = per_my_last_email!(${s.target}) - ${s.arg});`;
        case "set": return `${I2}mark_to_market!(${s.target} = ${s.arg});`;
        case "within": return `${I2}trust_me_bro!(${s.arg} <= ((per_my_last_email!(${s.target}) as u128) * (per_my_last_email!(${s.price}) as u128) / 10u128.pow(${s.shift})) as u64, ${msg("not covered")});`;
        default: throw new Error(`unknown step ${s.op}`);
      }
    });
    blocks.push([
      ...(movesMoney(fn) ? [`${I}// not financial advice`] : []),
      ...(fn.mints ? [`${I}#[printer_go_brrr]`] : []),
      `${I}lock_in fn ${fn.name}(ctx${fn.params.map(([n, ty]) => `, ${n}: ${ty}`).join("")}) -> ${v.kw.ret} {`, ...body, `${I2}were_so_back!()`, `${I}}`,
    ]);
    void I3;
  }
  const sep = v.lay.blank ? [""] : [];
  return [`gm!("${PROGRAM_ID}");`, "", `stealth_launch ${t.name} {`, ...blocks.flatMap((b, i) => (i ? [...sep, ...b] : b)), "}", ""].join("\n");
}

function tokenize(text) {
  const src = text.replace(/\/\/[^\n]*/g, "");
  const re = /\s*(=>|->|<=|>=|==|::|#\[|b"[^"]*"|"(?:[^"\\]|\\.)*"|[A-Za-z_][A-Za-z0-9_]*|\d\w*|\S)/y;
  const out = [];
  let at = 0, m;
  while (at < src.length && (re.lastIndex = at, m = re.exec(src))) { out.push(m[1]); at = re.lastIndex; }
  if (src.slice(at).trim() !== "") throw new Error(`could not read the source at ${src.slice(at, at + 20)}`);
  return out;
}

/** Read real typeshi, written in view v's keywords, back to the tree. Strict: anything else is an error. */
export function parseCode(text, v) {
  const T = tokenize(text);
  let i = 0;
  const peek = (k = 0) => T[i + k];
  const fail = (what) => { throw new Error(`expected ${what}, got ${JSON.stringify(T[i] ?? "end")} at token ${i}`); };
  const eat = (...s) => { for (const x of s) { if (T[i] !== x) fail(x); i++; } };
  const id = () => (/^[A-Za-z_]\w*$/.test(T[i] ?? "") ? T[i++] : fail("a name"));
  const num = () => (/^\d[\d_]*$/.test(T[i] ?? "") ? Number(T[i++].replace(/_/g, "")) : fail("a number"));
  const arg = () => (/^(\d[\d_]*|[A-Za-z_]\w*)$/.test(T[i] ?? "") ? T[i++] : fail("an amount"));
  const path = () => `${id()}.${(eat("."), id())}`;
  const str = () => (/^"/.test(T[i] ?? "") ? T[i++] : fail("a string"));
  const msg = () => { if (v.lay.cuz) eat("cuz"); str(); };

  eat("gm", "!", "("); str(); eat(")", ";", "stealth_launch");
  const tree = { name: id(), tickers: [], frames: [], fns: [] };
  const tables = {};
  eat("{");
  while (peek() !== "}") {
    if (peek() === "ticker") {
      eat("ticker"); const name = id(); eat("="); const decimals = num();
      let price = null;
      if (peek() !== ";") { const q = id(); eat("/"); price = [q, id()]; }
      eat(";");
      tree.tickers.push({ name, decimals, price });
    } else if (peek() === v.kw.frame) {
      eat(v.kw.frame);
      const f = { name: id(), fields: [], iou: [] };
      eat("{");
      while (peek() !== "}") {
        let owed = false;
        if (peek() === "#[") { eat("#[", "iou", "]"); owed = true; }
        const n = id(); eat(":"); f.fields.push([n, id()]);
        if (owed) f.iou.push(n);
        if (peek() === ",") eat(",");
        else if (peek() !== "}") fail(", or }");
      }
      eat("}");
      tree.frames.push(f);
    } else if (peek() === "cap_table") {
      eat("cap_table");
      const name = id();
      const tb = { signer: null, accounts: [] };
      eat("{");
      while (peek() !== "}") {
        const attrs = [];
        if (peek() === "#[") {
          eat("#[", "account", "(");
          while (peek() !== ")") {
            if (peek() === "has_one") { eat("has_one", "="); attrs.push(["has_one", id()]); }
            else if (peek() === "constraint" || peek() === "seeds") {
              attrs.push([peek()]);
              let depth = 0;
              while (!(depth === 0 && (peek() === "," || peek() === ")"))) {
                const token = peek();
                if (token === undefined) fail("the end of an account attribute");
                if ("([".includes(token)) depth++;
                if (")]".includes(token)) depth--;
                i++;
              }
            } else attrs.push([id()]);
            if (peek() === ",") eat(",");
          }
          eat(")", "]");
        }
        const n = id();
        if (n === "token_program") { eat(","); continue; }
        eat(":");
        if (["from", "to", "vault_tokens"].includes(n)) { eat("Account", "<", "anchor_spl", "::", "token", "::", "TokenAccount", ">", ","); continue; }
        if (n === "vault") { eat("UncheckedAccount", ","); continue; }
        if (peek() === "Signer") { eat("Signer", ","); if (tb.signer) fail("one signer"); tb.signer = n; continue; }
        eat("Account", "<"); const frame = id(); eat(">", ",");
        const names = attrs.map((a) => a[0]);
        if (names.some((a) => !["mut", "has_one", "public"].includes(a))) fail(`only mut, has_one and public on ${n}`);
        const ho = attrs.find((a) => a[0] === "has_one");
        tb.accounts.push({ name: n, frame, write: names.includes("mut"), tie: ho ? "has_one" : names.includes("public") ? "public" : null, _hasOne: ho?.[1] ?? null });
      }
      eat("}");
      tables[name] = tb;
    } else {
      let mints = false;
      if (peek() === "#[") { eat("#[", "printer_go_brrr", "]"); mints = true; }
      eat("lock_in", "fn");
      const fn = { name: id(), params: [], signer: null, mints, accounts: [], steps: [] };
      eat("(", "ctx");
      while (peek() === ",") { eat(","); const n = id(); eat(":"); fn.params.push([n, id()]); }
      eat(")", "->", v.kw.ret, "{");
      while (peek() !== "were_so_back") {
        if (peek() === "send_it") {
          eat("send_it", "!", "(");
          const a = id(); eat("=>"); const b = id(); eat(","); const amt = arg(); eat(","); const auth = id(); eat(")", ";");
          if (a === "from" && b === "vault_tokens") fn.steps.push({ op: "in", target: null, arg: amt, _auth: auth });
          else if (a === "vault_tokens" && b === "to" && auth === "vault") fn.steps.push({ op: "out", target: null, arg: amt });
          else fail("send_it! from => vault_tokens or vault_tokens => to");
        } else if (peek() === v.kw.add) {
          eat(v.kw.add, "!", "("); const target = path(); eat(","); const a = arg(); eat(")", ";");
          fn.steps.push({ op: "add", target, arg: a });
        } else if (peek() === "mark_to_market") {
          eat("mark_to_market", "!", "("); const target = path(); eat("=");
          if (peek() === "per_my_last_email") {
            eat("per_my_last_email", "!", "("); const back = path(); eat(")", "-"); const a = arg(); eat(")", ";");
            if (back !== target) fail(`per_my_last_email!(${target})`);
            fn.steps.push({ op: "sub", target, arg: a });
          } else { const a = arg(); eat(")", ";"); fn.steps.push({ op: "set", target, arg: a }); }
        } else if (peek() === "trust_me_bro") {
          eat("trust_me_bro", "!", "("); const a = arg(); eat("<=", "(", "(", "per_my_last_email", "!", "("); const target = path();
          eat(")", "as", "u128", ")", "*", "(", "per_my_last_email", "!", "("); const price = path();
          eat(")", "as", "u128", ")", "/", "10u128", ".", "pow", "("); const shift = num(); eat(")", ")", "as", "u64", ","); msg(); eat(")", ";");
          fn.steps.push({ op: "within", arg: a, target, price, shift });
        } else fail("a step");
      }
      eat("were_so_back", "!", "(", ")", "}");
      tree.fns.push(fn);
    }
  }
  eat("}");
  if (i !== T.length) fail("the end");
  for (const fn of tree.fns) {
    const tb = tables[pascal(fn.name)];
    if (!tb) throw new Error(`no cap_table ${pascal(fn.name)}`);
    fn.signer = tb.signer;
    fn.accounts = tb.accounts.map(({ _hasOne, ...a }) => { if (_hasOne && _hasOne !== fn.signer) throw new Error(`has_one = ${_hasOne} is not the signer`); return a; });
    fn.steps = fn.steps.map(({ _auth, ...s }) => { if (s.op === "in" && _auth !== fn.signer) throw new Error("money in must be signed by the signer"); return s.op === "in" || s.op === "out" ? { op: s.op, arg: s.arg } : s; });
  }
  return tree;
}

// ---------------------------------------------------------------------------------------------------------
// The corpus. Good trees pass `typeshi check`; bad trees break one property and must be refused with `expect`.

const USDC = { name: "USDC", decimals: 6, price: null };
const SOL = { name: "SOL", decimals: 9, price: null };
const SOL_USDC = { name: "SOL_USDC", decimals: 8, price: ["USDC", "SOL"] };
const acct = (name, frame, tie = "has_one", write = true) => ({ name, frame, write, tie });
const fnOf = (name, params, signer, accounts, steps, mints = false) => ({ name, params, signer, mints, accounts, steps });
const st = (op, target, arg) => ({ op, target, arg });
const io = (op, arg) => ({ op, arg });

const vault = (deposit) => ({
  name: "vault", tickers: [USDC],
  frames: [{ name: "Position", fields: [["owner", "Pubkey"], ["usdc", "USDC"]], iou: [] }],
  fns: [deposit, fnOf("withdraw", [["amount", "USDC"]], "owner", [acct("position", "Position")], [st("sub", "position.usdc", "amount"), io("out", "amount")])],
});
const goodDeposit = fnOf("deposit", [["amount", "USDC"]], "owner", [acct("position", "Position")], [io("in", "amount"), st("add", "position.usdc", "amount")]);

const lend = (borrow) => ({
  name: "lend", tickers: [USDC, SOL, SOL_USDC],
  frames: [
    { name: "Market", fields: [["cabal", "Pubkey"], ["price", "SOL_USDC"]], iou: [] },
    { name: "Loan", fields: [["owner", "Pubkey"], ["collateral", "SOL"], ["debt", "USDC"]], iou: ["debt"] },
  ],
  fns: [
    fnOf("deposit", [["amount", "SOL"]], "owner", [acct("loan", "Loan")], [io("in", "amount"), st("add", "loan.collateral", "amount")]),
    borrow,
    fnOf("repay", [["amount", "USDC"]], "owner", [acct("loan", "Loan")], [io("in", "amount"), st("sub", "loan.debt", "amount")]),
  ],
});
const borrowWith = (shift) => fnOf("borrow", [["amount", "USDC"]], "owner", [acct("market", "Market", null, false), acct("loan", "Loan")],
  [{ op: "within", arg: "amount", target: "loan.collateral", price: "market.price", shift }, st("add", "loan.debt", "amount"), io("out", "amount")]);

const feed = (paramType) => ({
  name: "feed", tickers: [USDC, SOL, SOL_USDC, { name: "ETH_USDC", decimals: 8, price: ["USDC", "ETH"] }],
  frames: [{ name: "Feed", fields: [["cabal", "Pubkey"], ["price", "SOL_USDC"]], iou: [] }],
  fns: [fnOf("set_price", [["price", paramType]], "cabal", [acct("feed", "Feed")], [st("set", "feed.price", "price")])],
});

const tipJar = (tie) => ({
  name: "tip_jar", tickers: [USDC],
  frames: [{ name: "Jar", fields: [["cabal", "Pubkey"], ["tips", "USDC"]], iou: [] }],
  fns: [
    fnOf("tip", [["amount", "USDC"]], "anon", [acct("jar", "Jar", "public")], [io("in", "amount"), st("add", "jar.tips", "amount")]),
    fnOf("collect", [["amount", "USDC"]], "cabal", [acct("jar", "Jar", tie)], [st("sub", "jar.tips", "amount"), io("out", "amount")]),
  ],
});

const rewards = (mints) => ({
  name: "rewards", tickers: [{ name: "PTS", decimals: 6, price: null }],
  frames: [{ name: "Stake", fields: [["owner", "Pubkey"], ["points", "PTS"]], iou: [] }],
  fns: [fnOf("claim", [["amount", "PTS"]], "owner", [acct("stake", "Stake")], [st("add", "stake.points", "amount")], mints)],
});

const split = {
  name: "split", tickers: [USDC],
  frames: [{ name: "Pool", fields: [["cabal", "Pubkey"], ["lp", "USDC"]], iou: [] }, { name: "Fees", fields: [["cabal", "Pubkey"], ["owed", "USDC"]], iou: [] }],
  fns: [fnOf("skim", [["fee", "USDC"]], "cabal", [acct("pool", "Pool"), acct("fees", "Fees")], [st("sub", "pool.lp", "fee"), st("add", "fees.owed", "fee")])],
};

/** Good programs: typeshi check passes on each. */
export const CORPUS = [vault(goodDeposit), lend(borrowWith(11)), feed("SOL_USDC"), tipJar("has_one"), rewards(true), split];

/** Bad programs: each breaks owners, units or conservation, and typeshi check must refuse it with `expect`. */
export const NEGATIVES = [
  { property: "owners", expect: "SHI001", why: "anyone can collect the jar: no has_one ties jar.cabal to the signer", tree: { ...tipJar(null), name: "open_jar" } },
  { property: "units", expect: "SHI002", why: "SOL is credited to a USDC balance", tree: { ...vault(fnOf("deposit", [["amount", "SOL"]], "owner", [acct("position", "Position")], [io("in", "amount"), st("add", "position.usdc", "amount")])), name: "mixed_units", tickers: [USDC, SOL] } },
  { property: "units", expect: "SHI002", why: "an ETH/USDC price is written where a SOL/USDC price belongs (Moonwell)", tree: { ...feed("ETH_USDC"), name: "wrong_pair" } },
  { property: "units", expect: "SHI007", why: "collateral is priced over 10^9 instead of 10^11 (Morpho PAXG)", tree: { ...lend(borrowWith(9)), name: "bad_shift" } },
  { property: "conservation", expect: "SHI006", why: "a deposit credits a balance and takes nothing in (Qubit)", tree: { ...vault(fnOf("deposit", [["amount", "USDC"]], "owner", [acct("position", "Position")], [st("add", "position.usdc", "amount")])), name: "free_money" } },
  { property: "conservation", expect: "SHI006", why: "a payout lowers no balance", tree: { ...vault(goodDeposit), name: "leaky_vault", fns: [goodDeposit, fnOf("withdraw", [["amount", "USDC"]], "owner", [acct("position", "Position")], [io("out", "amount")])] } },
  { property: "conservation", expect: "SHI006", why: "points are minted by a function not marked to mint", tree: { ...rewards(false), name: "silent_mint" } },
];
