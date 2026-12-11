// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';

import manifest from '../index.mjs';
import migrateTabListFullBleedToEdge from '../../v0.7.23/migrate-tablist-full-bleed-to-edge.mjs';

describe('next manifest: migrate-tablist-full-bleed-to-edge', () => {
  it('runs the TabList isFullBleed rewrite again in the release that removes the prop', () => {
    const entry = manifest.find(
      ({name}) => name === 'migrate-tablist-full-bleed-to-edge',
    );
    expect(entry?.transform).toBe(migrateTabListFullBleedToEdge);
    expect(entry?.meta.mentions).toEqual(['isFullBleed']);
  });
});
