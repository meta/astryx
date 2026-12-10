// Copyright (c) Meta Platforms, Inc. and affiliates.

// Chip styles (rn-library.md section 4; proposal B §2.2). Shape: `radius.element`; heights grow with the text size
// (sm/md/lg = `a.scaled(space.s6/s7/s8)`), padding `space.s2/s2/s3`. Variants: filter and assist are outlined
// (`a.border()`, `size.borderWidth`) on no fill; a selected filter chip fills with `color.accentMuted`, outlined in
// `color.accent`, and shows a check; suggestion is tonal (`color.backgroundMuted`, no outline); input is Token's look
// (`color.backgroundMuted`) with a remove button. Words `color.textPrimary` (supporting type; lg label type), the
// leading icon `color.iconSecondary` (assist: `color.iconAccent`). Disabled: `color.textDisabled` words and icon on the
// variant's resting shape — never opacity.
import type {TextStyle, ViewStyle} from 'react-native';
import {createStyles} from '../../styles/createStyles';
import type {ColorValue} from '../../theme/generated/Tokens';
import {textStyle} from '../../theme/typography';
import type {TokenChipCoreProps} from '../Token';
import {selectionFill} from '../../internal/selection';

export type ChipVariant = NonNullable<TokenChipCoreProps['variant']>;
export type ChipSize = NonNullable<TokenChipCoreProps['size']>;

export const useChipStyles = createStyles(a => {
  const {color: c, space, radius, size} = a.tokens;
  const outline: ViewStyle = {
    borderWidth: size.borderWidth,
    borderColor: a.border(),
    backgroundColor: 'transparent',
  };
  return {
    root: {
      flexDirection: 'row',
      alignItems: 'center',
      flexShrink: 1,
      maxWidth: '100%',
      borderRadius: radius.element,
    },
    content: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s1,
      flexShrink: 1,
      alignSelf: 'stretch',
    },
    /**
     * A pressable chip's press target is the whole chip: it carries the chip's inline padding (the root drops it) and
     * its corner, so the press fill and the Android ripple's clip cover the chip edge to edge with its own corners (a
     * remove button keeps the trailing padding on the root). The outlined chip's fill sits inside its border, so its
     * corner is the concentric one.
     */
    pressTarget: {borderRadius: radius.element},
    pressTargetOutlined: {
      borderRadius: Math.max(0, radius.element - size.borderWidth),
    },
    rootPressable: {paddingStart: 0, paddingEnd: 0},
    rootPressableRemovable: {paddingStart: 0},
    size: {
      sm: {minHeight: a.scaled(space.s6), paddingHorizontal: space.s2},
      md: {minHeight: a.scaled(space.s7), paddingHorizontal: space.s2},
      lg: {minHeight: a.scaled(space.s8), paddingHorizontal: space.s3},
    } satisfies Record<ChipSize, ViewStyle>,
    contentPad: {
      sm: {paddingHorizontal: space.s2},
      md: {paddingHorizontal: space.s2},
      lg: {paddingHorizontal: space.s3},
    } satisfies Record<ChipSize, ViewStyle>,
    contentPadRemovable: {
      sm: {paddingStart: space.s2},
      md: {paddingStart: space.s2},
      lg: {paddingStart: space.s3},
    } satisfies Record<ChipSize, ViewStyle>,
    /** Before a remove button the target's trailing corners are square: its fill meets the remove target, mid-chip. */
    pressTargetRemovable: {borderTopEndRadius: 0, borderBottomEndRadius: 0},
    shape: {
      filter: outline,
      assist: outline,
      suggestion: {backgroundColor: c.backgroundMuted},
      input: {backgroundColor: c.backgroundMuted},
    } satisfies Record<ChipVariant, ViewStyle>,
    selected: {backgroundColor: selectionFill(a), borderColor: c.accent},
    label: {
      sm: textStyle(a, 'supporting'),
      md: textStyle(a, 'supporting'),
      lg: textStyle(a, 'label'),
    } satisfies Record<ChipSize, TextStyle>,
    labelBox: {flexShrink: 1},
    /** endContent sits on the label's centre line: a part that pins itself to the top of its parent (Badge) did not (example audit A1). */
    end: {alignSelf: 'center', flexShrink: 0},
    words: {color: c.textPrimary} as TextStyle & {color: ColorValue},
    disabledWords: {color: c.textDisabled} as TextStyle & {color: ColorValue},
    icon: {color: c.iconSecondary} as {color: ColorValue},
    assistIcon: {color: c.iconAccent} as {color: ColorValue},
    remove: {
      marginStart: space.s0_5,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    focusRing: {
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
      outlineStyle: 'solid',
    },
  };
});
