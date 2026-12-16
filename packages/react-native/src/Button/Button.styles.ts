// Copyright (c) Meta Platforms, Inc. and affiliates.

// Button styles (rn-library.md section 4; proposal B §2.2). The only Button file with visual values; IconButton
// reuses these tables and adds its square sizes. Heights are the theme's element sizes grown with the text size
// (`a.scaled`), so a label never clips at large text; the hit floor is met by hitSlop, not by changing the look.
import {destructiveFill} from '../theme/contrast';
import type {TextStyle, ViewStyle} from 'react-native';
import type {SlotSize} from '../internal/size';
import {shadowStyle} from '../platform/shadowStyle';
import type {SpinnerProps} from '../Spinner/Spinner';
import {createStyles} from '../styles/createStyles';
import type {ColorValue} from '../theme/generated/Tokens';
import {textStyle} from '../theme/typography';
import type {ButtonCoreProps} from './Button.contract';

export type ButtonVariant = NonNullable<ButtonCoreProps['variant']>;
export type ButtonSize = NonNullable<ButtonCoreProps['size']>;

/** Core contract (Button/IconButton `icon`): an icon with no explicit size is sm in sm/md buttons, md in lg. */
export const BUTTON_ICON_SLOT: Readonly<Record<ButtonSize, SlotSize>> = {
  sm: 'sm',
  md: 'sm',
  lg: 'md',
};
/** The loading ring that takes the icon's place: the ring diameter nearest the slot's icon size. */
export const BUTTON_SPINNER_SIZE: Readonly<
  Record<ButtonSize, NonNullable<SpinnerProps['size']>>
> = {sm: 'md', md: 'md', lg: 'lg'};

/**
 * Android's default (md) button height when the theme sets no Button md height of its own (`size.buttonMd`): Material
 * 3's 40 dp common button (core's md token is 32, iOS keeps it; the Android floor grows with the text size as the token
 * does). Its touch target still pads to 48 dp (useHitSlop).
 */
export const ANDROID_MD_BUTTON_HEIGHT = 40;

/**
 * A glass button's capsule (surface="glass"): at least the touch target tall (grown with the text), 16 either side and 6
 * between the icon and the words — the system's glass text buttons over media (iOS 26).
 */
export const GLASS_BUTTON_PADDING = 16;
export const GLASS_BUTTON_GAP = 6;

export const useButtonStyles = createStyles(a => {
  const c = a.tokens.color;
  const {space, size} = a.tokens;
  const words = (color: ColorValue): TextStyle & {color: ColorValue} => ({
    color,
  });
  return {
    root: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: a.tokens.radius.element,
    },
    // Core `styles.base`: `spacing-3` inline padding and a `spacing-2` gap at every size; the sizes differ only in height.
    // Block padding is replaced by centring in the (text-scaled) element height.
    size: {
      sm: {
        minHeight: a.scaled(size.elementSm),
        paddingHorizontal: space.s3,
        paddingVertical: space.s0_5,
        gap: space.s2,
      },
      md: {
        minHeight: a.scaled(size.elementMd),
        paddingHorizontal: space.s3,
        paddingVertical: space.s0_5,
        gap: space.s2,
      },
      lg: {
        minHeight: a.scaled(size.elementLg),
        paddingHorizontal: space.s3,
        paddingVertical: space.s1,
        gap: space.s2,
      },
    } satisfies Record<ButtonSize, ViewStyle>,
    /**
     * Button's own md (Button only: ToggleButton, menu triggers and IconButton keep `size.md`): the theme's
     * `size.buttonMd` when it sets one (Neutral on phones, 34.333), else `elementMd`.
     */
    mdButton: {
      minHeight: a.scaled(size.buttonMd ?? size.elementMd),
      paddingHorizontal: space.s3,
      paddingVertical: space.s0_5,
      gap: space.s2,
    } satisfies ViewStyle,
    /** Button's own md on Android: the theme's `size.buttonMd` when it sets one, else ANDROID_MD_BUTTON_HEIGHT. */
    mdAndroid: {
      minHeight: a.scaled(size.buttonMd ?? ANDROID_MD_BUTTON_HEIGHT),
      paddingHorizontal: space.s3,
      paddingVertical: space.s0_5,
      gap: space.s2,
    } satisfies ViewStyle,
    fill: {
      primary: {backgroundColor: c.accent},
      secondary: {backgroundColor: c.neutral},
      ghost: {backgroundColor: 'transparent'},
      // Core `variants.destructive`: the solid `error` fill with `onError` words.
      destructive: {backgroundColor: destructiveFill(a)},
    } satisfies Record<ButtonVariant, ViewStyle>,
    disabledFill: {
      primary: {backgroundColor: c.backgroundMuted},
      secondary: {backgroundColor: c.backgroundMuted},
      ghost: {backgroundColor: 'transparent'},
      destructive: {backgroundColor: c.backgroundMuted},
    } satisfies Record<ButtonVariant, ViewStyle>,
    words: {
      primary: words(c.onAccent),
      secondary: words(c.textPrimary),
      ghost: words(c.textPrimary),
      destructive: words(c.onError),
    },
    disabledWords: words(c.textDisabled),
    // Core: the `label` size and leading in the medium weight (`--font-weight-medium`), not the label role's weight.
    label: {
      ...textStyle(a, 'label'),
      ...a.fonts.resolve(
        a.tokens.font.family.body,
        a.tokens.font.weight.medium,
      ),
      flexShrink: 1,
    },
    /** A label free to wrap (not in a compact place): its lines are centred, as SwiftUI's bordered buttons centre theirs. */
    wrappedLabel: {textAlign: 'center'},
    /** IconButton `count` (library addition): the label's type with tabular figures, never shrunk. */
    count: {fontVariant: ['tabular-nums'], flexShrink: 0},
    // Keeps the label's width while the loading ring is drawn over it (no size change).
    concealedLabel: {color: 'transparent'},
    loadingOverlay: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      end: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    shadow: {
      none: {},
      low: shadowStyle(a.tokens.shadow.low),
      med: shadowStyle(a.tokens.shadow.med),
      high: shadowStyle(a.tokens.shadow.high),
    },
    // Hardware-keyboard focus ring (RN 0.77+ outline styles); destructive buttons use the error colour (core `color-error`).
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
    },
    destructiveFocusRing: {outlineColor: c.error},
    // `width`: content never grows past its container and may shrink (the label wraps; in a compact place it
    // truncates); fill takes the line.
    placement: {
      rowContent: {flexShrink: 1, minWidth: 0},
      rowFill: {flexGrow: 1, flexShrink: 1},
      columnContent: {alignSelf: 'flex-start', maxWidth: '100%'},
      columnContentAligned: {maxWidth: '100%'},
      columnFill: {alignSelf: 'stretch'},
    },
  };
});
