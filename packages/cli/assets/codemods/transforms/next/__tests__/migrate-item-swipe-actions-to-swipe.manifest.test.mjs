// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';

import manifest from '../index.mjs';
import migrateItemSwipeActionsToSwipe, {
  meta,
} from '../../v0.7.17/migrate-item-swipe-actions-to-swipe.mjs';

describe('next manifest: migrate-item-swipe-actions-to-swipe', () => {
  it('runs the Item and ListItem swipe rewrite again in the release that removes swipeActions and swipeBehavior', () => {
    const entry = manifest.find(
      ({name}) => name === 'migrate-item-swipe-actions-to-swipe',
    );
    expect(entry?.transform).toBe(migrateItemSwipeActionsToSwipe);
    expect(entry?.meta).toBe(meta);
  });
});
