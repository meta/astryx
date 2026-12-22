// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * @file text-direction.ts
 * @input Core's direction helper for caller text
 * @output `@astryxdesign/core/internal/text-direction`: cutTextDirection,
 *   re-exported by name for Charts
 * @position An internal entry reserved for Astryx's own packages:
 *   undocumented, outside the public API and its compatibility promise,
 *   versioned in lockstep with Core, and allowed only in Core, Lab and
 *   Charts by the `@astryx/no-core-internal-import` lint rule. Core
 *   components import the same module by relative path. Named re-exports
 *   only.
 *
 * SYNC: When modified, update scripts/sync-exports.js.
 */
export {cutTextDirection} from '../utils/textDirection';
