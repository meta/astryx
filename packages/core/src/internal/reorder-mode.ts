// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file reorder-mode.ts
 * @input List's reorder parts: its mode hint, strings, pointer input, edge
 *   autoscroll, scroll watch, drop bounds, preview copy, drag mark with the
 *   handle's grabbing cursor, and the text it names items by
 * @output `@astryxdesign/core/internal/reorder-mode`: those parts, for a Lab
 *   collection that runs its own reorder mode, such as one along the inline
 *   axis, so it hints, announces, drags, scrolls, bounds and previews as a
 *   List does
 * @position An internal entry for Core and Lab, outside the public API,
 *   versioned in lockstep with Core. It loads the parts, not the reorder
 *   engine. A collection mounts its mode with `mountReorderStarter` from
 *   internal/reorder.ts.
 *
 * SYNC: When modified, update scripts/sync-exports.js.
 */

export {ReorderModeHint} from '../List/ReorderModeHint';
export type {
  ReorderHintMove,
  ReorderModeHintProps,
} from '../List/ReorderModeHint';
export {reorderAutoscroll} from '../List/reorderAutoscroll';
export type {ReorderAutoscrollOptions} from '../List/reorderAutoscroll';
export {reorderMessagesFrom} from '../List/reorderMessages';
export {attachReorderHold, attachReorderMouse} from '../List/reorderPointer';
export type {
  ReorderMouse,
  ReorderPointerEvent,
  ReorderPointerOptions,
} from '../List/reorderPointer';
export type {ReorderMessages} from '../List/reorderMessages';
export {autoscrollStep, movableRange} from '../List/reorderModel';
export {watchReorderScroll} from '../List/reorderScrollWatch';
export type {ReorderScrollWatch} from '../List/reorderScrollWatch';
export type {ReorderRow} from '../List/reorderModel';
export {
  bareCopyOf,
  paintedBackground,
  previewCopyOf,
} from '../motion/inertClone';
export {
  clearReordering,
  markReordering,
  reorderingHandleStyles,
} from '../privateAttributes/reordering.stylex';
export {
  focusForLastInputTemporarily,
  ownsFocus,
  prepareFocusRepairOnRemoval,
} from '../utils/focusReturn';
export {getNodeText} from '../utils/getNodeText';
export type {EdgeAutoscroll} from '../utils/edgeAutoscroll';
