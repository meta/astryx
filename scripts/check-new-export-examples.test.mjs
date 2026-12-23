// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Tests for the docsite example check on new Core pages.
 * @input Example index entries and base docs files written inline
 * @output Vitest assertions on which new pages are reported
 * @position scripts — guards check-new-export-examples.mjs
 */

import {describe, expect, it} from 'vitest';
import {missingExamples} from './check-new-export-examples.mjs';

const index = pages => ({packages: {'@astryxdesign/core': pages}});
const page = (doc, isHook, live, setup) => ({doc, isHook, live, setup});

describe('missingExamples', () => {
  it('reports pages from new docs files with no example, and passes docs files the base had', () => {
    const pages = index({
      TransferList: page('src/TransferList.doc.mjs', false, 0, 0),
      useThing: page('src/useThing.doc.mjs', true, 0, 1),
      Button: page('src/Button.doc.mjs', false, 0, 0),
    });
    expect(missingExamples(pages, new Set(['src/Button.doc.mjs']))).toEqual([
      {name: 'TransferList', kind: 'component'},
      {name: 'useThing', kind: 'hook'},
    ]);
  });

  it('passes a new component with a live or a setup example, and a hook with a live one', () => {
    const pages = index({
      Chip: page('src/Chip.doc.mjs', false, 1, 0),
      Shell: page('src/Shell.doc.mjs', false, 0, 1),
      useChip: page('src/useChip.doc.mjs', true, 2, 0),
    });
    expect(missingExamples(pages, new Set())).toEqual([]);
  });

  it('reads only Core pages', () => {
    const pages = {
      packages: {
        '@astryxdesign/lab': {Gadget: page('lab/Gadget.doc.mjs', false, 0, 0)},
      },
    };
    expect(missingExamples(pages, new Set())).toEqual([]);
  });
});
