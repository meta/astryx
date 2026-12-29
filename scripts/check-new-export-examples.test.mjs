// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Tests for the docsite example check on new Core pages.
 * @input Example index entries and base docs files written inline
 * @output Vitest assertions on which new pages are reported
 * @position scripts — guards check-new-export-examples.mjs
 */

import {describe, expect, it} from 'vitest';
import {
  addedWithoutIndex,
  missingExamples,
  withoutIndex,
} from './check-new-export-examples.mjs';

const index = pages => ({packages: {'@astryxdesign/core': pages}});
const page = (doc, isHook, live, setup) => ({doc, isHook, live, setup});
const core = ({files = [], entries = [], hooks = [], names = []} = {}) => ({
  names: new Set(names),
  files: new Set(files),
  entries: new Set(entries),
  hooks: new Set(hooks),
});

describe('missingExamples', () => {
  it('reports pages from new docs files with no example, and passes docs files the base had', () => {
    const pages = index({
      TransferList: page('src/TransferList.doc.mjs', false, 0, 0),
      useThing: page('src/useThing.doc.mjs', true, 0, 1),
      Button: page('src/Button.doc.mjs', false, 0, 0),
    });
    expect(
      missingExamples(pages, core({files: ['src/Button.doc.mjs']}), core()),
    ).toEqual([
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
    expect(missingExamples(pages, core(), core())).toEqual([]);
  });

  it('reads only Core pages', () => {
    const pages = {
      packages: {
        '@astryxdesign/lab': {Gadget: page('lab/Gadget.doc.mjs', false, 0, 0)},
      },
    };
    expect(missingExamples(pages, core(), core())).toEqual([]);
  });
});

describe('withoutIndex', () => {
  it('passes with a notice when the head generator predates the index', () => {
    expect(withoutIndex('const docs = generate();').code).toBe(0);
  });

  it('fails when the head generator writes the index or cannot be read', () => {
    expect(
      withoutIndex("if (args.includes('--example-index-only'))").code,
    ).toBe(1);
    expect(withoutIndex(null).code).toBe(1);
  });
});

describe('addedWithoutIndex', () => {
  it('names a new docs page and skips a renamed one', () => {
    const base = core({
      files: ['src/Table/TableBody.doc.mjs'],
      names: ['TableBody'],
    });
    const head = {
      ...core({
        files: ['src/Fancy/Fancy.doc.mjs', 'src/Table/TableRows.doc.mjs'],
      }),
      renamed: new Set(['src/Table/TableRows.doc.mjs']),
    };
    expect(addedWithoutIndex(base, head)).toEqual(['Fancy']);
  });
});

describe('missingExamples, a moved docs file', () => {
  it('passes a page whose docs file moved when the base declares its name', () => {
    const pages = index({
      TableBody: page('src/Table/body/TableBody.doc.mjs', false, 0, 0),
    });
    const base = core({
      files: ['src/Table/TableBody.doc.mjs'],
      names: ['TableBody'],
    });
    expect(missingExamples(pages, base, core())).toEqual([]);
  });
});

describe('missingExamples, a renamed page', () => {
  it('passes a page whose docs file git reports as renamed, though its name is new', () => {
    const pages = index({
      TableRows: page('src/Table/TableRows.doc.mjs', false, 0, 0),
    });
    const base = core({
      files: ['src/Table/TableBody.doc.mjs'],
      names: ['TableBody'],
    });
    const head = {...core(), renamed: new Set(['src/Table/TableRows.doc.mjs'])};
    expect(missingExamples(pages, base, head)).toEqual([]);
  });
});

describe('missingExamples, an export with no docs page', () => {
  it('reports a new component entry with its own Name/Name.tsx and no page, and skips other new entries', () => {
    const head = core({
      entries: ['./Gadget', './Shell', './SizeContext', './Gadget/utils'],
      files: [
        'packages/core/src/Gadget/Gadget.tsx',
        'packages/core/src/Shell/Shell.tsx',
        'packages/core/src/SizeContext/index.ts',
      ],
    });
    const pages = index({
      ShellHeader: page(
        'packages/core/src/Shell/ShellHeader.doc.mjs',
        false,
        1,
        0,
      ),
    });
    expect(
      missingExamples(pages, core({files: [...head.files]}), head),
    ).toEqual([{name: 'Gadget', kind: 'component', noPage: true}]);
  });

  it('reports a hook newly exported from hooks/index.ts with no page', () => {
    const pages = index({useChip: page('src/useChip.doc.mjs', true, 1, 0)});
    const base = core({files: ['src/useChip.doc.mjs'], hooks: ['useChip']});
    const head = core({hooks: ['useChip', 'useGadget']});
    expect(missingExamples(pages, base, head)).toEqual([
      {name: 'useGadget', kind: 'hook', noPage: true},
    ]);
  });
});
