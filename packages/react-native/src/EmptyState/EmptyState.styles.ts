// Copyright (c) Meta Platforms, Inc. and affiliates.

// EmptyState styles (rn-library.md section 4; proposal B §2.2). A centred column (core EmptyState stylex): padding
// `space.s8` block / `space.s6` inline (compact `space.s4`), gap `space.s4` (compact `space.s2`); title and
// description sit together with no gap. The title is large type in semibold (compact: label size, keeping the large
// type's line-height ratio) whatever `headingLevel` says (core: the level is semantic only); the description is body
// text in normal weight and `color.textSecondary` (compact: supporting size at the body ratio).
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle, typeSize} from '../theme/typography';

export const useEmptyStateStyles = createStyles(a => {
  const c = a.tokens.color;
  const {font, space} = a.tokens;
  // Core sets only the font size in compact mode, so the line height keeps the full-size type's ratio.
  const sized = (size: number, ratioOf: 'large' | 'body') => ({
    fontSize: typeSize(a, size),
    lineHeight: typeSize(a, size * font[ratioOf].leading),
  });
  const title = {
    ...textStyle(a, 'large'),
    ...fontWeights(a).body.semibold,
    color: c.textPrimary,
    textAlign: 'center' as const,
  };
  const description = {
    ...textStyle(a, 'body'),
    ...fontWeights(a).body.normal,
    color: c.textSecondary,
    textAlign: 'center' as const,
  };
  return {
    root: {
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'stretch',
      paddingVertical: space.s8,
      paddingHorizontal: space.s6,
      gap: space.s4,
    },
    compact: {padding: space.s4, gap: space.s2},
    text: {alignItems: 'center', alignSelf: 'stretch'},
    title,
    titleCompact: {...title, ...sized(font.label.size, 'large')},
    description,
    descriptionCompact: {
      ...description,
      ...sized(font.supporting.size, 'body'),
    },
    iconColor: {color: c.iconSecondary},
    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: a.tokens.space.s2,
      marginTop: a.tokens.space.s1,
    },
    // Stacked actions stay centred under the centred words (EmptyState also publishes the column as their stack, so a
    // Button keeps its content width and centres; `stretch` left them at the start edge: example audit A2 #17, #18).
    actionsStacked: {
      flexDirection: 'column',
      alignItems: 'center',
      alignSelf: 'stretch',
    },
  };
});
