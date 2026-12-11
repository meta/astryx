// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Codemod: migrate TabList's removed isFullBleed to edge
 *
 * The release that removes `isFullBleed` runs the 0.7.23 rewrite again, so an
 * upgrade that starts at 0.7.23 or later still rewrites each site. TabList no
 * longer reads the prop, so a site the rewrite cannot prove gets a TODO that
 * says so. That TODO replaces the 0.7.23 one, which says the prop still works.
 */

import {
  DEPRECATION_TODOS,
  createTabListFullBleedTransformer,
} from '../v0.7.23/migrate-tablist-full-bleed-to-edge.mjs';

export const meta = {
  title: 'Migrate the removed TabList isFullBleed to edge',
  description:
    'Renames `isFullBleed` to `edge="bleed"` on TabList, removes ' +
    '`isFullBleed={false}`, and drops `isFullBleed` beside an `edge` ' +
    'string. TabList no longer reads `isFullBleed`, so where `edge` is ' +
    'computed or a later spread may override it, on a dynamic value, and ' +
    'where the TabList also spreads props, it keeps the prop with a TODO to ' +
    'set `edge` by hand.',
  mentions: ['isFullBleed'],
};

/** @type {import('../v0.7.23/migrate-tablist-full-bleed-to-edge.mjs').FullBleedTodos} */
export const REMOVAL_TODOS = {
  dynamic:
    ' TODO(astryx upgrade): TabList no longer accepts isFullBleed. Set ' +
    'edge="bleed" where this value is true, by hand; the value is computed. ' +
    'Then remove isFullBleed. ',
  bothSet:
    ' TODO(astryx upgrade): TabList no longer accepts isFullBleed. edge is ' +
    'also set here, but it may be undefined, and then the TabList is padded. ' +
    'Make edge default to "bleed" where isFullBleed is true, then remove ' +
    'isFullBleed. ',
  spread:
    ' TODO(astryx upgrade): TabList no longer accepts isFullBleed, but this ' +
    'TabList also spreads props that may set edge, so it was left unchanged. ' +
    'Set edge="bleed" by hand, after checking which edge the spread passes. ' +
    'Then remove isFullBleed. ',
  replaces: [
    DEPRECATION_TODOS.dynamic,
    DEPRECATION_TODOS.bothSet,
    DEPRECATION_TODOS.spread,
  ],
};

export default createTabListFullBleedTransformer(REMOVAL_TODOS);
