// Recursive structs in every source we ever compiled, for the bug fixed in
// solc 0.8.39 (OverlappingRecursiveStorageStructCopyCorruption, both
// pipelines, every version since 0.4.9): overwriting a recursive struct in
// storage with a struct nested inside it corrupts storage. The bug needs a
// struct that holds a dynamically-sized array of its own type, directly or
// through other structs. No such struct, no such copy.
//
// Read-only, no key. The sources scanned are every source we ever compiled
// (every-source.mjs): the recorded compiler inputs, the current build, the
// artifacts hardhat-deploy ships, the tree and every version of every
// Solidity file in the repository's history. No network, unless addresses
// are given: then the sources of each contract's verified input are added
// (Sourcify, or the work folder), for a contract whose dependencies were
// of another version than any recorded input holds.
// The check errs on the side of reporting: a struct counts as referring to
// another when the other's name appears anywhere in its body (a mapping
// value, an array element, a plain member), and names are matched across
// files. A cycle reported here is read by hand; none means not affected.
//
//   node scripts/compiler-bugs/recursive-structs.mjs
//   node scripts/compiler-bugs/recursive-structs.mjs <address>...
import { everySource, strip } from "./every-source.mjs";

const { sources, inputs, shippedArtifacts, history } = everySource();
const addresses = process.argv.slice(2);
let verifiedSources = 0;
if (addresses.length) {
  const { inputOf } = await import("./env.mjs");
  for (const address of addresses) {
    const record = await inputOf(address);
    for (const [name, s] of Object.entries(record.stdJsonInput.sources)) {
      verifiedSources += 1;
      if (typeof s.content === "string" && !sources.has(s.content)) sources.set(s.content, `${address}:${name}`);
    }
  }
}

// Comments and strings out (strip), then every `struct Name { body }` (a struct body holds no braces).
const search = (files) => {
  const structs = new Map(); // name -> { bodies: [..], where: [..] }
  for (const [content, label] of files) {
    for (const m of strip(content).matchAll(/\bstruct\s+([A-Za-z_$][\w$]*)\s*\{([^{}]*)\}/g)) {
      const entry = structs.get(m[1]) ?? { bodies: [], where: [] };
      entry.bodies.push(m[2]);
      entry.where.push(label);
      structs.set(m[1], entry);
    }
  }
  // name -> names of structs its bodies mention.
  const names = [...structs.keys()];
  const edges = new Map();
  for (const [name, { bodies }] of structs) {
    const words = new Set(bodies.flatMap((b) => b.match(/[A-Za-z_$][\w$]*/g) ?? []));
    edges.set(name, names.filter((n) => words.has(n)));
  }
  const reaches = (from, to, seen = new Set()) => {
    for (const next of edges.get(from) ?? []) {
      if (next === to) return true;
      if (!seen.has(next)) {
        seen.add(next);
        if (reaches(next, to, seen)) return true;
      }
    }
    return false;
  };
  return { structs, names, edges, recursive: names.filter((n) => reaches(n, n)) };
};

// The search against planted cases, on every run: a struct with an array of
// itself, two structs that reach each other across files, and two that do
// not. A search that misses one of the first or reports the last is broken.
const planted = search(
  new Map([
    ["contract P { struct Tree { uint256 value; Tree[] children; } }", "planted:direct"],
    ["struct Left { uint256 a; Right[] rights; } // struct Fake { Fake[] f; }", "planted:left"],
    ["library L { struct Right { mapping(uint256 => Left) lefts; } struct Plain { uint256[] xs; address who; } }", "planted:right"],
  ]),
).recursive.sort();
if (planted.join() !== "Left,Right,Tree") throw new Error(`The struct search is broken: it found [${planted.join()}] in the planted cases, not Left, Right and Tree.`);

const { structs, names, edges, recursive } = search(sources);

console.log(
  `${inputs} compiler inputs, ${shippedArtifacts} artifacts shipped by hardhat-deploy, the tree and ${history} file versions from the repository's history${
    addresses.length ? `, and the ${verifiedSources} sources of the verified inputs of ${addresses.length} contracts` : ""
  }: ${sources.size} distinct source files, ${names.length} struct names.`,
);
if (recursive.length === 0) {
  console.log("No struct refers to its own type, directly or through other structs: the recursive struct copy bug has nothing to act on.");
} else {
  console.log(`${recursive.length} struct(s) can reach their own type; read each by hand:`);
  for (const n of recursive) console.log(`  ${n}: mentions ${edges.get(n).join(", ")}; in ${[...new Set(structs.get(n).where)].slice(0, 4).join(", ")}`);
  process.exitCode = 1;
}
