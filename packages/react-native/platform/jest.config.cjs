// Copyright (c) Meta Platforms, Inc. and affiliates.

// Jest config for the native platform layer of @astryxdesign/react-native. The preset, Babel, React and React Native
// come from the package's own development dependencies. Run with `npm run platform:test` from the package.
const path = require('path');

module.exports = {
  displayName: 'platform',
  rootDir: __dirname,
  preset: '@react-native/jest-preset',
  transform: {
    '^.+\\.(js|ts|tsx)$': ['babel-jest', {configFile: path.join(__dirname, '../babel.config.js')}],
  },
  // The library is a source package; its assets (icon PNGs) need the preset's asset transform.
  transformIgnorePatterns: ['node_modules/(?!(?:\\.pnpm/)?((jest-)?react-native|@react-native(-community)?|@astryx-exploration)[/+@])'],
  testMatch: ['<rootDir>/src/**/*.test.[jt]s?(x)'],
};
