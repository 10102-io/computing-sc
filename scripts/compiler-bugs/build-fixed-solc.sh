#!/usr/bin/env bash
# Builds solc releases from source, each with the fix of one known bug
# applied and nothing else changed, for fixed-solc-diff.mjs. The two bugs
# fixed in solc 0.9.1:
#   unused-store         UnusedStoreEliminatorStaleOverlap, upstream commit 719d1e32a
#   nested-subassembly   NestedSubassemblyOffsetTruncation, upstream commit ae8ddef95
# Where the upstream commit applies to a release as it is, it is taken from
# upstream (its source files only: no tests, no changelog). Where the older
# source names things differently, the same change is carried in
# patches/<fix>-<version>.patch: both fixes for 0.8.20 and 0.8.22 (the
# second is one patch for both), the second for 0.8.35.
#
# Each build is stamped with the release's own version and commit, so a
# contract the fix does not touch compiles to the release's exact bytes,
# metadata hash included. Output: <work>/solc/solc-v<version>-fixed-<fix>,
# where <work> is COMPILER_BUGS_DIR (default: the system temp folder, as in
# env.mjs). Nothing is written into the repository.
#
# Linux (or WSL) with git, cmake, ninja, g++ and Boost (filesystem,
# program_options, system, test). About 40 minutes per release on four
# cores; the second fix of a release only rebuilds what it changes.
#
#   bash scripts/compiler-bugs/build-fixed-solc.sh 0.8.35 0.8.20
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
work="${COMPILER_BUGS_DIR:-${TMPDIR:-/tmp}/compiler-bugs}"
src="$work/solidity"
mkdir -p "$work/solc"

declare -A COMMIT=([unused-store]=719d1e32aa7599480c787cdc5a60b929b862f719 [nested-subassembly]=ae8ddef95980e924e0d7cc83d0951655bf82fa2e)
declare -A PATHS=([unused-store]=libyul/optimiser [nested-subassembly]=libevmasm)
# Where a release has no patch of its own for a fix, the release whose patch its source takes.
declare -A CARRIED_AS=([0.8.22]=0.8.20)

[ -d "$src/.git" ] || git clone --quiet https://github.com/argotorg/solidity.git "$src"
git -C "$src" fetch --quiet --tags origin develop

for version in "$@"; do
  tree="$work/solidity-v$version"
  [ -d "$tree" ] || git -C "$src" worktree add --quiet --detach "$tree" "v$version"
  git -C "$tree" checkout --quiet -- .
  # The libraries the compiler is built with (releases before 0.8.27 have no submodules and download them while building).
  for dep in deps/fmtlib deps/nlohmann-json deps/range-v3; do
    if git -C "$tree" config --file .gitmodules --get "submodule.$dep.path" > /dev/null 2>&1; then
      git -C "$tree" submodule update --init --quiet "$dep"
    fi
  done
  # A release build: the commit of the tag and an empty pre-release marker.
  git -C "$tree" rev-parse HEAD > "$tree/commit_hash.txt"
  : > "$tree/prerelease.txt"
  cmake -S "$tree" -B "$tree/build" -G Ninja -DCMAKE_BUILD_TYPE=Release -DCMAKE_C_COMPILER=gcc -DCMAKE_CXX_COMPILER=g++ \
    -DTESTS=OFF -DPEDANTIC=OFF -DUSE_Z3=OFF -DUSE_CVC4=OFF -DSOLC_LINK_STATIC=OFF > "$tree/build-cmake.log" 2>&1
  for fix in unused-store nested-subassembly; do
    patch="$here/patches/$fix-$version.patch"
    [ -f "$patch" ] || patch="$here/patches/$fix-${CARRIED_AS[$version]:-$version}.patch"
    if [ -f "$patch" ]; then
      git -C "$tree" apply "$patch"
      from="patches/$(basename "$patch")"
    else
      git -C "$src" diff "${COMMIT[$fix]}^" "${COMMIT[$fix]}" -- "${PATHS[$fix]}" | git -C "$tree" apply
      from="upstream commit ${COMMIT[$fix]:0:9}"
    fi
    ninja -C "$tree/build" solc > "$tree/build-$fix.log" 2>&1
    cp "$tree/build/solc/solc" "$work/solc/solc-v$version-fixed-$fix"
    git -C "$tree" checkout --quiet -- .
    echo "$version with the $fix fix ($from): $("$work/solc/solc-v$version-fixed-$fix" --version | tail -1)"
    echo "  $work/solc/solc-v$version-fixed-$fix"
  done
done
