// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Step — one step of a Stepper: its track, indicator, label, description and optional content (core Step).
 * @input step, label, description, children, status, indicator, isDisabled, isOptional, endContent, density;
 *   id/isHidden
 * @output the step's track and indicator, and one element named by label, description, optional word, progress word
 *   and position (a button when the Stepper has onStepClick and is not collapsed); children and endContent stay
 *   separate elements after it
 * @position inside a Stepper
 * RN/system control: React Native `Pressable` (navigable steps) or `View`; no system step view exists.
 * Composition: progress (completed / active / not started) comes from the Stepper's activeStep through StepperContext;
 *   the indicator's check glyph reads its on-colour through SurroundingText.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance, StyleProp, ViewStyle} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {composeLabel, useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {SurroundingText} from '../internal/surroundingText';
import {formatMessage, useStrings} from '../i18n/strings';
import {formatNumber} from '../i18n/numbers';
import {useHitSlop} from '../platform/hitTarget';
import {usePressFeedback} from '../platform/usePressFeedback';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import type {StepCoreProps} from './Step.contract';
import {useStepStyles} from './Step.styles';
import {progressOf, useStepper} from './internal/context';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type StepProps = StepCoreProps & RNBaseProps;

export function Step({
  step,
  label,
  description,
  children,
  status,
  indicator = 'auto',
  isDisabled = false,
  isOptional = false,
  endContent,
  density,
  ...base
}: StepProps): React.JSX.Element {
  useInspectable('Step', base);
  const s = useStepStyles();
  const strings = useStrings();
  const stepper = useStepper();
  const activeStep = stepper?.activeStep ?? -1;
  const count = stepper?.count ?? 0;
  const orientation = stepper?.orientation ?? 'vertical';
  const onTrack = stepper?.indicatorPosition === 'on-track';
  const isCollapsed = stepper?.isCollapsed ?? false;
  const progress = progressOf(step, activeStep);
  const reached = progress !== 'notStarted';
  const tone = status ?? 'progress';
  const register = stepper?.register;
  const unregister = stepper?.unregister;
  React.useLayoutEffect(() => {
    register?.(step, {label, isDisabled});
  }, [register, step, label, isDisabled]);
  React.useLayoutEffect(() => () => unregister?.(step), [unregister, step]);

  const fill = (isReached: boolean): StyleProp<ViewStyle> =>
    isReached ? (isDisabled ? s.reachedDisabled : s.reached[tone]) : null;
  const progressWord =
    progress === 'completed'
      ? strings.stepCompleted
      : progress === 'active'
        ? strings.stepCurrent
        : strings.stepNotStarted;
  const name = composeLabel(strings, [
    label,
    description,
    isOptional && strings.optional,
    stepper ? progressWord : null,
    count > 0
      ? formatMessage(strings.stepPosition, {
          index: formatNumber(strings, step + 1),
          count: formatNumber(strings, count),
        })
      : null,
  ]);

  const ink = (isDisabled ? s.disabledWords : s.onFilled[tone]).color;
  const inkProps = ink !== undefined ? {color: ink} : {};
  const dot =
    indicator === 'none' ? null : (
      <View
        style={[
          s.indicator,
          reached && !isDisabled && s.indicatorFilled[tone],
          isDisabled && s.indicatorDisabled,
        ]}>
        {indicator === 'auto' && progress === 'completed' ? (
          <SurroundingText {...inkProps}>
            <Icon icon="check" size="xsm" />
          </SurroundingText>
        ) : (
          <RNText
            style={[
              s.indicatorWords,
              reached && !isDisabled && s.onFilled[tone],
              isDisabled && s.disabledWords,
            ]}
            {...textRamp('label')}>
            {formatNumber(strings, step + 1)}
          </RNText>
        )}
      </View>
    );
  const words = (
    <View
      style={[
        s.text,
        orientation === 'horizontal' && onTrack && s.textCentered,
      ]}>
      <View style={s.labelRow}>
        <RNText
          style={[
            s.label,
            progress === 'active' && s.labelActive,
            progress === 'notStarted' && s.labelMuted,
            isDisabled && s.disabledWords,
          ]}
          numberOfLines={1}
          ellipsizeMode="tail"
          {...textRamp('body')}>
          {label}
        </RNText>
        {isOptional ? (
          <RNText style={s.optional} {...textRamp('supporting')}>
            {strings.optional}
          </RNText>
        ) : null}
      </View>
      {description !== undefined && description !== '' ? (
        <RNText
          style={[s.description, isDisabled && s.disabledWords]}
          {...textRamp('supporting')}>
          {description}
        </RNText>
      ) : null}
    </View>
  );

  const pressable = stepper?.onStepClick !== undefined && !isCollapsed;
  const onActivate = () => {
    if (!isDisabled) {
      stepper?.onStepClick?.(step);
    }
  };
  const isFirst = step === 0;
  const isLast = count > 0 && step === count - 1;
  const rest = (
    <>
      {endContent !== undefined && endContent !== null ? endContent : null}
      {children !== undefined && children !== null ? (
        <View style={[s.children, isCollapsed && s.hidden]}>{children}</View>
      ) : null}
    </>
  );
  const baseProps = baseTargetProps(base);
  const pad = s.density[density ?? stepper?.density ?? 'balanced'];

  if (orientation === 'vertical') {
    return (
      <View
        {...baseProps}
        style={[
          s.rootVertical,
          onTrack && s.rootVerticalOnTrack,
          baseProps.style,
        ]}>
        {onTrack ? (
          <View style={[s.rail, pad]}>
            {dot}
            {isLast ? null : (
              <View style={[s.connectorVertical, fill(step < activeStep)]} />
            )}
          </View>
        ) : (
          <View style={[s.trackVertical, fill(reached)]} />
        )}
        <View style={[s.text, pad]}>
          <StepElement
            name={name}
            pressable={pressable}
            isDisabled={isDisabled}
            onActivate={onActivate}
            style={s.header}>
            {onTrack ? null : dot}
            {words}
          </StepElement>
          {/* Separated indicator: the dot leads the header row, so the body starts at the label column (audit G6). */}
          {!onTrack && dot !== null ? (
            <View style={s.bodyIndent}>{rest}</View>
          ) : (
            rest
          )}
        </View>
      </View>
    );
  }
  return (
    <View {...baseProps} style={[s.root, pad, baseProps.style]}>
      {onTrack ? (
        <View style={s.connectorRow}>
          <View
            style={[
              s.connector,
              isFirst && s.connectorNone,
              !isFirst && fill(reached),
            ]}
          />
          {isCollapsed ? null : dot}
          <View
            style={[
              s.connector,
              isLast && s.connectorNone,
              !isLast && fill(step < activeStep),
            ]}
          />
        </View>
      ) : (
        <View style={[s.track, fill(reached)]} />
      )}
      <StepElement
        name={name}
        pressable={pressable}
        isDisabled={isDisabled}
        onActivate={onActivate}
        style={[
          s.header,
          onTrack && s.headerCentered,
          isCollapsed && s.hidden,
        ]}>
        {onTrack ? null : dot}
        {words}
      </StepElement>
      {rest}
    </View>
  );
}

interface StepElementProps {
  name: string;
  pressable: boolean;
  isDisabled: boolean;
  onActivate: () => void;
  style: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/** The step's one element: a padded, audited button when the Stepper navigates, else a plain merged View. */
function StepElement({
  name,
  pressable,
  isDisabled,
  onActivate,
  style,
  children,
}: StepElementProps): React.JSX.Element {
  if (!pressable) {
    return (
      <View
        {...screenReaderElementProps()}
        accessibilityLabel={name}
        accessibilityState={{disabled: isDisabled}}
        style={style}>
        {children}
      </View>
    );
  }
  return (
    <PressableStep
      name={name}
      isDisabled={isDisabled}
      onActivate={onActivate}
      style={style}>
      {children}
    </PressableStep>
  );
}

function PressableStep({
  name,
  isDisabled,
  onActivate,
  style,
  children,
}: Omit<StepElementProps, 'pressable'>): React.JSX.Element {
  const s = useStepStyles();
  const a = useAstryx();
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {component: 'Step', ...(hitSlop ? {hitSlop} : null)});
  const feedback = usePressFeedback(a.tokens.radius.element);
  const [isFocused, setFocused] = React.useState(false);
  return (
    <Pressable
      ref={ref}
      hitSlop={hitSlop}
      onPress={onActivate}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(isDisabled ? null : {android_ripple: feedback.androidRipple})}
      accessible
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{disabled: isDisabled}}
      style={[style, isFocused && s.focusRing]}>
      {state => (
        <>
          {children}
          {isDisabled ? null : feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}

Step.astryxPart = 'Step';
