// Copyright (c) Meta Platforms, Inc. and affiliates.

// BreadcrumbItem styles (rn-library.md section 4). A step: separator · (icon · words); links underline while pressed.
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle} from '../theme/typography';

export const useBreadcrumbItemStyles = createStyles(a => {
  const c = a.tokens.color;
  return {
    /** Separator · words, `space.s1` apart (core item gap). */
    step: {
      flexDirection: 'row',
      alignItems: 'center',
      flexShrink: 0,
      gap: a.tokens.space.s1,
    },
    /** The last step may truncate once every middle step is folded and the trail still overflows. */
    shrink: {flexShrink: 1, minWidth: 0},
    /** Icon · words, `space.s1` apart, with core's link block padding (`space.s1`). */
    crumb: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: a.tokens.space.s1,
      paddingVertical: a.tokens.space.s1,
      flexShrink: 1,
      minWidth: 0,
    },
    words: {
      default: textStyle(a, 'body'),
      supporting: textStyle(a, 'supporting'),
    },
    /** Steps that lead somewhere read secondary; the current page primary and semibold (supporting: all secondary). */
    ink: {
      link: {color: c.textSecondary},
      current: {...fontWeights(a).body.semibold, color: c.textPrimary},
      currentSupporting: {
        ...fontWeights(a).body.semibold,
        color: c.textSecondary,
      },
    },
    underline: {textDecorationLine: 'underline'},
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
    },
  };
});
