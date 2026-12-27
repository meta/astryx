// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/CheckboxInput/internal/ChoicePressable.tsx
 * @input A choice control's role (checkbox or radio), accessible name and hint, checked state, disabled/blocked/busy
 *   flags, the disabled reason, the press handler, base props, style and the row it draws
 * @output The one element a screen reader reaches for a checkbox or radio row: a Pressable with the role, name,
 *   hint and `checked`/`disabled`/`busy` state, padded to the touch floor (useHitSlop), registered for the target
 *   audit, the platform's press feedback, a focus ring, and the long-press tooltip for a disabled reason
 * @position Shared by CheckboxInput, CheckboxListItem and RadioListItem (B10). A disabled control with a reason stays
 *   enabled for the long press and the hint (B03's Button rule, B07's fields) while presses are blocked.
 */
import React from 'react';
import {withInspectRef} from '../../platform/inspect/registry';
import {Pressable} from '../../platform/Pressable';
import type {HostInstance, StyleProp, ViewStyle} from 'react-native';
import {useTargetAudit} from '../../internal/a11y';
import type {BaseTargetProps} from '../../internal/base';
import {useTooltipTrigger} from '../../internal/tooltip';
import {useHitSlop} from '../../platform/hitTarget';
import {usePressFeedback} from '../../platform/usePressFeedback';
import {useAstryx} from '../../theme/useAstryx';
import {useCheckboxInputStyles} from '../CheckboxInput.styles';

export interface ChoicePressableProps {
  readonly component: string;
  readonly role: 'checkbox' | 'radio';
  readonly accessibilityLabel: string;
  readonly accessibilityHint?: string | undefined;
  readonly checked: boolean | 'mixed';
  readonly isDisabled: boolean;
  /** Presses do nothing (disabled, read-only, loading); the control may still be enabled for screen readers. */
  readonly isBlocked: boolean;
  readonly isBusy?: boolean;
  /** Shown on a long press while disabled; also keeps the control enabled for screen readers. The caller puts it in the hint. */
  readonly disabledMessage?: string | undefined;
  readonly onSelect: () => void;
  readonly baseProps: BaseTargetProps;
  readonly style: StyleProp<ViewStyle>;
  readonly children: React.ReactNode;
}

export function ChoicePressable(
  props: ChoicePressableProps,
): React.JSX.Element {
  const {
    component,
    role,
    accessibilityLabel,
    accessibilityHint,
    checked,
    isDisabled,
    isBlocked,
    isBusy = false,
    disabledMessage,
    onSelect,
    baseProps,
    style,
    children,
  } = props;
  const s = useCheckboxInputStyles();
  const a = useAstryx();
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {component, ...(hitSlop ? {hitSlop} : null)});
  const reason = isDisabled ? disabledMessage : undefined;
  const trigger = useTooltipTrigger(reason, ref);
  const feedback = usePressFeedback(a.tokens.radius.element);
  const [isFocused, setFocused] = React.useState(false);
  return (
    <Pressable
      {...baseProps}
      // After the spread: while the inspector records, the base props carry its ref; this keeps both.
      ref={withInspectRef(baseProps, ref)}
      hitSlop={hitSlop}
      onPress={() => {
        if (!isBlocked) {
          onSelect();
        }
      }}
      onLongPress={trigger.onLongPress}
      onPressOut={trigger.onPressOut}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(isDisabled && reason === undefined ? {disabled: true} : null)}
      {...(isBlocked ? null : {android_ripple: feedback.androidRipple})}
      accessible
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      {...(accessibilityHint ? {accessibilityHint} : null)}
      accessibilityState={{checked, disabled: isDisabled, busy: isBusy}}
      style={[style, isFocused && s.focusRing, baseProps.style]}>
      {state => (
        <>
          {children}
          {isBlocked ? null : feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}
