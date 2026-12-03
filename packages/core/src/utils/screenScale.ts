// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file screenScale.ts
 * @input An element and its rect on screen
 * @output `screenScale`, how far the transforms around a box scale it on
 *   screen per axis, and `layoutSize`, a box's untransformed size
 * @position Core-internal utility, read by the hit area, overflow folding and
 *   truncation measurements. It imports nothing, so a page that needs only
 *   the scale loads only this module.
 */

/** A rect in client pixels. */
export interface ScreenRect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** A box that the transforms around it leave at its layout size. */
const UNSCALED = {x: 1, y: 1} as const;

/**
 * What `screenScale` reads as unscaled. `pixels`: a box within this many
 * pixels of its whole-pixel offset size, read without a style lookup (0 turns
 * the shortcut off). `ratio`: a scale less than this far from 1.
 */
export interface ScreenScaleTolerance {
  readonly pixels: number;
  readonly ratio: number;
}

/** One axis of a box's scale on screen: its client size over its layout size. */
function axisScale(onScreen: number, layout: number, ratio: number): number {
  if (!(layout > 0) || !(onScreen > 0)) {
    return 1;
  }
  const scale = onScreen / layout;
  // Within the tolerance of 1 the box is at its layout size.
  return Math.abs(scale - 1) < ratio ? 1 : scale;
}

/**
 * A box's border-box size in layout px, from its computed style. Transforms
 * do not change it, and it keeps the sub-pixel size a scaled rect loses to
 * the browser's rounding. Null when the style has no pixel width.
 */
export function layoutSize(
  element: Element,
): {width: number; height: number} | null {
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  if (style == null || !style.width.endsWith('px')) {
    return null;
  }
  const px = (value: string) => Number.parseFloat(value) || 0;
  const isContentBox = style.boxSizing !== 'border-box';
  return {
    width:
      px(style.width) +
      (isContentBox
        ? px(style.paddingLeft) +
          px(style.paddingRight) +
          px(style.borderLeftWidth) +
          px(style.borderRightWidth)
        : 0),
    height:
      px(style.height) +
      (isContentBox
        ? px(style.paddingTop) +
          px(style.paddingBottom) +
          px(style.borderTopWidth) +
          px(style.borderBottomWidth)
        : 0),
  };
}

/**
 * How far the transforms around `element` scale its box on screen, per axis,
 * read from its whole-pixel offset size. It costs no style resolution, and it
 * is exact to within a pixel. A box with no offset size, such as an SVG
 * element or a jsdom box, reads as unscaled. Only a scale is expected: a
 * rotated or skewed box reads as a larger scale on each axis, by two
 * different ratios.
 */
export function offsetScale(
  element: Element,
  onScreen: ScreenRect,
  tolerance: ScreenScaleTolerance,
): {x: number; y: number} {
  const box = element as Partial<HTMLElement>;
  const offsetWidth = box.offsetWidth ?? 0;
  const offsetHeight = box.offsetHeight ?? 0;
  if (offsetWidth === 0 || offsetHeight === 0) {
    return UNSCALED;
  }
  return {
    x: axisScale(onScreen.right - onScreen.left, offsetWidth, tolerance.ratio),
    y: axisScale(onScreen.bottom - onScreen.top, offsetHeight, tolerance.ratio),
  };
}

/**
 * How far the transforms around `element` scale its box on screen, per axis.
 * A layer that opens from a smaller scale scales every rect inside it, while
 * the layout box keeps the size the layer settles at. Only a scale is
 * expected: a rotated or skewed box would read as a larger scale.
 */
export function screenScale(
  element: Element,
  onScreen: ScreenRect,
  tolerance: ScreenScaleTolerance,
): {x: number; y: number} {
  // The offset size is the layout size in whole pixels, unaffected by
  // transforms, and costs no style resolution. A box with none, such as an SVG
  // element or a jsdom box, reads as unscaled.
  const box = element as Partial<HTMLElement>;
  const offsetWidth = box.offsetWidth ?? 0;
  const offsetHeight = box.offsetHeight ?? 0;
  if (offsetWidth === 0 || offsetHeight === 0) {
    return UNSCALED;
  }
  // Within `tolerance.pixels` of its layout size the box reads as unscaled.
  // Any other box reads its exact size from the computed style.
  if (
    tolerance.pixels > 0 &&
    Math.abs(onScreen.right - onScreen.left - offsetWidth) <=
      tolerance.pixels &&
    Math.abs(onScreen.bottom - onScreen.top - offsetHeight) <= tolerance.pixels
  ) {
    return UNSCALED;
  }
  const size = layoutSize(element);
  if (size == null) {
    return UNSCALED;
  }
  const {width, height} = size;
  return {
    x: axisScale(onScreen.right - onScreen.left, width, tolerance.ratio),
    y: axisScale(onScreen.bottom - onScreen.top, height, tolerance.ratio),
  };
}
