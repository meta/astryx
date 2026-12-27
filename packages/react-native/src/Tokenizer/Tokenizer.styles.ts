// Copyright (c) Meta Platforms, Inc. and affiliates.

// Tokenizer styles (rn-library.md section 4; proposal B §2.2). The control box is B07's field box (border, fill, height
// per size, focus ring, status, disabled); the tokens are B08's Token at the field's size (pills TOKEN_HEIGHT_INSET shorter
// than the field box of that size). This table adds the token flow (wrapping, space.s1 gaps and block padding), the collapsed
// single line of `tokenOverflowBehavior`, the input's minimum width beside tokens (space.s12), the "+N" words (core
// `overflowText`: supporting, textSecondary, space.s1 inline), and the suggestion menu: core's popover surface
// (`color.backgroundPopover`, `radius.container`, `shadow.low`, no border) around BaseTypeahead's `space.s1` dropdown
// padding; its empty words take BaseTypeahead's `emptyState` (`space.s3` padding, supporting, textSecondary).
// The touch sheet's field (sheet presentation, as core's TokenizerBottomSheet) is the same box holding one press target: its
// display-only tokens wrap in the token flow, as the inline field's do (core: the field wraps its tokens); the placeholder
// is body text in `color.textSecondary` (`color.textDisabled` while disabled); endContent keeps the box's end lane.
import {shadowStyle} from '../platform/shadowStyle';
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

export const useTokenizerStyles = createStyles(a => {
  const t = a.tokens;
  const c = t.color;
  return {
    flow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: t.space.s1,
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 0,
      paddingVertical: t.space.s1,
    },
    collapsed: {flexWrap: 'nowrap', overflow: 'hidden'},
    tokenCell: {flexShrink: 0, maxWidth: '100%'},
    hiddenToken: {display: 'none'},
    input: {minWidth: t.space.s12},
    inputCollapsed: {minWidth: t.space.s8, flexGrow: 1},
    /** maxEntries reached: core hides the input; it stays mounted with no width so the field keeps its named element. */
    inputFull: {minWidth: 0, width: 0, flexGrow: 0},
    more: {
      ...textStyle(a, 'supporting'),
      color: c.textSecondary,
      flexShrink: 0,
      paddingHorizontal: t.space.s1,
    },
    menu: {
      backgroundColor: c.backgroundPopover,
      borderRadius: t.radius.container,
      padding: t.space.s1,
      ...shadowStyle(t.shadow.low),
    },
    menuInPlace: {marginTop: t.space.s1, alignSelf: 'stretch'},
    menuInLayer: {position: 'absolute'},
    menuMeasuring: {position: 'absolute', top: 0, start: 0, opacity: 0},
    empty: {
      ...textStyle(a, 'supporting'),
      color: c.textSecondary,
      padding: t.space.s3,
    },
    /** Core BaseTypeahead `itemSizeStyles.md`: `space.s1_5` block over Item's balanced frame (ItemInlineInsetContext). */
    menuRowMd: {paddingVertical: t.space.s1_5},
    /** The sheet field's trigger starts from its tokens' own width, then grows and shrinks (a 0 basis collapsed them in a content-sized box). */
    trigger: {
      flexDirection: 'row',
      alignItems: 'center',
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: 'auto',
      minWidth: 0,
      alignSelf: 'stretch',
    },
    placeholder: {
      ...textStyle(a, 'body'),
      color: c.textSecondary,
      flexShrink: 1,
    },
    placeholderDisabled: {color: c.textDisabled},
    /** The menu's gap from the field and its distance from the layer's safe edges. */
    menuOffset: {gap: t.space.s1, margin: t.space.s2},
  };
});
