// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Tooltip styles and timing. The surface swaps the page's ink and paper as core's tooltip container does
 * (`useTooltip.tsx` `styles.container`): a `color.textPrimary` fill with `color.backgroundSurface` body words,
 * `radius.container`, `space.s1`/`s2` padding, no shadow. Rich content sits under a MediaTheme of the inverse side so
 * its own text takes the on-colour. It keeps `space.s1` from its anchor and `space.s2` from the layer's edges. Width is capped
 * at six `space.s12` steps so a sentence wraps instead of spanning a tablet.
 * Timing: the hold is the library's one long-press constant (LONG_PRESS_MS, 500 ms: UIKit `minimumPressDuration`,
 * React Native's default), so a wrapped control, a control that uses `useTooltipTrigger` and ContextMenu open on the
 * same hold (rules.md R4); a touch that moves more than the press controller's slop (PRESS_SLOP, 10 pt) is a scroll,
 * not a hold.
 */
import {createStyles} from '../styles/createStyles';
import {
  LONG_PRESS_MS,
  MIN_TOUCH_TARGET,
  PRESS_SLOP,
} from '../platform/constants';
import {textStyle} from '../theme/typography';

export const TOOLTIP_LONG_PRESS_MS = LONG_PRESS_MS;
export const TOOLTIP_TOUCH_SLOP = PRESS_SLOP;

export const useTooltipStyles = createStyles(a => {
  const {color, space, radius, size} = a.tokens;
  return {
    surface: {
      box: {
        position: 'absolute',
        zIndex: 1,
        pointerEvents: 'none',
        maxWidth: space.s12 * 6,
        paddingHorizontal: space.s2,
        paddingVertical: space.s1,
        borderRadius: radius.container,
        backgroundColor: color.textPrimary,
      },
      measuring: {opacity: 0},
      /** The surface drawn in place under its trigger (a doc-site drawing of an open card; Timestamp's zones example). */
      inFlow: {
        alignSelf: 'flex-start',
        marginTop: space.s1,
        maxWidth: space.s12 * 6,
        paddingHorizontal: space.s2,
        paddingVertical: space.s1,
        borderRadius: radius.container,
        backgroundColor: color.textPrimary,
      },
      /** Plain-string words: core's body type in the surface colour (read with the page's theme, not the inverse). */
      words: {...textStyle(a, 'body'), color: color.backgroundSurface},
    },
    metrics: {
      offset: {gap: space.s1, margin: space.s2},
    },
    /**
     * Where the hidden copy of the words sits: the trigger's bottom end corner. VoiceOver orders elements by their
     * frames, and the copy's 1 × 1 frame at the wrapper's top start corner (its default place) came before the
     * trigger; at the bottom end it comes right after it, as the tree order already does on Android.
     */
    copy: {position: 'absolute', bottom: 0, end: 0},
    /** The internal sample trigger the examples wrap (Button ships in another batch). */
    sample: {
      /** The placement example's lines: room for a bubble above the first line and below the last. */
      placementFrame: {
        gap: a.tokens.space.s3,
        paddingVertical: a.tokens.space.s12,
      },
      trigger: {
        minHeight: MIN_TOUCH_TARGET,
        minWidth: MIN_TOUCH_TARGET,
        alignSelf: 'flex-start',
        justifyContent: 'center',
        paddingHorizontal: space.s4,
        borderRadius: radius.element,
        borderWidth: size.borderWidth,
        borderColor: a.border(),
        backgroundColor: color.backgroundCard,
      },
      label: {color: color.textPrimary},
      row: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: space.s3,
        paddingVertical: space.s6,
      },
    },
  };
});

/**
 * How often a shown tooltip in a layer measures its trigger again, so it follows a trigger that an ancestor scrolls
 * (M3: a doc-site state tile opened far down the page measured its trigger once, off the window, and the surface was
 * clamped to the bottom of the screen; scrolling to the tile never brought it to the trigger).
 */
export const TOOLTIP_FOLLOW_MS = 120;
