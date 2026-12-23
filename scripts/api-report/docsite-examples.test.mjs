// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Tests for the docsite example check on the API delta.
 * @input  API delta rows and example index entries written inline
 * @output Vitest assertions on which new Core exports are reported
 * @position scripts/api-report — guards docsite-examples.mjs
 */

import {describe, expect, it} from 'vitest';
import {missingExamples} from './docsite-examples.mjs';

const added = (item, extra = {}) => ({
  change: 'added',
  entry: '.',
  section: 'Components',
  item,
  member: null,
  ...extra,
});
const delta = (rows, pkg = '@astryxdesign/core') => ({
  packages: [{pkg, rows}],
});
const index = pages => ({packages: {'@astryxdesign/core': pages}});

describe('missingExamples', () => {
  it('reports TransferList and TransferListSelector, added with a page and no example', () => {
    const changes = delta([
      added('component TransferList'),
      added('component TransferListSelector'),
      added('component TransferList', {member: 'items'}),
    ]);
    const pages = index({
      TransferList: {isHook: false, live: 0, setup: 0},
      TransferListSelector: {isHook: false, live: 0, setup: 0},
    });
    expect(missingExamples(changes, pages)).toEqual([
      {name: 'TransferList', kind: 'component', reason: 'page, no example'},
      {
        name: 'TransferListSelector',
        kind: 'component',
        reason: 'page, no example',
      },
    ]);
  });

  it('passes a component with a live or a setup example, and a hook with a live one', () => {
    const changes = delta([
      added('component Chip'),
      added('component Shell'),
      added('hook useChip', {section: 'Hooks'}),
    ]);
    const pages = index({
      Chip: {isHook: false, live: 1, setup: 0},
      Shell: {isHook: false, live: 0, setup: 1},
      useChip: {isHook: true, live: 2, setup: 0},
    });
    expect(missingExamples(changes, pages)).toEqual([]);
  });

  it('refuses a setup example alone for a hook, and reports a missing page', () => {
    const changes = delta([
      added('hook useThing', {section: 'Hooks'}),
      added('component Gadget'),
    ]);
    const pages = index({useThing: {isHook: true, live: 0, setup: 1}});
    expect(missingExamples(changes, pages)).toEqual([
      {name: 'useThing', kind: 'hook', reason: 'page, no example'},
      {name: 'Gadget', kind: 'component', reason: 'no docsite page'},
    ]);
  });

  it('ignores changed and removed rows, other kinds, internal entries and other packages', () => {
    const changes = {
      packages: [
        {
          pkg: '@astryxdesign/core',
          rows: [
            {...added('component Old'), change: 'changed'},
            {...added('component Gone'), change: 'removed'},
            added('function formatThing', {section: 'Functions'}),
            added('component Hidden', {entry: './internal/hidden'}),
          ],
        },
        {pkg: '@astryxdesign/charts', rows: [added('component LineChart')]},
      ],
    };
    expect(missingExamples(changes, index({}))).toEqual([]);
  });
});
