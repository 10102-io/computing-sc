---
name: verify
description: Check a change to the contracts on this machine, without a key and without a transaction on any public network. Says which of the existing checks to run for which change (the Hardhat suite, coverage, fuzz, Slither, the artifact and storage comparisons, the walks on a local fork), what a pass looks like and what it cannot prove. Use before reporting a contract, spec, script or address change as working, and when asked to verify or test the contracts.
---

# Verify a change to the contracts

Everything here runs locally. Nothing here needs a private key, and nothing here sends a transaction to mainnet or Sepolia.

## Always

```bash
export HARDHAT_NO_FORK=1 NODE_OPTIONS=     # PowerShell: $env:HARDHAT_NO_FORK='1'; $env:NODE_OPTIONS=''
npx hardhat compile
npx hardhat test                                          # 603 passing, about 90 seconds
npx hardhat run scripts/audit-deployment-artifacts.ts     # deployments/ pointers agree with each other
```

A pass is `603 passing` (the number grows with the suite) with no `failing` line, and exit code 0 from each command. These three are the `hardhat tests` job of CI.

## By what changed

| Changed | Also run |
|---|---|
| `contracts/shield/`, `QuantumRecoveryRegistry` | `npm run coverage` (the thresholds are in `.github/workflows/security.yml`), `npm run fuzz`, `npm run slither:shield` |
| Legacy v3, the pull vault, the NFT list | `npm run fuzz` (the `LegacyV3` suites) |
| `SafeGuard`, the Safe legacy router, `test/SafeGuard.spec.ts` | `node scripts/mutations/safe-legacy.cjs` (27 planted bugs the spec must catch, about 35 minutes) |
| State variables of an upgradeable contract | the storage comparison below |
| A clone implementation | `npx hardhat run scripts/check-clone-reproducible.ts` |
| `contract-addresses.json`, `deployments/`, an ABI | `npm run sync-ui:check` |
| A router, the deployer, or anything an upgrade would swap | a walk on a local fork, below |
| A compiler version, or a new solc release | `node scripts/compiler-bugs/known-bugs.mjs 0.8.35 0.8.20 0.8.10` (the versions on mainnet), held against `docs/security/compiler-known-bugs.md`: a bug listed there and not assessed in the document is a finding to report |

- `npm run coverage`: about 3 minutes, 118 passing and the table. It rewrites `artifacts/` in place: run no other Hardhat command meanwhile, and `npx hardhat compile --force` afterwards. On a machine with less than 16 GB it runs out of memory at Node's default: set `NODE_OPTIONS=--max-old-space-size=4096` for this command only.
- `npm run fuzz`: about 10 minutes, 39 tests. Needs Foundry v1.8.6 and `git submodule update --init` once.
- `npm run slither:shield`: about 10 seconds, exit code 0 (the findings it prints below Medium are the triaged ones in `docs/security/static-analysis.md`). Needs `pip install slither-analyzer==0.11.6 solc-select==1.2.0`, `solc-select install 0.8.35`, `solc-select use 0.8.35`, and Foundry on the PATH.

CI runs the suite, the audit, coverage, Slither and the fuzz suite on every push to `dev` and `main`, so a check that cannot be installed on a machine is still run before `main` moves.

## Artifact and storage comparisons

```bash
npm run sync-ui:check
```

Compares the addresses and ABIs generated from this repository with the sibling repositories (`../computing`, `../computing-admin`, `../computing-subgraph`). A pass ends with `all sister-repo files in sync with contract-addresses.json.` and exit code 0; drift is listed file by file with exit code 1.

```bash
OUT=output/storage-layouts.json npx hardhat run scripts/dump-storage-layouts.ts
LAYOUTS=output/storage-layouts.json npx hardhat run scripts/compare-deployed-layouts.ts
```

Compares the storage layout of the source with the layout recorded for each live implementation. A pass is `append-only` on every line. Storage is append only: a reordered or retyped variable fails here.

```bash
npx hardhat run scripts/check-clone-reproducible.ts
```

Recompiles a clone implementation from the input a verifier receives. A pass is `minimal input (what verification submits): IDENTICAL`.

```bash
IMPL_CHECK='Name@0xaddress' npx hardhat run scripts/check-impl-code.ts --network mainnet
```

Read-only: compares the code at an address with this checkout's, byte for byte. Two answers pass: "byte for byte" and "the same code, other metadata". It needs `IMPL_CHECK`, or a `pendingImplementation` recorded in `contract-addresses.json`.

## Walks on a local fork

These take a copy of a network's state into memory and act on the copy. No key, nothing sent. They read `MAINNET_RPC_URL` (or `SEPOLIA_RPC_URL`): set it in the shell to a public endpoint that needs no key.

```bash
export MAINNET_RPC_URL=https://ethereum-rpc.publicnode.com
npx hardhat run scripts/rehearse-safe-guard.ts            # every Safe legacy, new Safes 1.3.0 to 1.5.0, then an EOA legacy end to end; about 5 minutes
npx hardhat run scripts/rehearse-router-create-flag.ts    # claims, deletes and the create flag on every EOA legacy; about 30 seconds
TL_BATCH=docs/plans/batches/<file>.json npx hardhat run scripts/rehearse-timelock-op.ts   # an operation that is scheduled and waiting: what it changes
```

Each prints `ok` or `FAIL` per check and exits 1 on a failure; the first two end `WALK PASSED: nothing was sent to a real network.` The third is for an operation that waits in the timelock: for one that has executed it answers `already executed` and fails, which is correct. The transaction hashes a walk prints are the fork's own. `WALK_NETWORK=sepolia` or `REHEARSE_NETWORK=sepolia` walks Sepolia instead. The header of each script says what it walks.

## Never from here

- `scripts/smoke-*.ts` with `--network sepolia` or `--network mainnet`, the deploy scripts, `timelock-op.ts` with `schedule` or `execute`, and any script that asks for `DEPLOYER_PRIVATE_KEY`: they send transactions on a public network. The smoke legs run on a fork through the walks above.
- Never read a `.env` file into a log or a message, and never put a keyed endpoint on a command line.

## Known traps

- Without `HARDHAT_NO_FORK=1` a stray `fork-block.json` turns the suite into a fork of a network.
- A spec checks a revert's reason with `revertedWith` from `test/utils/revert.ts`, never by searching the error text: Hardhat's stack trace carries every error the contracts declare.
- Two Hardhat commands at once share `artifacts/` and `cache/`: run them one after the other.
- `.npmrc` sets `ignore-scripts`: install with `npm ci --no-audit --no-fund`.
- A public endpoint can refuse a burst of reads in the middle of a walk. Run it again, or take another keyless endpoint.
- On PowerShell, chain commands with `;` and set variables with `$env:NAME='value'`.

## What a pass cannot prove

- That the code on a network is this checkout's: only `check-impl-code.ts` says that, per address.
- Behaviour against live state beyond what a walk touches, and anything that needs real time to pass on a real network.
- The app, the subgraph and the worker: a changed event or ABI is checked by `sync-ui:check` for drift, not for behaviour.
- The absence of a flaw. Which contracts were audited, which were reviewed and what the tools cover is in `docs/security/`.
