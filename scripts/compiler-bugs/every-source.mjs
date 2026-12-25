// Every Solidity source we ever compiled, for the checks that rule a known
// bug out by what the source text holds (recursive-structs.mjs,
// source-constructs.mjs). Read-only, no network, no key. Sources gathered:
//   - the compiler inputs of everything deployed with hardhat-deploy
//     (deployments/<network>/solcInputs/*.json: ours, OpenZeppelin, Safe,
//     Chainlink, Uniswap, the proxies), every version;
//   - the compiler inputs of the current build (artifacts/build-info/*.json,
//     present after `npx hardhat compile`);
//   - the sources inside the artifacts hardhat-deploy ships (the proxies and
//     the ProxyAdmin on the chain are that bytecode);
//   - contracts/ as it is in the working tree, and every version of every
//     Solidity file in the repository's history (git, all refs).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

/** { sources: Map<content, label> (identical files once), inputs, shippedArtifacts, history } */
export function everySource() {
  const sources = new Map();
  const add = (label, content) => {
    if (typeof content === "string" && !sources.has(content)) sources.set(content, label);
  };

  let inputs = 0;
  const readInput = (file, label) => {
    const json = JSON.parse(fs.readFileSync(file, "utf8"));
    const srcs = json.sources ?? json.input?.sources ?? {};
    for (const [name, s] of Object.entries(srcs)) add(`${label}:${name}`, s.content);
    inputs += 1;
  };
  const deployments = path.join(root, "deployments");
  for (const net of fs.existsSync(deployments) ? fs.readdirSync(deployments) : []) {
    const dir = path.join(deployments, net, "solcInputs");
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) if (f.endsWith(".json")) readInput(path.join(dir, f), `${net}/${f.slice(0, 8)}`);
  }
  const buildInfo = path.join(root, "artifacts", "build-info");
  for (const f of fs.existsSync(buildInfo) ? fs.readdirSync(buildInfo) : []) {
    if (f.endsWith(".json")) readInput(path.join(buildInfo, f), `build/${f.slice(0, 8)}`);
  }
  // The proxies and the ProxyAdmin are bytecode hardhat-deploy ships; its
  // artifacts carry their sources.
  const shipped = path.join(root, "node_modules", "hardhat-deploy", "extendedArtifacts");
  let shippedArtifacts = 0;
  for (const f of fs.existsSync(shipped) ? fs.readdirSync(shipped) : []) {
    if (!f.endsWith(".json")) continue;
    const { metadata } = JSON.parse(fs.readFileSync(path.join(shipped, f), "utf8"));
    if (typeof metadata !== "string") continue;
    for (const [name, s] of Object.entries(JSON.parse(metadata).sources ?? {})) add(`hardhat-deploy/${f}:${name}`, s.content);
    shippedArtifacts += 1;
  }
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.name.endsWith(".sol")) add(`tree:${path.relative(root, full).replace(/\\/g, "/")}`, fs.readFileSync(full, "utf8"));
    }
  };
  walk(path.join(root, "contracts"));

  // Every version of every Solidity file the repository ever held (contracts
  // deployed by script were built from the tree of their day, not from a
  // recorded input).
  let history = 0;
  const list = spawnSync("git", ["rev-list", "--all", "--objects", "--", "contracts"], { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 });
  if (list.status === 0) {
    const blobs = new Map();
    for (const line of list.stdout.split("\n")) {
      const at = line.indexOf(" ");
      if (at > 0 && line.endsWith(".sol")) blobs.set(line.slice(0, at), line.slice(at + 1));
    }
    const out = spawnSync("git", ["cat-file", "--batch"], { cwd: root, input: [...blobs.keys()].join("\n") + "\n", maxBuffer: 1 << 30 }).stdout;
    let pos = 0;
    while (out && pos < out.length) {
      const eol = out.indexOf(10, pos);
      const [sha, type, size] = out.subarray(pos, eol).toString("utf8").split(" ");
      if (type !== "blob") break;
      add(`history:${blobs.get(sha)}@${sha.slice(0, 8)}`, out.subarray(eol + 1, eol + 1 + Number(size)).toString("utf8"));
      history += 1;
      pos = eol + 1 + Number(size) + 1;
    }
  }
  return { sources, inputs, shippedArtifacts, history };
}

/** Comments and strings out. */
export const strip = (code) =>
  code
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\/\/[^\n]*/g, " ")
    .replace(/"(?:[^"\\\n]|\\.)*"/g, '""')
    .replace(/'(?:[^'\\\n]|\\.)*'/g, "''");
