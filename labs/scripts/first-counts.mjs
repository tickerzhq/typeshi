// node scripts/first-counts.mjs engine/inputs.json > public/transfer-first.json
// engine/inputs.json is the daily part of one read of https://tickerz.com/api/virgil/inputs (see the README).
import {readFileSync} from "node:fs";
import {firstCounts} from "../engine/first-counts.mjs";
const inputs=JSON.parse(readFileSync(process.argv[2],"utf8"));
const claim=JSON.parse(readFileSync(new URL("../public/transfer.json",import.meta.url),"utf8"));
console.log(JSON.stringify(firstCounts(inputs,claim),null,2));
