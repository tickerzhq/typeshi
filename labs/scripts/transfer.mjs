// Read files as data. Never execute code from the input directory.
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {experiment} from "../engine/transfer.mjs";
const read=path=>readFileSync(join(process.argv[2],path),"utf8");
console.log(JSON.stringify(experiment(JSON.parse(read("catalog.json")),read),null,2));
