#!/usr/bin/env bash
# Copyright (c) Meta Platforms, Inc. and affiliates.

# Runs the Preview compile cache tests (ios/preview/tests/AstryxPreviewCompileCacheTests.mm against
# ios/preview/AstryxPreviewCompileCache.mm, with the test seams) on this Mac: Foundation, Security and XCTest only, so no
# simulator, pods or app build (a few seconds). The same tests also run in the pod's XCTest target
# (scripts/ios-unit-tests.sh), where the keychain tests run too (they are iOS-only: a macOS test process would use the
# login keychain).
#
#   scripts/ios-compile-cache-tests.sh [hermesvm]
#
# With a hermesvm (e.g. destroot/Library/Frameworks/macosx/hermesvm.framework/hermesvm from a tarball built by
# scripts/hermes/build-hermes-engine.sh), the real-compiler test loads it and compiles with its compileJS; React Native's
# stock engine has no compileJS, so that test skips (the cache is off there).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
preview="$here/../ios/preview"
out="$(mktemp -d "${TMPDIR:-/tmp}/astryx-compile-cache.XXXXXX")"
trap 'rm -rf "$out"' EXIT
name=AstryxPreviewCompileCacheTests
bundle="$out/$name.xctest"
mkdir -p "$bundle/Contents/MacOS"
cat > "$bundle/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleExecutable</key><string>$name</string>
  <key>CFBundleIdentifier</key><string>org.astryx.platform.$name</string>
  <key>CFBundlePackageType</key><string>BNDL</string>
  <key>CFBundleName</key><string>$name</string>
</dict></plist>
PLIST
frameworks="$(xcrun --sdk macosx --show-sdk-platform-path)/Developer/Library/Frameworks"
xcrun --sdk macosx clang++ -x objective-c++ -std=c++20 -fobjc-arc -Wall -Werror -bundle -DASTRYX_TEST_SEAMS=1 \
  -F "$frameworks" -framework XCTest -framework Foundation -framework Security -Xlinker -rpath -Xlinker "$frameworks" \
  -I "$preview" "$preview/AstryxPreviewCompileCache.mm" "$preview/tests/$name.mm" \
  -o "$bundle/Contents/MacOS/$name"
ASTRYX_TEST_HERMESVM="${1:-}" xcrun xctest "$bundle"
