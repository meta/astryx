// Copyright (c) Meta Platforms, Inc. and affiliates.

// CommandPalette styles (rn-library.md section 4; proposal B §2.2).
// - Dialog form (a wide window): B09 Dialog's surface (`color.backgroundSurface`, `radius.container`, a
//   `size.borderWidth` border in `a.border()`, `shadow.high`), capped at core's `width` default (640) and `maxHeight`
//   default (480), both web-only props here, and at B09's 75 % of the window height.
// - Sheet form (a compact window, B09 Popover's 768 × 500 rule): B09 BottomSheet's panel (top corners
//   `radius.container`, top border, `shadow.high`, handle strip `space.s6` with a `space.s9` × `space.s1` bar) at its
//   `tall` budget (92 % of the window).
// - Inline form: the dialog surface in place, no shadow, at most 480 tall.
// The query row is padded as core's input wrapper (`space.s3` block, `space.s4` inline: `space.s2` here plus the bare
// field box's own `space.s2`) above a `size.borderWidth` divider.
import {DIALOG_MAX_HEIGHT_FRACTION} from '../Dialog/Dialog.styles';
import {
  SHEET_HEIGHT_FRACTION,
  SHEET_SWIPE,
} from '../BottomSheet/BottomSheet.styles';
import {POPOVER_COMPACT} from '../Popover/Popover.styles';
import {shadowStyle} from '../platform/shadowStyle';
import {createStyles} from '../styles/createStyles';

/** Core CommandPalette.doc.mjs `width` and `maxHeight` defaults (px); the props are web-only here and these are caps. */
export const COMMAND_PALETTE_MAX = {width: 640, height: 480} as const;
/** A window narrower or shorter than this presents the palette as a sheet (B09 Popover's compact rule). */
export const COMMAND_PALETTE_COMPACT = POPOVER_COMPACT;
export const COMMAND_PALETTE_SHEET_FRACTION = SHEET_HEIGHT_FRACTION.tall;
export const COMMAND_PALETTE_DIALOG_FRACTION = DIALOG_MAX_HEIGHT_FRACTION;
export const COMMAND_PALETTE_SWIPE = SHEET_SWIPE;

export const useCommandPaletteStyles = createStyles(a => {
  const {color, space, radius, size, shadow} = a.tokens;
  const surface = {
    backgroundColor: color.backgroundSurface,
    borderRadius: radius.container,
    borderWidth: size.borderWidth,
    borderColor: a.border(),
    overflow: 'hidden' as const,
  };
  return {
    layout: {
      dialog: {
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: space.s4,
      },
      sheet: {justifyContent: 'flex-end'},
    },
    panel: {
      dialog: {
        ...surface,
        width: '100%',
        maxWidth: COMMAND_PALETTE_MAX.width,
        ...shadowStyle(shadow.high),
      },
      inline: {
        ...surface,
        alignSelf: 'stretch',
        maxWidth: COMMAND_PALETTE_MAX.width,
        maxHeight: COMMAND_PALETTE_MAX.height,
      },
      sheet: {
        backgroundColor: color.backgroundSurface,
        borderTopStartRadius: radius.container,
        borderTopEndRadius: radius.container,
        borderTopWidth: size.borderWidth,
        borderColor: a.border(),
        overflow: 'hidden',
        ...shadowStyle(shadow.high),
      },
    },
    handle: {
      strip: {height: space.s6, alignItems: 'center', justifyContent: 'center'},
      bar: {
        width: space.s9,
        height: space.s1,
        borderRadius: radius.full,
        backgroundColor: a.border(),
      },
    },
    close: {
      row: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        paddingHorizontal: space.s2,
      },
    },
    column: {flexShrink: 1, alignSelf: 'stretch'},
    sheetColumn: {flex: 1, alignSelf: 'stretch'},
    inputRow: {paddingVertical: space.s3, paddingHorizontal: space.s2},
    divider: {
      height: size.borderWidth,
      backgroundColor: a.border(),
      alignSelf: 'stretch',
    },
    results: {flexGrow: 1, flexShrink: 1, alignSelf: 'stretch'},
    /** Doc-site examples only. */
    sample: {
      column: {gap: space.s3, alignItems: 'flex-start', alignSelf: 'stretch'},
    },
  };
});
