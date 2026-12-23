// Copyright (c) Meta Platforms, Inc. and affiliates.

// TopNavHeading styles (rn-library.md section 4; proposal B §2.2). Core TopNavHeading: the product name in large type,
// semibold, `color.textPrimary`; superheading and subheading in supporting type, `color.textSecondary`; a `space.s2`
// gap between logo, words, chevron and end content; the heading block at least `space.s8` tall (grown with the text
// size) with `space.s2` inline padding and the element radius; the menu chevron in `color.iconSecondary` on a target at
// least `space.s7` square.
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle} from '../theme/typography';

export const useTopNavHeadingStyles = createStyles(a => {
  const {space, color: c, radius, focus} = a.tokens;
  return {
    root: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
      flexShrink: 1,
      alignSelf: 'flex-start',
    },
    block: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
      flexShrink: 1,
      minHeight: a.scaled(space.s8),
      paddingHorizontal: space.s2,
      borderRadius: radius.element,
    },
    words: {flexDirection: 'column', flexShrink: 1},
    logo: {flexShrink: 0},
    superheading: {...textStyle(a, 'supporting'), color: c.textSecondary},
    heading: {
      ...textStyle(a, 'large'),
      ...fontWeights(a).body.semibold,
      color: c.textPrimary,
    },
    subheading: {...textStyle(a, 'supporting'), color: c.textSecondary},
    link: {alignSelf: 'flex-start', borderRadius: radius.inner},
    chevron: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: a.scaled(space.s7),
      minWidth: a.scaled(space.s7),
      borderRadius: radius.element,
      flexShrink: 0,
    },
    chevronInk: {color: c.iconSecondary},
    end: {flexShrink: 0},
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: focus.outlineWidth,
      outlineOffset: focus.outlineOffset,
      outlineColor: focus.outlineColor,
    },
    /** Doc-site examples only. */
    sample: {frame: {alignSelf: 'stretch', paddingVertical: space.s3}},
  };
});
