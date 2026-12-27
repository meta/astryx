// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Collapsible — a trigger row that shows and hides its content (core Collapsible).
 * @input trigger, children, defaultIsOpen, isOpen, onOpenChange, isDisabled, chevronPosition, value; id/isHidden
 * @output a trigger Pressable (button, `expanded` state, chevron) and the content below it, kept mounted and hidden
 *   from layout and screen readers while collapsed; open/close is laid out with LayoutAnimation under useMotion()
 * @position settings panels, FAQ pages, detail views; CollapsibleGroup coordinates several (accordion)
 * RN/system control: React Native `Pressable` + `View`; React Native core has no disclosure control (SwiftUI
 *   `DisclosureGroup` and Compose's expandable list are not reachable without native code).
 * Composition: inside a CollapsibleGroup an item with `value` takes its open state, density, divider and default
 *   chevron position from the group's context.
 */
import React from 'react';
import {
  Animated,
  LayoutAnimation,
  Text as RNText,
  View,
  useAnimatedValue,
} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {composeLabel, useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {usePosition} from '../internal/composition';
import {useControlledWarning} from '../internal/controlled';
import {SurroundingText} from '../internal/surroundingText';
import {useStrings} from '../i18n/strings';
import {useHitSlop} from '../platform/hitTarget';
import {useMotion} from '../platform/useMotion';
import {usePressFeedback} from '../platform/usePressFeedback';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import type {CollapsibleCoreProps} from './Collapsible.contract';
import {CHEVRON_TURN, useCollapsibleStyles} from './Collapsible.styles';
import {useCollapsibleGroup} from './internal/group';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type CollapsibleProps = CollapsibleCoreProps & RNBaseProps;

export function Collapsible({
  trigger,
  children,
  defaultIsOpen = true,
  isOpen,
  isDisabled = false,
  onOpenChange,
  chevronPosition,
  value,
  ...base
}: CollapsibleProps): React.JSX.Element {
  useInspectable('Collapsible', base);
  const s = useCollapsibleStyles();
  const a = useAstryx();
  const strings = useStrings();
  const motion = useMotion();
  const group = useCollapsibleGroup();
  const position = usePosition();
  const isGrouped = group !== null && value !== undefined;
  useControlledWarning('Collapsible', {
    value: isGrouped ? undefined : isOpen,
    onChange: onOpenChange,
    valueName: 'isOpen',
    onChangeName: 'onOpenChange',
  });

  const [ownOpen, setOwnOpen] = React.useState(defaultIsOpen);
  const open = isGrouped
    ? group.openValues.includes(value)
    : (isOpen ?? ownOpen);
  const side = chevronPosition ?? group?.chevronPosition ?? 'end';
  const density =
    group?.density ?? (group?.hasDividers ? 'balanced' : undefined);

  const toggle = () => {
    if (isDisabled) {
      return;
    }
    if (!motion.reduced) {
      LayoutAnimation.configureNext(
        LayoutAnimation.create(
          motion.duration,
          LayoutAnimation.Types.easeInEaseOut,
          LayoutAnimation.Properties.opacity,
        ),
      );
    }
    if (isGrouped) {
      group.toggle(value);
      return;
    }
    if (isOpen === undefined) {
      setOwnOpen(!open);
    }
    onOpenChange?.(!open);
  };

  // The chevron turns with the same motion; under Reduce Motion it snaps.
  const turn = useAnimatedValue(open ? 1 : 0);
  const shown = React.useRef(open);
  React.useEffect(() => {
    if (shown.current === open) {
      return undefined;
    }
    shown.current = open;
    if (motion.reduced) {
      turn.setValue(open ? 1 : 0);
      return undefined;
    }
    const animation = Animated.timing(turn, {
      toValue: open ? 1 : 0,
      duration: motion.duration,
      easing: motion.easing,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [open, motion, turn]);
  const turned =
    side === 'end'
      ? CHEVRON_TURN.end
      : a.isRTL
        ? CHEVRON_TURN.startRTL
        : CHEVRON_TURN.start;
  const rotate = turn.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', turned],
  });
  const chevron = (
    <Animated.View
      style={[
        s.chevron,
        side === 'start' && s.chevronStart,
        {transform: [{rotate}]},
      ]}>
      <Icon
        icon={side === 'end' ? 'chevronDown' : 'chevronRight'}
        size="sm"
        color={isDisabled ? 'disabled' : 'secondary'}
      />
    </Animated.View>
  );

  const words =
    typeof trigger === 'string' || typeof trigger === 'number'
      ? String(trigger)
      : undefined;
  const triggerContent = (
    <View style={s.triggerContent}>
      {words !== undefined ? (
        <RNText
          style={[s.words, isDisabled && s.wordsDisabled]}
          {...textRamp('large')}>
          {words}
        </RNText>
      ) : (
        <SurroundingText
          color={
            (isDisabled ? s.wordsDisabled : s.words).color ??
            a.tokens.color.textPrimary
          }
          textStyle={s.words}>
          {trigger}
        </SurroundingText>
      )}
    </View>
  );

  const baseProps = baseTargetProps(base);
  const hasDivider =
    group?.hasDividers === true && position !== null && position.index > 0;
  return (
    <View
      {...baseProps}
      style={[s.root, hasDivider && s.divider, baseProps.style]}>
      <Trigger
        label={words !== undefined ? composeLabel(strings, [words]) : undefined}
        isOpen={open}
        isDisabled={isDisabled}
        onPress={toggle}
        style={density ? s.triggerDensity[density] : null}>
        {side === 'start' ? chevron : null}
        {triggerContent}
        {side === 'end' ? chevron : null}
      </Trigger>
      <View
        style={[
          s.content,
          density ? s.contentDensity[density] : null,
          !open && s.hidden,
        ]}
        {...(open
          ? null
          : {
              accessibilityElementsHidden: true,
              importantForAccessibility: 'no-hide-descendants' as const,
            })}>
        {children}
      </View>
    </View>
  );
}

interface TriggerProps {
  label: string | undefined;
  isOpen: boolean;
  isDisabled: boolean;
  onPress: () => void;
  style: React.ComponentProps<typeof View>['style'];
  children: React.ReactNode;
}

/** The always-visible row: one button element with the expanded state, padded to the hit floor and audited. */
function Trigger({
  label,
  isOpen,
  isDisabled,
  onPress,
  style,
  children,
}: TriggerProps): React.JSX.Element {
  const s = useCollapsibleStyles();
  const a = useAstryx();
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {
    component: 'Collapsible',
    part: 'trigger',
    ...(hitSlop ? {hitSlop} : null),
  });
  const feedback = usePressFeedback(a.tokens.radius.element);
  const [isFocused, setFocused] = React.useState(false);
  return (
    <Pressable
      ref={ref}
      hitSlop={hitSlop}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(isDisabled
        ? {disabled: true}
        : {android_ripple: feedback.androidRipple})}
      accessible
      accessibilityRole="button"
      {...(label !== undefined ? {accessibilityLabel: label} : null)}
      accessibilityState={{expanded: isOpen, disabled: isDisabled}}
      style={[s.trigger, style, isFocused && s.focusRing]}>
      {state => (
        <>
          {children}
          {isDisabled ? null : feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}

Collapsible.astryxPart = 'Collapsible';
