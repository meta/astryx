#!/bin/bash
# Copyright (c) Meta Platforms, Inc. and affiliates.

# Static Hermes for iOS Release builds: the app's "Bundle React Native code and images" phase runs this in place of React
# Native's react-native-xcode.sh (the generated shell names it; platform README, "Static Hermes"). It runs
# react-native-xcode.sh unchanged, with one addition when the build compiles a unit: Metro also writes the bundle's
# source map (the split needs it). Before it, unit.mjs prepare clears the last build's outputs and decides; after it,
# unit.mjs build splits the bundle, compiles the framework part to native code and installs both parts. Debug builds,
# opted-out builds and every failure end with exactly what react-native-xcode.sh made. Every script here runs through its
# interpreter (bash, node), so none needs an executable bit.
set -e
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
NODE="${NODE_BINARY:-node}"
REACT_NATIVE_XCODE="$REACT_NATIVE_PATH/scripts/react-native-xcode.sh"

DECISION="$("$NODE" "$HERE/unit.mjs" prepare)"
echo "Static Hermes: $DECISION"
case "$DECISION" in
  on\ *)
    # The decision guarantees the path has no whitespace (EXTRA_PACKAGER_ARGS is split on spaces).
    export EXTRA_PACKAGER_ARGS="${EXTRA_PACKAGER_ARGS:-} --sourcemap-output ${DECISION#on }"
    ;;
esac

/bin/bash "$REACT_NATIVE_XCODE" "$@"

case "$DECISION" in
  on\ *) "$NODE" "$HERE/unit.mjs" build ;;
esac
