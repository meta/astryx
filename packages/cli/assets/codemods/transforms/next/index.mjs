// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file next transform manifest
 *
 * Staged codemods for the next release. The Version Packages PR promotes
 * this file into the resolved version folder.
 */

// The release that removes TabList's `isFullBleed` runs the rewrite again.
// An upgrade from 0.7.23 or later skips that folder's codemods, and its sites
// stop working when the prop goes away.
import migrateTabListFullBleedToEdge, {
  meta as migrateTabListFullBleedToEdgeMeta,
} from '../v0.7.23/migrate-tablist-full-bleed-to-edge.mjs';

export default [
  {
    name: 'migrate-tablist-full-bleed-to-edge',
    transform: migrateTabListFullBleedToEdge,
    meta: migrateTabListFullBleedToEdgeMeta,
  },
];
