// Copyright (c) Meta Platforms, Inc. and affiliates.

// The command line's semver slice (platform/cli/semver.js) against the ranges this package.json and the apps write.
// Run: node --test platform/cli/semver.test.cjs.
'use strict';

const assert = require('node:assert/strict');
const {test} = require('node:test');

const semver = require('./semver');

test('parse and compare: releases, prereleases below their release, numeric identifiers before alphanumeric', () => {
  assert.deepEqual(semver.parse('v1.2.3'), {major: 1, minor: 2, patch: 3, prerelease: []});
  assert.deepEqual(semver.parse('0.1.0-beta.3+build.7').prerelease, ['beta', '3']);
  assert.equal(semver.parse('1.2'), null);
  assert.equal(semver.parse('nope'), null);
  assert.ok(semver.compare('1.2.3', '1.2.4') < 0);
  assert.ok(semver.compare('1.10.0', '1.9.9') > 0);
  assert.ok(semver.compare('1.0.0-beta.1', '1.0.0') < 0);
  assert.ok(semver.compare('1.0.0-alpha.2', '1.0.0-alpha.10') < 0);
  assert.ok(semver.compare('1.0.0-alpha.beta', '1.0.0-alpha.1') > 0);
  assert.equal(semver.compare('1.0.0', 'v1.0.0'), 0);
  assert.throws(() => semver.compare('x', '1.0.0'), /not a version/);
});

test('satisfies: the ranges in this package (engines, peers) and the usual operators', () => {
  const cases = [
    ['24.20.0', '>=22.11.0', true], ['22.10.9', '>=22.11.0', false], ['22.11.0', '>=22.11.0', true],
    ['19.3.0', '>=19.0.0', true], ['18.3.1', '>=19.0.0', false],
    ['0.88.0', '>=0.88.0 <0.89.0', true], ['0.88.7', '>=0.88.0 <0.89.0', true], ['0.89.0', '>=0.88.0 <0.89.0', false],
    ['8.0.0-alpha.57', '8.0.0-alpha.57', true], ['8.0.0-alpha.58', '8.0.0-alpha.57', false],
    ['5.11.3', '~5.11.1', true], ['5.12.0', '~5.11.1', false], ['5.11.0', '~5.11.1', false],
    ['4.30.5', '5.0.0-beta.1 || ~4.30.1', true], ['5.0.0-beta.1', '5.0.0-beta.1 || ~4.30.1', true], ['5.0.0-beta.2', '5.0.0-beta.1 || ~4.30.1', false], ['4.31.0', '5.0.0-beta.1 || ~4.30.1', false],
    ['1.5.0', '^1.2.3', true], ['2.0.0', '^1.2.3', false], ['0.1.5', '^0.1.0', true], ['0.2.0', '^0.1.0', false], ['0.0.3', '^0.0.3', true], ['0.0.4', '^0.0.3', false],
    ['1.9.9', '1.x', true], ['2.0.0', '1.x', false], ['1.2.9', '1.2', true], ['1.3.0', '1.2', false], ['1.2.3', '1', true],
    ['3.0.0', '*', true], ['2.0.0-beta.1', '>=1.0.0', false], ['2.0.0-beta.1', '>=2.0.0-beta.0', true], ['2.0.0', '<2.0.0', false], ['1.9.9', '<=2.0.0', true], ['2.0.1', '>2.0.0', true],
    ['17.0.12', '>=17.0.0', true], ['11.0.2', '>=17.0.0', false],
    ['1.0.0', 'banana', false], ['nope', '>=1.0.0', false],
  ];
  for (const [version, range, expected] of cases) assert.equal(semver.satisfies(version, range), expected, `${version} satisfies ${range}`);
});

test('validRange: the shapes understood and not', () => {
  for (const range of ['>=22.11.0', '>=0.88.0 <0.89.0', '5.0.0-beta.1 || ~4.30.1', '^1.2.3', '1.x', '*', '~5.11.1']) assert.ok(semver.validRange(range), range);
  for (const range of ['banana', '>=1.2.3.4', 'latest']) assert.equal(semver.validRange(range), false, range);
});
