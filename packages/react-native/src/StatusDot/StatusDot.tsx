// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * StatusDot — a small coloured dot for presence or severity, optionally pulsing (core StatusDot).
 * @input variant, label, isPulsing, tooltip, icon; id/isHidden
 * @output a token-coloured dot (an icon inside it when given), one image element named by `label`
 * @position beside a visible label, in a row, avatar corner or table cell
 * RN/system control: none fits — React Native has no status indicator view. A View drawn from tokens; the pulse
 * is an `Animated` halo (native driver), still under Reduce Motion. With a tooltip it is a Pressable so a long
 * press can show the words (padded to the hit floor with useHitSlop); without one it is a plain View.
 * In an Item's slot it stays centred on the label's first line at every text size.
 * Composition: the icon slot gets an ink that reads on the dot (the variant's on-colour, else text or surface: `dotInk`)
 *   through SurroundingText and is drawn at Icon size xsm.
 */
import React from 'react';
import {Animated, Easing, View} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {composeLabel, useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useItemLineMark} from '../internal/itemLineMark';
import {SurroundingText} from '../internal/surroundingText';
import {useTooltipTrigger} from '../internal/tooltip';
import {useStrings} from '../i18n/strings';
import {useHitSlop} from '../platform/hitTarget';
import {useMotion} from '../platform/useMotion';
import type {StatusDotCoreProps} from './StatusDot.contract';
import {
  PULSE_SCALE,
  PULSE_START_OPACITY,
  PULSE_TURNS_OF_SLOW,
  useStatusDotStyles,
} from './StatusDot.styles';
import {useAstryx} from '../theme/useAstryx';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {withInspectRef} from '../platform/inspect/registry';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type StatusDotProps = StatusDotCoreProps & RNBaseProps;

export function StatusDot({
  variant,
  label,
  isPulsing = false,
  tooltip,
  icon,
  ...base
}: StatusDotProps): React.JSX.Element {
  useInspectable('StatusDot', base, variant);
  const s = useStatusDotStyles();
  const strings = useStrings();
  const {reduced} = useMotion();
  const pulseMs = useAstryx().tokens.motion.slow * PULSE_TURNS_OF_SLOW;
  const ref = React.useRef<HostInstance>(null);
  const hasTooltip = tooltip !== undefined && tooltip !== '';
  const hitSlop = useHitSlop(ref);
  const trigger = useTooltipTrigger(hasTooltip ? tooltip : undefined, ref);
  const pulse = React.useRef(new Animated.Value(0)).current;
  const isAnimating = isPulsing && !reduced;
  React.useEffect(() => {
    pulse.setValue(0);
    if (!isAnimating) {
      return undefined;
    }
    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: pulseMs,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
        isInteraction: false,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [isAnimating, pulse, pulseMs]);

  const baseProps = baseTargetProps(base);
  const accessibility = {
    ...screenReaderElementProps(),
    accessibilityRole: 'image' as const,
    accessibilityLabel: composeLabel(strings, [label]),
    ...(hasTooltip && tooltip !== label
      ? {accessibilityHint: trigger.accessibilityHint}
      : null),
  };
  // In an Item slot the dot keeps itself on the label's first line (internal/itemLineMark).
  const {lift} = useItemLineMark();
  const sizeKey = icon !== undefined ? 'withIcon' : 'plain';
  const style = [
    s.root,
    s.size[sizeKey],
    lift !== 0 && {transform: [{translateY: lift}]},
    baseProps.style,
  ];
  const content = (
    <>
      {isAnimating ? (
        <Animated.View
          pointerEvents="none"
          style={[
            s.dot,
            s.round[sizeKey],
            s.dotFill[variant],
            {
              opacity: pulse.interpolate({
                inputRange: [0, 1],
                outputRange: [PULSE_START_OPACITY, 0],
              }),
              transform: [
                {
                  scale: pulse.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, PULSE_SCALE],
                  }),
                },
              ],
            },
          ]}
        />
      ) : null}
      <View style={[s.dot, s.round[sizeKey], s.dotFill[variant]]}>
        {icon !== undefined ? (
          <SurroundingText color={s.dotInk[variant].color}>
            <Icon icon={icon} size="xsm" />
          </SurroundingText>
        ) : null}
      </View>
    </>
  );
  if (hasTooltip) {
    return (
      <StatusDotTarget
        dotRef={ref}
        hitSlop={hitSlop}
        onLongPress={trigger.onLongPress}
        onPressOut={trigger.onPressOut}
        baseProps={baseProps}
        accessibility={accessibility}
        style={style}>
        {content}
      </StatusDotTarget>
    );
  }
  return (
    <View
      {...accessibility}
      {...baseProps}
      ref={withInspectRef(baseProps, ref)}
      style={style}>
      {content}
    </View>
  );
}

interface TargetProps {
  dotRef: React.RefObject<HostInstance | null>;
  hitSlop: ReturnType<typeof useHitSlop>;
  onLongPress: (() => void) | undefined;
  onPressOut: (() => void) | undefined;
  baseProps: ReturnType<typeof baseTargetProps>;
  accessibility: object;
  style: React.ComponentProps<typeof View>['style'];
  children: React.ReactNode;
}

/** The press target a tooltip needs: registered with the doc-site audit and padded to the hit floor. */
function StatusDotTarget({
  dotRef,
  hitSlop,
  onLongPress,
  onPressOut,
  baseProps,
  accessibility,
  style,
  children,
}: TargetProps): React.JSX.Element {
  useTargetAudit(dotRef, {
    component: 'StatusDot',
    ...(hitSlop ? {hitSlop} : null),
  });
  // a11y-alternative: the hold only shows the tooltip, whose words are the dot's accessibilityHint (internal/tooltip).
  return (
    <Pressable
      {...accessibility}
      {...baseProps}
      ref={withInspectRef(baseProps, dotRef)}
      hitSlop={hitSlop}
      onLongPress={onLongPress}
      onPressOut={onPressOut}
      style={style}>
      {children}
    </Pressable>
  );
}
