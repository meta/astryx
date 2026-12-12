// Copyright (c) Meta Platforms, Inc. and affiliates.

// CodeBlock styles (rn-library.md section 4; proposal B §2.2), after core CodeBlock's stylex. The block paints no
// syntax colour of its own: spans, plain code (`variable`), the title (`comment`), line numbers (`punctuation`), the
// card background and diff rows come from SyntaxTheme (`useSyntaxTokenStyles`/`useSyntaxColors`, B02). This file
// holds the frame: `card` = `a.border()` + `radius.element` on the syntax background, `section` = no frame; code
// type `font.code` (md) or supporting size at the code line-height ratio (sm); header `space.s4` inline and
// `space.s2` block padding with a bottom rule only over line numbers (core `headerWithDivider`; otherwise
// `headerCompact`, and the code pulls up by `space.s2`); title and language label in supporting size, medium weight;
// code `space.s3` block / `space.s4` inline padding (only the lines scroll sideways; a `fill` block's width is its
// parent's, never its longest line's); highlighted lines `color.accentMuted`; diff glyphs
// `color.textSecondary`.
import type {TextStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle, typeSize} from '../theme/typography';
import {separatorColor} from '../theme/contrast';

/** The gutter fits the last line number's digits (core `--_codeblock-gutter-width`): about 0.62 em per code digit. */
export function gutterMinWidth(digits: number, code: TextStyle): number {
  return Math.ceil(digits * (code.fontSize ?? 0) * 0.62);
}

export const useCodeBlockStyles = createStyles(a => {
  const c = a.tokens.color;
  const code = textStyle(a, 'code');
  const ratio = (code.lineHeight ?? 0) / (code.fontSize ?? 1);
  const smSize = typeSize(a, a.tokens.font.supporting.size);
  const {space} = a.tokens;
  const headerWords = {
    ...textStyle(a, 'supporting'),
    ...fontWeights(a).body.medium,
  };
  delete headerWords.color;
  return {
    root: {overflow: 'hidden', maxWidth: '100%'},
    // `content` hugs only where the parent stretches (Stack/internal/selfAlign); `fill` takes the line.
    width: {fill: {alignSelf: 'stretch'}},
    container: {
      // Dark: the card's frame and header rule take `borderEmphasized` (theme/contrast `separatorColor`): the syntax
      // background and a dark stage are nearly the same grey (visual audit VA-30).
      card: {
        borderWidth: a.tokens.size.borderWidth,
        borderColor: separatorColor(a),
        borderRadius: a.tokens.radius.element,
      },
      section: {borderRadius: 0},
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: space.s4,
      paddingVertical: space.s2,
    },
    /** Over line numbers only (core `headerWithDivider`). */
    headerDivider: {
      borderBottomWidth: a.tokens.size.borderWidth,
      borderBottomColor: separatorColor(a),
    },
    headerCollapsed: {borderBottomWidth: 0},
    headerTitle: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
      flexGrow: 1,
      flexShrink: 1,
    },
    title: {...headerWords, flexShrink: 1},
    language: headerWords,
    endContent: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: a.tokens.space.s1,
      flexShrink: 0,
    },
    sideColumn: {
      paddingTop: a.tokens.space.s1_5,
      paddingEnd: a.tokens.space.s2,
    },
    bodyRow: {flexDirection: 'row', alignItems: 'flex-start'},
    /** The column beside the end content that holds (and scrolls) the lines. */
    bodyColumn: {flexGrow: 1, flexShrink: 1},
    /**
     * `fill`: the column takes the width the block is given and adds none of its own, so the horizontal scroller's
     * content — the longest line — never widens the surface, its header or its Copy button (visual audit G4, VA-8: the
     * block measured 572 pt, Copy at x 582 on a 402 pt screen). `width: 0` and not `flexBasis: 0`: Yoga ignores a flex
     * basis when the row's own width is not yet known (a shrink-wrapping parent measuring its content) and measures the
     * content instead, while a `width` is always the basis; `flexGrow` then fills whatever width the row is given.
     * `content` keeps core's fit-content: as wide as the longest line, never wider than its parent (`maxWidth: '100%'`).
     */
    bodyColumnFill: {width: 0, minWidth: 0},
    /** Under a header without line numbers (core `codeWrapperCompact`): the code pulls up by `space.s2`. */
    bodyCompact: {marginTop: -space.s2},
    body: {paddingVertical: space.s3, flexGrow: 1, flexShrink: 1},
    line: {flexDirection: 'row', paddingHorizontal: space.s4},
    lineWrapped: {flexShrink: 1},
    highlighted: {backgroundColor: c.accentMuted},
    code: {
      md: code,
      sm: {
        ...code,
        fontSize: smSize,
        lineHeight: Math.round(smSize * ratio * 100) / 100,
      } as TextStyle,
    },
    gutter: {paddingEnd: space.s3},
    glyph: {paddingEnd: space.s1, color: c.textSecondary},
    textWrapped: {flexShrink: 1},
    /** scrollable: the block fills its parent; its own ScrollView fills the block. */
    scrollContainer: {flex: 1, alignSelf: 'stretch'},
    scrollContainerView: {flex: 1},
    /** The width ruler (the longest line): laid out for its width, drawn at no height. */
    ruler: {height: 0, overflow: 'hidden'},
  };
});
