// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Toast styles. Card: the theme's inverted surface — `color.backgroundInverted` for info, `color.backgroundErrorInverted`
 * for error — with the on-colours MediaTheme gives that side, `radius.container`, `shadow.med`, `space.s4` padding
 * (core Toast `styles.root`), `space.s3` between the body and the end column and `space.s2` inside it (core `inner`,
 * `endContent`). The end column is one body line tall and pulls `space.s1` into the end padding (core `endContent`
 * blockSize and marginInlineEnd), so the 28 dp dismiss button (its touch area padded by hitSlop) centres on the first
 * line without growing the card. Region (in a LayerProvider): at the edge its `toast.position` names (core default bottomEnd), `space.s4`
 * from the safe area's edges plus the config's inset, toasts `space.s2` apart, newest nearest the edge; at most six
 * `space.s12` steps wide (the provider's full width between the gutters when the text size makes the body's minimum
 * width and the card's padding wider than that), aligned to the inline start or end. Core: auto-hide after 5000 ms (contract default).
 * Swipe (core useToastGesture, dp and dp/ms): 8 dp before a drag is promoted; vertical needs 1.2× more vertical than
 * horizontal travel toward the region's edge; a horizontal drag either way (this library's, as Material snackbars do);
 * dismissal past 0.4 of the card's size along that axis (at least 48 dp) or a flick of 48 dp at 1.2 dp/ms; while
 * dragging the card fades by up to 0.4 and shrinks by up to 0.02; it leaves by 120 % of its size, over the theme's
 * fast duration. Short of that it springs back (TOAST_SWIPE.spring); under Reduce Motion it fades out instead of
 * sliding and snaps back without a spring.
 */
import {shadowStyle} from '../platform/shadowStyle';
import {createStyles} from '../styles/createStyles';
import {scaledLineHeight} from '../theme/typography';

export const TOAST_SWIPE = {
  slop: 8,
  verticalIntent: 1.2,
  dismissRatio: 0.4,
  flickMin: 48,
  flickVelocity: 1.2,
  exitRatio: 1.2,
  fadeMax: 0.4,
  scaleMax: 0.02,
  /** The swipe-back: the theme's `quick` spring (theme/springs), clamped, from the release speed. */
  spring: 'quick',
} as const;

export const useToastStyles = createStyles(a => {
  const {color, space, radius, shadow} = a.tokens;
  return {
    card: {
      box: {
        flexDirection: 'row',
        // A card too narrow for the words beside the end content wraps the end content under them (visual audit: the
        // Y2K doc stage squeezed "Message archived" to one syllable a line beside Undo and Dismiss).
        flexWrap: 'wrap',
        alignItems: 'flex-start',
        gap: space.s3,
        padding: space.s4,
        borderRadius: radius.container,
        ...shadowStyle(shadow.med),
      },
      /** With the native drag view the card's row layout moves into it (platform/gestures dragSnap), so its whole face takes the drag. */
      boxNative: {padding: 0, gap: 0},
      drag: {
        flexGrow: 1,
        flexShrink: 1,
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'flex-start',
        gap: space.s3,
        padding: space.s4,
      },
      info: {backgroundColor: color.backgroundInverted},
      error: {backgroundColor: color.backgroundErrorInverted},
      /** The token fill a material info card starts from (capabilities MaterialBackdrop lowers its alpha or replaces it). */
      materialFill: {backgroundColor: color.backgroundPopover},
      /** The words fill the row from a zero basis, and keep at least a short phrase's width before the end content wraps (in a region, at most the card's inner width: ToastBody). */
      body: {
        flexGrow: 1,
        flexShrink: 1,
        flexBasis: 0,
        minWidth: a.scaled(space.s12 * 2),
      },
      /** Wrapped under the words, the end content stays at the end edge. */
      end: {
        flexShrink: 0,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.s2,
        height: scaledLineHeight(a, 'body'),
        marginStart: 'auto',
        marginEnd: -space.s1,
      },
    },
    region: {
      box: {position: 'absolute', gap: space.s2, pointerEvents: 'box-none'},
      /** Top placements: the newest toast nearest the top edge. */
      top: {flexDirection: 'column-reverse'},
      item: {width: '100%'},
      /** Core's widest toast: the region's width is the provider's bounds, at most this. */
      widest: {maxWidth: space.s12 * 6},
    },
    /** Doc-site examples only: a bounded stage with its own LayerProvider, so the toast stays in its preview. */
    sample: {
      stage: {
        alignSelf: 'stretch',
        borderRadius: radius.container,
        backgroundColor: color.backgroundMuted,
        overflow: 'hidden',
      },
      /** The toasts' layer under the controls: room for a two-row toast (end content wrapped) and its inset, grown with the text size. */
      toastArea: {height: a.scaled(space.s12 * 3), alignSelf: 'stretch'},
      controls: {padding: space.s3, alignItems: 'flex-start', gap: space.s2},
    },
  };
});
