// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file alignItemWithAnchor.ts
 * @input An inner element of an anchored layer, such as a list's selected row
 * @output Exports `alignItemWithAnchor`: a `postAdjust` for useLayer that puts
 *   the chosen element's block centre on the anchor's block centre
 * @position Shared opt-in layer module. Selector's selected-item overlay uses
 *   it. The layer reads the boxes once at open and on its resize signal, and
 *   clamps the result to the viewport room in CSS; this module only turns the
 *   boxes into an offset.
 */

import type {LayerPostAdjust, LayerPostAdjustSignal} from './useLayer';

export interface AlignItemWithAnchorOptions {
  /**
   * Pixels added to the offset. A row whose text sits lower than the
   * trigger's at the same centre uses it to line the text up.
   */
  readonly opticalOffset?: number;
}

/**
 * A `postAdjust` that lines up the element `getItem` returns with the anchor:
 * its block centre sits on the anchor's block centre where the viewport room
 * allows it. Return null from `getItem` to align nothing.
 */
export function alignItemWithAnchor(
  getItem: () => HTMLElement | null,
  {opticalOffset = 0}: AlignItemWithAnchorOptions = {},
): LayerPostAdjust {
  return {
    getTarget: getItem,
    adjust: ({targetBlockStart, targetBlockSize}: LayerPostAdjustSignal) =>
      targetBlockStart + targetBlockSize / 2 + opticalOffset,
  };
}
