// Copyright (c) Meta Platforms, Inc. and affiliates.

// Timestamp styles (rn-library.md section 4; proposal B §2.2). The visible words are drawn by the library's Text
// (type/size/colour/weight tables of src/Text). This file styles the card rows only. Core: TimestampHoverCard.tsx
// `styles` — a label/value grid `space.s4` across and `space.s2` down; labels are `supporting` secondary words, values
// `body` primary words, both in the normal weight. The rows render inside the Tooltip surface's inverse MediaTheme, so
// these tokens resolve to that side's colours.
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

export const useTimestampStyles = createStyles(a => {
  const c = a.tokens.color;
  const normal = a.fonts.resolve(
    a.tokens.font.family.body,
    a.tokens.font.weight.normal,
  );
  return {
    rows: {rowGap: a.tokens.space.s2},
    row: {flexDirection: 'row', flexWrap: 'wrap', columnGap: a.tokens.space.s4},
    /** A card with copyable rows: words on the start, the copy buttons in their own trailing column (core). */
    rowWithAction: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: a.tokens.space.s2,
    },
    rowWords: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      columnGap: a.tokens.space.s4,
      flexGrow: 1,
      flexShrink: 1,
    },
    action: {flexShrink: 0, minWidth: a.scaled(a.tokens.size.elementSm)},
    value: {...textStyle(a, 'body'), ...normal, color: c.textPrimary},
    label: {...textStyle(a, 'supporting'), ...normal, color: c.textSecondary},
  };
});
