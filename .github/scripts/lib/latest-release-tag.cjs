// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file latest-release-tag.cjs
 * @input The repository's tags as the GitHub API lists them
 *   (`{name, commit: {sha}}`), in any order
 * @output The latest stable release tag: the highest `vX.Y.Z` by version, or
 *   null when there is none
 * @position Read by ci.yml build-storybook to find the release whose API
 *   surface breaking-changeset judges against. A tag's creation order decides
 *   nothing, so a backport tag or a re-tag of an older release never wins, and
 *   a prerelease or canary tag (any suffix) is not a release. A stable tag that
 *   was pushed but never published still counts: its surface is at least the
 *   released one, so it can only add a refusal, and the required check makes
 *   no network call to a package registry.
 */

'use strict';

const STABLE = /^v(\d+)\.(\d+)\.(\d+)$/;

/**
 * @param {Array<{name: string, commit?: {sha: string}}>} tags
 * @returns {{name: string, commit?: {sha: string}} | null}
 */
function latestStableTag(tags) {
  let latest = null;
  let best = null;
  for (const tag of tags ?? []) {
    const match = STABLE.exec(tag?.name ?? '');
    if (!match) continue;
    const version = match.slice(1).map(Number);
    const higher =
      best == null ||
      version[0] - best[0] ||
      version[1] - best[1] ||
      version[2] - best[2];
    if (best == null || higher > 0) {
      latest = tag;
      best = version;
    }
  }
  return latest;
}

module.exports = {latestStableTag};
