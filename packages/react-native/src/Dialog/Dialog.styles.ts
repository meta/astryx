// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Dialog styles (and the shared modal host's). Native-first (DECISIONS A4): core `width` and `padding` are web-only;
 * the surface takes the window width less a `space.s4` gutter, capped at core's default width (400, the doc default
 * of the web-only `width`), and at most 75 % of the window height (core's `maxHeight` default, `75dvh`). Content
 * padding is the theme's container inset, `space.s4` (core's Dialog padding default). Surface: `color.backgroundSurface`,
 * `radius.container`, `shadow.high`, no border (core `styles.dialog`/`inlineWrapper`: `borderWidth: 0`). Scrim: Overlay's `scrimColors(a).dark`
 * (`color.overlay`) so every scrim in the library resolves the same way. `fullscreen` fills the window, square.
 */
import {scrimColors} from '../Overlay/Overlay.styles';
import {shadowStyle} from '../platform/shadowStyle';
import {createStyles} from '../styles/createStyles';
import {elevatedSurface} from '../theme/elevated';

/** Core Dialog.doc.mjs `width` default (px); the prop is web-only here and this is the cap, not a choice. */
export const DIALOG_MAX_WIDTH = 400;
/** Core Dialog.doc.mjs `maxHeight` default, `75dvh`, as a fraction of the window height. */
export const DIALOG_MAX_HEIGHT_FRACTION = 0.75;
/** The spacing step a Layout inside a dialog-like surface uses when it sets no padding: core's container inset, `space.s4`. */
export const DIALOG_CONTAINER_INSET = 4;

export const useDialogStyles = createStyles(a => {
  const {color, space, radius, shadow} = a.tokens;
  return {
    modal: {
      root: {flex: 1},
      scrim: {position: 'absolute', top: 0, bottom: 0, start: 0, end: 0},
      scrimPaint: {backgroundColor: scrimColors(a).dark},
      content: {flex: 1},
    },
    layout: {
      standard: {
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: space.s4,
      },
      fullscreen: {alignItems: 'stretch'},
    },
    surface: {
      standard: {
        width: '100%',
        maxWidth: DIALOG_MAX_WIDTH,
        // iOS dark: the elevated level (theme/elevated.ts); fullscreen (a page) and inline (in the page) keep the surface.
        backgroundColor: elevatedSurface(a, 1, color.backgroundSurface),
        borderRadius: radius.container,
        overflow: 'hidden',
        ...shadowStyle(shadow.high),
      },
      fullscreen: {flex: 1, backgroundColor: color.backgroundSurface},
      // Inline (rounds 1–2 of the doc-site review): two boxes, because one box cannot hold both caps. The frame is the
      // parent's box: it stretches across the parent and is never wider than it (`maxWidth: '100%'`, shrinkable in a
      // row), so the words inside wrap at the parent's width. The surface inside it fills the frame up to core's
      // default width, DIALOG_MAX_WIDTH, at the frame's start edge. A parent with no width of its own (a horizontally
      // scrolling row) gives `'100%'` nothing to resolve against; there the surface is as wide as its words, up to the cap.
      inlineFrame: {
        alignSelf: 'stretch',
        maxWidth: '100%',
        minWidth: 0,
        flexShrink: 1,
        alignItems: 'flex-start',
      },
      inline: {
        alignSelf: 'stretch',
        maxWidth: DIALOG_MAX_WIDTH,
        minWidth: 0,
        backgroundColor: color.backgroundSurface,
        borderRadius: radius.container,
        overflow: 'hidden',
        ...shadowStyle(shadow.high),
      },
    },
    body: {
      scroll: {flexGrow: 0},
      fill: {flex: 1},
      content: {padding: space.s4, gap: space.s3},
    },
    /** Doc-site examples only. */
    sample: {
      column: {gap: space.s3, alignItems: 'flex-start'},
      actions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: space.s2,
      },
    },
  };
});
