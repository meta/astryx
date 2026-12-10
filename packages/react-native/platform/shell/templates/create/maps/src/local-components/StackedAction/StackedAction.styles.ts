// Copyright (c) Meta Platforms, Inc. and affiliates.

// `color.accent` with `onAccent`; `secondary`: `color.neutral` with `textPrimary`; disabled: `backgroundMuted` with
// `textDisabled`, never opacity); a pressed toggle draws the primary pair. The tile is `radius.element`, `space.s2`
// padding, `space.s1` between the icon and the words, at least `size.elementLg` tall grown with the text size; the words
// are the label size in core Button's medium weight, centred. `fill` takes an equal share of the row (basis 0).
import type {TextStyle, ViewStyle} from 'react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {textStyle} from '@astryxdesign/react-native';
import type {StackedActionCoreProps} from './StackedAction.contract';

type Variant = NonNullable<StackedActionCoreProps['variant']>;

export const useStackedActionStyles = createStyles(a => {
  const c = a.tokens.color;
  const {space, size, radius} = a.tokens;
  return {
    root: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: space.s1,
      paddingVertical: space.s2,
      paddingHorizontal: space.s2,
      borderRadius: radius.element,
      minHeight: a.scaled(size.elementLg),
    } satisfies ViewStyle,
    width: {
      content: {alignSelf: 'flex-start'},
      fill: {flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0},
    } satisfies Record<NonNullable<StackedActionCoreProps['width']>, ViewStyle>,
    fill: {
      primary: {backgroundColor: c.accent},
      secondary: {backgroundColor: c.neutral},
    } satisfies Record<Variant, ViewStyle>,
    disabledFill: {backgroundColor: c.backgroundMuted} satisfies ViewStyle,
    ink: {
      primary: {color: c.onAccent},
      secondary: {color: c.textPrimary},
    } satisfies Record<Variant, TextStyle>,
    disabledInk: {color: c.textDisabled} satisfies TextStyle,
    label: {
      ...textStyle(a, 'label'),
      ...a.fonts.resolve(
        a.tokens.font.family.body,
        a.tokens.font.weight.medium,
      ),
      textAlign: 'center',
    } satisfies TextStyle,
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
    } satisfies ViewStyle,
  };
});
