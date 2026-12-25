# Known compiler bugs and the contracts on mainnet

Checked 2026-11-12 against the compiler team's list as of solc 0.8.38
(released 2026-10-22), and again on 2026-11-19 against the list as of solc
0.8.39, released that day with two new entries that reach every earlier
version (section 3; what was run that day is section 10), and on
2026-12-24 against the list as of solc 0.9.0 (released 2026-12-08), which
holds three more entries that reach back to our compilers (section 3; what
was run that day is section 11). Scope: every contract of ours on Ethereum
mainnet, live or retired, and every legacy the two routers ever created;
since 2026-12-24 also every implementation the repository once recorded
for a proxy of ours and no longer does (section 2.4). Scripts:
`scripts/compiler-bugs/` (section 7). None of them sends a transaction or
reads a signing key.

## 1. Result

**No known compiler bug is found to apply to any contract of ours on
mainnet.** Fourteen of the fifteen are excluded outright. For the
fifteenth, the optimizer bug fixed in 0.8.38, the compiler team's own
check finds nothing, which is a strong indication and not a proof
(section 5).

- Every contract was **rebuilt from source and equals the code on the
  chain**: 47 contracts (26 on solc 0.8.35, 21 on solc 0.8.20), among them
  the code behind all 49 legacies. One of them (the Safe guard of the
  first three multisig legacies) equals the chain in everything but the
  metadata hash. So each statement below is about the code that runs, not
  about a source tree that may have drifted from it.
- The fifteen known bugs of the two compilers fall in four groups. Ten
  cannot occur with our settings or sources (section 3), among them the
  two of 2026-11-19, which need a struct that holds an array of its own
  type, and one of December 2026, which needs the old ABI coder: no source
  we ever compiled has either. The two "spill" bugs corrupt a variable
  the compiler moved to memory in code with mutual recursion: no contract
  has both (section 4). The other two of December 2026 sit in the
  optimizer and in the assembler, and for them the check that settles it
  was run: each compiler release built from its source with the fix and
  nothing else gives the same code, byte for byte, for every one of the
  47 (section 11). For the optimizer bug fixed in 0.8.38, which no source
  pattern excludes either, the comparison is still the one between two
  nightly builds: identical bytecode for 46 of the 47; the one that could
  not be compiled that way is a retired contract that holds nothing.
- The proxies and the ProxyAdmin are hardhat-deploy's shipped OpenZeppelin
  bytecode (solc 0.8.10, old code generator). The chain holds exactly that
  bytecode, and its sources contain none of the constructs the known bugs
  of 0.8.10 need (section 6).
- Superseded implementations, 37 of them, were not in this document
  until 2026-12-24. 33 have a compiler input and are rebuilt to the bytes
  on the chain and checked like the others, with nothing found; four have
  none and are not checked (section 2.4).
- A by-product: the two old clone implementations and the 22 first EOA
  legacies, which no verifier could match, are reproduced byte for byte
  and, since 2026-11-12, verified on Sourcify and Etherscan (section 2.3).

Limits are in section 8, what is left in section 9.

## 2. What is on mainnet, by compiler

Read from the chain (`live-compilers.mjs`, `legacy-census.mjs`): the solc
version is in the metadata at the end of each contract's code.

| Compiler | Settings | Contracts |
|---|---|---|
| 0.8.35 `47b9dedd` | viaIR, optimizer 200 runs, cancun | 26: every implementation, vault and registry deployed since 2026-07-27, and the fourth multisig legacy with its guard |
| 0.8.20 `a1b79de6` | viaIR, optimizer 200 runs, paris | 21: the implementations from before, and every legacy contract from before the clones |
| 0.8.10 `fc410830` | old code generator, optimizer 999,999 runs | 18: the 17 proxies and `DefaultProxyAdmin` (hardhat-deploy 0.11.45, OpenZeppelin code) |
| 0.7.6 | | 1: the governance Safe's proxy (Safe's code) |
| none | | 23 legacies are EIP-1167 clones of the implementations above: 45 bytes each, no compiler |

The counts are those of 2026-12-24. Until then this document counted 21,
20 and 17: five contracts on 0.8.35 came after the first census
(section 2.1), and one implementation on 0.8.20 with its proxy was left
out of it (section 2.2). Implementations the repository recorded for a
proxy once and no longer does are not in this table; they are
section 2.4.

No contract in use on mainnet was built with 0.8.22 (the second compiler
the repository had until July). Two superseded implementations of
`EIP712LegacyVerifier` were (section 2.4); until 2026-12-24 this
document said that none was.

### 2.1 solc 0.8.35 (26)

Sixteen are builds of the source tree as it was on 2026-11-12 (the
artifact equals the chain, immutables masked): the implementations of
`EIP712LegacyVerifier`,
`PremiumSetting`, `PremiumRegistry`, `TimeLockRouter`, `TimelockERC20`,
`TimelockERC721`, `TimelockERC1155`, the router implementation that waits
in the timelock (`0x8F89…74eb`), `LegacyPullVault` v1 and v2,
`UpgradeTimelock`, `QuantumRecoveryRegistry`, `ShieldVault` v2,
`ShieldVaultV3`, `NftCollectionWhiteList` and `TransferEOALegacyV3`.
`0x8F89…74eb` became the router's implementation with the 2026-11-13
execution and was replaced on 2026-11-18.

Five are older builds, each rebuilt from its verified input on Sourcify
(exact match) and equal to the chain:

| Address | Contract | Role |
|---|---|---|
| `0xe3d1bc20b92cd38d3c154f1b97a1a288b0e706a1` | TransferEOALegacyRouter | the router's implementation until the 2026-11-13 execution |
| `0x2e2de6475fcbe77e7930499981850d37b237924c` | TransferEOALegacy | clone implementation since 2026-11-07 (1 legacy) |
| `0xddea11d92ddd0746dbe2899f35a79a145660a7c3` | TransferEOALegacy | clone implementation before that (11 legacies) |
| `0x148469d1ff87a3fbe3a1fce14bc7e348f2df61a3` | TransferEOALegacy | the first 0.8.35 clone implementation (2 legacies); not in `contract-addresses.json`, found by the census |
| `0x83074f8519f54af05f7c48911e432e0c44dbee69` | ShieldVault v1 | the first vault, replaced by v2 |

Five came after the first census, each rebuilt from its verified input on
Sourcify (exact match) and equal to the chain (section 11):

| Address | Contract | Role |
|---|---|---|
| `0x4251a1ec6d88995d82d7b4397ef74867a8d3f8dc` | TransferEOALegacyRouter | the router's implementation since 2026-11-18 (only the claim that ends a legacy releases the owner's create flag) |
| `0xb7744fd8cc4728515ace415ddc51d9244b9e89ba` | LegacyDeployer | implementation since the 2026-11-21 execution (section 10) |
| `0x062195561f4892f9ac472714c28515553d2fa14f` | MultisigLegacyRouter | implementation since the 2026-11-21 execution (section 10) |
| `0x14db2dd5aa7f83e929c72aa1b383113ac8a6ea9a` | MultisigLegacy | the fourth multisig legacy, its own full bytecode |
| `0x7794c2428d86c7c1b15b9a90789d27c55cb27ec4` | SafeGuard (version 2) | the guard of the fourth multisig legacy |

### 2.2 solc 0.8.20 (21)

| Address | Contract | Input |
|---|---|---|
| `0x4807…7de4` | Payment | Sourcify |
| `0xfbc5…477d` | LegacyDeployer implementation until the 2026-11-21 execution (section 10) | Sourcify |
| `0x0935…825e` | MultisigLegacyRouter implementation until the 2026-11-21 execution (section 10) | Sourcify |
| `0x7812…4fe9`, `0x72b6…1993` | TokenWhiteList, current and the one before | Sourcify |
| `0x3c71…5e1f` | Banner implementation | Sourcify |
| `0x8a5a…7a4d`, `0xea19…1a40` | PremiumReminderView, current and v1 | Sourcify |
| `0x90a3…ba69` | PremiumAutomationManager implementation (retired) | Sourcify |
| `0xbf10…9922` | PremiumMailRouter implementation (retired) | Sourcify |
| `0x1a71…11e8` | PremiumMailReadyToActivate implementation (retired) | Sourcify |
| `0xb577…12ee` | PremiumMailBeforeActivation implementation (retired) | `deployments/mainnet/solcInputs/d1a536ba…` (new) |
| `0xc100…faff` | PremiumMailActivated implementation (retired) | `deployments/mainnet/solcInputs/d1a536ba…` (new) |
| `0x19e4…a323` | TransferEOALegacy, clone implementation (2 legacies) | Sourcify |
| `0x314f…233c` | TransferEOALegacy, clone implementation (6 legacies) | `deployments/mainnet/solcInputs/edea9ede…` (new) |
| `0xd5ba…2200` | TransferEOALegacy, clone implementation (1 legacy) | rebuilt from history, section 2.3 (new) |
| `0x3899…5582` | EOA legacy 1, its own full bytecode | `deployments/mainnet/solcInputs/78f91df3…` (new) |
| `0x3f34…3a42` and 20 more | EOA legacies 2 to 22, one identical full bytecode | rebuilt from history, section 2.3 (new) |
| `0x666a…9b52` and 2 more | the 3 multisig legacies, one identical full bytecode | `deployments/mainnet/solcInputs/0f5d70c5…` (verified on Etherscan before; new on Sourcify for two of the three) |
| `0xa1cd…0285` and 2 more | the Safe guards of the 3 multisig legacies, one identical bytecode | Sourcify (match: the code is equal, the metadata hash is not) |
| `0xd2b8…a985` | TransferLegacyRouter implementation (sunset), added 2026-12-24 | Sourcify |

The last row is the implementation behind the `TransferLegacyRouter`
proxy (`0x7e17…4b0C`), the Safe transfer router that was taken out of the
app in May 2026 (`docs/CONTRACTS_REFERENCE.md`). It is in
`deployments/mainnet/` and no longer in `contract-addresses.json`, which
is what the first census read, so it was missed. The proxy still points
at it, and it never created a legacy: its list of legacies is empty on
the chain.

"Sourcify": the input Sourcify held before this check. "(new)": no
verifier had the contract; its input was found here and is on Sourcify and
Etherscan since 2026-11-12 (section 2.3). Full addresses:
`contract-addresses.json`, and for the legacies the census output.
"Retired": the Chainlink Automation upkeeps are cancelled and the
Functions subscription no longer exists (`docs/CONTRACTS_REFERENCE.md`);
nothing calls these contracts.

The legacies, as of 2026-12-24: the EOA router has created 45 (22 with
their own full bytecode, 23 clones of six implementations), the multisig
router 4, each with a guard (the fourth with the code of the Safe legacy
fix, section 2.1). 34 legacies run 0.8.20 code, 15 run 0.8.35 code. The
census groups them by code hash, so "one identical bytecode" is read from
the chain, not assumed.

### 2.3 The builds no verifier could match

The clone implementations of April and May 2026 (`0x314F…233C`,
`0xD5bA…2200`) and the first 22 EOA legacies were not verified on
Etherscan or Sourcify; for the clone implementations the bytecode a
verifier builds did not match. The reason was known (`hardhat.config.ts`:
with viaIR, solc 0.8.20 emits different bytecode depending on which other
files are in the same compile job), but the jobs that give the deployed
code had not been found. They are now, **byte for byte, metadata hash
included**:

| Contract | The job that gives the code on the chain |
|---|---|
| `0x314F…233C` | the recorded input `edea9ede…` as it is (57 sources) |
| EOA legacy 1 | the recorded input `78f91df3…` as it is (60 sources) |
| EOA legacies 2 to 22 | the whole job (61 sources) with our sources as of commit `6ee2429` (2026-03-09); no recorded input holds these sources |
| `0xD5bA…2200` | our sources as of commit `4bbbff2` (2026-05-04) in the 49-source job Hardhat builds from a warm cache when only `TransferLegacyEOAContract.sol` changed: that file and `LegacyDeployer.sol`, which imports it, with their dependencies |

For `0xD5bA…2200` the three job shapes give three different results from
the same sources: the whole job (57 sources) 18,428 bytes, the contract's
own dependency closure (28 sources, what a verifier builds) 18,336 bytes,
the warm-cache job 18,435 bytes, which is the chain. Hardhat compiles
incrementally: after a change it rebuilds only the files whose imports
reach the changed file. The code deployed on 2026-05-04 is the output of
such a build, and no input was recorded for it.

The dependency sources (OpenZeppelin and the rest, as they were then) come
from the recorded inputs of that period; our own from git.
`rebuild-from-history.mjs` rebuilds each of the three shapes. Since
2026-11-07 each clone implementation compiles in a Hardhat job of its own
(`scripts/check-clone-reproducible.ts`), so its build is the one a
verifier builds.

**Verified 2026-11-12** (founder's approval the same day). The inputs were
submitted to Sourcify (`verify-on-sourcify.mjs`), which compiles them
itself: an exact match of runtime and creation code for the two clone
implementations, EOA legacies 1 to 22, the multisig legacies and the two
retired mail implementations. Etherscan shows all of them as verified too
(`verify-on-etherscan.mjs`: `0x314F…233C` was submitted there, the others
were verified there by the time they were read). So a second party has
rebuilt each of these contracts to the bytes on the chain. The three Safe
guards stay a Sourcify "match": their code is equal, the metadata hash is
not, and no input with that hash was found.

### 2.4 Superseded implementations

`live-compilers.mjs` reads today's `contract-addresses.json`, so an
implementation a proxy was upgraded away from is not in its output, and
was in this document only where the census of legacies or a pending
upgrade brought it in. `record-history.mjs` (2026-12-24) reads every
version of `contract-addresses.json` and of the files under
`deployments/mainnet/` in git instead: 99 addresses, of them 37
implementations with code of ours that today's record no longer names
and sections 2.1 and 2.2 do not hold. None of them is reached by a proxy
today; the state each one wrote while it was is in its proxy.

| Contract | Compiler | Superseded implementations |
|---|---|---|
| Banner | 0.8.20 | 1: `0x8d1a…c9cc` |
| EIP712LegacyVerifier | 0.8.22, old code generator | 2: `0x1a60…8169`, `0x03f4…bc2e` |
| EIP712LegacyVerifier | 0.8.35 | 1: `0x7bca…97de` |
| LegacyDeployer | 0.8.20 | 2: `0x7f99…8151`, `0xd4bf…8d78` |
| MultisigLegacyRouter | 0.8.20 | 2: `0x4b8f…5b05`, `0x8e2a…0833` |
| PremiumAutomationManager | 0.8.20 | 1: `0x987a…abcd` |
| PremiumMailActivated | 0.8.20 | 1: `0x841e…aac7` |
| PremiumMailBeforeActivation | 0.8.20 | 1: `0x6647…5bc2` (recorded input `0f5d70c5…`) |
| PremiumMailReadyToActivate | 0.8.20 | 1: `0x0be1…fb5f` |
| PremiumMailRouter | 0.8.20 | 1: `0xfa31…ae38` |
| PremiumRegistry | 0.8.20 | 3: `0xf471…fb66`, `0x0eaa…4cb8`, `0x9d42…8eff` |
| PremiumSetting | 0.8.20 | 3: `0xc5b3…8310`, `0xad8d…4fb8`, `0xa8c7…1e81` |
| TimeLockRouter | 0.8.20 | 2: `0x2253…30b3`, `0x5453…f171` |
| TimeLockRouter | 0.8.35 | 2: `0x82f3…5005`, `0x9f44…cfc1` |
| TimelockERC20 | 0.8.20 | 1: `0x6b8d…1bd2` |
| TimelockERC721 | 0.8.20 | 1: `0xad1e…e8e4` |
| TimelockERC1155 | 0.8.20 | 1: `0x500c…66f4` |
| TransferEOALegacy, a clone implementation no legacy uses | 0.8.20 | 1: `0xc8ab…52d3` (recorded input `32fd272c…`) |
| TransferEOALegacyRouter | 0.8.20 | 5: `0x9f8c…b449`, `0xa4d4…cd57`, `0x7869…29b4`, `0x1701…f7de` (recorded input `78f91df3…`), `0x62d2…1dc7` (no input) |
| TransferEOALegacyRouter | 0.8.35 | 2: `0x355b…e4a1`, `0x1512…87a8` |
| TransferLegacyRouter (sunset) | 0.8.20 | 3, no input: `0x474c…1afe`, `0x96f7…b3d3`, `0x4e8b…7088` |

Full addresses: the output of `record-history.mjs`. 30 inputs are
Sourcify's (exact match), three are inputs recorded under
`deployments/mainnet/solcInputs/`, found with `find-input.mjs`; those
three contracts are not on Sourcify.

**The 33 with an input** (26 on 0.8.20, 5 on 0.8.35, 2 on 0.8.22). Each
was rebuilt with its own compiler and equals the code on the chain, and
each went through the checks of the live contracts on 2026-12-24
(`live-builds.mjs`, `fixed-solc-diff.mjs`):

- Settings and source patterns as in section 3, each read from the
  contract's own input: the default optimizer steps, no `verbatim`, no
  `layout at`, no `require` with a named-argument error, no recursive
  struct, no `type(C).runtimeCode`, no `pragma abicoder v1`. 31 are
  viaIR.
- The spill bugs (section 4): no cycle of two or more functions in any
  optimized IR. The three mail implementations have the `Buffer` cycle of
  their successors in the unoptimized IR, and nothing moved to memory.
  Variables were moved in `0x1701…f7de` and `0xc8ab…52d3`, which have no
  recursion of any kind. The five 0.8.35 builds are identical under
  0.8.36.
- The optimizer bug fixed in 0.8.38 (section 5): the nightly pair agrees
  for 31. `0x841e…aac7` (PremiumMailActivated) and `0xad1e…e8e4`
  (TimelockERC721) do not compile under either nightly (stack too deep),
  so for those two this bug is not answered.
- The two bugs fixed in 0.9.1 (section 11): identical with either fix,
  all 33.
- The two verifier implementations on 0.8.22 were built with the old
  code generator, the only builds of ours that were. So the bugs that
  need viaIR are out, and the ones that need it off are answered by the
  source: no `delete`, no `abi.decode`, no `verbatim`, no recursive
  struct in their five source files. 0.8.22 has eleven known bugs, each
  of them also a bug of 0.8.20 or 0.8.35, and each is answered for these
  two as its row in section 3 says or as here.

**The four without an input** are not checked against anything.
`0x474c…1afe` and `0x96f7…b3d3` are one identical bytecode. They and
`0x4e8b…7088` are earlier implementations of the sunset
`TransferLegacyRouter`, which never created a legacy. `0x62d2…1dc7` is an
early implementation of the EOA router: its code equals that of
`0x7869…29b4`, which is checked, in all but three single bytes and the
metadata hash. No recorded input gives any of the four, and they were
not rebuilt from history (section 2.3 shows what that takes).

## 3. The known bugs, one by one

0.8.35 has eleven known bugs, 0.8.20 has thirteen; nine are shared,
fifteen in all (`known-bugs.mjs`; the full texts with `--text`). The
first three rows were added to the list between 2026-11-25 and
2026-12-22 (section 11), the next two on 2026-11-19, with solc 0.8.39.
The table is about the 47 contracts of sections 2.1 and 2.2; the
superseded implementations are answered in section 2.4.

| Bug | Severity | In | Needs | Ours |
|---|---|---|---|---|
| UnusedStoreEliminatorStaleOverlap | low | 0.8.35, 0.8.20 | the optimizer; cannot be judged from the source | each release built from source with the fix and nothing else gives identical code for every contract (section 11) |
| NestedSubassemblyOffsetTruncation | very low | 0.8.35, 0.8.20 | viaIR; `type(C).runtimeCode`, or Yul that names an object nested in another, and a bytecode size just above 255 or 65,535 bytes | no `type(C).runtimeCode` in any source we ever compiled (`source-constructs.mjs`) and no reference to a nested object in any contract's IR; and each release built with the fix gives identical code for every contract (section 11) |
| ABIDecodeStaticArrayMemoryAliasing | very low | 0.8.35, 0.8.20 | the old code generator (viaIR off) with ABI coder v1, which since 0.8.0 takes `pragma abicoder v1`; `abi.decode` of a fixed-size array from memory | every build of ours is viaIR; and no `pragma abicoder v1` in any source we ever compiled (`source-constructs.mjs`) |
| OverlappingRecursiveStorageStructCopyCorruptionViaIR | medium | 0.8.35, 0.8.20 | viaIR; a struct that holds a dynamic array of its own type (directly or through other structs), and a storage copy whose target contains its source | no struct reaches its own type in any source of any input, in the tree, in any version of any file in the repository's history or in the sources hardhat-deploy ships (`recursive-structs.mjs`: 800 files, 74 struct names on a clean build) |
| OverlappingRecursiveStorageStructCopyCorruption | medium | 0.8.35, 0.8.20 | the same, under the old code generator (viaIR off) | every build of ours is viaIR; and no such struct |
| UnsoundSpillInMutualRecursion | medium | 0.8.35, 0.8.20 | viaIR; mutually recursive functions with intersecting cycles, one of them with a variable moved to memory | section 4 |
| SpillSlotCollisionAcrossMutualRecursion | low/medium | 0.8.35, 0.8.20 | viaIR; a cycle of two or more functions that reaches a function with variables moved to memory | section 4 |
| YulOptimizerKnowledgeBaseStaleBookkeeping | low | 0.8.35, 0.8.20 | the optimizer; cannot be judged from the source | section 5 |
| InheritanceOrderReversalOnStorageEndWarning | medium | 0.8.35 | a `layout at` specifier that puts storage near its end | no `layout at` in any source of any input; and 0.8.36, which fixes it, gives identical bytecode for every 0.8.35 build |
| MisorderedNamedParametersInRequireWithCustomErrors | very low | 0.8.35 | `require(cond, Err({name: value}))` | none in any source of any input, dependencies included (our own sources have no `require` with a custom error at all) |
| MemoryByteArrayElementDeleteClearsWholeWord | low/medium | 0.8.35, 0.8.20 | the old code generator (viaIR off) | every build of ours is viaIR |
| MissingSideEffectsOnSelectorAccess | low | 0.8.20 | the old code generator (viaIR off) | every build of ours is viaIR |
| LostStorageArrayWriteOnSlotOverflow | low | 0.8.20 | an array that straddles the last storage slot | a fixed array cannot reach it (0.8.20 has no custom layout, storage starts at slot 0); a dynamic array only if a keccak-256 hash lands within its length of the end |
| VerbatimInvalidDeduplication | low | 0.8.20 | Yul's `verbatim` | none in any source |
| FullInlinerNonExpressionSplitArgumentEvaluationOrder | low | 0.8.20 | an own optimizer step sequence | every input uses the default sequence |

The settings and the source patterns are read from the exact compiler
input of each build (step 0 of `live-builds.mjs`; `tree-call-graph.mjs`
for the 153 sources of the current tree). The pattern counter runs against
a planted case of each pattern on every start and refuses to work if it
misses one.

## 4. The two spill bugs

When a function runs out of stack, the compiler moves some of its
variables to fixed memory slots. Both bugs are in that step, both need
recursion across at least two functions, and both do their damage to a
moved variable. So a contract is out of reach if nothing was moved, and
also if it has no such cycle.

For every build the call graph of every Yul object is searched for cycles
(Tarjan's algorithm), in the unoptimized IR (every function the contract
has) and in the optimized IR (the code this step works on). The search
runs against a planted cycle first and stops if it does not find it.
Whether anything was moved is read from the compiler's own marker: the
`memoryguard` value of an object, which the step raises when it reserves
slots.

| Builds | Unoptimized IR | Optimized IR | Variables moved to memory |
|---|---|---|---|
| current tree, 66 contracts (0.8.35) | 0 cycles in 15,291 functions | 0 cycles in 1,297 functions | in 1 (TimelockERC1155) |
| 5 older 0.8.35 builds | 0 cycles | 0 cycles | in none |
| 17 of the 0.8.20 builds | 0 cycles | 0 cycles | in 4 (clone implementations `0x314f…` and `0xd5ba…`, EOA legacy 1, EOA legacies 2 to 22) |
| PremiumMailReadyToActivate, BeforeActivation, Activated (0.8.20, retired) | 1 cycle each | no cycle of two or more; one function that calls itself | in none |
| added 2026-12-24: the five newer 0.8.35 builds of section 2.1 and `0xd2b8…a985` (0.8.20) | 0 cycles | 0 cycles | in 1 (`0xd2b8…a985`) |

Where something was moved there is no recursion of any kind, and where
there is recursion nothing was moved. The one cycle is in Chainlink's
`Buffer` library (`append` calls `resize`, which calls `append`); the
optimizer folds it into a single self-calling function, which is not the
condition of either bug, and in those three contracts no variable was
moved at all.

For the 0.8.35 builds there is a second, independent piece of evidence for
UnsoundSpillInMutualRecursion: solc 0.8.36, the release that fixes it,
produces identical bytecode for all 66 contracts of the tree and for the
five older builds (`tree-version-diff.mjs`; step 2 of `live-builds.mjs`).
The later releases cannot be used this way, because they change the
optimizer's output for other reasons: under 0.8.37 eight contracts differ
(in the ones read with `ir-diff.mjs`, expressions that do not change
inside a loop are moved out of it) and under 0.8.38 59 of 66 (the
calldata-length check at the start of a contract is one byte shorter).

## 5. The optimizer bug fixed in 0.8.38

`YulOptimizerKnowledgeBaseStaleBookkeeping`: the optimizer could treat two
memory or storage locations as different when they were the same, and then
replace a read with an old value or drop a needed write. It depends on the
intermediate code the optimizer sees, so no source pattern rules it out.
The compiler team rates it low; in its scan of about 283,000 verified
viaIR compilations on Sourcify, none changed with the fix.

The team's notice gives three checks. This is the first: compile with the
builds on either side of the fix, same settings, and compare the bytecode
with the metadata set aside. The builds are the nightlies
`0.8.38-nightly.2026.10.13+commit.ce5702db` (before) and
`0.8.38-nightly.2026.10.14+commit.8bff1c3a` (after).

| Builds | Result |
|---|---|
| current tree, 66 contracts | 66 identical (`tree-nightly-pair.mjs`) |
| 5 older 0.8.35 builds | 5 identical |
| 0.8.20 builds | 19 identical; PremiumMailActivated does not compile under either nightly (stack too deep) |
| added 2026-12-24: the five newer 0.8.35 builds of section 2.1 and `0xd2b8…a985` (0.8.20) | 6 identical |

Each comparison first confirms that the two raw outputs differ (each
build writes its own version into the metadata), then sets the metadata
aside and requires that it was found in every contract, so an empty
comparison cannot pass. The sources are compiled as deployed except for
the exact `pragma solidity` lines, which a nightly would refuse.

What this is worth, in the team's words: "a strong indication rather than
a guarantee", because the comparison runs the nightly's optimizer, not the
one that built the contract. For the 0.8.35 builds the two are under six
months apart. For the 0.8.20 builds they are more than three years apart,
so the indication is weaker there. PremiumMailActivated is retired, holds
nothing, and is called by nothing.

The check that settles it is the team's third: apply the fix to the exact
release a contract was built with and compare. It needs solc 0.8.35 and
0.8.20 built from source with the patch (four files). Not done for this
bug (section 9). It is done since 2026-12-24 for the two later bugs of
section 11, so the build is there (`build-fixed-solc.sh`); what is missing
is this fix carried to the two older sources, to which it does not apply
as it is.

## 6. Code that is not ours

- **Proxies and ProxyAdmin (solc 0.8.10).** hardhat-deploy deploys the
  bytecode it ships, built by its authors, not by this repository.
  `proxy-artifacts.mjs` shows that all 17 proxies (the 16 of
  `contract-addresses.json` and the sunset `TransferLegacyRouter`, given
  by address) equal the shipped `OptimizedTransparentUpgradeableProxy`
  except for its one immutable, which holds the `DefaultProxyAdmin`
  address in each, and that the ProxyAdmin equals the shipped
  `ProxyAdmin` exactly. 0.8.10 has 14 known bugs (the optimizer bugs of
  sections 5 and 11 are not among them: they came with 0.8.19 and
  0.8.13). Three need viaIR, which this build does not use. For the other
  eleven the script counts, in the shipped sources, what each needs:
  `delete`, `.selector`, `verbatim`, an array in calldata, an array, bytes
  or string state variable, an override with parameters, an own optimizer
  step sequence, a struct with an array member (the bug of 2026-11-19),
  `pragma abicoder v1` (the ABI coder bug of December 2026; without the
  pragma 0.8.10 uses coder v2). All zero.
- **The governance Safe (solc 0.7.6)** is Safe's canonical proxy in front
  of Safe's singleton, the code every Safe runs. Not assessed here, with
  one exception. 0.7.6 uses ABI coder v1 unless told otherwise, so the ABI
  coder bug of December 2026 was looked at. It needs `abi.decode`, and
  the sources of the proxy and of its singleton (Safe 1.5.0, read from
  the proxy on 2026-12-24), as verified on Sourcify, hold no `abi.decode`
  at all.
- Permit2, WETH, the Uniswap router and the tokens are other parties'
  deployments.

## 7. Running it again

When a new solc release or a compiler bug notice appears, start with
`known-bugs.mjs`: a bug that reaches back to 0.8.35 or 0.8.20 shows up
there, and what it needs decides which of the checks below answers it.

```powershell
npx hardhat compile
node scripts/compiler-bugs/known-bugs.mjs 0.8.35 0.8.20 0.8.10 0.7.6
node scripts/compiler-bugs/get-compilers.mjs 0.8.36 0.8.37 0.8.38 nightly

# every source we ever compiled (no network): the recursive struct bug of 0.8.39,
# then type(C).runtimeCode and pragma abicoder v1 for two of the bugs of December 2026
node scripts/compiler-bugs/recursive-structs.mjs
node scripts/compiler-bugs/source-constructs.mjs
# the first again with the verified inputs of contracts on mainnet (network)
node scripts/compiler-bugs/recursive-structs.mjs <address>...

# what is on mainnet
node scripts/compiler-bugs/live-compilers.mjs mainnet
node scripts/compiler-bugs/legacy-census.mjs
node scripts/compiler-bugs/proxy-artifacts.mjs mainnet 0x7e173738f0be8b4bdba28cf91b0f5b0263aa4b0c
# every mainnet address the repository ever recorded, with its compiler (section 2.4)
node scripts/compiler-bugs/record-history.mjs

# the current tree
node scripts/compiler-bugs/tree-call-graph.mjs
node scripts/compiler-bugs/tree-version-diff.mjs 0.8.36 0.8.37 0.8.38
node scripts/compiler-bugs/tree-nightly-pair.mjs build before
node scripts/compiler-bugs/tree-nightly-pair.mjs build after
node scripts/compiler-bugs/tree-nightly-pair.mjs compare

# where the inputs of the old contracts came from (they are on Sourcify since 2026-11-12,
# so live-builds.mjs below needs none of this any more)
node scripts/compiler-bugs/find-input.mjs 0x3899c31dfc00252e2a439a15f805fa3d125e5582 0x666a7d35c87e34667772749540a31559e2819b52 0x314f512c2420b5f7548e95f5c5438fedb2d9233c
$env:SOURCES='PremiumMail'; node scripts/compiler-bugs/find-input.mjs 0xb5773aa9d3e599d9e6e498448ff6773180d712ee 0xc1000617e198f0ec7e33399c31cd07d5deb9faff; Remove-Item Env:SOURCES
node scripts/compiler-bugs/rebuild-from-history.mjs deployments/mainnet/solcInputs/78f91df3e055e7ce8000f367ae97c0f8.json 6ee2429 0x3f34c84bc6101e4abd0f8cbf65efe9b8956b3a42
$env:CHANGED='contracts/forwarding/TransferLegacyEOAContract.sol'; node scripts/compiler-bugs/rebuild-from-history.mjs deployments/mainnet/solcInputs/edea9ede6ebe5fcfbac6004dd97b58e9.json 4bbbff2 0xD5bA2799fc2e5bc250a50251896A6d7E1c792200; Remove-Item Env:CHANGED

# publishing an input found here: public and not reversible, a dry run without --submit
node scripts/compiler-bugs/verify-on-sourcify.mjs <address>...
node scripts/compiler-bugs/verify-on-etherscan.mjs <address>...

# every contract the tree no longer builds: the 5 of section 2.1, the 20 of section 2.2
node scripts/compiler-bugs/live-builds.mjs 0xe3d1bc20b92cd38d3c154f1b97a1a288b0e706a1 0x2e2de6475fcbe77e7930499981850d37b237924c 0xddea11d92ddd0746dbe2899f35a79a145660a7c3 0x83074f8519f54af05f7c48911e432e0c44dbee69 0x148469d1ff87a3fbe3a1fce14bc7e348f2df61a3
node scripts/compiler-bugs/live-builds.mjs 0x4807c7b2e6e3913b5280c711bab7b0465d347de4 0xfbc58f0b910046c441ecc34c82321c7c26f1477d 0x0935720d098800ca59567dde2d2bc3d74c80825e 0x90a3574a88fb5cbeb3e220a212d94bf3d1abba69 0xbf10f978de45e76338c1558cc26ca9feaff69922 0xb5773aa9d3e599d9e6e498448ff6773180d712ee 0xc1000617e198f0ec7e33399c31cd07d5deb9faff 0x1a7131b070b80a5467198ce671191ee14e3511e8 0x7812777a23877159861d3de567dd97f9d9f64fe9 0x3c71abda7b46ff0d78568a095035ded046095e1f 0x72b6ad53533a618a6fdc07d8d1b8a3c980f21993 0xd5ba2799fc2e5bc250a50251896a6d7e1c792200 0x8a5af2c367b7420300547b03be5f4c720c027a4d 0xea190ee175e180c375fd9796aa11fdaa26f71a40
node scripts/compiler-bugs/live-builds.mjs 0x19e46cf959aa3b19a85fbd9352b2eb0ccb21a323 0x314f512c2420b5f7548e95f5c5438fedb2d9233c 0x3899c31dfc00252e2a439a15f805fa3d125e5582 0x3f34c84bc6101e4abd0f8cbf65efe9b8956b3a42 0x666a7d35c87e34667772749540a31559e2819b52 0xa1cdbd3b0c95a8396ca233960a885aed21e20285
```

The two bugs fixed in solc 0.9.1 are answered with compilers built from
source (section 11). The build needs Linux or WSL with git, cmake, ninja,
g++ and Boost, and takes about 40 minutes per release on four cores:

```bash
bash scripts/compiler-bugs/build-fixed-solc.sh 0.8.35 0.8.20 0.8.22 0.8.39 0.9.0
node scripts/compiler-bugs/get-compilers.mjs 0.8.20 0.8.22 0.8.39 0.9.0

# the current tree: as it is built, under 0.8.39, and under 0.9.0
# (which the dependencies' pragmas refuse as they are)
node scripts/compiler-bugs/fixed-solc-diff.mjs tree
node scripts/compiler-bugs/fixed-solc-diff.mjs tree 0.8.39
ANY_PRAGMA=1 node scripts/compiler-bugs/fixed-solc-diff.mjs tree 0.9.0

# the 26 of section 2.1 and the 21 of section 2.2, each with its verified input
node scripts/compiler-bugs/fixed-solc-diff.mjs 0xb3ce4476fddf5b57b937590a4436892c0dc57220 0xb7744fd8cc4728515ace415ddc51d9244b9e89ba 0x189fbdc1ad7716960293130cfa3be247b948c463 0x062195561f4892f9ac472714c28515553d2fa14f 0x4251a1ec6d88995d82d7b4397ef74867a8d3f8dc 0xf33e887c6be3ba8fb583e14164a9e74fd56c1623 0x78502df1f231fd50858832be5a3c035c8a504731 0x0d23deee5b316b1ac6b49c7f123489e8e9c2111c 0xc930fd647919eb19edfe1c7fd69f7bc594c2aeba 0x65658a83a5f051769c8e4f6740d73ed66e903b7e 0x497dadff357faa825cee310e473f628db03c0f5a 0xf9b6241ab7513181c9ed4f0920e0b008fb9264e9 0xddea11d92ddd0746dbe2899f35a79a145660a7c3 0x2e2de6475fcbe77e7930499981850d37b237924c 0xc6640962618f9d729032487ec5def226bf6f43e3 0x95f0981026c7e804fd6ba8be738ca7c380c7f978 0xc0fee69ffaa1d62d701bb277031cec0d98afa4ad 0xab3c8c69fd17ba980b3d11064200c866904e360e 0xa1ea2f8c0518458975e09ed63bf5d48980f76c38 0x83074f8519f54af05f7c48911e432e0c44dbee69 0x1610dc8d25475959d5ba9395c4ce02456b51eb59 0x8f8971289e35adf8f9123bf142120d21109974eb 0xe3d1bc20b92cd38d3c154f1b97a1a288b0e706a1 0x148469d1ff87a3fbe3a1fce14bc7e348f2df61a3 0x14db2dd5aa7f83e929c72aa1b383113ac8a6ea9a 0x7794c2428d86c7c1b15b9a90789d27c55cb27ec4
node scripts/compiler-bugs/fixed-solc-diff.mjs 0x4807c7b2e6e3913b5280c711bab7b0465d347de4 0xfbc58f0b910046c441ecc34c82321c7c26f1477d 0x0935720d098800ca59567dde2d2bc3d74c80825e 0x90a3574a88fb5cbeb3e220a212d94bf3d1abba69 0xbf10f978de45e76338c1558cc26ca9feaff69922 0xb5773aa9d3e599d9e6e498448ff6773180d712ee 0xc1000617e198f0ec7e33399c31cd07d5deb9faff 0x1a7131b070b80a5467198ce671191ee14e3511e8 0x7812777a23877159861d3de567dd97f9d9f64fe9 0x3c71abda7b46ff0d78568a095035ded046095e1f 0x72b6ad53533a618a6fdc07d8d1b8a3c980f21993 0xd5ba2799fc2e5bc250a50251896a6d7e1c792200 0x8a5af2c367b7420300547b03be5f4c720c027a4d 0xea190ee175e180c375fd9796aa11fdaa26f71a40 0x19e46cf959aa3b19a85fbd9352b2eb0ccb21a323 0x314f512c2420b5f7548e95f5c5438fedb2d9233c 0x3899c31dfc00252e2a439a15f805fa3d125e5582 0x3f34c84bc6101e4abd0f8cbf65efe9b8956b3a42 0x666a7d35c87e34667772749540a31559e2819b52 0xa1cdbd3b0c95a8396ca233960a885aed21e20285 0xd2b8aadb77561f0999485e67d4edea66623ea985
```

The superseded implementations of section 2.4 go through the same two
scripts, `fixed-solc-diff.mjs` and `live-builds.mjs`, by the addresses
`record-history.mjs` prints; the three whose input is not on Sourcify
need `find-input.mjs` first.

The scripts read `MAINNET_RPC_URL` from `.env` (read-only calls;
`verify-on-etherscan.mjs` also the Etherscan API key) and keep their work
files outside the repository (`COMPILER_BUGS_DIR`, default the system temp
folder). Each exits non-zero when something needs a look. All of them ran
on 2026-11-12 from an empty work folder with the results above, and the
old contracts once more after their verification, with the inputs taken
from Sourcify. The three `live-builds.mjs` runs take about ten minutes
together.

## 8. Limits

- **Known bugs only.** Nothing here speaks about compiler bugs nobody has
  found yet. That risk is carried by the tests, the fuzz and invariant
  suites and the reviews, which run the compiled code.
- **Section 5 is an indication, not a proof,** weaker for the 0.8.20
  builds, and PremiumMailActivated could not be checked at all.
- **The builds of section 11 are ours.** Each is the release's source
  with one fix, compiled here with g++ on Linux, not by the compiler
  team. That such a build is the release in everything else is shown, not
  assumed: a contract the fix does not touch comes out byte for byte as
  from the official binary, metadata hash included, and that is every
  contract we have. Where the older source names things differently
  (0.8.20 and 0.8.22 for both fixes, 0.8.35 for one) the fix was carried
  over by hand (`scripts/compiler-bugs/patches/`); each build must change
  a planted case of its bug before it is used, which shows that the fix
  is in it, not that the carried fix is complete.
- **Four superseded implementations have no input** (section 2.4) and
  are not checked against anything.
- **The call graph is read from text.** The cycle search reads the
  compiler's IR output with a small parser of its own. It is tested
  against a planted case on every run, and for the 0.8.35 builds the
  0.8.36 comparison stands beside it. The source patterns of section 3
  are counted with regular expressions, tested the same way.
- **Third-party code is compared, not rebuilt.** The proxies equal
  hardhat-deploy's shipped bytecode; that bytecode was not recompiled from
  OpenZeppelin's sources here.
- **Mainnet only.** On Sepolia the 16 live contracts built from the
  current tree equal its build (`live-compilers.mjs sepolia`); the older
  test contracts there (0.8.20, three on 0.8.22) are listed, not assessed.
- **A list frozen in time.** The compiler team adds to its list. Section 7
  is how to find out. A fix is not always on the list: see the last point
  of section 11.

## 9. What is left

- **A contract deployed after 2026-11-19 compiles with 0.8.39 or later**
  (`docs/plans/solc-upgrade.md`). No release has an empty list today:
  0.8.39 carries the three entries of December 2026, and 0.9.0
  (2026-12-08), the latest release, carries the two that are fixed in
  0.9.1, which is not released. Neither of the two changes a byte of the
  current tree under 0.8.35, 0.8.39 or 0.9.0 (section 11), and the third
  needs a setting the tree does not have. The tree does not compile under
  0.9.0 as it is: its own files name 0.8.35 and the dependencies `^0.8`.
  No further contract train
  is planned: what is deployed stays on its compiler, with every known
  bug of it assessed here. Legacies that exist keep the code they have:
  a clone pins its implementation.
- **The definitive check for the optimizer bug fixed in 0.8.38**
  (section 5): solc 0.8.35 and 0.8.20 built from source with that fix,
  compared with the releases for the 47 contracts. The build and the
  comparison exist since 2026-12-24 (`build-fixed-solc.sh`,
  `fixed-solc-diff.mjs`). What is missing is the fix itself for the two
  sources: the upstream change does not apply to either as it is, so it
  has to be carried over by hand and shown on a planted case; open.

## 10. The Safe legacy fix of 2026-11-19

Two implementations went to mainnet that day, `LegacyDeployer`
`0xb7744Fd8Cc4728515aCE415dDc51d9244b9E89bA` and `MultisigLegacyRouter`
`0x062195561F4892F9AC472714c28515553D2FA14F`, and replaced the live
ones on 2026-11-21 23:05 UTC
(`docs/plans/safe-legacy-guard-2026-11.md`). With them come the two
contracts the deployer and the router create per legacy, `SafeGuard`
(version 2) and `MultisigLegacy`. All four are compiled with solc 0.8.35,
the settings of section 2.1, and were checked on a clean build of the
commit that was deployed, the same day and before the schedule:

- **The code on the chain is that build.** Both implementations equal the
  build's runtime code byte for byte on mainnet and on Sepolia
  (`scripts/check-impl-code.ts`), and Etherscan verified both sources.
- **The eight known bugs of 0.8.35**, as in section 3. The source
  patterns are counted over the whole tree, which now holds 68 contracts:
  nothing new. No struct refers to its own type
  (`recursive-structs.mjs`: 23 compiler inputs of that build, the proxies'
  35 shipped artifacts, the tree and 501 file versions of its history,
  800 distinct source files, 74 struct names).
- **The two spill bugs** (section 4): `tree-call-graph.mjs` finds no cycle
  of two or more functions in any of the 68 contracts, in the unoptimized
  and in the optimized IR, and no function that calls itself.
  `tree-version-diff.mjs 0.8.36`: all 68 are identical under 0.8.35 and
  0.8.36, the release that fixed both.
- **The optimizer bug fixed in 0.8.38** (section 5):
  `tree-nightly-pair.mjs`, the nightly before and the nightly after the
  fix, gives identical runtime and creation code for all 68. An
  indication, as in section 5, not a proof.
- For the record, under 0.8.39 the code of 61 of the 68 differs
  (`tree-version-diff.mjs 0.8.38 0.8.39`), which is why a compiler change
  is its own piece of work and did not ride with this fix.

## 11. The three entries of December 2026

Read on 2026-12-24 (`known-bugs.mjs`; the compiler team's `develop`
branch at `8827887b0`). Three entries had been added since 2026-11-19
that reach back to our compilers, and nothing else:

| Bug | Severity | Added | Fixed in |
|---|---|---|---|
| ABIDecodeStaticArrayMemoryAliasing | very low | 2026-11-25 | 0.9.0 (2026-12-08), by the removal of ABI coder v1 |
| UnusedStoreEliminatorStaleOverlap | low | 2026-12-09 | 0.9.1, not released |
| NestedSubassemblyOffsetTruncation | very low | 2026-12-22 | 0.9.1, not released |

**The ABI coder bug** needs the old code generator with ABI coder v1:
`abi.decode` of a fixed-size array from memory then returns a pointer
into the encoded bytes instead of a copy. All 47 contracts of sections
2.1 and 2.2 are viaIR by their compiler input, where coder v2 is the only
one. The builds that are not (the proxies, the two verifier
implementations of section 2.4) are from 0.8, where coder v1 takes
`pragma abicoder v1`: no source we ever compiled has it
(`source-constructs.mjs`, `proxy-artifacts.mjs`).

**The assembler bug** needs viaIR and a reference to code nested two
levels down, which in Solidity only `type(C).runtimeCode` makes (`new C()`
and `type(C).creationCode` do not), and then a bytecode size just above
255 or 65,535 bytes. No source we ever compiled has
`type(C).runtimeCode`, and no contract's IR names a nested object.

**The optimizer bug** is in the step that removes writes to storage or
memory nothing reads: it could take two locations for the same, or for
different, when a variable they are worked out from changes in between,
and then remove a write that was needed. Like the bug of section 5 it
depends on the intermediate code, so no source pattern rules it out. The
compiler team calls the pattern uncommon in code that comes from
Solidity and more likely in hand-written assembly.

For the last two the check that settles it was run, the one section 5
still lacks. `build-fixed-solc.sh` builds a release from its own source
with one fix and nothing else, under the release's version and commit.
`fixed-solc-diff.mjs` compiles a contract's exact input with the official
release and with each of the two builds and compares runtime code,
creation code and optimized IR, metadata included. A bug that changed
anything in the contract shows as a difference. Before a build is used
it is tried on planted cases: it must change the case of its own bug and
leave the other bug's case and a plain contract as the release has them,
to the byte. All ten builds (five releases, two fixes) pass.

| What | Compiler | Result with either fix |
|---|---|---|
| the 26 contracts of section 2.1, each from its verified input | 0.8.35 | 26 identical; each rebuild equals the chain first (`0xc930…aeba` but for the metadata hash) |
| the 21 contracts of section 2.2, each from its verified input | 0.8.20 | 21 identical; each rebuild equals the chain first (the Safe guard but for the metadata hash) |
| the current tree, 68 contracts | 0.8.35 | 68 identical |
| the current tree, 68 contracts | 0.8.39 | 68 identical |
| the current tree, 68 contracts, every `pragma solidity` opened | 0.9.0 | 68 identical |
| 33 superseded implementations (section 2.4) | 0.8.20 (26), 0.8.35 (5), 0.8.22 (2) | 33 identical; each rebuild equals the chain first |

So neither bug changed a byte of any contract on mainnet, and neither
would change one of the current tree under the compiler it is built
with, under 0.8.39, or under 0.9.0.

Notes on that day's runs:

- They ran on a fresh Linux clone with a clean build. There
  `recursive-structs.mjs` and `source-constructs.mjs` read 16 compiler
  inputs (the 13 recorded and the 3 of the build), hardhat-deploy's 35
  shipped artifacts, the tree and 499 file versions from the history:
  710 distinct source files, 74 struct names, none that refers to its
  own type, no `type(C).runtimeCode`, no `pragma abicoder v1`. The 800
  files of section 3 were counted on the development machine. A verified
  input can hold a dependency in a version no recorded input has, so the
  sources of the verified inputs of all 80 contracts (the 47 and the 33
  of section 2.4) were added: 816 distinct files, the same 74 struct
  names, none recursive (`recursive-structs.mjs <address>...`), and
  `fixed-solc-diff.mjs` counts the other two constructs in each input it
  compiles: none.
- On that clone `live-compilers.mjs` reports no contract as a current
  build: the tree's code equals the chain, the metadata hash does not
  (read for one contract; the reason was not traced, the source bytes of
  a checkout are the likely one). The runs above do not depend on it:
  each contract is compiled from its verified input.
- `0xc930…aeba` (the `TimelockERC20` implementation) is a "match" on
  Sourcify, not an exact one, like the Safe guard of section 2.3: the
  code is equal, the metadata hash is not. Section 2.1 has it as a build
  of the tree with the hash included.
- **Two fixes that are not on the list.** The unreleased 0.9.1 also
  holds two corrections to the IR code generator that the compiler team
  has not entered as known bugs: the result of an unchecked signed
  division and the index of a storage array were not cleaned of bits
  above their type. They were looked at once, outside these scripts,
  with 0.8.20, 0.8.35 and 0.8.39 built with both. The code of all 47
  contracts of sections 2.1 and 2.2 and of the 68 of the tree comes out
  identical, except `Banner` (the live implementation and the tree's):
  there a `uint8` index is masked once more before a storage array is
  reached. It has no stray bits to lose: every such index is a call
  argument the decoder has already checked or the counter of a loop, and
  each is checked against the array's length. Nothing found. The
  superseded implementations were not compiled this way.
