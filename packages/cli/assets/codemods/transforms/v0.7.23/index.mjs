// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file next transform manifest
 *
 * Staged codemods for the next release. The Version Packages PR promotes
 * this file into the resolved version folder.
 */

import migrateTabListFullBleedToEdge, {
  meta as migrateTabListFullBleedToEdgeMeta,
} from './migrate-tablist-full-bleed-to-edge.mjs';

export default [
  {
    name: 'migrate-tablist-full-bleed-to-edge',
    transform: migrateTabListFullBleedToEdge,
    meta: migrateTabListFullBleedToEdgeMeta,
  },
];
