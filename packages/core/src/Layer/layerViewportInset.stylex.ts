// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file layerViewportInset.stylex.ts
 * @input Uses the spacing token, the device safe-area insets, the
 *   app-declared `--astryx-layer-inset-*` custom properties, and the
 *   keyboard cap each layer's own style declares
 *   (`--_layer-keyboard-max-block-size`)
 * @output Exports the one definition of an anchored layer's viewport gutter
 *   and the size caps derived from it
 * @position Layer runtime geometry; read by useLayer and by consumers that
 *   clamp a size of their own (spec:AST-059 FR1, FR7)
 *
 * An anchored layer keeps a gutter from each viewport edge: the spacing-4 step
 * or the device safe-area inset for that edge, whichever is larger, plus the
 * inset an app declares for a persistent bar floating over that edge. The
 * inline gutter reads the larger of the two physical safe-area insets, so a
 * layer that flips across the inline axis still clears a notch on either side.
 *
 * `defineConsts`, not plain exported strings: StyleX inlines a cross-file
 * value only through `defineVars`/`defineConsts` from a `.stylex.ts` file.
 * Nothing here is a theme variable: the gutter is geometry, not treatment.
 *
 * App declaration (once, usually on `:root`):
 *
 * ```css
 * :root { --astryx-layer-inset-block-end: var(--app-nav-bar-height, 0px); }
 * ```
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Layer/useLayer.tsx
 * - /packages/core/src/Layer/useLayerKeyboardClearance.ts
 * - /packages/core/src/Layer/layerViewportInset.test.ts
 * - /docs/specs/AST-059-layer-viewport-inset/spec.md
 */

import * as stylex from '@stylexjs/stylex';

// `defineConsts` admits only static values, so the spacing token is named by
// its custom property rather than through `spacingVars`; it is the same
// `--spacing-4` every other gutter in core reads.
const SPACING = 'var(--spacing-4)';

const INSET_BLOCK_START = 'var(--astryx-layer-inset-block-start, 0px)';
const INSET_BLOCK_END = 'var(--astryx-layer-inset-block-end, 0px)';
const INSET_INLINE_START = 'var(--astryx-layer-inset-inline-start, 0px)';
const INSET_INLINE_END = 'var(--astryx-layer-inset-inline-end, 0px)';
// Each layer's own style declares the room the software keyboard leaves it
// (useLayer.tsx's `keyboardCap`, from useLayerKeyboardClearance.ts). An
// uncapped layer declares a limit out of reach.
const KEYBOARD_CAP_PROPERTY = '--_layer-keyboard-max-block-size';

// Safari on an unfolded iPhone Duo reports a top safe-area inset under its
// compact bar, though the page already starts below the bar. It also reports
// the cover screen as the device, so the viewport is wider than the device.
// Each top-inset reader sets `--_is-unfolded-duo` to 1 under that query and
// clears the scaled inset. Review at each iOS major release. Remove when
// Safari on the unfolded Duo stops reporting a top inset under its compact
// bar, or stops reporting the cover screen as the device.
const UNFOLDED_DUO_QUERY =
  '@media (min-width: 700px) and (max-device-width: 700px) and (max-device-height: 700px)';
const SAFE_AREA_TOP =
  'calc(env(safe-area-inset-top, 0px) * (1 - var(--_is-unfolded-duo, 0)))';

const GUTTER_BLOCK_START = `calc(max(${SPACING}, ${SAFE_AREA_TOP}) + ${INSET_BLOCK_START})`;
const GUTTER_BLOCK_END = `calc(max(${SPACING}, env(safe-area-inset-bottom, 0px)) + ${INSET_BLOCK_END})`;
const GUTTER_INLINE_LEFT = `calc(max(${SPACING}, env(safe-area-inset-left, 0px)) + ${INSET_INLINE_START})`;
const GUTTER_INLINE_RIGHT = `calc(max(${SPACING}, env(safe-area-inset-right, 0px)) + ${INSET_INLINE_END})`;
// A flipped layer may land on either inline side, so one gutter serves both
// edges: the larger safe-area inset plus the larger app inset.
const GUTTER_INLINE = `calc(max(${SPACING}, env(safe-area-inset-left, 0px), env(safe-area-inset-right, 0px)) + max(${INSET_INLINE_START}, ${INSET_INLINE_END}))`;
// The positional gutter on the block axis is an inset the flip tactics mirror
// between the two edges, so one value serves both: the larger of the two.
const GUTTER_BLOCK = `calc(max(${SPACING}, ${SAFE_AREA_TOP}, env(safe-area-inset-bottom, 0px)) + max(${INSET_BLOCK_START}, ${INSET_BLOCK_END}))`;

/**
 * The viewport gutter and the caps derived from it. Every value has an
 * `env()`-less fallback for engines without safe-area support; pair them as
 * `stylex.firstThatWorks(`calc(${cap})`, `calc(${capFallback})`)`. Pass
 * each inside a `calc()` (or another function), never as a bare reference: a
 * constant reference compiles to a `var()`, and `firstThatWorks` folds two
 * `var()` arguments into one `var(cap, capFallback)` whose constant is never
 * inlined, so every engine would take the fallback.
 */
export const layerViewportInset = stylex.defineConsts({
  /** The media key under which a top-inset reader sets `--_is-unfolded-duo` to 1. */
  unfoldedDuoQuery: UNFOLDED_DUO_QUERY,
  /** The top safe-area inset every top-inset reader clears. */
  safeAreaTop: SAFE_AREA_TOP,
  /** Gutter from the block-start viewport edge. */
  gutterBlockStart: GUTTER_BLOCK_START,
  /** Gutter from the block-end viewport edge. */
  gutterBlockEnd: GUTTER_BLOCK_END,
  /** Gutter from either inline viewport edge. */
  gutterInline: GUTTER_INLINE,
  /** Positional gutter from either block viewport edge: the larger of the two. */
  gutterBlock: GUTTER_BLOCK,
  gutterBlockFallback: `calc(${SPACING} + max(${INSET_BLOCK_START}, ${INSET_BLOCK_END}))`,
  gutterBlockStartFallback: `calc(${SPACING} + ${INSET_BLOCK_START})`,
  gutterBlockEndFallback: `calc(${SPACING} + ${INSET_BLOCK_END})`,
  gutterInlineFallback: `calc(${SPACING} + max(${INSET_INLINE_START}, ${INSET_INLINE_END}))`,
  /** The largest inline size a layer may take: the viewport minus both gutters. */
  maxInlineSize: `calc(100vi - ${GUTTER_INLINE_LEFT} - ${GUTTER_INLINE_RIGHT})`,
  maxInlineSizeFallback: `calc(100vw - ${SPACING} - ${SPACING} - ${INSET_INLINE_START} - ${INSET_INLINE_END})`,
  /**
   * The largest block size a layer may take: the viewport minus both
   * gutters. It is no more than the room the software keyboard leaves while
   * it caps the layer.
   */
  maxBlockSize: `min(calc(100dvb - ${GUTTER_BLOCK_START} - ${GUTTER_BLOCK_END}), var(${KEYBOARD_CAP_PROPERTY}, 100dvb))`,
  maxBlockSizeFallback: `min(calc(100vh - ${SPACING} - ${SPACING} - ${INSET_BLOCK_START} - ${INSET_BLOCK_END}), var(${KEYBOARD_CAP_PROPERTY}, 100vh))`,
});
