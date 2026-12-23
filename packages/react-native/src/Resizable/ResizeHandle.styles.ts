// Copyright (c) Meta Platforms, Inc. and affiliates.

// ResizeHandle styles (rn-library.md section 4; proposal B §2.2). The only Resizable file with visual values.
// Divider: core's 1 px line (a literal, not the theme border width) in `color.border`, `color.borderEmphasized` while
// dragging. Pill: core's 3 × `space.s8` grip (`radius.full`, `color.border`, emphasized while dragging), held
// `space.s1` off the divider on its side (centred on it for `center`). The grab zone is not drawn: the handle keeps the
// divider's thickness in layout and `useHitSlop` pads its touch area to the platform floor (core: a `space.s4` zone).
// Screen-reader adjust step and drag snap distance are the library's (core's keyboard step is not vendored).
import {createStyles} from '../styles/createStyles';

/** Divider thickness, core ResizeHandle `horizontal.width: 1` / `vertical.height: 1` (a literal 1 px, not `--border-width`). */
export const RESIZE_HANDLE_THICKNESS = 1;
/** Pill thickness, core `pillHorizontal.width` / `pillVertical.height` (a literal 3 px). */
export const PILL_THICKNESS = 3;

export const useResizeHandleStyles = createStyles(a => {
  const line = RESIZE_HANDLE_THICKNESS;
  const pillLength = a.tokens.space.s8;
  const gap = line + a.tokens.space.s1;
  return {
    root: {
      flexShrink: 0,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    horizontal: {width: line, alignSelf: 'stretch'},
    vertical: {height: line, alignSelf: 'stretch'},
    divider: {backgroundColor: a.tokens.color.border},
    dividerActive: {backgroundColor: a.tokens.color.borderEmphasized},
    pill: {
      position: 'absolute',
      borderRadius: a.tokens.radius.full,
      backgroundColor: a.tokens.color.border,
    },
    pillActive: {backgroundColor: a.tokens.color.borderEmphasized},
    pillHidden: {display: 'none'},
    pillHorizontal: {width: PILL_THICKNESS, height: pillLength},
    pillVertical: {width: pillLength, height: PILL_THICKNESS},
    /** Pill offsets per side, logical on the inline axis. */
    pillSide: {
      horizontal: {start: {end: gap}, end: {start: gap}, center: {}},
      vertical: {start: {bottom: gap}, end: {top: gap}, center: {}},
    },
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
    },
  };
});

/** dp one screen-reader increment/decrement moves the region. */
export const RESIZE_ADJUST_STEP = 16;
/** A drag that ends within this many dp of a snap point lands on it (useResizable). */
export const RESIZE_SNAP_DISTANCE = 8;
