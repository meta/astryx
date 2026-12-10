#!/bin/bash
# Copyright (c) Meta Platforms, Inc. and affiliates.

# Builds `shermes`, the Static Hermes compiler, for this Mac from the SAME Hermes tag React Native ships (no source
# patches), and keeps it in a per-user cache, with the tag's headers that compiling a unit's C needs. iOS Release builds
# use it to compile part of the app's JavaScript to native code (platform README, "Static Hermes"); its output runs in
# the hermes-engine React Native links (stock or tuned: both export the Static Hermes runtime ABI of that tag).
#
#   build-shermes.sh [--tag hermes-v260318099.0.4] [--version 260318099.0.4] [--cache <dir>] [--jobs N] [--print]
#                    [--package <tarball>] [--from-package <tarball>]
#
# Defaults: tag and version from react-native's sdks/.hermesv1version and sdks/hermes-engine/version.properties (found
# from the current directory, as build-hermes-engine.sh does); cache $ASTRYX_SHERMES_CACHE, else
# ~/Library/Caches/astryx/shermes. Writes <cache>/<version>-<commit 12>/{bin/shermes,include/,shermes.json} and prints
# that folder; an existing folder whose shermes.json matches is reused (nothing is built). `--print` only prints the
# folder (exit 1 when it has not been built). Needs Xcode's clang, git, cmake (3.28+) and ninja on PATH. A clean build
# is ~3-6 min on 16 cores (only the compiler, arm64 + x86_64: no VM, no frameworks). The source and build folders are
# deleted after.
# --package <tarball> also writes the folder as a reproducible tarball plus <tarball>.json (recipe and sha256): the
# vendored copy beside the hermes-engine tarball (vendor/hermes-engine/shermes-macos-<version>.tar.gz), which the
# Podfile helper unpacks into the cache so no app build waits on a compile. --from-package <tarball> does only that
# unpacking (checking the sha256 in its .json) and prints the folder.
set -euo pipefail

TAG=""; VERSION=""; CACHE="${ASTRYX_SHERMES_CACHE:-$HOME/Library/Caches/astryx/shermes}"; PRINT=0; PACKAGE=""; FROM_PACKAGE=""
JOBS=$(sysctl -n hw.ncpu)
while [[ $# -gt 0 ]]; do
  case $1 in
    --tag) TAG=$2; shift 2 ;;
    --version) VERSION=$2; shift 2 ;;
    --cache) CACHE=$2; shift 2 ;;
    --jobs) JOBS=$2; shift 2 ;;
    --print) PRINT=1; shift ;;
    --package) PACKAGE=$2; shift 2 ;;
    --from-package) FROM_PACKAGE=$2; shift 2 ;;
    -h|--help) sed -n '2,23p' "$0"; exit 0 ;;
    *) echo "error: unknown argument $1" >&2; exit 2 ;;
  esac
done

if [[ -n $FROM_PACKAGE ]]; then
  [[ -f $FROM_PACKAGE && -f $FROM_PACKAGE.json ]] || { echo "error: $FROM_PACKAGE or its .json is missing" >&2; exit 1; }
  want=$(sed -n 's/.*"sha256": *"\([0-9a-f]*\)".*/\1/p' "$FROM_PACKAGE.json" | tail -1)
  have=$(shasum -a 256 "$FROM_PACKAGE" | awk '{print $1}')
  [[ -n $want && $want == "$have" ]] || { echo "error: $FROM_PACKAGE does not match the sha256 in its .json" >&2; exit 1; }
  pver=$(sed -n 's/.*"hermesVersion": *"\([^"]*\)".*/\1/p' "$FROM_PACKAGE.json" | head -1)
  pcommit=$(sed -n 's/.*"hermesCommit": *"\([0-9a-f]*\)".*/\1/p' "$FROM_PACKAGE.json" | head -1)
  OUT="$CACHE/$pver-${pcommit:0:12}"
  if [[ -x $OUT/bin/shermes && -f $OUT/package.sha256 ]] && [[ $(cat "$OUT/package.sha256") == "$have" ]]; then echo "$OUT"; exit 0; fi
  STAGE="$CACHE/unpack-$$"; rm -rf "$STAGE"; mkdir -p "$STAGE"
  tar -xzf "$FROM_PACKAGE" -C "$STAGE"
  echo "$have" > "$STAGE/package.sha256"
  rm -rf "$OUT"; mkdir -p "$(dirname "$OUT")"; mv "$STAGE" "$OUT"
  echo "$OUT"; exit 0
fi

if [[ -z $TAG || -z $VERSION ]]; then
  RN=$(node -p "require('path').dirname(require.resolve('react-native/package.json', {paths: [process.cwd()]}))" 2>/dev/null || true)
  if [[ -z $RN ]]; then echo "error: pass --tag and --version, or run from an app folder that has react-native installed" >&2; exit 2; fi
  [[ -z $TAG ]] && TAG=$(tr -d '[:space:]' < "$RN/sdks/.hermesv1version")
  [[ -z $VERSION ]] && VERSION=$(sed -n 's/^HERMES_VERSION_NAME=//p' "$RN/sdks/hermes-engine/version.properties" | tr -d '[:space:]')
fi

# The tag's commit names the folder, so a moved tag can never reuse an old compiler.
COMMIT=$(git ls-remote https://github.com/facebook/hermes.git "refs/tags/$TAG^{}" 2>/dev/null | awk '{print $1}' | head -1)
[[ -z $COMMIT ]] && COMMIT=$(git ls-remote https://github.com/facebook/hermes.git "refs/tags/$TAG" 2>/dev/null | awk '{print $1}' | head -1)
if [[ -z $COMMIT ]]; then
  # Offline: reuse a built folder for this version if there is exactly one.
  found=("$CACHE/$VERSION"-*/shermes.json)
  if [[ ${#found[@]} -eq 1 && -f ${found[0]} ]]; then echo "$(dirname "${found[0]}")"; exit 0; fi
  echo "error: cannot resolve $TAG (offline?) and no single cached build for $VERSION in $CACHE" >&2; exit 1
fi
OUT="$CACHE/$VERSION-${COMMIT:0:12}"
package() {
  # Reproducible: fixed times and owner, sorted entries, no gzip timestamp; the .json beside it repeats the record.
  local dir=$1 out=$2 list
  mkdir -p "$(dirname "$out")"
  list=$(mktemp)
  find "$dir" -exec touch -h -t 202601010000 {} +
  (cd "$dir" && find . -mindepth 1 ! -name package.sha256 | LC_ALL=C sort > "$list")
  tar -C "$dir" --uid 0 --gid 0 --uname root --gname wheel --no-recursion -cf - -T "$list" | gzip -n -9 > "$out.tmp"
  rm -f "$list"; mv "$out.tmp" "$out"
  local sha; sha=$(shasum -a 256 "$out" | awk '{print $1}')
  sed '$d' "$dir/shermes.json" | sed '$d' > "$out.json"
  printf '  "binarySha256": "%s",\n  "sha256": "%s"\n}\n' "$(shasum -a 256 "$dir/bin/shermes" | awk '{print $1}')" "$sha" >> "$out.json"
  echo "build-shermes: packaged $out ($(stat -f %z "$out") bytes) sha256 $sha" >&2
}
if [[ -x $OUT/bin/shermes && -f $OUT/shermes.json ]] && grep -q "\"hermesCommit\": \"$COMMIT\"" "$OUT/shermes.json"; then
  [[ -n $PACKAGE ]] && package "$OUT" "$PACKAGE"
  echo "$OUT"; exit 0
fi
[[ $PRINT == 1 ]] && { echo "$OUT"; exit 1; }

# A tool on PATH that does not run (a version-manager shim with no version set) falls back to the usual install places.
for tool in cmake ninja; do
  if ! "$tool" --version > /dev/null 2>&1; then
    for dir in /opt/homebrew/bin /usr/local/bin; do
      if [[ -x $dir/$tool ]] && "$dir/$tool" --version > /dev/null 2>&1; then PATH="$dir:$PATH"; break; fi
    done
  fi
done
for tool in git cmake ninja xcrun; do
  "$tool" --version > /dev/null 2>&1 || { echo "error: $tool is not on PATH (or does not run)" >&2; exit 2; }
done

WORK="$CACHE/work-$VERSION-$$"
rm -rf "$WORK"; mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT
LOG="$WORK/build.log"
echo "build-shermes: building shermes $VERSION from $TAG ($COMMIT) into $OUT" >&2
t0=$(date +%s)
git -c advice.detachedHead=false clone --quiet --depth 1 --branch "$TAG" https://github.com/facebook/hermes.git "$WORK/src" >&2
SRC_COMMIT=$(git -C "$WORK/src" rev-parse HEAD)
[[ $SRC_COMMIT == "$COMMIT" ]] || { echo "error: $TAG checked out $SRC_COMMIT, expected $COMMIT" >&2; exit 1; }
# Host build of the compiler only (it links hermescompiler, not the VM). No machine paths in the binary.
cmake -S "$WORK/src" -B "$WORK/build" -G Ninja -DCMAKE_BUILD_TYPE=Release -DCMAKE_OSX_ARCHITECTURES="arm64;x86_64" \
  -DHERMES_ENABLE_TEST_SUITE=OFF -DHERMES_BUILD_APPLE_FRAMEWORK=OFF -DHERMES_ENABLE_INTL=OFF \
  -DCMAKE_C_FLAGS="-ffile-prefix-map=$WORK=/build" -DCMAKE_CXX_FLAGS="-ffile-prefix-map=$WORK=/build" \
  -DHERMES_RELEASE_VERSION="$VERSION" > "$LOG" 2>&1 || { tail -30 "$LOG" >&2; exit 1; }
cmake --build "$WORK/build" --target shermes -j "$JOBS" >> "$LOG" 2>&1 || { tail -30 "$LOG" >&2; exit 1; }

STAGE="$WORK/out"
mkdir -p "$STAGE/bin"
cp "$WORK/build/bin/shermes" "$STAGE/bin/shermes"
strip -x "$STAGE/bin/shermes"
# Headers a unit's C includes (hermes/VM/static_h.h and what it pulls in); the VM's configuration header for iOS comes
# from this package (static-hermes/libhermesvm-config.h), not from this host build.
cp -R "$WORK/src/include" "$STAGE/include"
cp "$WORK/src/LICENSE" "$STAGE/LICENSE"
"$STAGE/bin/shermes" -version > "$STAGE/version.txt" 2>&1 || true
cat > "$STAGE/shermes.json" <<EOF
{
  "hermesVersion": "$VERSION",
  "hermesTag": "$TAG",
  "hermesCommit": "$COMMIT",
  "cmakeBuildType": "Release",
  "xcode": "$(xcodebuild -version 2>/dev/null | head -1)",
  "sha256": "$(shasum -a 256 "$STAGE/bin/shermes" | awk '{print $1}')"
}
EOF
rm -rf "$OUT"; mkdir -p "$(dirname "$OUT")"; mv "$STAGE" "$OUT"
echo "build-shermes: done in $(( $(date +%s) - t0 )) s" >&2
[[ -n $PACKAGE ]] && package "$OUT" "$PACKAGE"
echo "$OUT"
