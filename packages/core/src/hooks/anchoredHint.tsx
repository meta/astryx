// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file anchoredHint.tsx
 * @input A context layer (Layer/useLayer.tsx) and the theme's tokens
 * @output renderAnchoredHint and anchoredHintStyles: the anchored hint layer
 *   Core's keyboard hints share. It is a small surface in the top layer,
 *   below the start of the element it is anchored to. It has the popover
 *   background, the element radius, the low shadow and supporting text. It
 *   holds a row of key glyphs and a label
 * @position Internal to Core, not exported from the package. The keyboard
 *   hint (hooks/useKeyboardHint.tsx) renders its passive hint with it. A
 *   reorderable List (List/listReorderEngine.tsx) renders the hint of its
 *   reorder mode with it, whose glyphs are buttons
 *
 * SYNC: When modified, update hooks/useKeyboardHint.tsx and
 * List/listReorderEngine.tsx.
 */

import type {ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {
  colorVars,
  radiusVars,
  shadowVars,
  spacingVars,
  typeScaleVars,
} from '../theme/tokens.stylex';
import type {ContextLayerReturn} from '../Layer/useLayer';
import {reducedMotionTransform} from '../motion/reducedMotion.stylex';
import {layerViewportInset} from '../Layer/layerViewportInset.stylex';

const HINT_FADE_DURATION = '150ms';

const styles = stylex.create({
  hint: {
    // Top layer + anchor positioned. The layer runtime owns the insets.
    position: 'fixed',
    margin: 0,
    borderWidth: 0,
    borderStyle: 'none',

    // Surface
    backgroundColor: colorVars['--color-background-popover'],
    borderRadius: radiusVars['--radius-element'],
    boxShadow: shadowVars['--shadow-low'],
    paddingBlockStart: spacingVars['--spacing-1'],
    paddingBlockEnd: spacingVars['--spacing-1'],
    paddingInlineStart: spacingVars['--spacing-2'],
    paddingInlineEnd: spacingVars['--spacing-2'],

    // Typography
    fontSize: typeScaleVars['--text-supporting-size'],
    lineHeight: typeScaleVars['--text-supporting-leading'],
    color: colorVars['--color-text-secondary'],
    whiteSpace: 'nowrap',

    // Animation
    opacity: {
      default: 0,
      ':popover-open': 1,
    },
    transitionProperty: 'opacity, display, overlay',
    transitionDuration: {
      default: `calc(${HINT_FADE_DURATION} * ${reducedMotionTransform.factor})`,
      '@media (pointer: coarse)': HINT_FADE_DURATION,
      '@media (prefers-reduced-motion: reduce) and (not (pointer: coarse))':
        '0s',
    },
    transitionBehavior: 'allow-discrete',
  },
  // The hint's own geometry: below the anchor, lined up with its start, and
  // held off the viewport's edges by the layer gutter. It has no
  // position-try fallbacks: Chrome 133 on Android crashes the renderer when it
  // lays out this hint with them. A hint too wide for the room after its
  // anchor's start overflows that inset box, and the browser shifts it back
  // inside the viewport.
  anchored: {
    insetBlockStart: 'anchor(end)',
    insetInlineStart: stylex.firstThatWorks(
      `max(${layerViewportInset.gutterInline}, anchor(start))`,
      `max(${layerViewportInset.gutterInlineFallback}, anchor(start))`,
    ),
    insetInlineEnd: 0,
    justifySelf: 'start',
    width: 'max-content',
    marginBlockStart: spacingVars['--spacing-2'],
    marginInlineEnd: stylex.firstThatWorks(
      `calc(${layerViewportInset.gutterInline})`,
      `calc(${layerViewportInset.gutterInlineFallback})`,
    ),
  },
  // A hint that only teaches floats above the content without taking its
  // pointer events.
  passive: {
    pointerEvents: 'none',
  },
  keys: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: spacingVars['--spacing-1'],
  },
  label: {
    marginInlineStart: spacingVars['--spacing-1'],
  },
});

/** The hint's row of key glyphs, and the label after it. */
export const anchoredHintStyles = {
  keys: styles.keys,
  label: styles.label,
};

/**
 * Renders `content` as an anchored hint in `layer` (a context layer whose
 * `ref` holds the anchor). A passive hint lets pointer events through; an
 * interactive one (`isInteractive`) takes them, for glyphs that are buttons.
 */
export function renderAnchoredHint(
  layer: ContextLayerReturn,
  content: ReactNode,
  {isInteractive = false}: {isInteractive?: boolean} = {},
): ReactNode {
  return layer.render(content, {
    positioning: 'custom',
    // A popover exposes a group even when its content is aria-hidden.
    role: isInteractive ? undefined : 'none',
    xstyle: [styles.hint, styles.anchored, !isInteractive && styles.passive],
  });
}
