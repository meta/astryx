// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * @file outside-press.ts
 * @input Layer's outside-press watch
 * @output `@astryxdesign/core/internal/outside-press`: watchOutsidePress and
 *   its OutsidePressOptions type, re-exported by name for Charts, whose
 *   tooltip selection that stays after a touch lifts ends on a press outside
 *   the plot
 * @position An internal entry reserved for Astryx's own packages:
 *   undocumented, outside the public API and its compatibility promise,
 *   versioned in lockstep with Core, and allowed only in Core, Lab and
 *   Charts by the `@astryx/no-core-internal-import` lint rule. Core components import the
 *   same module by relative path. Named re-exports only.
 *
 * SYNC: When modified, update scripts/sync-exports.js.
 */
export {
  watchOutsidePress,
  type OutsidePressOptions,
} from '../Layer/outsidePress';
