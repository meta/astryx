// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lint config for @astryxdesign/react-native (`npm run lint`, `npm run platform:lint`). Runtime sources import only
// react, react-native and relative paths; the native platform (platform/) is part of the package and reached by
// relative imports.
const libraryRestrictedImports = {
  paths: [{name: 'react-dom', message: 'The library is React Native only.'}],
  patterns: [
    {group: ['@astryxdesign/*'], message: 'Build-time only: no file under src/ imports @astryxdesign/*.'},
    {group: ['**/apps/*', '**/apps/**', '**/demo-kit', '**/demo-kit.*'], message: 'The library never imports an app.'},
    {group: ['**/upstream/*', '**/upstream/**'], message: 'Vendored upstream files are read by the contracts generator only.'},
    {
      group: ['*', '@*/*', '!react', '!react/**', '!react-native', '!react-native/**', '!.', '!..', '!./**', '!../**'],
      message: 'Only react, react-native and relative imports are allowed in library sources.',
    },
  ],
};

module.exports = {
  root: true,
  extends: '@react-native',
  settings: {react: {version: '19.3'}},
  overrides: [
    {
      files: ['src/**/*.{ts,tsx}'],
      excludedFiles: ['**/*.test.ts', '**/*.test.tsx', '**/__tests__/**'],
      rules: {'no-restricted-imports': ['error', libraryRestrictedImports]},
    },
    {
      // The deprecated ./navigation-legacy subpaths import their optional peer (safe-area-context)
      // (check-source-rules.mjs NAVIGATION_PACKAGES).
      files: ['src/navigation-legacy/**/*.{ts,tsx}'],
      excludedFiles: ['**/*.test.ts', '**/*.test.tsx', '**/__tests__/**'],
      rules: {'no-restricted-imports': 'off'},
    },
    {
      files: ['**/*.mjs'],
      parser: 'espree',
      parserOptions: {ecmaVersion: 2022, sourceType: 'module'},
      env: {node: true, es2022: true},
    },
    {
      // The package's Babel plugin and its config helpers: plain CommonJS a consumer's Babel loads under Node.
      files: ['babel/*.js'],
      parser: 'espree',
      parserOptions: {ecmaVersion: 2022, sourceType: 'script'},
      env: {node: true, es2022: true},
    },
    {
      // The project host prelude: a plain script evaluated in a project's runtime before any module system exists (no
      // Babel, no imports), so it is linted as the engine reads it: a script, ES2017, browser-free globals.
      files: ['platform/src/preview/prelude/*.js'],
      parser: 'espree',
      parserOptions: {ecmaVersion: 2017, sourceType: 'script'},
      env: {es2017: true, node: true},
    },
  ],
};
