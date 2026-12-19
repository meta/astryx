// Copyright (c) Meta Platforms, Inc. and affiliates.

// Citation styles (rn-library.md section 4; proposal B §2.2), after core Citation's stylex. The label variant is an
// outlined chip: the theme border, `radius.element`, `space.s5` tall (grown with the text size), `space.s2` inline
// padding (`space.s0_5` at the start when it leads with an icon), supporting words in `color.textSecondary` cut at
// `space.s12 × 4` dp (grown with the text size). The number variant is a `color.accentMuted` pill, `space.s5` tall and at least as wide, with
// `space.s1` inline padding and semibold supporting words. The favicon sits in a `space.s4` bordered circle on
// `color.backgroundSurface` (core `iconWrap`). Icon frames grow with the text size (`a.scaled`).
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle} from '../theme/typography';

export const useCitationStyles = createStyles(a => {
  const c = a.tokens.color;
  const {space, radius, size} = a.tokens;
  const supporting = textStyle(a, 'supporting');
  return {
    root: {
      flexDirection: 'row',
      alignItems: 'center',
      flexShrink: 1,
      minHeight: a.scaled(space.s5),
    },
    label: {
      gap: space.s1,
      paddingHorizontal: space.s2,
      borderWidth: size.borderWidth,
      borderColor: a.border(),
      borderRadius: radius.element,
      // Core's cap, grown with the text size like the chip's height: a fixed 192 dp cut an ordinary title at AX1 with half
      // the row empty (example audit A1). In a narrower row the chip still shrinks to the room there is (`root`).
      maxWidth: a.scaled(space.s12 * 4),
    },
    labelWithIcon: {paddingStart: space.s0_5},
    number: {
      justifyContent: 'center',
      minWidth: a.scaled(space.s5),
      paddingHorizontal: space.s1,
      backgroundColor: c.accentMuted,
      borderRadius: radius.full,
    },
    /** Core `iconWrap`: a `space.s4` circle on `backgroundSurface` with the theme border, holding the `space.s3` icon. */
    iconWrap: {
      width: a.scaled(space.s4),
      height: a.scaled(space.s4),
      borderRadius: radius.full,
      backgroundColor: c.backgroundSurface,
      borderWidth: size.borderWidth,
      borderColor: a.border(),
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    icon: {width: a.scaled(space.s3), height: a.scaled(space.s3)},
    words: {...supporting, color: c.textSecondary, flexShrink: 1},
    numberWords: {
      ...supporting,
      ...fontWeights(a).body.semibold,
      color: c.textSecondary,
      textAlign: 'center',
    },
    focusRing: {
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
      outlineStyle: 'solid',
    },
  };
});
