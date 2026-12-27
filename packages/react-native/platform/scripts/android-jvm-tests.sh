#!/bin/sh
# Copyright (c) Meta Platforms, Inc. and affiliates.

# The platform's Android JVM unit tests (platform/android/src/**/test: host binding rules, the public API surface, the
# focus reveal, the web, identity, network and media logic), run from this source tree as Gradle's
# :astryxdesign_react-native:testDebugUnitTest.
#
# The tests need an app's Android build to host the module. The host is the repository's example app (the folder the
# root `.doc-app` file names) when there is one, or ASTRYX_JVM_APP, else a shell generated into a temporary folder
# (platform/cli create, linked to this package). That app installs the package as packed, and the pack leaves out the
# test sources and test vectors. So the run builds a copy of the installed package with this source tree laid over it
# (platform/android exactly the tree's),
# points the app's link at the copy for the run, and puts the link back afterwards (also on failure or a signal). The
# Kotlin under test is this tree's, and the app's own install is left as it was.
#
# Every capability links for the run, so each one's tests build. Gradle runs with no lasting daemon and in-process Kotlin (nothing outlives the run) and no build cache (a cached Test
# task never replays a stale pass: the public-API test reads files Gradle doesn't see as inputs). The JUnit XML is
# summed into one line:
#
#   Tests: 286 passed, 0 failed, 0 skipped (53 suites)
#
# Exit 0 only when tests ran and none failed; 1 on a failing or erroring test, or on a Gradle failure; 2 when Gradle left
# no results (never a pass). Needs JDK 17 and an Android SDK (ANDROID_HOME, or the app's android/local.properties); with
# neither, it says so and exits 0 unless ASTRYX_JVM_REQUIRED=1 (CI sets it). ASTRYX_GRADLE_ARGS adds Gradle arguments
# (`--offline` on a seeded worker); ASTRYX_JVM_REPORT names a folder the JUnit XML and HTML report are copied to.
# `npm run platform:test:android` runs it.
set -u
cd "$(dirname "$0")/../.." || exit 2
src=$(pwd -P)
pkg=$(node -p 'require("./package.json").name')

# An Android SDK: ANDROID_HOME or ANDROID_SDK_ROOT, or an existing app's android/local.properties. Checked before any
# shell is generated (generating one installs a whole app).
no_sdk() {
  if [ "${ASTRYX_JVM_REQUIRED:-0}" = 1 ]; then echo "android-jvm-tests: FAIL (no Android SDK: ANDROID_HOME or android/local.properties)"; exit 1; fi
  echo "android-jvm-tests: skipped (no Android SDK: ANDROID_HOME or android/local.properties)"; exit 0
}
has_sdk() {
  [ -n "${ANDROID_HOME:-}${ANDROID_SDK_ROOT:-}" ] || grep -q '^sdk.dir=' "$1/android/local.properties" 2>/dev/null
}

# The app the module builds in.
if [ -n "${ASTRYX_JVM_APP:-}" ]; then
  app=$ASTRYX_JVM_APP
elif [ -f ../../.doc-app ]; then
  app=../../$(head -n1 ../../.doc-app)
else
  [ -n "${ANDROID_HOME:-}${ANDROID_SDK_ROOT:-}" ] || no_sdk
  parent=${RUNNER_TEMP:-${TMPDIR:-/tmp}}/astryx-jvm-shell
  app=$parent/AstryxJvmShell
  if [ ! -f "$app/android/gradlew" ]; then
    rm -rf "$parent"
    node platform/cli/index.js create AstryxJvmShell --dir "$parent" --package "file:$src" --package-manager pnpm >&2 ||
      { echo "android-jvm-tests: FAIL (generating the shell failed)"; exit 1; }
  fi
fi
has_sdk "$app" || no_sdk
if [ ! -f "$app/android/gradlew" ]; then
  node platform/shell/cli.js --platform android --app "$app" || { echo "android-jvm-tests: FAIL (generating the Android shell failed)"; exit 1; }
fi

# The installed package, a copy of it with this source tree laid over it, and the app's link pointed at the copy.
link=$app/node_modules/$pkg
installed=$(cd "$link" 2>/dev/null && pwd -P) || { echo "android-jvm-tests: FAIL ($link is not installed)"; exit 1; }
target=$(readlink "$link" 2>/dev/null || true)
if [ "$installed" = "$src" ]; then
  under=$src
else
  under=$installed-jvm-source
  rm -rf "$under"
  cp -R "$installed" "$under" || { echo "android-jvm-tests: FAIL (copying $installed)"; exit 1; }
  rsync -a --exclude node_modules --exclude consumer-host --exclude build --exclude .gradle --exclude .cxx "$src/" "$under/" ||
    { echo "android-jvm-tests: FAIL (laying the source tree over the copy)"; exit 1; }
  # The Android module is the tree's exactly: a file the install has and the tree does not goes.
  rsync -a --delete --exclude build --exclude .gradle --exclude .cxx "$src/platform/android/" "$under/platform/android/" ||
    { echo "android-jvm-tests: FAIL (syncing platform/android)"; exit 1; }
  # The link as it was (its own text: a relative link stays relative); a folder installed in place is not a link.
  [ -n "$target" ] || { echo "android-jvm-tests: FAIL ($link is not a link; nothing to point at the copy)"; rm -rf "$under"; exit 1; }
  restore() { ln -sfn "$target" "$link"; rm -rf "$under"; }
  trap restore EXIT
  trap 'exit 130' INT TERM
  ln -sfn "$under" "$link"
fi

# The module's Gradle project name is React Native autolinking's: the package name without its @, / as _.
mod=${pkg#@}; mod=$(printf '%s' "$mod" | tr / _)
# Every capability links (platform/declarations: all but the reserved and the core-linked ones), so each one's sources
# and tests build whatever the host app opted in to.
caps=$(node -e '
const fs = require("fs"), dir = "platform/declarations";
const names = fs.readdirSync(dir).filter(f => f.endsWith(".json") && !["schema.json", "index.json", "core.json"].includes(f));
console.log(names.filter(f => !["reserved", "core"].includes(JSON.parse(fs.readFileSync(`${dir}/${f}`, "utf8")).status)).map(f => f.slice(0, -5)).sort().join(","));
') || { echo "android-jvm-tests: FAIL (reading platform/declarations)"; exit 1; }
results=$under/platform/android/build/test-results/testDebugUnitTest
rm -rf "$results"
rc=0
# shellcheck disable=SC2086  # ASTRYX_GRADLE_ARGS is a list of Gradle arguments
(cd "$app/android" && sh ./gradlew --no-daemon --no-build-cache --console=plain -Pkotlin.compiler.execution.strategy=in-process "-PastryxCapabilities=$caps" ${ASTRYX_GRADLE_ARGS:-} ":$mod:testDebugUnitTest") || rc=$?
if [ -n "${ASTRYX_JVM_REPORT:-}" ]; then
  mkdir -p "$ASTRYX_JVM_REPORT"
  cp -R "$results" "$ASTRYX_JVM_REPORT/xml" 2>/dev/null
  cp -R "$under/platform/android/build/reports/tests/testDebugUnitTest" "$ASTRYX_JVM_REPORT/html" 2>/dev/null
fi
python3 - "$results" <<'PY' || exit $?
import os, sys, xml.etree.ElementTree as ET
root = sys.argv[1]
tests = failed = skipped = suites = 0; failing = []
for dirpath, _dirs, files in os.walk(root):
    for fn in sorted(files):
        if not (fn.startswith("TEST-") and fn.endswith(".xml")):
            continue
        try:
            tree = ET.parse(os.path.join(dirpath, fn))
        except ET.ParseError as e:
            failing.append("%s: unreadable JUnit XML (%s)" % (fn, e)); failed += 1; continue
        for suite in tree.iter("testsuite"):
            suites += 1
            tests += int(suite.get("tests", 0) or 0); skipped += int(suite.get("skipped", 0) or 0)
            failed += int(suite.get("failures", 0) or 0) + int(suite.get("errors", 0) or 0)
            for case in suite.iter("testcase"):
                node = case.find("failure")
                if node is None: node = case.find("error")
                if node is not None:
                    msg = (node.get("message") or (node.text or "").strip()).splitlines()
                    failing.append("%s.%s: %s" % (case.get("classname", "?"), case.get("name", "?"), msg[0] if msg else "failed"))
for line in failing:
    print("FAILED " + line)
if suites == 0 or tests == 0:
    print("android-jvm-tests: FAIL (Gradle left no JUnit XML under %s)" % root); sys.exit(2)
print("Tests: %d passed, %d failed, %d skipped (%d suites)" % (tests - failed - skipped, failed, skipped, suites))
sys.exit(1 if failed else 0)
PY
exit $rc
