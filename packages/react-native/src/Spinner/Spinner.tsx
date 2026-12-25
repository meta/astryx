// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Spinner — an indeterminate loading ring with an optional visible label (core Spinner).
 * @input size, shade, label; id/isHidden
 * @output a rotating ring (a static arc under Reduce Motion) and the label below it, read as one progress element
 * @position alone, or in an owner (Button's loading state uses shade="inherit")
 *   — as wide as its content: in a stack it follows the stack's hAlign/vAlign, and it hugs the leading edge only where
 *   its parent stretches it (a default stack, or a plain View, whose alignment it cannot read: centre it there with an
 *   HStack/VStack or a style alignSelf).
 * RN/system control: `ActivityIndicator` was considered: on iOS it takes only 'small'/'large' and draws the
 * system petal wheel, so it cannot meet core's four ring sizes, arc or shades. The ring is Views with border
 * arcs turned by `Animated` (native driver, transform only).
 * Composition: reads SurroundingTextContext for shade="inherit".
 */
import React from 'react';
import {
  Animated,
  Easing,
  Text as RNText,
  View,
  useAnimatedValue,
} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {composeLabel} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useContentAlignSelf} from '../Stack/internal/selfAlign';
import {useStrings} from '../i18n/strings';
import {useMotion} from '../platform/useMotion';
import {useSurroundingText} from '../internal/surroundingText';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import type {SpinnerCoreProps} from './Spinner.contract';
import {inheritedRing, spinnerTurnMs, useSpinnerStyles} from './Spinner.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type SpinnerProps = SpinnerCoreProps & RNBaseProps;

const DEGREES = {inputRange: [0, 1], outputRange: ['0deg', '360deg']};

export function Spinner({
  size = 'md',
  shade = 'default',
  label,
  ...base
}: SpinnerProps): React.JSX.Element {
  useInspectable('Spinner', base, undefined, size);
  const selfAlign = useContentAlignSelf();
  const a = useAstryx();
  const s = useSpinnerStyles();
  const strings = useStrings();
  const {reduced} = useMotion();
  const surrounding = useSurroundingText();
  const turn = spinnerTurnMs(a);
  const rotation = useAnimatedValue(0);
  React.useEffect(() => {
    rotation.setValue(0);
    if (reduced) {
      return undefined;
    }
    const loop = Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: turn,
        easing: Easing.linear,
        useNativeDriver: true,
        isInteraction: false,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, rotation, turn]);
  const colors =
    shade === 'inherit'
      ? inheritedRing(surrounding.color ?? a.tokens.color.textPrimary)
      : {arc: s.arc[shade], track: s.track[shade]};
  const layer = [s.layer, s.stroke[size]];
  const hasLabel = label !== undefined && label !== '';
  const baseProps = baseTargetProps(base);
  return (
    <View
      {...screenReaderElementProps()}
      accessibilityRole="progressbar"
      accessibilityLabel={composeLabel(strings, [
        hasLabel ? label : strings.loading,
      ])}
      accessibilityState={{busy: true}}
      {...baseProps}
      style={[s.root, selfAlign, baseProps.style]}>
      <Animated.View
        style={[
          s.frame[size],
          {transform: [{rotate: rotation.interpolate(DEGREES)}]},
        ]}>
        <View style={[layer, colors.track]} />
        <View style={[layer, colors.arc]} />
        <View style={[layer, colors.arc, s.secondQuarter]} />
      </Animated.View>
      {hasLabel ? (
        <RNText
          style={[s.label, shade === 'onMedia' && s.labelOnMedia]}
          {...textRamp('supporting')}>
          {label}
        </RNText>
      ) : null}
    </View>
  );
}
