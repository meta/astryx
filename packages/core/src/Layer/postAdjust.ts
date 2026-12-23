// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file postAdjust.ts
 * @input A caller's target element inside an anchored layer and its `adjust`
 * @output Exports `postAdjustLayer`: the `postAdjust` that useLayer starts for
 *   an open anchored layer. It reads the layer's and the target's boxes after
 *   the show's commit and on a block-size change, and writes the CSS clamp
 *   that places the layer from the caller's distance.
 * @position Layer runtime code that only callers who adopt a post-adjustment
 *   load, so no other page pays for it. `alignItemWithAnchor` uses it.
 */

import {observeResize} from '../utils/sharedResizeObserver';
import {
  readLayerEntranceSide,
  writeLayerEntranceSide,
} from './layerEntranceSide';
import {layerViewportInset} from './layerViewportInset.stylex';
import type {LayerPostAdjust} from './useLayer';

/** What the runtime reads for a `postAdjust`, in layout px without transforms. */
export interface LayerPostAdjustSignal {
  /** The layer's block size. */
  readonly layerBlockSize: number;
  /** The target's block-start edge, from the layer's block-start edge, after scrolling. */
  readonly targetBlockStart: number;
  /** The target's block size. */
  readonly targetBlockSize: number;
}

/** A `postAdjust` with the caller's target and computation. */
export interface LayerPostAdjustment extends LayerPostAdjust {
  /**
   * The inner element the adjustment follows, or null for none: the layer
   * then keeps its own placement.
   */
  readonly getTarget: () => HTMLElement | null;
  /**
   * The distance from the layer's block-start edge to the point that sits on
   * the anchor's block centre, or null to keep the layer's own placement.
   * It reads nothing and writes nothing.
   */
  readonly adjust: (signal: LayerPostAdjustSignal) => number | null;
}

const ALIGN_OFFSET_PROPERTY = '--_layer-align-offset';
const ALIGN_SIZE_PROPERTY = '--_layer-align-size';
const ALIGN_VISIBLE_TOP_PROPERTY = '--_layer-align-visible-top';

/**
 * The post-adjusted block placement: the distance's point on the anchor's
 * block centre, clamped between the block-start gutter and the room above
 * the block-end gutter or the software keyboard. The browser resolves it
 * again whenever it places the layer, so a scroll moves it with no read. It
 * takes no position fallback: it slides inside the room.
 */
const POST_ADJUST_PLACEMENT: ReadonlyArray<readonly [string, string]> = [
  [
    'inset-block-start',
    `clamp(calc(var(${ALIGN_VISIBLE_TOP_PROPERTY}, 0px) + ${layerViewportInset.gutterBlock}), calc(anchor(center) - var(${ALIGN_OFFSET_PROPERTY})), calc(100% - var(${ALIGN_SIZE_PROPERTY}) - max(${layerViewportInset.gutterBlock}, var(--_layer-keyboard-inset-block-end, 0px) - var(${ALIGN_VISIBLE_TOP_PROPERTY}, 0px))))`,
  ],
  ['inset-block-end', 'auto'],
  ['margin-block-start', '0px'],
  ['margin-block-end', '0px'],
  ['position-try-fallbacks', 'none'],
];

/** Removes the distance, the size and the placement, so the layer places itself. */
function clearPostAdjust(layer: HTMLElement): void {
  layer.style.removeProperty(ALIGN_OFFSET_PROPERTY);
  layer.style.removeProperty(ALIGN_VISIBLE_TOP_PROPERTY);
  layer.style.removeProperty(ALIGN_SIZE_PROPERTY);
  for (const [property] of POST_ADJUST_PLACEMENT) {
    layer.style.removeProperty(property);
  }
}

/** An element's top from its layout offsets, so no transform changes it. */
/**
 * Writes how far a page pan has moved the visual viewport down the layout
 * viewport. With a software keyboard up, the visible room starts there, and
 * the keyboard's inset counts from the layout viewport's end. A pinch-zoomed
 * page writes 0, as the keyboard inset does.
 */
function writeVisibleTop(layer: HTMLElement): void {
  const viewport = layer.ownerDocument.defaultView?.visualViewport;
  const top =
    viewport != null && (viewport.scale ?? 1) === 1 ? viewport.offsetTop : 0;
  layer.style.setProperty(ALIGN_VISIBLE_TOP_PROPERTY, `${top}px`);
}

function layoutTop(element: HTMLElement): number {
  let top = 0;
  for (
    let current: HTMLElement | null = element;
    current != null;
    current = current.offsetParent as HTMLElement | null
  ) {
    top += current.offsetTop;
  }
  return top;
}

/**
 * The target's block-start edge in the layer, from layout offsets, so the
 * entrance transform does not change it. Every scroll between them counts.
 * Null when the target is not inside the layer.
 */
function blockStartInLayer(
  target: HTMLElement,
  layer: HTMLElement,
): number | null {
  if (!layer.contains(target)) {
    return null;
  }
  let top = layoutTop(target) - layoutTop(layer);
  for (
    let ancestor = target.parentElement;
    ancestor != null && ancestor !== layer;
    ancestor = ancestor.parentElement
  ) {
    top -= ancestor.scrollTop;
  }
  return top - layer.scrollTop;
}

function isAdjustment(
  value: LayerPostAdjust | undefined,
): value is LayerPostAdjustment {
  return value != null && 'getTarget' in value && 'adjust' in value;
}

/**
 * A `postAdjust` for useLayer. Once the open layer's commit has run its layout
 * effects, and again each time the layer's block size changes, it reads the
 * layer's block size and the target's box inside the layer and asks `adjust`
 * for a distance. It writes the distance and the layer's size as private
 * custom properties with the clamp that reads them; with no target or no
 * distance it removes them, so the layer keeps its own placement. Each read
 * uses the caller's current `postAdjust`, so a rebuilt one (a new selected
 * row) applies at the next read.
 */
export function postAdjustLayer(
  getTarget: () => HTMLElement | null,
  adjust: (signal: LayerPostAdjustSignal) => number | null,
): LayerPostAdjustment {
  // Returns the layer's block size it read, so a caller needs no second read.
  const write = (
    layer: HTMLElement,
    latest: () => LayerPostAdjust | undefined,
  ): number => {
    const current = latest();
    const source = isAdjustment(current) ? current : adjustment;
    const target = source.getTarget();
    const layerBlockSize = layer.offsetHeight;
    const targetBlockStart =
      target == null ? null : blockStartInLayer(target, layer);
    const distance =
      target == null || targetBlockStart == null
        ? null
        : source.adjust({
            layerBlockSize,
            targetBlockStart,
            targetBlockSize: target.offsetHeight,
          });
    if (distance == null) {
      clearPostAdjust(layer);
      return layerBlockSize;
    }
    layer.style.setProperty(ALIGN_OFFSET_PROPERTY, `${distance}px`);
    layer.style.setProperty(ALIGN_SIZE_PROPERTY, `${layerBlockSize}px`);
    writeVisibleTop(layer);
    for (const [property, value] of POST_ADJUST_PLACEMENT) {
      layer.style.setProperty(property, value);
    }
    return layerBlockSize;
  };
  const adjustment: LayerPostAdjustment = {
    getTarget,
    adjust,
    start: (layer, anchor, latest) => {
      let isStarted = true;
      let stopResize: (() => void) | null = null;
      // The read waits for the commit's other layout effects, such as a list
      // that scrolls its selected row into view, and still runs before the
      // first paint. The entrance takes its side after the write.
      queueMicrotask(() => {
        if (!isStarted) {
          return;
        }
        // The clamp moves the layer and never resizes it. So the size `write`
        // read still holds, and the resize watch does not loop.
        let lastBlockSize = write(layer, latest);
        writeLayerEntranceSide(layer, readLayerEntranceSide(layer, anchor));
        stopResize = observeResize(layer, () => {
          const blockSize = layer.offsetHeight;
          if (blockSize !== lastBlockSize) {
            lastBlockSize = write(layer, latest);
          }
        });
        viewport?.addEventListener('scroll', followPan);
        viewport?.addEventListener('resize', followPan);
      });
      // A pan while the layer is open moves the visible room; the clamp
      // follows it with no new read of the boxes.
      const viewport = layer.ownerDocument.defaultView?.visualViewport;
      const followPan = () => {
        if (layer.style.getPropertyValue(ALIGN_OFFSET_PROPERTY) !== '') {
          writeVisibleTop(layer);
        }
      };
      return () => {
        isStarted = false;
        stopResize?.();
        viewport?.removeEventListener('scroll', followPan);
        viewport?.removeEventListener('resize', followPan);
        clearPostAdjust(layer);
      };
    },
  };
  return adjustment;
}
