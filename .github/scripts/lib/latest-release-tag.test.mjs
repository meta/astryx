// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file latest-release-tag.test.mjs
 * @input tag lists in the GitHub API's shape
 * @output proofs that the latest release is the highest stable version, never
 *   the newest tag, a prerelease or a canary
 * @position focused suite for .github/scripts/lib/latest-release-tag.cjs
 */

import {createRequire} from 'node:module';
import {describe, expect, it} from 'vitest';

const require = createRequire(import.meta.url);
const {latestStableTag} = require('./latest-release-tag.cjs');

const tag = name => ({name, commit: {sha: `${name}-sha`}});

describe('latestStableTag', () => {
  it('chooses the highest version, not the tag created last', () => {
    // The API lists the newest tag first: v0.7.22 was created after v0.7.23.
    expect(latestStableTag([tag('v0.7.22'), tag('v0.7.23')]).name).toBe(
      'v0.7.23',
    );
    expect(latestStableTag([tag('v0.7.23'), tag('v0.7.22')]).name).toBe(
      'v0.7.23',
    );
  });

  it('compares versions as numbers', () => {
    expect(
      latestStableTag([tag('v0.7.9'), tag('v0.7.10'), tag('v0.6.99')]).name,
    ).toBe('v0.7.10');
    expect(latestStableTag([tag('v0.10.0'), tag('v0.9.30')]).name).toBe(
      'v0.10.0',
    );
  });

  it('skips prereleases, canaries and other names', () => {
    const tags = [
      tag('v0.8.0-canary.20261211'),
      tag('v0.8.0-rc.1'),
      tag('v0.7.24-beta'),
      tag('interaction-check/v0.8.0'),
      tag('0.9.0'),
      tag('v0.7.23'),
    ];
    expect(latestStableTag(tags).name).toBe('v0.7.23');
  });

  it('returns null when no stable release exists', () => {
    expect(latestStableTag([tag('v0.1.0-canary.1')])).toBeNull();
    expect(latestStableTag([])).toBeNull();
  });
});
