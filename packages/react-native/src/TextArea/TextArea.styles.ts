// Copyright (c) Meta Platforms, Inc. and affiliates.

// TextArea styles (rn-library.md section 4; proposal B §2.2). The control box, words and label block are the field
// family's shared table (`useFieldStyles` in Field/Field.styles.ts). TextArea adds the height of `rows` text lines
// (body line height grown with the text size), and the character counter: supporting words in the secondary colour,
// the error colour with a warning icon once the count passes `maxLength`.
import {createStyles} from '../styles/createStyles';
import {scaledLineHeight, textStyle} from '../theme/typography';
import type {Astryx} from '../theme/useAstryx';

/** Height of `rows` body lines at the current text size (core: "Number of visible text rows"). */
export function textAreaRowsHeight(a: Astryx, rows: number): number {
  return scaledLineHeight(a, 'body') * Math.max(1, rows);
}

/** Core counter glyph when over the limit (a non-colour cue). */
export const TEXT_AREA_OVER_ICON = 'warning' as const;

export const useTextAreaStyles = createStyles(a => ({
  counter: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: a.tokens.space.s0_5,
  },
  counterWords: {
    ...textStyle(a, 'supporting'),
    color: a.tokens.color.textSecondary,
  },
  counterOver: {color: a.tokens.color.textError},
  /**
   * The input column fills the control box and adds no width of its own: an empty multi-line input measures as wide as
   * its unwrapped placeholder, which made the field wider than its card (visual audit G4, VA-9). `width: 0` and not
   * `flexBasis: 0`: Yoga ignores a flex basis while the row's width is unknown (a shrink-wrapping parent measuring its
   * content) and measures the placeholder instead; `flexGrow` fills the width the box is given. A text area is as wide
   * as its parent gives it, like core's `width: 100%` field.
   */
  column: {
    flexGrow: 1,
    flexShrink: 1,
    width: 0,
    minWidth: 0,
    alignSelf: 'stretch',
    gap: a.tokens.space.s1,
  },
}));
