// Copyright (c) Meta Platforms, Inc. and affiliates.

// The package's Jest projects behind one runner (`npm test`): `library` (jest.config.cjs), `navigation-legacy` (the
// deprecated ./navigation-legacy subpaths, jest.navigation-legacy.cjs) and `router-release` (the router's suites
// again without StrictMode, jest.router-release.cjs). Pick one with `npm test -- --selectProjects <name>`.
module.exports = {
  projects: [require('./jest.config.cjs'), require('./jest.navigation-legacy.cjs'), require('./jest.router-release.cjs')],
};
