// What two known bugs need in the source text, counted in every source we
// ever compiled (every-source.mjs: the recorded compiler inputs, the
// current build, the artifacts hardhat-deploy ships, the tree and every
// version of every Solidity file in the repository's history):
//   - `type(C).runtimeCode`: NestedSubassemblyOffsetTruncation (via IR,
//     fixed in solc 0.9.1) has no other way in from Solidity. `new C()`
//     and `type(C).creationCode` do not trigger it.
//   - `pragma abicoder v1`: ABIDecodeStaticArrayMemoryAliasing (the old
//     code generator with ABI coder v1, gone with 0.9.0). v2 is the default
//     since solc 0.8.0, so v1 has to be asked for.
// The inputs of the contracts on mainnet that the tree no longer builds are
// counted by fixed-solc-diff.mjs, each with its own input.
//
// Read-only, no network, no key.
//
//   node scripts/compiler-bugs/source-constructs.mjs
import { everySource } from "./every-source.mjs";
import { sourcePatterns } from "./env.mjs";

const { sources, inputs, shippedArtifacts, history } = everySource();
const hits = { runtimeCode: [], abicoderV1: [] };
for (const [content, label] of sources) {
  const found = sourcePatterns({ one: { content } });
  if (found.runtimeCode) hits.runtimeCode.push(label);
  if (found.abicoderV1) hits.abicoderV1.push(label);
}
console.log(
  `${inputs} compiler inputs, ${shippedArtifacts} artifacts shipped by hardhat-deploy, the tree and ${history} file versions from the repository's history: ${sources.size} distinct source files.`
);
console.log(`type(C).runtimeCode: ${hits.runtimeCode.length} files`);
for (const label of hits.runtimeCode.slice(0, 20)) console.log(`  ${label}`);
console.log(`pragma abicoder v1: ${hits.abicoderV1.length} files`);
for (const label of hits.abicoderV1.slice(0, 20)) console.log(`  ${label}`);
if (hits.runtimeCode.length || hits.abicoderV1.length) process.exitCode = 1;
