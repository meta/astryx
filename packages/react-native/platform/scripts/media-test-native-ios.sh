#!/bin/sh
# Copyright (c) Meta Platforms, Inc. and affiliates.

# Lab code: not a support claim. Compiles and runs the media capability's native-logic tests on a Mac
# (ios/media/tests/*.mm) against Foundation and AVFoundation: AstryxAudioRegistry (ios/media/AstryxAudioRegistry.mm) and
# AstryxMediaControls
# (ios/media/AstryxMediaControls.mm, the volume/mute/loop rules of AstryxAudio version 3) and AstryxAudioLevels (ios/media/AstryxAudioLevels.mm, version 4's peak levels) have no UIKit, MediaPlayer or
# React Native dependency, so their rules run as plain programs — no simulator, no Xcode project. Needs Xcode's
# command-line tools (xcrun); exits 0 when every scenario passes. `npm run test:native-ios` runs it.
set -eu
cd "$(dirname "$0")/.."
if [ "$(uname -s)" != "Darwin" ] || ! command -v xcrun >/dev/null 2>&1; then
  # A Linux Android build worker has no Apple SDK: the iOS build on a Mac is where these run.
  echo "test-native-ios: skipped (needs macOS with the Xcode command-line tools)"
  exit 0
fi
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
xcrun clang++ -fobjc-arc -ObjC++ -std=c++17 -Wall -Werror \
  -framework Foundation -framework AVFoundation \
  ios/media/AstryxAudioRegistry.mm ios/media/tests/AstryxAudioRegistryTests.mm -o "$out/AstryxAudioRegistryTests"
"$out/AstryxAudioRegistryTests"
xcrun clang++ -fobjc-arc -ObjC++ -std=c++17 -Wall -Werror \
  -framework Foundation -framework AVFoundation \
  ios/media/AstryxMediaControls.mm ios/media/tests/AstryxMediaControlsTests.mm -o "$out/AstryxMediaControlsTests"
"$out/AstryxMediaControlsTests"
# AstryxAudio version 4's peak levels: generated tone files → expected peaks, the mono mix, chunks, cancel, bad sources and
# a 60-minute file read with a flat footprint (AstryxAudioLevels.mm); version 5: the same reads from in-memory bytes,
# with "no temp file" (no file opened for writing while it reads, nothing new in this process's temp/cache folders).
xcrun clang++ -fobjc-arc -ObjC++ -std=c++17 -Wall -Werror \
  -framework Foundation -framework AVFoundation -framework CoreMedia -framework AudioToolbox \
  ios/media/AstryxAudioLevels.mm ios/media/tests/AstryxAudioLevelsTests.mm -o "$out/AstryxAudioLevelsTests"
"$out/AstryxAudioLevelsTests"
# AstryxAudio feature `tracks`: a generated two-language file's audio rows, selection by id, refusals; an HLS master
# playlist's audio and subtitle renditions served by range_server.py (AstryxMediaTracks.mm). The server also serves
# the cache test below.
xcrun clang++ -fobjc-arc -ObjC++ -std=c++17 -Wall -Werror \
  -framework Foundation -framework AVFoundation -framework CoreMedia -framework AudioToolbox \
  ios/media/AstryxMediaTracks.mm ios/media/tests/AstryxMediaTracksTests.mm -o "$out/AstryxMediaTracksTests"
mkdir "$out/served"
python3 ios/media/tests/range_server.py "$out/served" > "$out/url" &
server=$!
trap 'kill "$server" 2>/dev/null; rm -rf "$out"' EXIT
for _ in 1 2 3 4 5 6 7 8 9 10; do [ -s "$out/url" ] && break; sleep 0.2; done
"$out/AstryxMediaTracksTests" "$(cat "$out/url")" "$out/served"
# AstryxAudio feature `cache`: the media cache against a local server that answers byte ranges (range_server.py): one
# fetch fills a complete file, the next open plays from disk, preload, size, clear and the limit (AstryxMediaCache.mm).
xcrun clang++ -fobjc-arc -ObjC++ -std=c++17 -Wall -Werror \
  -framework Foundation -framework AVFoundation -framework CoreMedia -framework AudioToolbox -framework UniformTypeIdentifiers \
  ios/media/AstryxMediaCache.mm ios/media/tests/AstryxMediaCacheTests.mm -o "$out/AstryxMediaCacheTests"
"$out/AstryxMediaCacheTests" "$(cat "$out/url")" "$out/served"

