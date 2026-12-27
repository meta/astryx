// Copyright (c) Meta Platforms, Inc. and affiliates.

// Markdown styles (rn-library.md section 4; proposal B §2.2). The only Markdown file with token-bound values. Inline
// marks, images and tables follow core Markdown.tsx (semibold strong, secondary struck words, `radius.element` images,
// a square grid table with `space.s2` cells and label-size secondary header words). The block rhythm is one gap from
// space tokens (core spaces blocks with per-kind margins): `default` density separates blocks by space.s4 and list
// items by s1, `compact` by s2 and s0_5. Prose reads the
// body type (textStyle); headings, code, quotes and dividers are B03/B08 components with their own tables. The
// task-list box is B06's CheckboxIndicator (sm); its column and the bullet column grow with the text size.
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {scaledLineHeight, textStyle} from '../theme/typography';

/** Bullet glyphs per list nesting level (core draws disc, circle, square through list-style-type). */
export const BULLETS = ['\u2022', '\u25E6', '\u25AA'] as const;

/** Frame ratio for a block image until the image reports its own size (then its intrinsic ratio is used). */
export const IMAGE_PLACEHOLDER_RATIO = 16 / 9;

/** The widest a table cell grows before its words wrap (a readable line in a phone-width column). */
export const TABLE_CELL_MAX_DP = 280;

export const useMarkdownStyles = createStyles(a => {
  const c = a.tokens.color;
  const s = a.tokens.space;
  const body = textStyle(a, 'body');
  return {
    root: {alignSelf: 'stretch', minWidth: 0},
    gap: {default: {gap: s.s4}, compact: {gap: s.s2}},
    /** Prose blocks are capped at `contentWidth` (applied beside these) and placed by `contentAlign`. */
    prose: {
      start: {width: '100%', alignSelf: 'flex-start'},
      center: {width: '100%', alignSelf: 'center'},
    },
    wide: {alignSelf: 'stretch'},
    paragraph: {...body, flexShrink: 1},
    // Core Markdown `styles.bold`: semibold; `styles.strikethrough` greys the struck words.
    strong: fontWeights(a).body.semibold,
    emphasis: {fontStyle: 'italic'},
    delete: {textDecorationLine: 'line-through', color: c.textSecondary},
    // Links inside a sentence are always underlined (core underlines them on hover and press only): a theme whose
    // accent is the text colour (Neutral) otherwise draws them exactly like the words around them (WCAG 1.4.1).
    link: {color: c.textAccent, textDecorationLine: 'underline'},
    linkPressed: {backgroundColor: c.overlayPressed},
    list: {default: {gap: s.s1}, compact: {gap: s.s0_5}},
    listLoose: {default: {gap: s.s3}, compact: {gap: s.s1_5}},
    item: {flexDirection: 'row', gap: s.s2, alignItems: 'flex-start'},
    /** The marker column is one body line tall so a bullet, number or box centres on the item's first line. */
    marker: {
      minWidth: a.scaled(s.s4),
      height: scaledLineHeight(a, 'body'),
      alignItems: 'flex-end',
      justifyContent: 'center',
    },
    markerText: {...body, color: c.textSecondary},
    itemContent: {flex: 1, flexShrink: 1, minWidth: 0},
    // Core: a grid Table with an outer `color.border` edge, square (border-collapse), cells `space.s2` on both axes,
    // header cells in the label size, semibold, textSecondary, on no fill.
    table: {
      borderWidth: a.tokens.size.borderWidth,
      borderColor: a.border(),
      overflow: 'hidden',
      flexGrow: 1,
    },
    /** Content-sized tables scroll sideways when wider than the column; a narrower one fills it. */
    tableScroll: {alignSelf: 'stretch', flexGrow: 0},
    tableScrollContent: {flexGrow: 1},
    row: {flexDirection: 'row'},
    rowDivider: {
      borderTopWidth: a.tokens.size.borderWidth,
      borderColor: a.border(),
    },
    headerRow: {},
    /** A cell takes its column's width (the widest cell's natural width), growing with the others when the table fills. */
    cell: {
      flexGrow: 1,
      flexShrink: 0,
      paddingVertical: s.s2,
      paddingHorizontal: s.s2,
    },
    /** The measuring pass: natural width, wrapped at the cap (a long sentence wraps rather than making a very wide column). */
    cellNatural: {flexGrow: 0, maxWidth: a.scaled(TABLE_CELL_MAX_DP)},
    cellDivider: {
      borderStartWidth: a.tokens.size.borderWidth,
      borderColor: a.border(),
    },
    cellAlign: {
      start: {alignItems: 'flex-start'},
      center: {alignItems: 'center'},
      end: {alignItems: 'flex-end'},
    },
    cellText: {...body, flexShrink: 1},
    cellTextCenter: {textAlign: 'center'},
    headerText: {
      ...textStyle(a, 'label'),
      ...fontWeights(a).body.semibold,
      color: c.textSecondary,
    },
    image: {width: '100%', borderRadius: a.tokens.radius.element},
    imageFallback: {...textStyle(a, 'supporting'), color: c.textSecondary},
  };
});
