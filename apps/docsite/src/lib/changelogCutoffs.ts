// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file changelogCutoffs.ts
 * @input A package name, and the version heading of a release section
 * @output The package's cutoff version, and whether a section links bare
 *   words that spell a component name or only names marked as code
 * @position The changelog route reads the cutoff on the server; the
 *   changelog's component-link plugin decides each section
 */

import {RELEASE_HEADING} from '../components/changelogLinkify';

/**
 * The newest release of each package whose notes link bare component names.
 * Release notes were written for that rule up to here, and they stay as they
 * were released. A package that is not listed links only marked names.
 */
export const CHANGELOG_BARE_NAME_CUTOFFS: Readonly<Record<string, string>> = {
  '@astryxdesign/core': '0.7.23',
  '@astryxdesign/cli': '0.7.23',
  '@astryxdesign/richtext': '0.7.23',
  '@astryxdesign/lab': '0.1.9',
  '@astryxdesign/charts': '0.1.9',
};

interface Version {
  readonly release: readonly [number, number, number];
  readonly prerelease: readonly string[];
}

function parseVersion(text: string): Version | null {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(text);
  if (match == null) {
    return null;
  }
  return {
    release: [Number(match[1]), Number(match[2]), Number(match[3])],
    prerelease: match[4] == null ? [] : match[4].split('.'),
  };
}

/** Semantic-version precedence: a prerelease comes before its release. */
export function compareVersions(a: string, b: string): number {
  const left = parseVersion(a);
  const right = parseVersion(b);
  if (left == null || right == null) {
    throw new Error(`Not a release version: ${left == null ? a : b}`);
  }
  for (let index = 0; index < 3; index++) {
    const delta = left.release[index] - right.release[index];
    if (delta !== 0) {
      return delta;
    }
  }
  if (left.prerelease.length === 0 || right.prerelease.length === 0) {
    return right.prerelease.length - left.prerelease.length;
  }
  const length = Math.max(left.prerelease.length, right.prerelease.length);
  for (let index = 0; index < length; index++) {
    const x = left.prerelease[index];
    const y = right.prerelease[index];
    if (x === undefined || y === undefined) {
      return x === undefined ? -1 : 1;
    }
    const xNumeric = /^\d+$/.test(x);
    const yNumeric = /^\d+$/.test(y);
    if (xNumeric && yNumeric) {
      const delta = Number(x) - Number(y);
      if (delta !== 0) {
        return delta;
      }
    } else if (xNumeric !== yNumeric) {
      return xNumeric ? -1 : 1;
    } else if (x !== y) {
      return x < y ? -1 : 1;
    }
  }
  return 0;
}

/**
 * The version a release heading's text names, such as `0.7.23` or
 * `0.7.24-rc.1`, or null when the text is not a release heading. A heading
 * with build metadata (`0.7.24+build.1`) is not one.
 */
export function releaseHeadingVersion(text: string): string | null {
  const version = text.trim();
  return RELEASE_HEADING.test(`# ${version}`) ? version : null;
}

/**
 * Whether a release section links bare words that spell a component name. A
 * section links them only when its version is at or below its package's
 * cutoff. Content before the first release heading (no version) and every
 * section of a package with no cutoff link only marked names.
 */
export function linksBareComponentNames(
  cutoff: string | null,
  version: string | null,
): boolean {
  return (
    cutoff != null && version != null && compareVersions(version, cutoff) <= 0
  );
}
