// Copyright (c) Meta Platforms, Inc. and affiliates.

const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @astryxdesign/react-native is source-only (TypeScript under node_modules, resolved through its `exports` map), which
 * React Native's default Metro configuration already compiles and resolves: nothing to add.
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
