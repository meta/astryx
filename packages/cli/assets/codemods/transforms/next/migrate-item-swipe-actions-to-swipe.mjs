// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Codemod: migrate Item and ListItem swipe actions to createSwipe, again
 *   in the release that removes `swipeActions` and `swipeBehavior`
 *
 * This is the 0.7.17 rewrite with one different TODO. On a row whose `swipe`
 * the upgrade cannot prove is always set, the old props stay. Core no longer
 * reads them, so the TODO asks the caller to move their actions into the value
 * `swipe` falls back to. It replaces the 0.7.17 TODO on that row, which says
 * Core still uses the props. Every other edit and TODO is the 0.7.17 one.
 */

import {
  meta as releasedMeta,
  transformSwipeActions,
  UNSET_SWIPE_COMMENT as RELEASED_UNSET_SWIPE_COMMENT,
} from '../v0.7.17/migrate-item-swipe-actions-to-swipe.mjs';

export const meta = {
  title: releasedMeta.title,
  description:
    `${releasedMeta.description} ` +
    'Where a row sets swipe but the upgrade cannot prove it is always set, ' +
    'the TODO says Core no longer reads the old props.',
};

export const UNSET_SWIPE_COMMENT =
  ' TODO(astryx upgrade): swipeActions and swipeBehavior were removed in ' +
  '0.8.0 (CLN-0025), and Core no longer reads them. This row sets swipe, ' +
  'but the upgrade cannot prove it is always set, so they were left ' +
  'unchanged. Move their actions into the value swipe falls back to, then ' +
  'remove them. ';

/**
 * @param {import('../../../../authoring/codemod/type').AstryxCodemodFile} file
 * @param {import('../../../../authoring/codemod/type').CodemodTransformApi} api
 * @returns {string | null | undefined}
 */
export default function transformer(file, api) {
  return transformSwipeActions(file, api, {
    unsetSwipeComment: UNSET_SWIPE_COMMENT,
    staleComments: [RELEASED_UNSET_SWIPE_COMMENT],
  });
}
