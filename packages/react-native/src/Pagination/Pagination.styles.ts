// Copyright (c) Meta Platforms, Inc. and affiliates.

// Pagination styles (rn-library.md section 4; proposal B §2.2). The only Pagination file with visual values. Page and
// step controls are core's ghost Buttons: press targets of the element height (`size.elementSm` / `size.elementMd`,
// grown with text, at least that wide), `space.s3` inline padding (none on the square glyph-only controls, core
// `isIconOnly`), `radius.element`, label words in medium weight and
// `textPrimary` at both sizes (Button's type does not change with size); the current page fills with `color.neutral`
// (core `activePage`); previous/next glyphs `iconPrimary`; disabled draws `textDisabled` / `iconDisabled` (never
// opacity). Readouts: the count/compact words are core's Text body at size `sm` in `textSecondary`; the input variant's
// noun and total are label words (supporting for `sm`) in `textSecondary`; the ellipsis is the same type, centred in an
// element-wide slot. Dots: `space.s2` circles (`space.s1_5` for `sm`), `color.accent` current, `color.neutral` others,
// `space.s1` apart (the touch area is hitSlop, not padding). The page box is B07's NumberInput and the page-size
// control B13's Selector, each in a column two or three element heights wide. Gaps: `space.s1` between controls and
// in the input group; `space.s4` between the page-size selector and the controls.
import type {TextStyle, ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle, typeSize} from '../theme/typography';
import type {PaginationCoreProps} from './Pagination.contract';

export type PaginationSize = NonNullable<PaginationCoreProps['size']>;

export const usePaginationStyles = createStyles(a => {
  const {color: c, space, size, radius} = a.tokens;
  const words = {
    sm: textStyle(a, 'supporting'),
    md: textStyle(a, 'label'),
  } satisfies Record<PaginationSize, TextStyle>;
  const height = {sm: a.scaled(size.elementSm), md: a.scaled(size.elementMd)};
  return {
    root: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: space.s4,
    },
    controls: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s1,
      flexWrap: 'wrap',
    },
    button: {
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.element,
      paddingHorizontal: space.s3,
    },
    buttonSize: {
      sm: {minWidth: height.sm, height: height.sm},
      md: {minWidth: height.md, height: height.md},
    } satisfies Record<PaginationSize, ViewStyle>,
    /**
     * A glyph-only control (previous, next, first, last) is square, as core's icon-only ghost Button and IconButton are:
     * no inline padding, so it is the element height wide (A3 #40: the padded glyphs made the input row too wide for a
     * phone, and it folded its first/last buttons away).
     */
    glyphButton: {paddingHorizontal: 0},
    current: {backgroundColor: c.neutral},
    words: {
      sm: {...words.sm, color: c.textPrimary},
      md: {...words.md, color: c.textPrimary},
    } satisfies Record<PaginationSize, TextStyle>,
    /** A page button's number: Button's label type, medium (core ghost Button; `activePage` keeps medium). */
    pageWords: {
      ...textStyle(a, 'label'),
      ...fontWeights(a).body.medium,
      color: c.textPrimary,
    },
    currentWords: {color: c.textPrimary},
    disabledWords: {color: c.textDisabled},
    readout: {color: c.textSecondary},
    /** The count / compact readout: core Text body at size `sm` (`font.size.sm`, body leading), secondary. */
    info: {
      ...textStyle(a, 'body'),
      fontSize: typeSize(a, a.tokens.font.size.sm),
      color: c.textSecondary,
    },
    ellipsis: {color: c.textSecondary, textAlign: 'center'},
    ellipsisSize: {
      sm: {minWidth: height.sm},
      md: {minWidth: height.md},
    } satisfies Record<PaginationSize, TextStyle>,
    dotTarget: {alignItems: 'center', justifyContent: 'center'},
    /** Core's `50%` circle: half the dot's side, a circle in every theme (also where `radius.full` is square). */
    dot: {
      width: space.s2,
      height: space.s2,
      borderRadius: space.s2 / 2,
      backgroundColor: c.neutral,
    },
    dotSize: {
      sm: {width: space.s1_5, height: space.s1_5, borderRadius: space.s1_5 / 2},
      md: {},
    } satisfies Record<PaginationSize, ViewStyle>,
    dotCurrent: {backgroundColor: c.accent},
    dotDisabled: {backgroundColor: c.iconDisabled},
    dots: {flexDirection: 'row', alignItems: 'center', gap: space.s1},
    inputRow: {flexDirection: 'row', alignItems: 'center', gap: space.s1},
    // The page box and the page-size selector are library fields that fill their column; these fix the column width
    // (a field in a wrapping row has no width of its own). Library choices: a few digits, and a short size list.
    pageField: {
      sm: {width: a.scaled(size.elementSm * 2)},
      md: {width: a.scaled(size.elementMd * 2)},
    } satisfies Record<PaginationSize, ViewStyle>,
    pageSizeField: {
      sm: {width: a.scaled(size.elementSm * 3)},
      md: {width: a.scaled(size.elementMd * 3)},
    } satisfies Record<PaginationSize, ViewStyle>,
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
    },
  };
});
