#!/bin/sh
# Copyright (c) Meta Platforms, Inc. and affiliates.

# The module's generated directory holds only what generateAstryxCapabilities writes (platform/android/build.gradle):
# a stale file from an earlier build — the capability registrations under the package's name before the rename, which
# name packages that no longer exist — makes the task run even when nothing else changed, and the run removes it, so
# javac never compiles it beside the current one; the current outputs are there, and a further run with nothing changed
# is UP-TO-DATE. Runs the task through the doc app's Android shell as
# android-jvm-tests.sh does (the shell is generated when the app has none; ASTRYX_GRADLE_ARGS adds Gradle arguments,
# `--offline` on a seeded worker). Exit 0 only when every check holds.
set -u
cd "$(dirname "$0")/../.." || exit 2
# The repository's doc app (the folder the root `.doc-app` file names) is the app checked.
app=../../$(head -n1 ../../.doc-app 2>/dev/null)
[ -f ../../.doc-app ] || { echo "android-generated-prune-check: no doc app in this checkout (.doc-app)"; exit 2; }
if [ ! -x "$app/android/gradlew" ]; then
  node platform/shell/cli.js --platform android --app "$app" || { echo "android-generated-prune-check: FAIL (generating the Android shell failed)"; exit 1; }
fi
pkg=$(node -p 'require("./package.json").name')
mod=${pkg#@}; mod=$(printf '%s' "$mod" | tr / _)
generated=$app/node_modules/$pkg/platform/android/build/generated/astryx
stale=$generated/java/org/astryx/exploration/platform/AstryxCapabilityRegistrations.java
gradle() {
  # shellcheck disable=SC2086  # ASTRYX_GRADLE_ARGS is a list of Gradle arguments
  (cd "$app/android" && ./gradlew --no-daemon --console=plain -Pkotlin.compiler.execution.strategy=in-process ${ASTRYX_GRADLE_ARGS:-} ":$mod:generateAstryxCapabilities" "$@")
}
fail=0
# Warm: the task has run and is up to date, as in a reused build directory.
gradle > /tmp/android-generated-prune-0.log 2>&1 || { echo "android-generated-prune-check: FAIL (Gradle, warm-up; /tmp/android-generated-prune-0.log)"; exit 1; }
mkdir -p "$(dirname "$stale")" || exit 2
printf '// a stale file from before the package rename\npackage org.astryx.exploration.platform;\npublic final class AstryxCapabilityRegistrations {\n  static Object camera() { return new org.astryx.exploration.platform.camera.AstryxPlatformCameraPackage(); }\n}\n' > "$stale"
# A symbolic link inside the directory to a folder outside it: the link goes, the folder's file stays.
outside=$(mktemp -d /tmp/android-generated-prune-outside.XXXXXX) || exit 2
printf 'not the build' > "$outside/keep.txt"
ln -s "$outside" "$generated/linked-outside" || exit 2
# No --rerun-tasks: the stale file alone must make the task run.
gradle > /tmp/android-generated-prune-1.log 2>&1 || { echo "android-generated-prune-check: FAIL (Gradle, first run; /tmp/android-generated-prune-1.log)"; exit 1; }
if grep -q "generateAstryxCapabilities UP-TO-DATE" /tmp/android-generated-prune-1.log; then echo "FAILED the task stayed UP-TO-DATE with a stale file in its directory"; fail=1; fi
if [ -e "$stale" ]; then echo "FAILED the stale registrations are still there: $stale"; fail=1; fi
if [ -e "$generated/java/org/astryx/exploration" ]; then echo "FAILED the stale package's empty directories are still there"; fail=1; fi
for out in AndroidManifest.xml java/org/astryx/platform/AstryxCapabilityRegistrations.java; do
  [ -s "$generated/$out" ] || { echo "FAILED the current output $out is missing"; fail=1; }
done
others=$(find "$generated" -type f ! -path "*/AndroidManifest.xml" ! -path "*/java/org/astryx/platform/AstryxCapabilityRegistrations.java" | wc -l | tr -d ' ')
[ "$others" = 0 ] || { echo "FAILED $others other file(s) under $generated"; fail=1; }
[ -L "$generated/linked-outside" ] && { echo "FAILED the symbolic link is still there"; fail=1; }
[ -f "$outside/keep.txt" ] || { echo "FAILED the prune followed a symbolic link and deleted outside the build"; fail=1; }
rm -rf "$outside"
gradle > /tmp/android-generated-prune-2.log 2>&1 || { echo "android-generated-prune-check: FAIL (Gradle, second run; /tmp/android-generated-prune-2.log)"; exit 1; }
grep -q "generateAstryxCapabilities UP-TO-DATE" /tmp/android-generated-prune-2.log || { echo "FAILED the second run was not UP-TO-DATE"; fail=1; }
[ "$fail" = 0 ] && echo "android-generated-prune-check: PASS (a stale file makes the task run and is removed, outputs present, the next run UP-TO-DATE)"
exit "$fail"
