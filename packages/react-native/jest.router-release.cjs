// Copyright (c) Meta Platforms, Inc. and affiliates.

// Jest `router-release` project: the router's suites (src/navigation, the deprecated entries aside) run a second time
// with React.StrictMode as a plain fragment, as a release build runs. StrictMode's second render and second effect pass
// can hide a write that only happens once (a nested navigator's first write was lost this way, and every test passed
// under StrictMode). Same configuration as the `library` project otherwise. Run through the app:
// `npm test -- --selectProjects router-release`.
const library = require('./jest.config.cjs');

module.exports = {
  ...library,
  displayName: 'router-release',
  setupFilesAfterEnv: ['<rootDir>/test/releaseMode.ts', ...library.setupFilesAfterEnv],
  testMatch: ['<rootDir>/src/navigation/**/*.test.[jt]s?(x)'],
};
