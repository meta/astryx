// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/hoverSurface.stylex.ts
 * @input The content element of an open Tooltip or HoverCard surface
 * @output hoverSurfaceProps, which mark that element, and isHoverSurface,
 *   which reads the mark on an element or on the layer root that holds it
 * @position Owner module of the private hover-surface attribute: the only
 *   file that writes its name. useTooltip and useHoverCard mark their
 *   surfaces; Core's own press rule in hooks/useClickableContainer.ts reads
 *   the mark, so a press on such a surface paints no row or card around its
 *   trigger. The public hasInteractiveAncestor does not read it. No package
 *   entry exports it.
 */

import {isLayerRoot} from './layerRoot.stylex';

const HOVER_SURFACE = 'data-astryx-hover-surface';

/** Spread on the content element of a Tooltip or HoverCard surface. */
export const hoverSurfaceProps: Readonly<Record<`data-${string}`, string>> = {
  [HOVER_SURFACE]: '',
};

/**
 * Whether `element` is a marked surface, or the layer root around one. A
 * caller's `style`, `xstyle` or `className` (padding, for instance) lands on
 * that root, so a press on that edge is the surface's too.
 */
export function isHoverSurface(element: Element): boolean {
  if (element.hasAttribute(HOVER_SURFACE)) {
    return true;
  }
  return (
    isLayerRoot(element) &&
    element.querySelector(`:scope > [${HOVER_SURFACE}]`) != null
  );
}
