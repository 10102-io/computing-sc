// Every mainnet address the repository ever recorded, not only the ones it
// records today: all versions of contract-addresses.json and of
// deployments/mainnet/*.json in git. live-compilers.mjs reads today's
// record, so an implementation a proxy no longer points at, or a contract
// taken out of the record, is found here and not there. For each address:
// the solc version in the metadata of the code on the chain, the size, and
// whether today's contract-addresses.json still names it.
//
//   node scripts/compiler-bugs/record-history.mjs
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { getCode, repo, work } from "./env.mjs";

const git = (...args) => {
  const out = spawnSync("git", ["-C", repo, ...args], { encoding: "utf8", maxBuffer: 1 << 30 });
  if (out.status !== 0) throw new Error(`git ${args.join(" ")}: ${out.stderr}`);
  return out.stdout;
};
const isAddress = (value) => typeof value === "string" && /^0x[0-9a-fA-F]{40}$/.test(value);

const found = new Map(); // address -> Set(labels)
const note = (address, label) => {
  const key = address.toLowerCase();
  if (!found.has(key)) found.set(key, new Set());
  found.get(key).add(label);
};
const collect = (node, path, into) => {
  for (const [key, value] of Object.entries(node ?? {})) {
    if (isAddress(value)) into(value, `${path}.${key}`.replace(/^\./, "").replace(/\.address$/, ""));
    else if (value && typeof value === "object") collect(value, `${path}.${key}`, into);
  }
};

const today = new Set();
collect(JSON.parse(readFileSync(join(repo, "contract-addresses.json"), "utf8")).mainnet, "", (address) => today.add(address.toLowerCase()));

let versions = 0;
for (const rev of git("log", "--all", "--format=%H", "--", "contract-addresses.json").trim().split("\n")) {
  try {
    collect(JSON.parse(git("show", `${rev}:contract-addresses.json`)).mainnet, "", note);
    versions += 1;
  } catch {
    // A version that is not JSON, or from before the file had a mainnet key.
  }
}
const blobs = new Set();
let rev = null;
for (const line of git("log", "--all", "--format=%H", "--name-only", "--", "deployments/mainnet").split("\n")) {
  if (/^[0-9a-f]{40}$/.test(line)) {
    rev = line;
    continue;
  }
  if (!/^deployments\/mainnet\/[^/]+\.json$/.test(line)) continue;
  const at = spawnSync("git", ["-C", repo, "rev-parse", `${rev}:${line}`], { encoding: "utf8" });
  if (at.status !== 0) continue; // deleted in that commit
  const blob = at.stdout.trim();
  if (blobs.has(blob)) continue;
  blobs.add(blob);
  const name = line.split("/").pop().replace(".json", "");
  try {
    const deployment = JSON.parse(git("cat-file", "-p", blob));
    if (isAddress(deployment.address)) note(deployment.address, `deployments/${name}`);
    if (isAddress(deployment.implementation)) note(deployment.implementation, `deployments/${name}.implementation`);
  } catch {
    // Not a deployment file.
  }
}

const rows = [];
for (const [address, labels] of found) {
  const code = await getCode(address);
  const m = code.match(/64736f6c6343([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})0033$/);
  const solc = code.length === 0 ? "no code" : m ? `${parseInt(m[1], 16)}.${parseInt(m[2], 16)}.${parseInt(m[3], 16)}` : "no solc metadata";
  rows.push({ address, solc, bytes: code.length / 2, recordedToday: today.has(address), labels: [...labels] });
}
rows.sort((a, b) => a.solc.localeCompare(b.solc, "en", { numeric: true }) || Number(b.recordedToday) - Number(a.recordedToday));

console.log(
  `${versions} versions of contract-addresses.json and ${blobs.size} versions of the files under deployments/mainnet: ${rows.length} addresses.`
);
let group = null;
for (const r of rows) {
  if (r.solc !== group) {
    group = r.solc;
    const all = rows.filter((x) => x.solc === group);
    console.log(`\n== ${group}: ${all.length}, of them ${all.filter((x) => !x.recordedToday).length} not in today's contract-addresses.json`);
  }
  console.log(
    `  ${r.address}  ${String(r.bytes).padStart(6)} bytes  ${r.recordedToday ? "named today    " : "not named today"}  ${r.labels
      .slice(0, 3)
      .join(" | ")}`
  );
}
writeFileSync(join(work, "record-history.json"), JSON.stringify(rows, null, 1));
console.log(`\nevery address: ${join(work, "record-history.json")}`);
