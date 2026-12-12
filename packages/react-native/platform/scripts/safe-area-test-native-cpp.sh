#!/bin/sh
# Copyright (c) Meta Platforms, Inc. and affiliates.

# Lab code: not a support claim. Compiles and runs the plain-C++ tests under common/cpp as programs: the safe-area edge
# rule's
# (common/cpp/AstryxSafeArea/tests: AstryxSafeAreaEdges.h has no React Native or Yoga dependency), the shared spring
# integrator's against its golden trajectories (common/cpp/AstryxMotion/tests: AstryxSpring.h) and the native swipe
# row's gesture decisions and the zoom pager's release glide (common/cpp/AstryxControls/tests: AstryxSwipeRowRules.h, AstryxZoomGlide.h). Any C++20 compiler (clang++ on a Mac,
# c++/g++ on Linux); exits 0 when every case passes. `npm run platform:test:native-cpp` in packages/react-native runs it.
set -eu
cd "$(dirname "$0")/.."
CXX="${CXX:-}"
if [ -z "$CXX" ]; then
  for candidate in clang++ c++ g++; do
    if command -v "$candidate" >/dev/null 2>&1; then CXX="$candidate"; break; fi
  done
fi
if [ -z "$CXX" ]; then
  echo "test-native-cpp: skipped (no C++ compiler)"
  exit 0
fi
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
"$CXX" -std=c++20 -Wall -Wextra -Werror common/cpp/AstryxSafeArea/tests/AstryxSafeAreaEdgesTests.cpp -o "$out/AstryxSafeAreaEdgesTests"
"$out/AstryxSafeAreaEdgesTests"
"$CXX" -std=c++20 -Wall -Wextra -Werror common/cpp/AstryxMotion/tests/AstryxSpringTests.cpp -o "$out/AstryxSpringTests"
"$out/AstryxSpringTests"
"$CXX" -std=c++20 -Wall -Wextra -Werror common/cpp/AstryxControls/tests/AstryxSwipeRowRulesTests.cpp -o "$out/AstryxSwipeRowRulesTests"
"$out/AstryxSwipeRowRulesTests"

"$CXX" -std=c++20 -Wall -Wextra -Werror common/cpp/AstryxControls/tests/AstryxZoomGlideTests.cpp -o "$out/AstryxZoomGlideTests"
"$out/AstryxZoomGlideTests"
