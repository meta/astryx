#!/bin/sh
# Copyright (c) Meta Platforms, Inc. and affiliates.

# The platform's Android JVM unit tests (platform/android/src/**/test: host binding rules, the public API surface, the
# web, identity, network and media logic), run through the example app's Android shell as Gradle's
# :astryxdesign_react-native:testDebugUnitTest — the same task the Linux runner's `android-tests` gate step runs. The
# shell is generated when the app has none yet (platform/shell/cli.js --platform android), Gradle runs with no lasting
# daemon and in-process Kotlin (nothing outlives the run), and the JUnit XML under
# platform/android/build/test-results/testDebugUnitTest is summed into one line:
#
#   Tests: 286 passed, 0 failed, 0 skipped (53 suites)
#
# Exit 0 only when tests ran and none failed; 1 on a failing or erroring test, or on a Gradle failure; 2 when Gradle left
# no results (never a pass). Needs JDK 17 and an Android SDK (ANDROID_HOME, or the example app's android/local.properties);
# ASTRYX_GRADLE_ARGS adds Gradle arguments (`--offline` on a seeded worker). `npm run platform:test:android` runs it.
set -u
cd "$(dirname "$0")/../.." || exit 2
# The repository's example app (the folder the root `.doc-app` file names) hosts the tests.
app=../../$(head -n1 ../../.doc-app 2>/dev/null)
[ -f ../../.doc-app ] || { echo "android-jvm-tests: no example app in this checkout (.doc-app)"; exit 2; }
if [ ! -f "$app/android/gradlew" ]; then
  node platform/shell/cli.js --platform android --app "$app" || { echo "android-jvm-tests: FAIL (generating the Android shell failed)"; exit 1; }
fi
# The module's Gradle project name is React Native autolinking's: the package name without its @, / as _. The results
# are read through the app's install of the package (a file: link today; a copied install builds there), with
# --no-build-cache so a cached Test task can never replay a stale pass (the public-API test reads files Gradle doesn't
# see as inputs).
pkg=$(node -p 'require("./package.json").name')
mod=${pkg#@}; mod=$(printf '%s' "$mod" | tr / _)
results=$app/node_modules/$pkg/platform/android/build/test-results/testDebugUnitTest
rm -rf "$results"
rc=0
# shellcheck disable=SC2086  # ASTRYX_GRADLE_ARGS is a list of Gradle arguments
(cd "$app/android" && sh ./gradlew --no-daemon --no-build-cache --console=plain -Pkotlin.compiler.execution.strategy=in-process ${ASTRYX_GRADLE_ARGS:-} ":$mod:testDebugUnitTest") || rc=$?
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
