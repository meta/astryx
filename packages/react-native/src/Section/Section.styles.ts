// Copyright (c) Meta Platforms, Inc. and affiliates.

// Section styles (rn-library.md section 4; proposal B §2.2). Backgrounds: `section` paints the surface colour
// (`color.backgroundSurface`), `muted` the muted wash (`color.backgroundMuted`), `transparent` nothing. Dividers are
// SECTION_DIVIDER_WIDTH (core's literal 1px, not the theme border width) in `a.border()` on logical edges. Padding
// reads B03's spacing tables (space.s<n>).
import {createStyles} from '../styles/createStyles';

/** core Section.tsx `dividerStyles`: `borderTopWidth: 1` (a literal 1px, not `--border-width`), on every divider edge. */
export const SECTION_DIVIDER_WIDTH = 1;

export const useSectionStyles = createStyles(a => {
  const line = {borderColor: a.border()};
  return {
    variant: {
      section: {backgroundColor: a.tokens.color.backgroundSurface},
      muted: {backgroundColor: a.tokens.color.backgroundMuted},
      transparent: {},
    },
    divider: {
      top: {...line, borderTopWidth: SECTION_DIVIDER_WIDTH},
      bottom: {...line, borderBottomWidth: SECTION_DIVIDER_WIDTH},
      start: {...line, borderStartWidth: SECTION_DIVIDER_WIDTH},
      end: {...line, borderEndWidth: SECTION_DIVIDER_WIDTH},
    },
  };
});
