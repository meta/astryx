#!/bin/bash
# Copyright (c) Meta Platforms, Inc. and affiliates.

# Builds the tuned hermes-engine Release tarball the Podfile helper (scripts/podfile/astryx_platform.rb) gives an app's
# Release builds: the SAME Hermes tag React Native ships (same JSI ABI, same bytecode version) plus the patches in
# patches/ next to this script, compiled with CMAKE_BUILD_TYPE=Release (-O3) + ThinLTO instead of React Native's
# MinSizeRel (-Os). The one patch today, 0001-export-compilejs.patch, exports hermes::compileJS from hermesvm (the VM
# already contains the compiler) for a project host's compile cache;
# the checks below allow exactly those added exports and that one header difference. Everything else is
# Hermes' own utils/build-apple-framework.sh recipe for React Native's Release flavour: debugger off, Intl on, Apple
# framework, -gdwarf, the same platforms, architectures and deployment targets, the same tarball layout
# (destroot/Library/Frameworks/universal/hermesvm.xcframework + macosx/hermesvm.framework, destroot/bin/hermesc,
# destroot/include). Debug builds keep React Native's stock debug engine (it has the debugger), so only Release changes.
#
# One command; a Hermes or React Native bump is a rerun with the new tag/version:
#
#   build-hermes-engine.sh [--tag hermes-v260318099.0.4] [--version 260318099.0.4] [--src <hermes checkout at that tag>]
#                          [--work <dir>] [--out <tarball>] [--reference <stock release tarball>] [--jobs N]
#                          [--from-pkg <dir>]
#
# Defaults: tag and version from react-native's sdks/.hermesv1version and sdks/hermes-engine/version.properties (found
# from the current directory), work dir $TMPDIR/astryx-hermes-engine, output
# vendor/hermes-engine/hermes-ios-<version>-o3-thinlto-release.tar.gz next to this package's platform folder. Apps installed
# from a registry get it through the engine package (packages/hermes-engine-ios in the source repository; packed from
# this vendored copy by scripts/release/pack-hermes-engine.mjs): a new build updates that package's version and
# astryxHermes record (hermesVersion, sha256) and create/versions.json's hermesEngineIos.
# --reference (React Native's own hermes-ios-<version>-release.tar.gz, e.g. from ~/Library/Caches/ReactNative) adds the
# parity checks: same file layout, same exported symbols per slice (plus exactly the patches' exports), same hermesc
# bytecode version. The one accepted
# symbol difference is libc++'s own: the type info of its std::function holder (std::__function::__func<…>), whose
# mangled name lost its allocator argument in newer libc++ (Xcode 27); it is exported only on x86_64 slices, React
# Native's code instantiates its own copy with the same toolchain, and nothing imports it from hermesvm.
# --from-pkg <dir> skips the build and checks + packages an assembled package folder (destroot/ + LICENSE) that this
# script built elsewhere (e.g. on a remote Mac); --src still names the tag checkout it came from.
# The patches are applied to an exported copy of the tag (git archive), never to the checkout, which must stay clean;
# the tarball's .json record lists each patch's sha256.
# Needs Xcode, git, cmake (3.28+) and ninja on PATH. A clean build of all eight platforms is ~10-20 min on 16 cores.
set -euo pipefail

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
PLATFORM_DIR=$(cd "$SCRIPT_DIR/../.." && pwd -P)

TAG=""; VERSION=""; SRC=""; FROM_PKG=""; WORK="${TMPDIR:-/tmp}/astryx-hermes-engine"; OUT=""; REFERENCE=""
JOBS=$(sysctl -n hw.ncpu)
while [[ $# -gt 0 ]]; do
  case $1 in
    --tag) TAG=$2; shift 2 ;;
    --version) VERSION=$2; shift 2 ;;
    --src) SRC=$2; shift 2 ;;
    --work) WORK=$2; shift 2 ;;
    --out) OUT=$2; shift 2 ;;
    --reference) REFERENCE=$2; shift 2 ;;
    --jobs) JOBS=$2; shift 2 ;;
    --from-pkg) FROM_PKG=$2; shift 2 ;;
    -h|--help) sed -n '2,32p' "$0"; exit 0 ;;
    *) echo "error: unknown argument $1" >&2; exit 2 ;;
  esac
done

# The patches this engine needs (the checks below allow exactly their exports). A checkout without them (an ignore
# rule that kept them out of the repository, a partial copy) would otherwise build a stock engine without a word.
REQUIRED_PATCHES=(0001-export-compilejs.patch)
for p in "${REQUIRED_PATCHES[@]}"; do
  if [[ ! -f "$SCRIPT_DIR/patches/$p" ]]; then
    echo "error: $SCRIPT_DIR/patches/$p is missing: the engine needs every patch in REQUIRED_PATCHES (is *.patch ignored, so it never reached this checkout?)" >&2
    exit 2
  fi
done

if [[ -z $TAG || -z $VERSION ]]; then
  RN=$(node -p "require('path').dirname(require.resolve('react-native/package.json', {paths: [process.cwd()]}))" 2>/dev/null || true)
  if [[ -z $RN ]]; then echo "error: pass --tag and --version, or run from an app folder that has react-native installed" >&2; exit 2; fi
  [[ -z $TAG ]] && TAG=$(tr -d '[:space:]' < "$RN/sdks/.hermesv1version")
  [[ -z $VERSION ]] && VERSION=$(sed -n 's/^HERMES_VERSION_NAME=//p' "$RN/sdks/hermes-engine/version.properties" | tr -d '[:space:]')
fi
[[ -z $OUT ]] && OUT="$PLATFORM_DIR/vendor/hermes-engine/hermes-ios-$VERSION-o3-thinlto-release.tar.gz"

# The recipe. Changing any of these makes a different engine: keep them explicit; the tarball's .json record repeats them.
CMAKE_BUILD_TYPE=Release                 # -O3 -DNDEBUG (React Native's Release flavour uses MinSizeRel: -Os -DNDEBUG)
LTO_FLAGS="-flto=thin"                   # ThinLTO for compile and link
IOS_TARGET=15.1; XROS_TARGET=1.0; MAC_TARGET=10.15   # what React Native's prebuilt slices declare
# platform:architectures:deployment target, as hermes utils/build-ios-framework.sh + build-mac-framework.sh
PLATFORMS=(
  "iphoneos:arm64:$IOS_TARGET"
  "iphonesimulator:x86_64;arm64:$IOS_TARGET"
  "catalyst:x86_64;arm64:$IOS_TARGET"
  "xros:arm64:$XROS_TARGET"
  "xrsimulator:x86_64;arm64:$XROS_TARGET"
  "appletvos:arm64:$IOS_TARGET"
  "appletvsimulator:x86_64;arm64:$IOS_TARGET"
  "macosx:x86_64;arm64:$MAC_TARGET"
)

for tool in git cmake ninja xcodebuild xcrun lipo nm; do
  command -v "$tool" > /dev/null || { echo "error: $tool is not on PATH" >&2; exit 2; }
done

mkdir -p "$WORK"
WORK=$(cd "$WORK" && pwd -P)
LOG="$WORK/build.log"
exec > >(tee -a "$LOG") 2>&1
echo "=== $(date '+%F %T') hermes-engine $VERSION from $TAG: CMAKE_BUILD_TYPE=$CMAKE_BUILD_TYPE $LTO_FLAGS"

# 1. Source: the tag, untouched.
if [[ -z $SRC ]]; then
  SRC="$WORK/src-$TAG"
  if [[ ! -d $SRC/.git ]]; then
    git clone --quiet --depth 1 --branch "$TAG" https://github.com/facebook/hermes.git "$SRC"
  fi
fi
SRC=$(cd "$SRC" && pwd -P)
SRC_COMMIT=$(git -C "$SRC" rev-parse HEAD)
TAG_COMMIT=$(git -C "$SRC" rev-parse "refs/tags/$TAG^{commit}" 2>/dev/null || true)
if [[ $SRC_COMMIT != "$TAG_COMMIT" ]]; then echo "error: $SRC is at $SRC_COMMIT, not $TAG ($TAG_COMMIT)" >&2; exit 1; fi
if [[ -n $(git -C "$SRC" status --porcelain --untracked-files=no) ]]; then echo "error: $SRC has local changes (patches are applied to an exported copy, never the checkout)" >&2; exit 1; fi
echo "source $SRC at $TAG = $SRC_COMMIT (clean)"

# 1b. The patches (patches/*.patch, in name order) on an exported copy of the tag: the tree the engine is built from.
PATCH_DIR="$SCRIPT_DIR/patches"
PATCHES=()
for p in "$PATCH_DIR"/*.patch; do [[ -f $p ]] && PATCHES+=("$p"); done
BUILD_SRC="$WORK/src-patched-$VERSION"
if [[ -z $FROM_PKG ]]; then
  rm -rf "$BUILD_SRC"; mkdir -p "$BUILD_SRC"
  git -C "$SRC" archive "$SRC_COMMIT" | tar -x -C "$BUILD_SRC"
  for p in ${PATCHES[@]+"${PATCHES[@]}"}; do
    (cd "$BUILD_SRC" && git apply --whitespace=error-all "$p") || { echo "error: $(basename "$p") does not apply to $TAG" >&2; exit 1; }
    echo "patch $(basename "$p") applied (sha256 $(shasum -a 256 "$p" | awk '{print $1}'))"
  done
fi

# Build output never goes into the checkout. Debug info names /hermes instead of this machine's paths.
PREFIX_MAP="-ffile-prefix-map=$BUILD_SRC=/hermes -ffile-prefix-map=$SRC=/hermes -ffile-prefix-map=$WORK=/build"
B="$WORK/build-$VERSION"
DEST="$WORK/pkg-$VERSION"
if [[ -n $FROM_PKG ]]; then
  FROM_PKG=$(cd "$FROM_PKG" && pwd -P)
  if [[ $FROM_PKG != "$DEST" ]]; then rm -rf "$DEST"; mkdir -p "$DEST"; cp -R "$FROM_PKG"/. "$DEST"/; fi
  echo "packaging the assembled folder $FROM_PKG (no build)"
else
rm -rf "$DEST"; mkdir -p "$B" "$DEST/destroot/Library/Frameworks"

# 2. Host hermesc (compiles Hermes' internal JS while cross-building), as build-apple-framework.sh does.
HOSTC="$B/host_hermesc"
if [[ ! -f $HOSTC/ImportHostCompilers.cmake ]]; then
  cmake -S "$BUILD_SRC" -B "$HOSTC" -G Ninja -DJSI_DIR="$BUILD_SRC/API/jsi" -DCMAKE_BUILD_TYPE=Release
  cmake --build "$HOSTC" --target hermesc -j "$JOBS"
fi

# 3. One framework per platform.
for entry in "${PLATFORMS[@]}"; do
  IFS=: read -r platform archs target <<< "$entry"
  dir="$B/build_$platform"
  extra_flags=""; extra_args=()
  if [[ $platform == catalyst ]]; then
    sdk=$(xcrun --sdk macosx --show-sdk-path)
    extra_flags="-target arm64-apple-ios$target-macabi -isystem $sdk/System/iOSSupport/usr/include"
    extra_args=(-DHERMES_ALLOW_BOOST_CONTEXT=0)
  fi
  echo "--- $platform ($archs, $target)"
  t0=$(date +%s)
  cmake -S "$BUILD_SRC" -B "$dir" -G Ninja \
    -DHERMES_APPLE_TARGET_PLATFORM:STRING="$platform" \
    -DCMAKE_OSX_ARCHITECTURES:STRING="$archs" \
    -DCMAKE_OSX_DEPLOYMENT_TARGET:STRING="$target" \
    -DHERMES_ENABLE_DEBUGGER:BOOLEAN=false \
    -DHERMES_ENABLE_INTL:BOOLEAN=true \
    -DHERMES_ENABLE_LIBFUZZER:BOOLEAN=false \
    -DHERMES_ENABLE_FUZZILLI:BOOLEAN=false \
    -DHERMES_ENABLE_TEST_SUITE:BOOLEAN=false \
    -DHERMES_ENABLE_BITCODE:BOOLEAN=false \
    -DHERMES_BUILD_APPLE_FRAMEWORK:BOOLEAN=true \
    -DHERMES_BUILD_SHARED_JSI:BOOLEAN=false \
    -DCMAKE_CXX_FLAGS:STRING="-gdwarf $LTO_FLAGS $PREFIX_MAP $extra_flags" \
    -DCMAKE_C_FLAGS:STRING="-gdwarf $LTO_FLAGS $PREFIX_MAP $extra_flags" \
    -DCMAKE_SHARED_LINKER_FLAGS:STRING="$LTO_FLAGS" \
    -DCMAKE_EXE_LINKER_FLAGS:STRING="$LTO_FLAGS" \
    -DIMPORT_HOST_COMPILERS:PATH="$HOSTC/ImportHostCompilers.cmake" \
    -DJSI_DIR="$BUILD_SRC/API/jsi" \
    -DHERMES_RELEASE_VERSION="$VERSION" \
    -DCMAKE_BUILD_TYPE="$CMAKE_BUILD_TYPE" \
    ${extra_args[@]+"${extra_args[@]}"} > "$WORK/configure-$platform.log"
  targets=(hermesvm)
  [[ $platform == macosx ]] && targets+=(hermesc)
  cmake --build "$dir" --target "${targets[@]}" -j "$JOBS"
  mkdir -p "$DEST/destroot/Library/Frameworks/$platform"
  cp -R "$dir/lib/hermesvm.framework" "$DEST/destroot/Library/Frameworks/$platform/"
  if [[ $platform == macosx ]]; then
    mkdir -p "$DEST/destroot/bin"
    cp "$dir/bin/hermesc" "$DEST/destroot/bin/"
    # hermes-lit is a generated wrapper naming the source checkout's lit folder: name /hermes instead, like the debug info.
    if [[ -f $dir/bin/hermes-lit ]]; then
      sed -e "s|$BUILD_SRC|/hermes|g" -e "s|$SRC|/hermes|g" "$dir/bin/hermes-lit" > "$DEST/destroot/bin/hermes-lit"
      chmod 755 "$DEST/destroot/bin/hermes-lit"
    fi
  fi
  echo "    $platform done in $(( $(date +%s) - t0 )) s"
done

# 4. The universal xcframework (every platform but macOS), as create_universal_framework does.
args=()
for p in iphoneos iphonesimulator catalyst xros xrsimulator appletvos appletvsimulator; do
  args+=(-framework "$DEST/destroot/Library/Frameworks/$p/hermesvm.framework")
done
mkdir -p "$DEST/destroot/Library/Frameworks/universal"
xcodebuild -create-xcframework "${args[@]}" -output "$DEST/destroot/Library/Frameworks/universal/hermesvm.xcframework"
for p in iphoneos iphonesimulator catalyst xros xrsimulator appletvos appletvsimulator; do
  rm -rf "$DEST/destroot/Library/Frameworks/$p"
done

# 5. Headers and licence, as build_apple_framework copies them.
I="$DEST/destroot/include"
mkdir -p "$I/hermes/Public" "$I/hermes/cdp" "$I/jsi"
cp "$BUILD_SRC"/public/hermes/Public/*.h "$I/hermes/Public/"
cp "$BUILD_SRC"/API/hermes/*.h "$I/hermes/"
cp "$BUILD_SRC"/API/hermes/cdp/*.h "$I/hermes/cdp/"
cp "$BUILD_SRC"/API/jsi/jsi/*.h "$I/jsi/"
cp "$BUILD_SRC/LICENSE" "$DEST/LICENSE"
fi

# 5b. Every framework's Info.plist declares its minimum OS, as React Native's prebuilt slices do (Hermes'
# build-apple-framework.sh adds it; CMake's framework Info.plist has no such key). App Store Connect refuses an app whose
# embedded hermesvm.framework has an empty MinimumOSVersion (errors 90530 + 90360). iOS-family slices carry
# MinimumOSVersion, Mac Catalyst and macOS carry LSMinimumSystemVersion. Idempotent, so --from-pkg repairs an old package.
XC="$DEST/destroot/Library/Frameworks/universal/hermesvm.xcframework"
plist_of() { if [[ -f $1/Versions/1/Resources/Info.plist ]]; then echo "$1/Versions/1/Resources/Info.plist"; else echo "$1/Info.plist"; fi; }
# slice folder -> "key value", the deployment targets of PLATFORMS above
min_os_of() {
  case $1 in
    macosx) echo "LSMinimumSystemVersion $MAC_TARGET" ;;
    *-maccatalyst) echo "LSMinimumSystemVersion $IOS_TARGET" ;;
    xros-*) echo "MinimumOSVersion $XROS_TARGET" ;;
    ios-*|tvos-*) echo "MinimumOSVersion $IOS_TARGET" ;;
    *) echo "" ;;
  esac
}
SLICES=()
for fw in "$XC"/*/hermesvm.framework "$DEST/destroot/Library/Frameworks/macosx/hermesvm.framework"; do
  slice=$(basename "$(dirname "$fw")"); [[ $slice == Frameworks ]] && slice=macosx
  SLICES+=("$slice:$fw")
  read -r key value <<< "$(min_os_of "$slice")"
  if [[ -z $key ]]; then echo "error: no minimum OS known for slice $slice" >&2; exit 1; fi
  p=$(plist_of "$fw")
  mode=$(stat -f %Lp "$p"); chmod u+w "$p"   # the frameworks' files are read-only; keep their mode
  /usr/libexec/PlistBuddy -c "Delete :$key" "$p" > /dev/null 2>&1 || true
  /usr/libexec/PlistBuddy -c "Add :$key string $value" "$p"
  chmod "$mode" "$p"
done

# 6. Checks on what was built.
fail=0
check() { if eval "$2"; then echo "ok   $1"; else echo "FAIL $1"; fail=1; fi; }
for entry in "${SLICES[@]}"; do
  slice=${entry%%:*}; fw=${entry#*:}; p=$(plist_of "$fw")
  read -r key value <<< "$(min_os_of "$slice")"
  check "$slice: Info.plist lints and has $key = $value" \
    'plutil -lint -s "$p" && [[ "$(/usr/libexec/PlistBuddy -c "Print :$key" "$p" 2>/dev/null)" == "$value" ]]'
done
binary_of() { local fw=$1; if [[ -f $fw/Versions/1/hermesvm ]]; then echo "$fw/Versions/1/hermesvm"; else echo "$fw/hermesvm"; fi; }
exports_of() { nm -gU "$1" | awk '{print $3}' | sort -u; }
HBC=$("$DEST/destroot/bin/hermesc" -version | sed -n 's/.*HBC bytecode version: *\([0-9]*\).*/\1/p')
check "hermesc reports HBC bytecode version ($HBC)" '[[ -n $HBC ]]'
check "no build machine paths in the binaries" '! grep -rl -e "$SRC" -e "$WORK" -e "$BUILD_SRC" "$DEST/destroot/Library" "$DEST/destroot/bin" > /dev/null'
# The patched export every slice must carry (a project host's compile cache looks this exact overload up at run time:
# compileJS(source, sourceURL, bytecode, optimize, emitAsyncBreakCheck, diagHandler, sourceMapBuf, debug)).
COMPILEJS_SYMBOL='__ZN6hermes9compileJSERKNSt3__112basic_stringIcNS0_11char_traitsIcEENS0_9allocatorIcEEEES8_RS6_bbPNS_17DiagnosticHandlerENS0_8optionalINS0_17basic_string_viewIcS3_EEEEb'
# Exports the patches add (and nothing else may differ from the stock engine): compileJS and its diagnostic interface.
PATCH_EXPORTS='^__ZN6hermes9compileJS|^__ZN6hermes17DiagnosticHandler|^__ZT[VIS]N6hermes17DiagnosticHandler'
if [[ ${#PATCHES[@]} -gt 0 ]]; then
  for entry in "${SLICES[@]}"; do
    fw=${entry#*:}; bin=$(binary_of "$fw")
    for arch in $(lipo -archs "$bin"); do
      check "${entry%%:*} [$arch]: exports hermes::compileJS (the overload a project host's compile cache uses)" \
        'nm -gU -arch "$arch" "$bin" | awk "{print \$3}" | grep -qx "$COMPILEJS_SYMBOL"'
    done
  done
fi
if [[ -n $REFERENCE ]]; then
  R="$WORK/reference"; rm -rf "$R"; mkdir -p "$R"; tar -xzf "$REFERENCE" -C "$R"
  # Layout: the same files (the macOS framework's symlinks included), nothing missing or extra.
  (cd "$R" && find . -not -name .DS_Store | sort) > "$WORK/layout-reference.txt"
  (cd "$DEST" && find . -not -name .DS_Store | sort) > "$WORK/layout-built.txt"
  check "same file layout as $(basename "$REFERENCE")" 'diff "$WORK/layout-reference.txt" "$WORK/layout-built.txt"'
  for fw in "$XC"/*/hermesvm.framework "$DEST/destroot/Library/Frameworks/macosx/hermesvm.framework"; do
    rel=${fw#"$DEST/"}
    ours=$(binary_of "$fw"); theirs=$(binary_of "$R/$rel")
    check "$rel: architectures $(lipo -archs "$ours")" '[[ "$(lipo -archs "$ours")" == "$(lipo -archs "$theirs")" ]]'
    for arch in $(lipo -archs "$ours"); do
      thin() { if [[ $(lipo -archs "$1") == "$2" ]]; then cp "$1" "$3"; else lipo "$1" -thin "$2" -output "$3"; fi; }
      thin "$ours" "$arch" "$WORK/o.bin"; thin "$theirs" "$arch" "$WORK/t.bin"
      exports_of "$WORK/o.bin" > "$WORK/o.exp"; exports_of "$WORK/t.bin" > "$WORK/t.exp"
      n=$(wc -l < "$WORK/o.exp" | tr -d ' ')
      d="$WORK/exports-$(echo "$rel" | tr '/' '_')-$arch.diff"
      # libc++'s std::function holder type info (see the header) is the one accepted difference: compare without it.
      TOOLCHAIN_ONLY='^__ZT[IS]NSt3__110__function6__func'
      added=$(grep -c -E "$PATCH_EXPORTS" "$WORK/o.exp" || true)
      check "$rel [$arch]: exported symbols = the stock engine's + $added from the patches ($n; libc++ std::function type info aside)" \
        'diff <(grep -v -E "$TOOLCHAIN_ONLY" "$WORK/t.exp") <(grep -v -E "$TOOLCHAIN_ONLY" "$WORK/o.exp" | grep -v -E "$PATCH_EXPORTS") > /dev/null'
      diff "$WORK/t.exp" "$WORK/o.exp" > "$d" || true
      if [[ -s $d ]]; then echo "     stock (<) vs built (>), demangled, first 40 lines; full list $d"; c++filt < "$d" | head -40 | sed 's/^/     /'; else rm -f "$d"; fi
    done
  done
  # include/: identical but for the headers the patches touch (CompileJS.h gains HERMES_EXPORT), which are the patched tree's.
  check "include/ identical to the stock tarball but for hermes/CompileJS.h" \
    'diff -r -x CompileJS.h "$R/destroot/include" "$DEST/destroot/include" > /dev/null'
  # Info.plist parity: every slice has the stock slice's keys (no more, no fewer) and the same minimum OS.
  keys_of() { plutil -convert json -o - "$1" | python3 -c 'import json,sys; print("\n".join(sorted(json.load(sys.stdin))))'; }
  for entry in "${SLICES[@]}"; do
    slice=${entry%%:*}; fw=${entry#*:}; rel=${fw#"$DEST/"}
    p=$(plist_of "$fw"); rp=$(plist_of "$R/$rel")
    read -r key value <<< "$(min_os_of "$slice")"
    check "$slice: Info.plist keys identical to the stock slice" 'diff <(keys_of "$rp") <(keys_of "$p") > /dev/null'
    check "$slice: $key matches the stock slice ($(/usr/libexec/PlistBuddy -c "Print :$key" "$rp" 2>/dev/null))" \
      '[[ "$(/usr/libexec/PlistBuddy -c "Print :$key" "$rp" 2>/dev/null)" == "$(/usr/libexec/PlistBuddy -c "Print :$key" "$p")" ]]'
  done
  RHBC=$("$R/destroot/bin/hermesc" -version | sed -n 's/.*HBC bytecode version: *\([0-9]*\).*/\1/p')
  check "HBC bytecode version matches the stock hermesc ($RHBC)" '[[ $HBC == "$RHBC" ]]'
  rm -f "$WORK/o.bin" "$WORK/t.bin" "$WORK/o.exp" "$WORK/t.exp"
fi
[[ $fail == 0 ]] || { echo "error: checks failed; nothing written to $OUT" >&2; exit 1; }

# 7. The tarball: fixed owner, sorted entries, no gzip timestamp; the .json record beside it names the recipe.
mkdir -p "$(dirname "$OUT")"
find "$DEST" -exec touch -h -t 202601010000 {} +
(cd "$DEST" && find . -mindepth 1 | LC_ALL=C sort > "$WORK/entries.txt")
tar -C "$DEST" --uid 0 --gid 0 --uname root --gname wheel --no-recursion -cf - -T "$WORK/entries.txt" | gzip -n -9 > "$OUT.tmp"
mv "$OUT.tmp" "$OUT"
SHA=$(shasum -a 256 "$OUT" | awk '{print $1}')
cat > "$OUT.json" <<EOF
{
  "hermesVersion": "$VERSION",
  "hermesTag": "$TAG",
  "hermesCommit": "$SRC_COMMIT",
  "patches": [$(first=1; for p in ${PATCHES[@]+"${PATCHES[@]}"}; do [[ $first == 1 ]] || printf ', '; first=0; printf '{ "file": "%s", "sha256": "%s" }' "$(basename "$p")" "$(shasum -a 256 "$p" | awk '{print $1}')"; done)],
  "exportsCompileJS": $([[ ${#PATCHES[@]} -gt 0 ]] && echo true || echo false),
  "flavour": "release",
  "cmakeBuildType": "$CMAKE_BUILD_TYPE",
  "ltoFlags": "$LTO_FLAGS",
  "debugger": false,
  "intl": true,
  "bytecodeVersion": $HBC,
  "minimumOS": { "ios": "$IOS_TARGET", "tvos": "$IOS_TARGET", "maccatalyst": "$IOS_TARGET", "xros": "$XROS_TARGET", "macos": "$MAC_TARGET" },
  "xcode": "$(xcodebuild -version | head -1)",
  "sha256": "$SHA"
}
EOF
echo "=== DONE $(date '+%F %T') $OUT ($(stat -f %z "$OUT") bytes) sha256 $SHA"
