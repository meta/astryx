// Copyright (c) Meta Platforms, Inc. and affiliates.

// CommonJS twin of docApp.mjs: the repository's example app (the folder the root `.doc-app` file names), when the checkout
// has one; null in a checkout of the package alone.
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');

/** The example app's absolute folder, or null when the checkout has none. */
function docAppRoot(repoRoot = REPO_ROOT) {
  try {
    const folder = fs.readFileSync(path.join(repoRoot, '.doc-app'), 'utf8').split('\n')[0].trim();
    return folder && fs.existsSync(path.join(repoRoot, folder)) ? path.join(repoRoot, folder) : null;
  } catch (error) {
    return null;
  }
}

module.exports = {REPO_ROOT, docAppRoot};
