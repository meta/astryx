// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file next transform manifest
 *
 * Staged codemods for the next release. The Version Packages PR promotes
 * this file into the resolved version folder.
 */

// The release that removes `swipeActions` and `swipeBehavior` from Item and
// ListItem runs their rewrite again. An upgrade from 0.7.17 or later skips
// that folder's codemods, and its sites stop working when the props go away.
import migrateItemSwipeActionsToSwipe, {
  meta as migrateItemSwipeActionsToSwipeMeta,
} from '../v0.7.17/migrate-item-swipe-actions-to-swipe.mjs';

export default [
  {
    name: 'migrate-item-swipe-actions-to-swipe',
    transform: migrateItemSwipeActionsToSwipe,
    meta: migrateItemSwipeActionsToSwipeMeta,
  },
];
