// Copyright (c) Meta Platforms, Inc. and affiliates.

// The repository's example app, when the checkout has one: the folder (relative to the repository root) named on the first
// line of the root's `.doc-app` file. The library's source checks also walk that app's sources; a checkout of the
// package alone has no such file, and the checks then cover the package only.

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

/** The example app's folder relative to `repoRoot`, or null when the checkout has none. */
export function docAppFolder(repoRoot = REPO_ROOT) {
  try {
    const folder = fs.readFileSync(path.join(repoRoot, '.doc-app'), 'utf8').split('\n')[0].trim();
    return folder && fs.existsSync(path.join(repoRoot, folder)) ? folder : null;
  } catch (error) {
    return null;
  }
}

/** `folder/sub` inside the example app, as a one-entry list, or an empty list when the checkout has no example app. */
export function docAppPaths(sub, repoRoot = REPO_ROOT) {
  const folder = docAppFolder(repoRoot);
  return folder ? [path.posix.join(folder, sub)] : [];
}
