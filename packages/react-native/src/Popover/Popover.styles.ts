// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Popover styles (HoverCard, the menus and the selector picker draw on the same floating surface; HoverCard repaints
 * its fill and shadow from HoverCard.styles.ts). Surface (core usePopover `styles.surface`): `color.backgroundPopover`,
 * `radius.container`, `shadow.low`, no border; it keeps
 * `space.s1` from its trigger and `space.s2` from the layer's safe edges, and is never wider than the safe area less
 * those margins. Padding: core's spacing steps through Stack's `spaceValue` (default step 3). Compact screens for
 * `presentation="adaptive"`: narrower than 768 dp (the md width point of the default themes; the RN theme has no
 * breakpoint token) or shorter than 500 dp (core Popover.doc.mjs).
 */
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {shadowStyle} from '../platform/shadowStyle';
import {createStyles} from '../styles/createStyles';
import {elevatedSurface} from '../theme/elevated';

export const POPOVER_COMPACT = {width: 768, height: 500} as const;

export const usePopoverStyles = createStyles(a => {
  const {color, space, radius, shadow} = a.tokens;
  return {
    surface: {
      box: {
        position: 'absolute',
        zIndex: 1,
        backgroundColor: elevatedSurface(a, 1, color.backgroundPopover),
        borderRadius: radius.container,
        overflow: 'hidden',
        ...shadowStyle(shadow.low),
      },
      measuring: {opacity: 0},
      // In-page preview: the page's own token (not presented content).
      inFlow: {
        alignSelf: 'flex-start',
        backgroundColor: color.backgroundPopover,
        borderRadius: radius.container,
        ...shadowStyle(shadow.low),
        marginTop: space.s1,
      },
    },
    metrics: {offset: {gap: space.s1, margin: space.s2}},
    close: {
      row: {flexDirection: 'row', justifyContent: 'flex-end'},
      /** Android under a screen reader: the close button element, at least the press-target floor on each side. */
      target: {
        minWidth: MIN_TOUCH_TARGET,
        minHeight: MIN_TOUCH_TARGET,
        alignItems: 'center',
        justifyContent: 'center',
      },
    },
    trigger: {
      wrapper: {alignSelf: 'flex-start'},
      /** triggerWidth 'fill': the anchor stretches like a block child. */
      fill: {alignSelf: 'stretch'},
      text: {textDecorationLine: 'underline', textDecorationStyle: 'dashed'},
    },
    /** sheetTitle: the sheet form's header row, the title taking the rest of the row before Done. */
    sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space.s2,
      paddingHorizontal: space.s4,
      paddingTop: space.s3,
      paddingBottom: space.s1,
    },
    sheetTitle: {flex: 1, minWidth: 0},
    /** The doc site's in-flow drawing of an open surface (internal/PopoverPreview): as wide as its column; on its anchor. */
    preview: {fill: {alignSelf: 'stretch'}, over: {marginTop: 0}},
    /** Doc-site examples only. */
    sample: {
      column: {gap: space.s2},
      row: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: space.s3,
        paddingVertical: space.s4,
      },
      /** A live trigger with the open surface drawn in flow under it (internal/PopoverPreview). */
      open: {alignItems: 'flex-start', paddingVertical: space.s4},
      form: {gap: space.s3, minWidth: space.s12 * 4},
    },
  };
});
