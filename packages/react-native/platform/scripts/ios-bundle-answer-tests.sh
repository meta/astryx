#!/usr/bin/env bash
# Copyright (c) Meta Platforms, Inc. and affiliates.

# Runs the Preview bundle loader's answer rule tests (ios/preview/tests/AstryxPreviewBundleAnswerTests.mm against
# ios/preview/AstryxPreviewBundleAnswer.mm) on this Mac: Foundation and XCTest only, so no simulator, pods or app build
# (a few seconds). The same tests also run in the pod's XCTest target (scripts/ios-unit-tests.sh).
#
#   scripts/ios-bundle-answer-tests.sh
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
preview="$here/../ios/preview"
out="$(mktemp -d "${TMPDIR:-/tmp}/astryx-bundle-answer.XXXXXX")"
trap 'rm -rf "$out"' EXIT
name=AstryxPreviewBundleAnswerTests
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
xcrun --sdk macosx clang++ -x objective-c++ -std=c++20 -fobjc-arc -Wall -Werror -bundle \
  -F "$frameworks" -framework XCTest -framework Foundation -Xlinker -rpath -Xlinker "$frameworks" \
  -I "$preview" "$preview/AstryxPreviewBundleAnswer.mm" "$preview/tests/$name.mm" \
  -o "$bundle/Contents/MacOS/$name"
xcrun xctest "$bundle"
