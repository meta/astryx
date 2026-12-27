// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Release versions, their order, and each package's cutoff.
 *
 * The cutoff of each package must be one of that package's own release
 * headings, read from its CHANGELOG.md; versions follow semantic-version
 * precedence.
 *
 * Run: pnpm -F @astryxdesign/docsite test
 */

import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {describe, expect, it} from 'vitest';
import {
  CHANGELOG_BARE_NAME_CUTOFFS,
  compareVersions,
  linksBareComponentNames,
  releaseHeadingVersion,
} from '../lib/changelogCutoffs';

describe('compareVersions', () => {
  it('orders versions by semantic-version precedence', () => {
    const ordered = [
      '0.1.9',
      '0.1.10',
      '0.7.9',
      '0.7.23-alpha',
      '0.7.23-alpha.1',
      '0.7.23-alpha.beta',
      '0.7.23-beta.2',
      '0.7.23-beta.11',
      '0.7.23-rc.1',
      '0.7.23',
      '0.7.24-rc.1',
      '0.7.24',
      '1.0.0',
    ];
    for (let index = 1; index < ordered.length; index++) {
      expect(compareVersions(ordered[index - 1], ordered[index])).toBeLessThan(
        0,
      );
      expect(
        compareVersions(ordered[index], ordered[index - 1]),
      ).toBeGreaterThan(0);
    }
    expect(compareVersions('0.7.23', '0.7.23')).toBe(0);
  });
});

describe('releaseHeadingVersion', () => {
  it('reads a release version, with or without a prerelease', () => {
    expect(releaseHeadingVersion('0.7.24')).toBe('0.7.24');
    expect(releaseHeadingVersion('0.7.24-rc.1')).toBe('0.7.24-rc.1');
  });

  it('reads no version from any other heading', () => {
    for (const text of [
      '0.7.24+build.1',
      '@astryxdesign/core',
      'v0.7.24',
      '0.7',
    ]) {
      expect(releaseHeadingVersion(text)).toBeNull();
    }
  });
});

describe('linksBareComponentNames', () => {
  it('links bare names at and below the cutoff only', () => {
    expect(linksBareComponentNames('0.7.23', '0.7.23')).toBe(true);
    expect(linksBareComponentNames('0.7.23', '0.7.22')).toBe(true);
    expect(linksBareComponentNames('0.7.23', '0.7.23-rc.1')).toBe(true);
    expect(linksBareComponentNames('0.7.23', '0.7.24-rc.1')).toBe(false);
    expect(linksBareComponentNames('0.7.23', '0.7.24')).toBe(false);
  });

  it('links only marked names without a version or a cutoff', () => {
    expect(linksBareComponentNames('0.7.23', null)).toBe(false);
    expect(linksBareComponentNames(null, '0.1.0')).toBe(false);
  });
});

describe('CHANGELOG_BARE_NAME_CUTOFFS', () => {
  const DIRECTORIES: Record<string, string> = {
    '@astryxdesign/core': 'core',
    '@astryxdesign/cli': 'cli',
    '@astryxdesign/richtext': 'richtext',
    '@astryxdesign/lab': 'lab',
    '@astryxdesign/charts': 'charts',
  };

  it('names five packages, each by one of its own release headings', () => {
    expect(Object.keys(CHANGELOG_BARE_NAME_CUTOFFS).sort()).toEqual(
      Object.keys(DIRECTORIES).sort(),
    );
    for (const [pkg, cutoff] of Object.entries(CHANGELOG_BARE_NAME_CUTOFFS)) {
      const changelog = readFileSync(
        fileURLToPath(
          new URL(
            `../../../../packages/${DIRECTORIES[pkg]}/CHANGELOG.md`,
            import.meta.url,
          ),
        ),
        'utf8',
      );
      expect(changelog.split('\n')).toContain(`# ${cutoff}`);
    }
  });
});
