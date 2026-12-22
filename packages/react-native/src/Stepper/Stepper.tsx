// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Stepper — progress through an ordered sequence of steps (core Stepper).
 * @input activeStep, children (Step), orientation, onStepClick, label, density, indicatorPosition, horizontalOptions;
 *   id/isHidden
 * @output a list of Steps with their tracks and indicators; a horizontal Stepper narrower than minimumStepWidth per
 *   step collapses to its track plus a summary row (the active step's label, with Previous/Next when onStepClick is set)
 * @position checkout, onboarding and multi-step forms
 * RN/system control: React Native `View`s; no system stepper/progress-steps view is in React Native core. The list
 *   name is a leading VisuallyHidden word (B05 RegionName); React Native has no ordered-list semantics on iOS, so each
 *   step speaks its position.
 * Composition: Steps read the active step, layout and press handler from StepperContext and report their label and
 *   disabled state back (layout effect) for the summary row; children are never cloned or inspected.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {IconButton} from '../IconButton/IconButton';
import {baseTargetProps} from '../internal/base';
import {checkSlotChildren} from '../internal/composition';
import {RegionName} from '../Layout/internal/content';
import {useStrings} from '../i18n/strings';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import type {StepperCoreProps} from './Stepper.contract';
import {STEPPER_MINIMUM_STEP_WIDTH, useStepperStyles} from './Stepper.styles';
import {
  StepperContext,
  type StepEntry,
  type StepperContextValue,
} from './internal/context';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type StepperProps = StepperCoreProps & RNBaseProps;

export function Stepper({
  activeStep,
  children,
  orientation = 'horizontal',
  onStepClick,
  label: labelProp,
  density = 'balanced',
  indicatorPosition = 'separated',
  horizontalOptions,
  ...base
}: StepperProps): React.JSX.Element {
  useInspectable('Stepper', base);
  const s = useStepperStyles();
  const strings = useStrings();
  const label = labelProp ?? strings.progress;
  checkSlotChildren('Stepper', 'children', children, ['Step']);
  const [width, setWidth] = React.useState(0);
  const [entries, setEntries] = React.useState<
    Readonly<Record<number, StepEntry>>
  >({});
  const count = React.Children.toArray(children).filter(
    React.isValidElement,
  ).length;
  // The minimum grows with the text size (the labels it must hold grow with it), so a large text setting collapses
  // the stepper to its summary row instead of truncating every label (upstream-gaps: Stepper minimumStepWidth).
  const minimum = useAstryx().scaled(
    horizontalOptions?.minimumStepWidth ?? STEPPER_MINIMUM_STEP_WIDTH,
  );
  const collapsedVariant =
    horizontalOptions?.collapsedVariant ?? 'withLabelAndControls';
  const isCollapsed =
    orientation === 'horizontal' &&
    width > 0 &&
    count > 0 &&
    width / count < minimum;

  const register = React.useCallback((step: number, entry: StepEntry) => {
    setEntries(current =>
      current[step]?.label === entry.label &&
      current[step]?.isDisabled === entry.isDisabled
        ? current
        : {...current, [step]: entry},
    );
  }, []);
  const unregister = React.useCallback((step: number) => {
    setEntries(current => {
      if (!(step in current)) {
        return current;
      }
      const next = {...current};
      delete next[step];
      return next;
    });
  }, []);
  const context = React.useMemo<StepperContextValue>(
    () => ({
      activeStep,
      count,
      orientation,
      density,
      indicatorPosition,
      isCollapsed,
      onStepClick,
      register,
      unregister,
    }),
    [
      activeStep,
      count,
      orientation,
      density,
      indicatorPosition,
      isCollapsed,
      onStepClick,
      register,
      unregister,
    ],
  );

  // Summary controls skip disabled steps (core).
  const enabled = (index: number) =>
    entries[index] !== undefined && !entries[index].isDisabled;
  const steps = Object.keys(entries)
    .map(Number)
    .sort((x, y) => x - y);
  const previous = [...steps]
    .reverse()
    .find(index => index < activeStep && enabled(index));
  const next = steps.find(index => index > activeStep && enabled(index));
  const hasControls =
    collapsedVariant === 'withLabelAndControls' && onStepClick !== undefined;

  const baseProps = baseTargetProps(base);
  return (
    <View
      {...baseProps}
      style={[s.root, baseProps.style]}
      onLayout={(event: LayoutChangeEvent) =>
        setWidth(event.nativeEvent.layout.width)
      }>
      <RegionName label={label} />
      <StepperContext.Provider value={context}>
        <View
          accessibilityRole="list"
          style={[
            s.list,
            orientation === 'horizontal' ? s.horizontal : s.vertical,
            indicatorPosition === 'on-track' && s.onTrack,
          ]}>
          {children}
        </View>
      </StepperContext.Provider>
      {isCollapsed && collapsedVariant !== 'hiddenLabel' ? (
        <View style={s.summary}>
          {hasControls ? (
            <IconButton
              label={strings.previous}
              icon="chevronLeft"
              size="sm"
              variant="ghost"
              isDisabled={previous === undefined}
              onClick={() => previous !== undefined && onStepClick(previous)}
            />
          ) : null}
          <RNText
            style={s.summaryLabel}
            numberOfLines={1}
            {...textRamp('body')}
            importantForAccessibility="no"
            accessibilityElementsHidden>
            {entries[activeStep]?.label ?? ''}
          </RNText>
          {hasControls ? (
            <IconButton
              label={strings.next}
              icon="chevronRight"
              size="sm"
              variant="ghost"
              isDisabled={next === undefined}
              onClick={() => next !== undefined && onStepClick(next)}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
