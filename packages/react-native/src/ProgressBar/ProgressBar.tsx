// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ProgressBar — a horizontal bar for the progress of a task, or an animated bar when progress is unknown (core ProgressBar).
 * @input label, value, max, isLabelHidden, hasValueLabel, variant, isIndeterminate, marks, isDisabled; id/isHidden
 * @output a label row (label and an optional percentage; at large text sizes the percentage under the label) above a
 *   token-drawn track; one progressbar element with
 *   min/max/now and the value words (mark labels appended)
 * @position in a card, form or upload row; beside the work it tracks
 * RN/system control: none fits — React Native ships no progress bar view in core (ProgressViewIOS and
 * ProgressBarAndroid were removed), and neither carried the theme. Views drawn from tokens; the indeterminate
 * segment slides with `Animated` (native driver) and pulses in place under Reduce Motion, as core does.
 * Composition: none; marks are ticks inside the one element, with their labels in a row under the track. Core reveals a
 * mark's label in a tooltip on hover or keyboard focus; a phone has neither, so the label is drawn under its tick
 * (centred on it, kept inside the track's width) and is part of the bar's value words for screen readers.
 */
import React from 'react';
import {
  Animated,
  Easing,
  Text as RNText,
  View,
  useAnimatedValue,
} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {composeLabel} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useStrings} from '../i18n/strings';
import {numberFormatter} from '../i18n/numbers';
import {useMotion} from '../platform/useMotion';
import {useStackAtLargeText} from '../platform/useSystemSettings';
import {scaledLineHeight, textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import type {ProgressBarCoreProps} from './ProgressBar.contract';
import {
  INDETERMINATE_SHARE,
  PULSE_LOW,
  useProgressBarStyles,
} from './ProgressBar.styles';
import {placeMarkLabels} from './internal/markLabels';
import {
  useComponentOverrideResolver,
  useComponentOverrides,
} from '../theme/componentOverrides';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type ProgressBarProps = ProgressBarCoreProps & RNBaseProps;

/** Fraction of `max` that `value` reaches, clamped to 0..1 (0 when max is not positive). */
export function progressFraction(value: number, max: number): number {
  if (!(max > 0) || !Number.isFinite(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value / max));
}

/** core's default value label: a percentage string, formatted for the locale. */
export function formatPercent(fraction: number, locale: string): string {
  try {
    return numberFormatter(locale, {
      style: 'percent',
      maximumFractionDigits: 0,
    }).format(fraction);
  } catch {
    return `${Math.round(fraction * 100)}%`;
  }
}

export function ProgressBar({
  label,
  value = 0,
  max = 100,
  isLabelHidden = false,
  hasValueLabel = false,
  variant = 'accent',
  isIndeterminate = false,
  marks,
  isDisabled = false,
  valueText: givenValueText,
  ...base
}: ProgressBarProps): React.JSX.Element {
  useInspectable('ProgressBar', base, variant);
  const s = useProgressBarStyles();
  const a = useAstryx();
  const strings = useStrings();
  const {reduced} = useMotion();
  // At large text sizes the value sits under the label, so the label takes the whole row (Switch, FormLayout).
  const isStacked = useStackAtLargeText();
  const fraction = progressFraction(value, max);
  // The value words: the caller's (LIBRARY ADDITION valueText), else core's percentage.
  const percent =
    givenValueText !== undefined && givenValueText !== ''
      ? givenValueText
      : formatPercent(fraction, strings.locale);
  const showValue = hasValueLabel && !isIndeterminate;
  const visibleMarks = isIndeterminate ? [] : (marks ?? []);

  const [trackWidth, setTrackWidth] = React.useState(0);
  const onTrackLayout = React.useCallback(
    (event: LayoutChangeEvent) => setTrackWidth(event.nativeEvent.layout.width),
    [],
  );
  const motion = useAnimatedValue(0);
  const slow = a.tokens.motion.slow;
  React.useEffect(() => {
    motion.setValue(0);
    if (!isIndeterminate) {
      return undefined;
    }
    const ease = Easing.inOut(Easing.quad);
    const animation = reduced
      ? Animated.sequence([
          Animated.timing(motion, {
            toValue: 1,
            duration: slow,
            easing: ease,
            useNativeDriver: true,
            isInteraction: false,
          }),
          Animated.timing(motion, {
            toValue: 0,
            duration: slow,
            easing: ease,
            useNativeDriver: true,
            isInteraction: false,
          }),
        ])
      : Animated.timing(motion, {
          toValue: 1,
          duration: slow * 2,
          easing: ease,
          useNativeDriver: true,
          isInteraction: false,
        });
    const loop = Animated.loop(animation);
    loop.start();
    return () => loop.stop();
  }, [isIndeterminate, motion, reduced, slow]);

  // Theme component overrides (DECISIONS I13): the bar's track colour, then the track, fill and mark parts' own rules.
  const bar = useComponentOverrides('ProgressBar', {
    variant,
    disabled: isDisabled,
  });
  const trackPart = useComponentOverrides('ProgressBarTrack', {
    disabled: isDisabled,
  });
  const fillPart = useComponentOverrides('ProgressBarFill', {
    variant,
    disabled: isDisabled,
  });
  const markPart = useComponentOverrideResolver('ProgressBarMark');
  const fillColour = isDisabled
    ? s.disabledFill
    : [s.fill[variant], fillPart.root];
  const words = isDisabled ? s.disabledWords : null;
  const valueText = isIndeterminate
    ? strings.loading
    : composeLabel(strings, [percent, ...visibleMarks.map(mark => mark.label)]);
  const baseProps = baseTargetProps(base);

  let indicator: React.ReactNode;
  if (!isIndeterminate) {
    indicator = (
      <View style={[s.fillBase, fillColour, {width: `${fraction * 100}%`}]} />
    );
  } else if (reduced) {
    indicator = (
      <Animated.View
        style={[
          s.full,
          fillColour,
          {
            opacity: motion.interpolate({
              inputRange: [0, 1],
              outputRange: [1, PULSE_LOW],
            }),
          },
        ]}
      />
    );
  } else {
    // The segment travels from fully before the track's start to fully past its end (mirrored under RTL).
    const segment = trackWidth * INDETERMINATE_SHARE;
    const direction = a.isRTL ? -1 : 1;
    indicator = (
      <Animated.View
        style={[
          s.segment,
          fillColour,
          {
            transform: [
              {
                translateX: motion.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-segment * direction, trackWidth * direction],
                }),
              },
            ],
          },
        ]}
      />
    );
  }

  return (
    <View
      {...screenReaderElementProps()}
      accessibilityRole="progressbar"
      accessibilityLabel={composeLabel(strings, [label])}
      accessibilityValue={
        isIndeterminate
          ? {text: valueText}
          : {
              min: 0,
              max,
              now: Math.min(max, Math.max(0, value)),
              text: valueText,
            }
      }
      accessibilityState={{busy: isIndeterminate, disabled: isDisabled}}
      {...baseProps}
      style={[s.root, baseProps.style]}>
      {isLabelHidden && !showValue ? null : (
        <View style={[s.labelRow, isStacked && s.labelRowStacked]}>
          {isLabelHidden ? (
            isStacked ? null : (
              <View style={s.label} />
            )
          ) : (
            <RNText style={[s.label, words]} {...textRamp('label')}>
              {label}
            </RNText>
          )}
          {showValue ? (
            <RNText
              style={[s.value, isStacked && s.valueStacked, words]}
              {...textRamp('body')}>
              {percent}
            </RNText>
          ) : null}
        </View>
      )}
      <View
        style={[s.track, bar.track, trackPart.root]}
        onLayout={onTrackLayout}>
        {indicator}
        {visibleMarks.map((mark, index) => {
          const at = progressFraction(mark.value, max);
          const onFill = at <= fraction;
          const colour = onFill
            ? isDisabled
              ? s.markOnDisabledFill
              : s.markOnFill[variant]
            : isDisabled
              ? s.markOnDisabledTrack
              : s.markOnTrack;
          const themed = markPart({
            placement: onFill ? 'fill' : 'track',
            variant,
            disabled: isDisabled,
          }).root;
          return (
            <View
              key={`${index}-${mark.value}`}
              style={[s.mark, colour, themed, {start: `${at * 100}%`}]}
            />
          );
        })}
      </View>
      {visibleMarks.length > 0 ? (
        <MarkLabels
          marks={visibleMarks}
          max={max}
          trackWidth={trackWidth}
          isDisabled={isDisabled}
        />
      ) : null}
    </View>
  );
}

/**
 * The marks' labels under the track (`placeMarkLabels`); each waits for its own width before it shows. Words only:
 * the bar's one element already reads them.
 */
function MarkLabels({
  marks,
  max,
  trackWidth,
  isDisabled,
}: {
  marks: NonNullable<ProgressBarProps['marks']>;
  max: number;
  trackWidth: number;
  isDisabled: boolean;
}): React.JSX.Element {
  const s = useProgressBarStyles();
  const a = useAstryx();
  const [widths, setWidths] = React.useState<Readonly<Record<number, number>>>(
    {},
  );
  const placed = placeMarkLabels(
    marks.map(mark => progressFraction(mark.value, max) * trackWidth),
    marks.map((_, index) => widths[index]),
    trackWidth,
    a.tokens.space.s2,
  );
  const rows = Math.max(1, ...placed.map(entry => entry.row + 1));
  const line = scaledLineHeight(a, 'supporting');
  return (
    <View
      style={[s.markLabels, {height: line * rows}]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden>
      {marks.map((mark, index) => {
        const shown = widths[index] !== undefined && trackWidth > 0;
        const {left, row} = placed[index] ?? {left: 0, row: 0};
        return (
          <RNText
            key={`${index}-${mark.value}`}
            style={[
              s.markLabel,
              isDisabled && s.disabledWords,
              !shown && s.markLabelMeasuring,
              {left, top: row * line},
            ]}
            numberOfLines={1}
            {...textRamp('supporting')}
            onLayout={(event: LayoutChangeEvent) => {
              const measured = event.nativeEvent.layout.width;
              setWidths(previous =>
                Math.abs((previous[index] ?? -1) - measured) < 0.5
                  ? previous
                  : {...previous, [index]: measured},
              );
            }}>
            {mark.label}
          </RNText>
        );
      })}
    </View>
  );
}
