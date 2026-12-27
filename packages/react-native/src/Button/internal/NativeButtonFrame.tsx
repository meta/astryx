// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Button/internal/NativeButtonFrame.tsx
 * @input Button's resolved props and the engine's native Button (platform/presentation `useNativeControl('Button')`)
 * @output The OS button (UIButton.Configuration on iOS, a Material 3 button on Android through the platform package)
 *   carrying Button's semantics: press → onClick then `href`, link role, disabled, busy (presses ignored unless
 *   interruptible, "loading" announced), icon, width placement, the tooltip and a wrapping Tooltip as the hint
 * @position Button renders it when `presentation` resolves to native (Button.tsx). The engine maps variant, size and
 *   the floating hint (`elevation` set → glass on iOS 26+) to its system styles; the theme's accent is the tint.
 *
 * Not carried to the OS button (README "Native controls", docs/parity/web-parity.md): the tooltip's long-press bubble
 * (the hint keeps the words), theme component overrides, press shrink and the drawn focus ring (the platform draws its
 * own focus), and `elevation`'s shadow depth (one floating style). A Button inside a connected group (ButtonGroup,
 * InputGroup) stays default so the group keeps its seams. Which theme tokens reach it is the platform's token-reach
 * map (its README, "Theme tokens that reach the native views"); an app override outside them warns once in development
 * (platform/presentation/tokenReach.ts).
 */
import React from 'react';
import type {RNBaseProps} from '../../contract/base';
import {composeLabel, useAnnounceOnChange} from '../../internal/a11y';
import {baseTargetProps} from '../../internal/base';
import {isAcceptedHref} from '../../internal/href';
import {useOpenURL} from '../../internal/link';
import {pressHint, useWrappedTooltipHint} from '../../internal/tooltip';
import {useStrings} from '../../i18n/strings';
import type {NativeButtonHostProps} from '../../platform/presentation/controls';
import {useTokenReachWarnings} from '../../platform/presentation/tokenReach';
import {useParentStack} from '../../Stack/internal/StackFrame';
import {parentStretches} from '../../Stack/internal/selfAlign';
import {useAstryxContextValue} from '../../theme/internal/state';
import {useAstryx} from '../../theme/useAstryx';
import type {ButtonCoreProps} from '../Button.contract';
import {useButtonStyles} from '../Button.styles';

type Given<K extends keyof ButtonCoreProps> = {
  [P in K]-?: ButtonCoreProps[P] | undefined;
};
type Resolved = Required<
  Pick<
    ButtonCoreProps,
    | 'label'
    | 'variant'
    | 'size'
    | 'elevation'
    | 'isLoading'
    | 'isInterruptible'
    | 'isDisabled'
  >
> &
  Given<'icon' | 'width' | 'tooltip' | 'onClick' | 'href'>;

export interface NativeButtonFrameProps extends Resolved {
  Native: React.ComponentType<NativeButtonHostProps>;
  /** The spoken name, in place of the label (`accessibilityLabel`). */
  name?: string;
  /** The accessibility hint, in place of the tooltip's (`accessibilityHint`). */
  hint?: string;
  base: RNBaseProps;
}

export function NativeButtonFrame({
  Native,
  label,
  variant,
  size,
  elevation,
  isLoading,
  isInterruptible,
  isDisabled,
  icon,
  width,
  tooltip,
  onClick,
  href,
  name,
  hint: ownHint,
  base,
}: NativeButtonFrameProps): React.JSX.Element {
  const a = useAstryx();
  // The theme's own native default for the button's corners (iOS Default keeps UIKit's; themeNative.ts).
  const buttonShape =
    useAstryxContextValue().inputs.theme.native?.buttonShape ?? 'theme';
  const s = useButtonStyles();
  const strings = useStrings();
  const openURL = useOpenURL();
  const stack = useParentStack();
  const wrappedHint = useWrappedTooltipHint();
  useAnnounceOnChange(isLoading ? strings.loading : undefined);
  // The theme reaches the system button through the accent, its ink, the error colour (Android) and the element radius
  // (the platform's token-reach map); an app override beyond those is said once in development.
  useTokenReachWarnings({
    control: 'NativeButton',
    component: 'Button',
    isNative: true,
  });

  const isBlocked = isDisabled || (isLoading && !isInterruptible);
  const isLink = href !== undefined && !isDisabled && isAcceptedHref(href);
  const onPress = () => {
    if (isBlocked) {
      return;
    }
    onClick?.();
    if (isLink) {
      openURL(href);
    }
  };
  const inRow = stack?.flow === 'row';
  const placement =
    width === 'fill'
      ? inRow
        ? s.placement.rowFill
        : s.placement.columnFill
      : inRow
        ? s.placement.rowContent
        : parentStretches(stack)
          ? s.placement.columnContent
          : s.placement.columnContentAligned;
  const baseProps = baseTargetProps(base);
  const hint = ownHint ?? pressHint(tooltip, wrappedHint, label);

  return (
    <Native
      label={label}
      variant={variant}
      size={size}
      buttonStyle={elevation === 'none' ? 'standard' : 'glass'}
      {...(icon !== undefined ? {icon} : null)}
      isLoading={isLoading}
      isDisabled={isDisabled}
      width={width ?? 'content'}
      tint={a.tokens.color.accent}
      tintForeground={a.tokens.color.onAccent}
      destructiveTint={a.tokens.color.error}
      colorScheme={a.mode}
      cornerStyle={buttonShape}
      onPress={onPress}
      accessibilityLabel={name ?? composeLabel(strings, [label])}
      {...(hint !== undefined ? {accessibilityHint: hint} : null)}
      accessibilityRole={isLink ? 'link' : 'button'}
      // The busy word is the element's value while loading (the platform's button carries no words of its own).
      {...(isLoading ? {accessibilityValue: {text: strings.loading}} : null)}
      {...(baseProps.testID !== undefined ? {testID: baseProps.testID} : null)}
      {...(baseProps.nativeID !== undefined
        ? {nativeID: baseProps.nativeID}
        : null)}
      style={[placement, baseProps.style]}
    />
  );
}
