// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import transform, {
  UNSET_SWIPE_COMMENT,
} from '../migrate-item-swipe-actions-to-swipe.mjs';
import releasedTransform, {
  UNSET_SWIPE_COMMENT as RELEASED_UNSET_SWIPE_COMMENT,
} from '../../v0.7.17/migrate-item-swipe-actions-to-swipe.mjs';

/** @param {any} run @param {string} source */
async function applyWith(run, source) {
  const jscodeshift = (await import('jscodeshift')).default;
  const j = jscodeshift.withParser('tsx');
  const api = {jscodeshift: j, stats: () => {}, report: () => {}};
  return run({source, path: 'test.tsx'}, api) ?? source;
}

/** @param {string} source */
const applyTransform = source => applyWith(transform, source);

/** @param {string} output */
async function expectStable(output) {
  expect(await applyTransform(output)).toBe(output);
}

/** @param {string} text @param {string} comment */
const countOf = (text, comment) => text.split(comment.trim()).length - 1;

describe('migrate-item-swipe-actions-to-swipe in the release that removes the props', () => {
  it('keeps the old props where swipe may be unset, with a TODO that says Core no longer reads them', async () => {
    const source = `import {Item} from '@astryxdesign/core/Item';
import {createSwipe} from '@astryxdesign/core/Swipe';
const archive = () => {};
export const literal = <Item label="A" swipe={undefined} swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} />;
export const unknown = (swipe) => <Item label="B" swipe={swipe} swipeActions={old} />;
export const mixed = (c) => <Item label="C" swipe={c ? createSwipe({}) : undefined} swipeActions={old} />;`;
    const output = await applyTransform(source);
    expect(output).toContain('swipe={undefined} swipeActions=');
    expect(output).toContain('swipe={swipe} swipeActions={old}');
    expect(countOf(output, UNSET_SWIPE_COMMENT)).toBe(3);
    expect(output).toContain('Core no longer reads them');
    expect(output).toContain(
      'Move their actions into the value swipe falls back to',
    );
    expect(countOf(output, RELEASED_UNSET_SWIPE_COMMENT)).toBe(0);
    await expectStable(output);
  });

  it('replaces the 0.7.17 TODO on such a row, so the row carries only the one that is true', async () => {
    const source = `import {Item} from '@astryxdesign/core/Item';
export const unknown = (swipe) => <Item label="B" swipe={swipe} swipeActions={old} />;`;
    const fromRelease = await applyWith(releasedTransform, source);
    expect(countOf(fromRelease, RELEASED_UNSET_SWIPE_COMMENT)).toBe(1);
    const output = await applyTransform(fromRelease);
    expect(countOf(output, RELEASED_UNSET_SWIPE_COMMENT)).toBe(0);
    expect(countOf(output, UNSET_SWIPE_COMMENT)).toBe(1);
    expect(output).toContain('swipe={swipe} swipeActions={old}');
    await expectStable(output);
  });

  it('makes every other edit as the 0.7.17 rewrite does', async () => {
    const source = `import {Item, ListItem} from '@astryxdesign/core';
import {archive, remove} from './actions';
export const row = <Item label="A" swipeBehavior="commit" swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} />;
export const spread = (props) => <ListItem label="B" {...props} swipeActions={{trailing: [{label: 'Delete', onActivate: remove}]}} />;
export const set = (s) => <Item label="C" swipe={s} />;`;
    expect(await applyTransform(source)).toBe(
      await applyWith(releasedTransform, source),
    );
  });
});
