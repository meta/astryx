// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * @file characters.ts
 * @input Core's character splitter
 * @output `@astryxdesign/core/internal/characters`: splitCharacters, its
 *   CharacterFallback type and hasGraphemeSegmenter, re-exported by name for
 *   Charts
 * @position An internal entry reserved for Astryx's own packages:
 *   undocumented, outside the public API and its compatibility promise,
 *   versioned in lockstep with Core, and allowed only in Core, Lab and
 *   Charts by the `@astryx/no-core-internal-import` lint rule. Core
 *   components import the same module by relative path. Named re-exports
 *   only.
 *
 * SYNC: When modified, update scripts/sync-exports.js.
 */
export {
  hasGraphemeSegmenter,
  splitCharacters,
  type CharacterFallback,
} from '../utils/characters';
