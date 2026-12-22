// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * StackedAction — an action button with its icon above its label, for an equal-width action row.
 * @input label, icon, variant (primary | secondary), isPressed (a toggle), isDisabled, width (fill | content), onClick;
 *   id/isHidden
 * @output one press target read as a button named by `label` (a toggle button with its pressed state when `isPressed`
 *   is set), disabled announced; icon over words that wrap to two lines
 * @position a place card's Directions / Call / Save / Share row; under a header, as iOS Maps and Contacts draw theirs
 * RN/system control: none — React Native has no stacked button; the library Pressable (the shared press controller)
 *   with core Button's fills and the control press feedback (usePressFeedback: iOS overlay, Android ripple).
 * Composition: the icon and words take the variant's ink through SurroundingText; several in an HStack share the row.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import type {HostInstance} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {
  composeLabel,
  Icon,
  Pressable,
  SurroundingText,
  textRamp,
  toggleButtonAccessibility,
  useAstryx,
  usePressFeedback,
  useStrings,
} from '@astryxdesign/react-native';
import {noteActivation, useTargetAudit} from '@astryxdesign/react-native';
import {useHitSlop} from '../internal/copies';
import {baseTargetProps} from '../internal/base';
import type {StackedActionCoreProps} from './StackedAction.contract';
import {useStackedActionStyles} from './StackedAction.styles';
import {pressHandler} from '../internal/pressProps';

export type StackedActionProps = StackedActionCoreProps & RNBaseProps;

export function StackedAction({
  label,
  icon,
  variant = 'secondary',
  isPressed,
  isDisabled = false,
  width = 'fill',
  onClick: onClickProp,
  onPress,
  ...base
}: StackedActionProps): React.JSX.Element {
  const onClick = pressHandler(onPress, onClickProp);
  const s = useStackedActionStyles();
  const strings = useStrings();
  const feedback = usePressFeedback(useAstryx().tokens.radius.element);
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {
    component: 'StackedAction',
    ...(hitSlop ? {hitSlop} : null),
  });
  const [isFocused, setFocused] = React.useState(false);
  const look = isPressed === true ? 'primary' : variant;
  const ink = isDisabled ? s.disabledInk : s.ink[look];
  const toggle =
    isPressed !== undefined
      ? toggleButtonAccessibility({strings: strings, isPressed: isPressed})
      : null;
  const baseProps = baseTargetProps(base);
  return (
    <Pressable
      {...baseProps}
      ref={ref}
      hitSlop={hitSlop}
      onPress={() => {
        if (isDisabled) {
          return;
        }
        noteActivation(ref.current);
        onClick?.();
      }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(isDisabled
        ? {disabled: true}
        : {android_ripple: feedback.androidRipple})}
      accessibilityRole={toggle ? toggle.accessibilityRole : 'button'}
      accessibilityLabel={composeLabel(strings, [label])}
      accessibilityState={{...toggle?.accessibilityState, disabled: isDisabled}}
      {...(toggle?.accessibilityValue
        ? {accessibilityValue: toggle.accessibilityValue}
        : null)}
      style={[
        s.root,
        s.width[width],
        isDisabled ? s.disabledFill : s.fill[look],
        feedback.clip,
        isFocused && s.focusRing,
        baseProps.style,
      ]}>
      {state => (
        <>
          <SurroundingText color={ink.color}>
            <Icon icon={icon} color="inherit" size="md" />
            <RNText
              style={[s.label, ink]}
              numberOfLines={2}
              {...textRamp('label')}>
              {label}
            </RNText>
          </SurroundingText>
          {isDisabled ? null : feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}
StackedAction.astryxPart = 'StackedAction';
