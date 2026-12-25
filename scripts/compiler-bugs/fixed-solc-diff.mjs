// The check that settles a compiler bug for a contract: compile its exact
// input with the release that built it, and with the same release built
// from source with nothing changed but the bug's fix (build-fixed-solc.sh).
// The fixed build carries the release's version and commit, so its output
// must equal the release's byte for byte, metadata included: runtime code,
// creation code and the optimized IR. Equal output means the bug changed
// nothing in that contract. For the two bugs fixed in solc 0.9.1:
//   unused-store         UnusedStoreEliminatorStaleOverlap (Yul optimizer)
//   nested-subassembly   NestedSubassemblyOffsetTruncation (assembler, via IR)
//
// Before anything is compared, each fixed build is tried on a planted case
// of its bug and on a plain contract: the planted case must come out
// different from the release (the fix is in the build) and the plain one
// identical (nothing else is). A build that fails either is not used.
// The script also counts, per contract, what the second bug needs: a
// reference to a nested object in the IR (`type(C).runtimeCode`), found in
// its own planted case first.
//
//   bash scripts/compiler-bugs/build-fixed-solc.sh 0.8.35 0.8.20
//   node scripts/compiler-bugs/fixed-solc-diff.mjs tree             (the current build; npx hardhat compile first)
//   node scripts/compiler-bugs/fixed-solc-diff.mjs tree 0.8.39      (the tree under another release and its fixed builds)
//   $env:ANY_PRAGMA='1'; node scripts/compiler-bugs/fixed-solc-diff.mjs tree 0.9.0   (a release the dependencies' pragmas refuse)
//   node scripts/compiler-bugs/fixed-solc-diff.mjs <address>...     (contracts on mainnet, each with its verified input)
import { buildInfo, compile, currentBuilds, errorsOf, fixedSolc, getCode, inputOf, nativeSolc, sourcePatterns, withoutIpfsHash } from "./env.mjs";

const FIXES = ["unused-store", "nested-subassembly"];
const OUTPUTS = ["evm.bytecode.object", "evm.deployedBytecode.object", "evm.deployedBytecode.immutableReferences", "ir", "irOptimized"];

// A store to a storage array that a later read needs, at an index that is
// changed in a branch after the read's index was worked out from it: the
// optimizer step drops the store. And a contract that returns the runtime
// code of another whose constructor reverts: its code passes 255 bytes only
// when the nested runtime code is counted, so the offsets lose a byte.
const PLANTED = {
  "unused-store": `
contract Planted {
    uint256[24] values;
    bool on = true;
    function read() external returns (uint256) {
        uint256 i;
        if (on) i++;
        uint256 k = i + 2;
        if (on) i += 2;
        values[i] = 2;
        uint256 r = values[k];
        values[i] = 5;
        return r;
    }
}`,
  "nested-subassembly": `
contract Small {
    constructor() payable { revert(); }
    fallback() external payable {}
}
contract Large {
    constructor() payable { revert(); }
    fallback() external payable {
        assembly {
            ${Array.from({ length: 9 }, (_, i) => `sstore(${i}, 0x${(0xa0 + i).toString(16)}${"5c".repeat(31)})`).join("\n            ")}
        }
    }
}
contract Planted {
    fallback() external payable {
        bytes memory small = type(Small).runtimeCode;
        bytes memory large = type(Large).runtimeCode;
        assembly {
            sstore(0, mload(add(large, 32)))
            return(add(small, 32), mload(small))
        }
    }
}`,
  plain: `
contract Planted {
    mapping(address => uint256) public balance;
    function add(uint256 amount) external { balance[msg.sender] += amount; }
}`,
};
const plantedInput = (which) => ({
  language: "Solidity",
  sources: { "planted.sol": { content: `// SPDX-License-Identifier: UNLICENSED\npragma solidity >=0.8.13;\n${PLANTED[which]}` } },
  settings: { viaIR: true, optimizer: { enabled: true, runs: 200 }, evmVersion: "paris", outputSelection: { "planted.sol": { Planted: OUTPUTS } } },
});

/** References to an object inside another object: dataoffset("A.B") and datasize("A.B"). */
const nestedReferences = (ir) => [...(ir ?? "").matchAll(/\bdata(?:offset|size)\("([^"]+)"\)/g)].filter((m) => m[1].indexOf(".") > 0).length;

const same = (a, b) =>
  a.evm.bytecode.object === b.evm.bytecode.object &&
  a.evm.deployedBytecode.object === b.evm.deployedBytecode.object &&
  a.irOptimized === b.irOptimized;

const ready = new Map();
/** The release and its fixed builds, each fixed build tried on the planted cases once. */
async function compilersOf(version) {
  if (ready.has(version)) return ready.get(version);
  const release = nativeSolc(version);
  const fixed = Object.fromEntries(FIXES.map((fix) => [fix, fixedSolc(version, fix)]));
  const build = async (exe, which) => {
    const out = await compile(exe, plantedInput(which));
    if (errorsOf(out).length) throw new Error(`${version}, planted ${which}: ${errorsOf(out)[0]}`);
    return out.contracts["planted.sol"].Planted;
  };
  const cases = {};
  for (const which of Object.keys(PLANTED)) cases[which] = await build(release, which);
  if (nestedReferences(cases["nested-subassembly"].irOptimized) === 0 || nestedReferences(cases.plain.irOptimized) !== 0)
    throw new Error(`${version}: the count of nested object references is broken`);
  for (const fix of FIXES) {
    for (const which of Object.keys(PLANTED)) {
      const equal = same(cases[which], await build(fixed[fix], which));
      if (equal !== (which !== fix))
        throw new Error(
          `${version}, the build with the ${fix} fix: the planted ${which} case comes out ${equal ? "identical to" : "different from"} the release`
        );
    }
  }
  console.log(
    `${version}: each fixed build changes the planted case of its own bug and nothing else (the plain contract and the other bug's case are identical, metadata included)`
  );
  ready.set(version, { release, fixed });
  return ready.get(version);
}

let checked = 0;
const open = [];
const totals = { nested: 0, runtimeCode: 0, abicoderV1: 0 };

const [first, ...rest] = process.argv.slice(2);
if (first === "tree") {
  // The current build, or the tree's inputs under another release.
  const as = rest[0] ?? null;
  for (const [id, wanted] of currentBuilds()) {
    const info = buildInfo(id);
    const version = as ?? info.solcVersion;
    const { release, fixed } = await compilersOf(version);
    const input = structuredClone(info.input);
    if (as) {
      // Our sources pin the compiler exactly; another release must be allowed to read them.
      // ANY_PRAGMA opens the dependencies' pragmas too (they admit 0.8 only), for a release of the 0.9 line.
      const exact = new RegExp(`pragma solidity\\s+=?\\s*${info.solcVersion.replace(/\./g, "\\.")}\\s*;`, "g");
      const any = /pragma solidity[^;]*;/g;
      for (const s of Object.values(input.sources))
        if (s.content)
          s.content = process.env.ANY_PRAGMA
            ? s.content.replace(any, "pragma solidity >=0.8.0;")
            : s.content.replace(exact, `pragma solidity ^${info.solcVersion};`);
    }
    const text = sourcePatterns(input.sources);
    totals.runtimeCode += text.runtimeCode;
    totals.abicoderV1 += text.abicoderV1;
    input.settings.outputSelection = {};
    for (const key of wanted) {
      const [source, name] = key.split(":");
      (input.settings.outputSelection[source] ??= {})[name] = OUTPUTS;
    }
    const t = Date.now();
    const base = await compile(release, input);
    if (errorsOf(base).length) throw new Error(errorsOf(base)[0]);
    const outs = {};
    for (const fix of FIXES) {
      outs[fix] = await compile(fixed[fix], input);
      if (errorsOf(outs[fix]).length) throw new Error(`${fix}: ${errorsOf(outs[fix])[0]}`);
    }
    console.log(
      `${id.slice(0, 8)}: ${wanted.size} contracts, ${Object.keys(input.sources).length} sources, solc ${version}, viaIR ${
        input.settings.viaIR === true
      }, optimizer ${JSON.stringify(input.settings.optimizer)}, ${Math.round((Date.now() - t) / 1000)} s`
    );
    for (const key of wanted) {
      const [source, name] = key.split(":");
      const c = base.contracts[source][name];
      checked += 1;
      totals.nested += nestedReferences(c.ir) + nestedReferences(c.irOptimized);
      // Under its own release this compile must be the build Hardhat made.
      if (!as && c.evm.bytecode.object !== info.output.contracts[source][name].evm.bytecode.object)
        open.push(`${key}: not the code of the current build`);
      for (const fix of FIXES) if (!same(c, outs[fix].contracts[source][name])) open.push(`${key}: differs with the ${fix} fix`);
    }
  }
  console.log(
    `\n${checked} contracts of the tree: ${
      open.length === 0 ? "each" : "NOT each"
    } identical with either fix (runtime code, creation code, optimized IR, metadata included).`
  );
} else {
  for (const address of [first, ...rest].filter(Boolean)) {
    let record;
    try {
      record = await inputOf(address);
    } catch (err) {
      console.log(`${address}: ${err.message}`);
      open.push(`${address}: no verified input`);
      continue;
    }
    const [source, name] = record.compilation.fullyQualifiedName.split(":");
    const version = record.compilation.compilerVersion.split("+commit.")[0];
    const { release, fixed } = await compilersOf(version);
    const input = structuredClone(record.stdJsonInput);
    input.settings.outputSelection = { [source]: { [name]: OUTPUTS } };
    const text = sourcePatterns(input.sources);
    totals.runtimeCode += text.runtimeCode;
    totals.abicoderV1 += text.abicoderV1;
    const base = await compile(release, input);
    if (errorsOf(base).length) throw new Error(`${address}: ${errorsOf(base)[0]}`);
    const c = base.contracts[source][name];
    const refs = Object.values(c.evm.deployedBytecode.immutableReferences ?? {}).flat();
    const mask = (hex) => {
      const chars = hex.split("");
      for (const { start, length } of refs) for (let i = start * 2; i < (start + length) * 2; i += 1) chars[i] = "0";
      return chars.join("");
    };
    const chain = await getCode(address);
    let onChain = mask(chain) === mask(c.evm.deployedBytecode.object) ? "equals the chain" : null;
    if (!onChain && withoutIpfsHash(mask(chain)) === withoutIpfsHash(mask(c.evm.deployedBytecode.object)))
      onChain = "equals the chain but for the metadata hash";
    if (!onChain) open.push(`${address} ${name}: the rebuild is not the code on the chain`);
    const nested = nestedReferences(c.ir) + nestedReferences(c.irOptimized);
    totals.nested += nested;
    const results = [];
    for (const fix of FIXES) {
      const out = await compile(fixed[fix], input);
      if (errorsOf(out).length) throw new Error(`${address}, ${fix}: ${errorsOf(out)[0]}`);
      const equal = same(c, out.contracts[source][name]);
      if (!equal) open.push(`${address} ${name}: differs with the ${fix} fix`);
      results.push(`${fix} ${equal ? "identical" : "DIFFERENT"}`);
    }
    checked += 1;
    console.log(
      `${address} ${name} ${version} (viaIR ${input.settings.viaIR === true}, optimizer ${JSON.stringify(input.settings.optimizer)}, ${
        Object.keys(input.sources).length
      } sources, ${chain.length / 2} bytes): rebuild ${onChain ?? "DIFFERS FROM THE CHAIN"}; ${results.join(
        ", "
      )}; nested object references ${nested}`
    );
  }
  console.log(`\n${checked} contracts on mainnet, each with its own compiler and input.`);
}
console.log(
  `In their sources and IR: type(C).runtimeCode ${totals.runtimeCode}, references to a nested object ${totals.nested}, pragma abicoder v1 ${totals.abicoderV1}.`
);
if (totals.runtimeCode || totals.nested || totals.abicoderV1) open.push("a construct one of the bugs needs is present");
console.log(`${open.length} with something to look at${open.length ? ":" : ""}`);
for (const o of open) console.log(`  ${o}`);
if (open.length) process.exitCode = 1;
