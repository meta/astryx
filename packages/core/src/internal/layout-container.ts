// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file layout-container.ts
 * @input Core's layout container context and layer depth hook
 * @output `@astryxdesign/core/internal/layout-container`:
 *   `LayoutContainerContext` and `useLayerDepth`, for Astryx's own packages
 * @position An internal entry reserved for Astryx's own packages:
 *   undocumented, outside the public API and its compatibility promise,
 *   versioned in lockstep with Core, and allowed only in Core and Lab by the
 *   `@astryx/no-core-internal-import` lint rule. Lab's Comments family reads
 *   through it whether a thread sits on a card, a dialog, a bottom sheet or a
 *   layer, where the thread is a Section, or on the page, where it is a Card.
 *   Named re-exports only.
 *
 * SYNC: When modified, update layout-container.test.ts and
 * scripts/sync-exports.js.
 */
export {LayoutContainerContext} from '../Layout/LayoutContainerContext';
export {useLayerDepth} from '../Layer/LayerDepthContext';
