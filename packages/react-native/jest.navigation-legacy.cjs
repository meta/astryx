// Copyright (c) Meta Platforms, Inc. and affiliates.

// Jest `navigation-legacy` project for the library's deprecated `./navigation-legacy` subpaths (src/navigation-legacy:
// the aliases entry and its router-agnostic core, which reads safe-area-context). Its own project for its setup
// (test/navigation-legacy/setup.ts: safe-area-context's Jest mock). The preset, Babel, React, React Native and
// safe-area-context come from the package's own development dependencies.
const path = require('path');

module.exports = {
  displayName: 'navigation-legacy',
  rootDir: __dirname,
  preset: '@react-native/jest-preset',
  transform: {
    '^.+\\.(js|ts|tsx)$': ['babel-jest', {configFile: path.join(__dirname, 'babel.config.js')}],
    '^.+\\.(bmp|gif|jpg|jpeg|mp4|png|psd|svg|webp)$':
      require.resolve('@react-native/jest-preset/jest/assetFileTransformer.js'),
  },
  // React Navigation, screens and safe-area-context ship untranspiled ESM sources (React Navigation's Jest guidance).
  transformIgnorePatterns: [
    'node_modules/(?!(?:\\.pnpm/)?((jest-)?react-native|@react-native(-community)?|@react-navigation|react-native-screens|react-native-safe-area-context|@callstack|standard-navigation|nanoid|use-latest-callback|warn-once|sf-symbols-typescript|@formatjs)[/+@])',
  ],
  setupFilesAfterEnv: ['<rootDir>/test/navigation-legacy/setup.ts'],
  testMatch: ['<rootDir>/src/navigation-legacy/**/*.test.[jt]s?(x)'],
  fakeTimers: {enableGlobally: true},
};
