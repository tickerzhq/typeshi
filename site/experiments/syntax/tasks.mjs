// Builders for the held-out money programs. Each is written once, as the tree, and checked: the experiment
// refuses to run if any task does not pass `typeshi check` in every view it grades.
export const unit = (name, decimals, price = null) => ({ name, decimals, price });
export const frame = (name, fields, iou = []) => ({ name, fields: fields.split(" ").map((p) => p.split(":")), iou });
// "name:Frame" is written and tied to the signer by has_one; ":public" is written by anyone on purpose;
// ":open" is written with no owner check; ":read" is only read.
const acct = (spec) => {
  const [name, frame, tie] = spec.split(":");
  return { name, frame, write: tie !== "read", tie: tie === "read" || tie === "open" ? null : tie ?? "has_one" };
};
// "in amt", "out amt", "add target amt", "sub target amt", "set target amt", "within amt target price shift".
const step = (s) => {
  const [op, a, b, c, d] = s.split(" ");
  if (op === "in" || op === "out") return { op, arg: a };
  if (op === "within") return { op, arg: a, target: b, price: c, shift: Number(d) };
  return { op, target: a, arg: b };
};
export const fn = (name, params, signer, accounts, steps, mints = false) => ({
  name, params: params ? params.split(" ").map((p) => p.split(":")) : [], signer, mints,
  accounts: accounts.split(" ").filter(Boolean).map(acct), steps: steps.map(step),
});
export const program = (name, tickers, frames, ...fns) => ({ name, tickers, frames, fns });
