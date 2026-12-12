// Copyright (c) Meta Platforms, Inc. and affiliates.

// The `metro()` function of every Metro config file a verb writes into a project (`preview bundle --single-file`'s,
// the Watchman-off config of `preview` and `run`): Metro as the project's `react-native` CLI runs it. Looked up from
// React Native's own folder first: the project declares react-native, while the CLI plugin and Metro are its
// dependencies, which pnpm keeps out of the project's node_modules (npm and yarn hoist them there). check:app-imports
// (scripts/check-app-imports.mjs) holds both config files to that.
'use strict';

/** The source of `function metro()` for a config file in the project folder (`__dirname`), throwing `failure` when no Metro is found. */
function metroLookupSource(failure) {
  return `function metro() {
  const anchors = [];
  try {
    anchors.push(path.dirname(require.resolve('react-native/package.json', {paths: [__dirname]})));
  } catch {
    // No react-native from here: the project's own folder only.
  }
  anchors.push(__dirname);
  for (const anchor of anchors) {
    for (const from of ['@react-native/community-cli-plugin/package.json', null]) {
      try {
        const paths = from ? [path.dirname(require.resolve(from, {paths: [anchor]}))] : [anchor];
        return require(require.resolve('metro', {paths}));
      } catch {
        // Not there: the next place.
      }
    }
  }
  throw new Error(${JSON.stringify(failure)});
}`;
}

module.exports = {metroLookupSource};
