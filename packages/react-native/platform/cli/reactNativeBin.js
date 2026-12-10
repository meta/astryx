// Copyright (c) Meta Platforms, Inc. and affiliates.

// The project's `react-native` CLI, resolved the way Node does — shared by the `preview` and `run` verbs.
'use strict';

const fs = require('fs');
const path = require('path');

/**
 * `{command, args}` to run the project's react-native CLI, or null: the project's own `node_modules/.bin/react-native`
 * shim when it has one; otherwise `react-native` resolved from the project root as Node resolves it
 * (`require.resolve('react-native/package.json', {paths: [root]})` — an npm-workspaces member whose dependencies are
 * hoisted to the parent, or any other layout Node accepts) and that package's `bin.react-native` script, run with this
 * Node (`io.execPath`, else the current process's), so nothing relies on the script's mode bits or shebang. Node's
 * resolution and nothing else (no PATH lookup, no npx): what runs is the project's own react-native.
 */
function reactNativeBin(root, io = null) {
  const bin = path.join(root, 'node_modules', '.bin', 'react-native');
  if (fs.existsSync(bin)) return {command: bin, args: []};
  let packageJson;
  try {
    packageJson = require.resolve('react-native/package.json', {paths: [root]});
  } catch {
    return null;
  }
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(packageJson, 'utf8'));
  } catch {
    return null;
  }
  const entry = typeof manifest.bin === 'string' ? manifest.bin : manifest.bin && manifest.bin['react-native'];
  if (!entry) return null;
  const script = path.join(path.dirname(packageJson), entry);
  return fs.existsSync(script) ? {command: (io && io.execPath) || process.execPath, args: [script]} : null;
}

/** The refusal's hint, the same in both verbs. */
const NOT_INSTALLED = 'node_modules/.bin/react-native, or resolvable from the project as Node resolves it — a workspace parent counts';

module.exports = {reactNativeBin, NOT_INSTALLED};
