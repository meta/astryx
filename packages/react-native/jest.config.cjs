// Copyright (c) Meta Platforms, Inc. and affiliates.

// Jest `library` project for @astryxdesign/react-native. The preset, Babel, React and React Native come from the
// package's own development dependencies (package.json devDependencies); `npm test` runs this project with the two
// below (jest.projects.cjs).
const path = require('path');

module.exports = {
  displayName: 'library',
  rootDir: __dirname,
  preset: '@react-native/jest-preset',
  // Same keys as the preset so these entries replace its rootDir-relative 'babel-jest'.
  transform: {
    '^.+\\.(js|ts|tsx)$': ['babel-jest', {configFile: path.join(__dirname, 'babel.config.js')}],
    // Images and media assets (the media examples' bundled sample) become `{testUri}` modules.
    '^.+\\.(bmp|gif|jpg|jpeg|m4a|mp3|mp4|png|psd|svg|wav|webp)$':
      require.resolve('@react-native/jest-preset/jest/assetFileTransformer.js'),
  },
  // The preset's pattern, plus @formatjs (the optional plural-rules peer ships ESM: src/i18n/internal/pluralSelection.ts).
  transformIgnorePatterns: ['node_modules/(?!(?:\\.pnpm/)?((jest-)?react-native|@react-native(-community)?|@formatjs)[/+@])'],
  setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
  testMatch: ['<rootDir>/src/**/*.test.[jt]s?(x)', '<rootDir>/scripts/**/*.test.[jt]s?(x)'],
  // src/navigation-legacy runs in its own `navigation-legacy` project (jest.navigation-legacy.cjs: React Navigation's ESM, its own setup).
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/src/navigation-legacy/'],
  fakeTimers: {enableGlobally: true},
};
