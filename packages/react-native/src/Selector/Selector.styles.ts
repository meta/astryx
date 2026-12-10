// Copyright (c) Meta Platforms, Inc. and affiliates.

// Selector family styles (rn-library.md section 4; proposal B §2.2). The field column, the bordered control box (border,
// opaque fill, element height per size, focus ring, status border, disabled fill) and the label block are the field
// family's shared table (`useFieldStyles`, B07). This table adds what the selector family draws on top of it, and is
// shared by Selector, SelectorOption, MultiSelector, ComplexSelector, the typeahead results and PowerSearch:
// - the trigger: core's trigger container pads the field box `space.s3` inline at every variant (`styles.triggerContainer`)
//   and spaces the trigger's own parts `space.s2` (`styles.trigger`); the value is label-size type at the normal weight
//   (core sets only the size; the ghost and secondary label weight is `font.weight.medium`);
// - the trigger variants: `input` is the field box; `secondary` and `ghost` take Button's secondary/ghost fills
//   (`color.neutral` / transparent) and drop the border (core `borderWidth: 0`), as core says they match those buttons;
// - the option panel: core pads the listbox `space.s1`; here the block padding is the panel's and the inline inset is
//   each child's own `space.s1` margin (the search row above the list spans the panel edge to edge). Rows are at least
//   the platform floor tall (finger-sized rows in a touch list) with core's `space.s2` inline padding at every size;
//   section headings, dividers and the empty message use core's `sectionHeading`/`divider`/`emptyState` values;
// - the popup list height cap: 320 dp. Core's popup CSS is not vendored, so this value is the library's.
import type {TextStyle, ViewStyle} from 'react-native';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {createStyles} from '../styles/createStyles';
import type {ColorValue} from '../theme/generated/Tokens';
import {singleLineInputText, textStyle} from '../theme/typography';

export type SelectorVariant = 'input' | 'secondary' | 'ghost';
export type SelectorSize = 'sm' | 'md' | 'lg';

/** Core anatomy: the disclosure chevron, the search magnifier, the create row's mark. */
export const SELECTOR_ICONS = {
  chevron: 'chevronDown',
  search: 'search',
} as const;
/** The option panel's height cap in dp (library value; core's popup CSS is not vendored). */
export const SELECTOR_LIST_MAX_HEIGHT = 320;
/**
 * Item density per control size. Core's option rows pad `space.s2` inline at every size and scale only the block
 * padding (`space.s1`/`s1_5`/`s2`); the rows here are at least the touch floor tall, which replaces that block padding,
 * so every size draws Item's balanced frame (`space.s2` padding, `space.s2` gap).
 */
export const SELECTOR_ROW_DENSITY = {
  sm: 'balanced',
  md: 'balanced',
  lg: 'balanced',
} as const;
/** Indicator size per control size: the check and the checkbox follow the row's text. */
export const SELECTOR_INDICATOR_SIZE = {sm: 'sm', md: 'sm', lg: 'md'} as const;

export const useSelectorStyles = createStyles(a => {
  const c = a.tokens.color;
  const sp = a.tokens.space;
  const words = (color: ColorValue): TextStyle & {color: ColorValue} => ({
    color,
  });
  // Option-row words (laid over Item's label through ItemLabelStyleContext): core's items set label-size type; the weight
  // is normal, medium on a selected row (`itemSelected`) and on every MultiSelector row (`styles.item`).
  const labelType = textStyle(a, 'label');
  const optionWords = (
    weight: typeof a.tokens.font.weight.normal,
  ): TextStyle => ({
    fontSize: labelType.fontSize,
    lineHeight: labelType.lineHeight,
    ...a.fonts.resolve(a.tokens.font.family.body, weight),
  });
  // Core `styles.triggerContainer`: `space.s3` inline over the field box's `space.s2`, at every variant.
  const container = {paddingHorizontal: sp.s3};
  return {
    variant: {
      input: container,
      secondary: {...container, borderWidth: 0, backgroundColor: c.neutral},
      ghost: {...container, borderWidth: 0, backgroundColor: 'transparent'},
    } satisfies Record<SelectorVariant, ViewStyle>,
    variantDisabled: {
      input: {},
      secondary: {backgroundColor: c.backgroundMuted},
      ghost: {backgroundColor: 'transparent'},
    } satisfies Record<SelectorVariant, ViewStyle>,
    /** The control's wrapper: an in-place surface (no LayerProvider) is positioned against it. */
    anchor: {alignSelf: 'stretch'},
    /**
     * The accessible trigger element inside the box: start icon, value, spinner. It grows into a box that has a width
     * and shrinks (ellipsis) when the box is narrower than its words, but its basis is its content (`auto`, not 0): in a
     * parent that sizes the box to its content (a centred stage, a row) a 0 basis collapsed the trigger to nothing, so the
     * placeholder and the selected value never showed and the control was a bare chevron.
     */
    trigger: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: sp.s2,
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: 'auto',
      minWidth: 0,
      alignSelf: 'stretch',
    },
    // Core `styles.triggerContainer`: label-size type; the weight stays normal (core sets only the size).
    valueText: {
      ...textStyle(a, 'label'),
      ...a.fonts.resolve(
        a.tokens.font.family.body,
        a.tokens.font.weight.normal,
      ),
      color: c.textPrimary,
      flexShrink: 1,
    },
    /** Core `triggerGhost`/`triggerSecondary`: the label weight of the matching buttons. Drawn over `valueText`. */
    variantText: {
      input: {},
      secondary: a.fonts.resolve(
        a.tokens.font.family.body,
        a.tokens.font.weight.medium,
      ),
      ghost: a.fonts.resolve(
        a.tokens.font.family.body,
        a.tokens.font.weight.medium,
      ),
    } satisfies Record<SelectorVariant, TextStyle>,
    placeholderText: words(c.textSecondary),
    disabledText: words(c.textDisabled),
    valueRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: sp.s1,
      flexShrink: 1,
      minWidth: 0,
      paddingVertical: sp.s0_5,
    },
    chevron: words(c.iconSecondary),
    chevronDisabled: words(c.iconDisabled),
    grouped: {flexGrow: 1, flexShrink: 1, minWidth: 0, alignSelf: 'stretch'},

    panel: {paddingVertical: sp.s1},
    /** Doc-site examples only: the iOS pop-up list drawn over its control (Selector.examples, internal/ListPreview). */
    sample: {
      over: {position: 'relative'},
      under: {position: 'absolute', top: 0, start: 0, end: 0},
    },
    list: {maxHeight: SELECTOR_LIST_MAX_HEIGHT},
    /** The list in a surface capped to the room above the keyboard: it gives up height before the search row does. */
    listShrinks: {flexShrink: 1},
    sheetList: {flexGrow: 0},
    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: sp.s1_5,
      minHeight: MIN_TOUCH_TARGET,
      paddingHorizontal: sp.s3,
      borderBottomWidth: a.tokens.size.borderWidth,
      borderBottomColor: a.border(),
    },
    searchIcon: words(c.iconSecondary),
    // iOS: no line height on the one-line input (theme/typography singleLineInputText): it would set the typed line low.
    searchInput: {
      ...singleLineInputText(textStyle(a, 'body')),
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 0,
      margin: 0,
      paddingVertical: 0,
      paddingHorizontal: 0,
    },
    searchPlaceholder: words(c.textSecondary),
    row: {
      minHeight: MIN_TOUCH_TARGET,
      justifyContent: 'center',
      marginHorizontal: sp.s1,
      borderRadius: a.tokens.radius.element,
    },
    rowFocused: {
      outlineStyle: 'solid',
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
    },
    // Core `sectionHeading` (`space.s1` block, `space.s2` inline) inside the listbox's `space.s1` inset.
    heading: {
      ...textStyle(a, 'supporting'),
      color: c.textSecondary,
      paddingHorizontal: sp.s2,
      paddingVertical: sp.s1,
      marginHorizontal: sp.s1,
    },
    divider: {
      height: a.tokens.size.borderWidth,
      backgroundColor: a.border(),
      marginVertical: sp.s1,
      marginHorizontal: sp.s1,
    },
    // Core `emptyState`: `space.s3` padding, label-size words (normal weight) in `color.textSecondary`.
    empty: {
      ...textStyle(a, 'label'),
      ...a.fonts.resolve(
        a.tokens.font.family.body,
        a.tokens.font.weight.normal,
      ),
      color: c.textSecondary,
      padding: sp.s3,
      marginHorizontal: sp.s1,
    },
    /** Typeahead results (core BaseTypeahead `groupHeading`/`emptyState`), drawn over `heading`/`empty`. */
    typeaheadHeading: {paddingTop: sp.s2},
    typeaheadEmpty: {...textStyle(a, 'supporting'), color: c.textSecondary},
    loading: {alignItems: 'center', paddingVertical: sp.s3},
    optionLabel: optionWords(a.tokens.font.weight.normal),
    optionLabelMedium: optionWords(a.tokens.font.weight.medium),
    /** Core MultiSelector `itemSizeStyles.sm`: `space.s1` inline (laid over Item's frame through ItemInlineInsetContext). */
    multiRowSm: {paddingHorizontal: sp.s1},
    /** SelectorOption's own content: icon, words, end content. */
    optionIcon: words(c.iconSecondary),
    optionIconDisabled: words(c.iconDisabled),
  };
});
