// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Chat/internal/CircleButton.tsx
 * @input name/hint, glyph (shared icon name), tone, size, disabled state, press handler, the owner's name, base props
 * @output One circular RN `Pressable` (role button): token fill and glyph colour per tone, disabled without opacity,
 *   padded to the platform floor with useHitSlop, registered with useTargetAudit and as the accessibility focus target
 * @position ChatSendButton (send/stop) and ChatDictationButton (the unavailable microphone). B03 IconButton was
 *   considered and not used: its frame keeps the element radius, and core's send/stop toggle is a circle.
 */
import React from 'react';
import {withInspectRef} from '../../platform/inspect/registry';
import {Pressable} from '../../platform/Pressable';
import type {HostInstance, TextStyle, ViewStyle} from 'react-native';
import {Icon} from '../../Icon/Icon';
import type {IconName} from '../../icons/registry';
import {useAccessibilityFocusTarget, useTargetAudit} from '../../internal/a11y';
import {SlotSizeContext} from '../../internal/size';
import {
  SurroundingText,
  type SurroundingTextValue,
} from '../../internal/surroundingText';
import {useHitSlop} from '../../platform/hitTarget';
import {usePressFeedback} from '../../platform/usePressFeedback';
import {useCircleButtonStyles} from './CircleButton.styles';

export interface CircleButtonProps {
  readonly label: string;
  readonly hint?: string | undefined;
  readonly icon: IconName;
  readonly tone: 'primary' | 'secondary' | 'ghost';
  readonly size: 'sm' | 'md';
  readonly isDisabled: boolean;
  readonly onClick?: (() => void) | undefined;
  readonly component: string;
  readonly part?: string;
  readonly baseProps: {
    testID?: string;
    nativeID?: string;
    style?: ViewStyle;
    accessibilityElementsHidden?: boolean;
    importantForAccessibility?: 'auto' | 'no-hide-descendants';
  };
}

export function CircleButton({
  label,
  hint,
  icon,
  tone,
  size,
  isDisabled,
  onClick,
  component,
  part,
  baseProps,
}: CircleButtonProps): React.JSX.Element {
  const s = useCircleButtonStyles();
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {
    component,
    ...(part !== undefined ? {part} : null),
    hitSlop,
  });
  useAccessibilityFocusTarget(ref);
  const feedback = usePressFeedback(s.radius.borderRadius);
  const [isFocused, setFocused] = React.useState(false);
  const glyph: TextStyle = isDisabled ? s.disabledGlyph : s.glyph[tone];
  const fill = isDisabled
    ? tone === 'ghost'
      ? s.ghostDisabledFill
      : s.disabledFill
    : s.fill[tone];
  return (
    <Pressable
      {...baseProps}
      // After the spread: while the inspector records, the base props carry its ref; this keeps both.
      ref={withInspectRef(baseProps, ref)}
      hitSlop={hitSlop}
      onPress={
        isDisabled || onClick === undefined ? undefined : () => onClick()
      }
      disabled={isDisabled}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(isDisabled || !feedback.androidRipple
        ? null
        : {android_ripple: feedback.androidRipple})}
      accessibilityRole="button"
      accessibilityLabel={label}
      {...(hint !== undefined ? {accessibilityHint: hint} : null)}
      accessibilityState={{disabled: isDisabled}}
      style={[
        s.root,
        s.size[size],
        fill,
        isFocused && s.focusRing,
        baseProps.style,
      ]}>
      {state => (
        <>
          <SlotSizeContext.Provider value={size}>
            <SurroundingText
              {...(glyph.color !== undefined
                ? {
                    color: glyph.color as NonNullable<
                      SurroundingTextValue['color']
                    >,
                  }
                : null)}>
              <Icon icon={icon} />
            </SurroundingText>
          </SlotSizeContext.Provider>
          {isDisabled ? null : feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}
