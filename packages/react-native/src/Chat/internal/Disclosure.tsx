// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Chat/internal/Disclosure.tsx
 * @input A spoken name, the expanded state and its toggle, the visible row content, the owner's name for the audit
 * @output One press target (RN `Pressable`, role button, `expanded` state) drawing the content and a turning chevron;
 *   padded to the platform floor with useHitSlop and registered with useTargetAudit
 * @position ChatToolCalls (group summary, a call's result detail) and ChatComposerDrawer (collapse toggle).
 */
import React from 'react';
import {View} from 'react-native';
import {Pressable} from '../../platform/Pressable';
import type {HostInstance} from 'react-native';
import {Icon} from '../../Icon/Icon';
import {useTargetAudit} from '../../internal/a11y';
import {SurroundingText} from '../../internal/surroundingText';
import {useHitSlop} from '../../platform/hitTarget';
import {usePressFeedback} from '../../platform/usePressFeedback';
import {DISCLOSURE_ICON, useDisclosureStyles} from './Disclosure.styles';

export interface DisclosureProps {
  readonly label: string;
  readonly isExpanded: boolean;
  readonly onToggle: () => void;
  readonly component: string;
  readonly part: string;
  readonly testID?: string;
  readonly children: React.ReactNode;
}

const HIDDEN = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

export function Disclosure({
  label,
  isExpanded,
  onToggle,
  component,
  part,
  testID,
  children,
}: DisclosureProps): React.JSX.Element {
  const s = useDisclosureStyles();
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {component, part, hitSlop});
  const feedback = usePressFeedback(s.radius.borderRadius);
  const [isFocused, setFocused] = React.useState(false);
  return (
    <Pressable
      ref={ref}
      {...(testID !== undefined ? {testID} : null)}
      hitSlop={hitSlop}
      onPress={onToggle}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(feedback.androidRipple
        ? {android_ripple: feedback.androidRipple}
        : null)}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{expanded: isExpanded}}
      style={[s.row, isFocused && s.focusRing]}>
      {state => (
        <>
          <View style={s.row} {...HIDDEN}>
            {children}
          </View>
          <View style={isExpanded ? s.chevronOpen : null} {...HIDDEN}>
            <SurroundingText color={s.chevron.color}>
              <Icon icon={DISCLOSURE_ICON} size="sm" />
            </SurroundingText>
          </View>
          {feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}
