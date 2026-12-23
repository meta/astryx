// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TimeInput — type a time of day (core TimeInput, its typed `text-input` surface).
 * @input label, value + onChange (ISO `HH:MM` or `HH:MM:SS`; clearing reports `''`), min/max, hasSeconds, hourFormat,
 *   increment, placeholder, size, description, isOptional/isRequired, isLabelHidden, labelTooltip, status +
 *   statusVariant, isDisabled + disabledMessage, isLoading, hasClear; id/isHidden on the control; ref → InputHandle
 *   presentation (+ core's legacy nativePicker), pickerStyle (iOS)
 * @output label block and status around either the native picker (presentation `native`, or `adaptive-native` —
 *   the default only where a theme or the provider opts in to native — with the platform package's engine: iOS UIDatePicker in a native sheet, Android's Material
 *   time picker; both opened from the Astryx field) or the typed field: a bordered box with the clock glyph, an RN TextInput
 *   (numbers-and-punctuation keyboard) and the clear button
 * @position forms and scheduling flows; inside an InputGroup it joins the group's border (always the typed field)
 * RN/system control: React Native core has no OS time picker; the native one comes from the engine set
 *   (the native platform, platform/). The native picker is used only where it can show the value: no seconds, an increment
 *   it can step by (iOS: a divisor of 60 up to 30, `minuteInterval`; Android: 1), and on Android no min/max (Material's
 *   time picker takes no bounds). Otherwise, and without an engine,
 *   the typed field draws: core's touch time wheels (`bottom-sheet`, `adaptive-bottom-sheet`) are not built, so every
 *   Astryx surface is the typed field.
 * Hour cycle: `hourFormat`, else the InternationalizationProvider locale's (a `-u-hc-` tag, else Intl's resolved
 *   hour cycle); the day-period words come from Intl for that locale.
 * Accessibility: the text field is the one element (name, hint, value = the shown time) with role adjustable:
 *   increment/decrement step by `increment` minutes, wrapping at midnight and stopping at min/max.
 * Composition: Field/internal FieldShell + ControlBox, internal/TimeSegment, Calendar/internal/intl.
 */
import React from 'react';
import {View} from 'react-native';
import type {TextInputInstance} from 'react-native';
import {
  formatTime,
  localeUses12Hour,
  parseISOTime,
} from '../Calendar/internal/intl';
import {
  NativeDatePickerField,
  nativePickerOverlap,
} from '../Calendar/internal/NativePickerField';
import {
  nativeMinuteInterval,
  nativeTimeBounds,
  usePointerKind,
  useDatePresentation,
} from '../Calendar/internal/presentation';
import type {InputHandle, RNBaseProps} from '../contract/base';
import {fieldAccessibility} from '../Field/internal/fieldA11y';
import {FieldShell} from '../Field/internal/FieldShell';
import {useStrings} from '../i18n/strings';
import {useInputGroup} from '../InputGroup/internal/context';
import {baseTargetProps} from '../internal/base';
import {useControlledWarning} from '../internal/controlled';
import {useFormOptionality} from '../internal/formLayout';
import {useSlotSize} from '../internal/size';
import {useInputHandle} from '../TextInput/TextInput.shared';
import {
  TIME_INPUT_CONTRACT,
  type TimeInputCoreProps,
} from './TimeInput.contract';
import {TIME_ICON, useTimeInputStyles} from './TimeInput.styles';
import {TimeSegment} from './internal/TimeSegment';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {carryInspect} from '../platform/inspect/registry';

export type TimeInputProps = TimeInputCoreProps & RNBaseProps;

const DEFAULT_PLACEHOLDER = String(
  TIME_INPUT_CONTRACT.core.placeholder?.default ?? '',
);

export const TimeInput: React.ForwardRefExoticComponent<
  TimeInputProps & React.RefAttributes<InputHandle>
> = React.forwardRef<InputHandle, TimeInputProps>(
  function TimeInputField(props, ref) {
    useInspectable('TimeInput', props);
    const {
      label,
      isLabelHidden = false,
      description,
      isOptional = false,
      isRequired = false,
      isDisabled = false,
      disabledMessage,
      value,
      onChange,
      isLoading = false,
      min,
      max,
      hasSeconds = false,
      hasClear = false,
      hourFormat,
      increment = 1,
      placeholder = DEFAULT_PLACEHOLDER,
      size,
      status,
      statusVariant = 'attached',
      labelTooltip,
      presentation,
      nativePicker,
      pickerStyle = 'compact',
      id,
      isHidden,
    } = props;
    const own = useTimeInputStyles();
    const strings = useStrings();
    const group = useInputGroup();
    useControlledWarning('TimeInput', {
      value,
      onChange,
      valueName: 'value',
      onChangeName: 'onChange',
    });
    const resolvedSize = useSlotSize(size ?? group?.size, 'md');
    const inner = React.useRef<TextInputInstance>(null);
    useInputHandle(ref, inner);

    const disabled = isDisabled || group?.isDisabled === true;
    const shownStatus = group ? group.status : status;
    const optionality = useFormOptionality(isRequired, isOptional);
    const a11y = fieldAccessibility(strings, {
      groupLabel: group?.label,
      label,
      isRequired: optionality.isRequired || group?.isRequired === true,
      status: shownStatus,
      description: group ? group.description : description,
      disabledMessage,
      isDisabled: disabled,
    });
    const isTwelveHour =
      hourFormat !== undefined
        ? hourFormat === '12h'
        : localeUses12Hour(strings.locale);

    const hidden = isHidden !== undefined ? {isHidden} : null;
    const control = baseTargetProps(
      carryInspect(props, {...(id !== undefined ? {id} : null), ...hidden}),
    );
    const {pointer} = usePointerKind();
    const minuteInterval = nativeMinuteInterval(increment);
    const surface = useDatePresentation({
      control: 'TimeInput',
      presentation,
      nativePicker,
      kind: 'time',
      canExpress:
        group === null &&
        !hasSeconds &&
        minuteInterval !== null &&
        nativeTimeBounds(min, max),
      pointer,
    });
    const parts = parseISOTime(value);
    const segment =
      surface === 'native' ? (
        <NativeDatePickerField
          control="TimeInput"
          mode="time"
          label={label}
          value={value ?? ''}
          onCommit={next => onChange?.(next)}
          min={min}
          max={max}
          minuteInterval={minuteInterval ?? 1}
          hourCycle={
            hourFormat === undefined
              ? undefined
              : hourFormat === '12h'
                ? 'h12'
                : 'h23'
          }
          pickerStyle={pickerStyle}
          displayValue={
            parts ? formatTime(parts, strings, isTwelveHour, false) : ''
          }
          placeholder={placeholder}
          weekStartsOn={0}
          size={resolvedSize}
          status={shownStatus}
          statusVariant={statusVariant}
          isDisabled={disabled}
          disabledMessage={disabledMessage}
          isLoading={isLoading}
          hasClear={hasClear}
          icon={TIME_ICON}
          accessibilityLabel={a11y.accessibilityLabel}
          accessibilityHint={a11y.accessibilityHint}
          testID={control.testID}
          nativeID={control.nativeID}
          style={control.style}
        />
      ) : (
        <TimeSegment
          component="TimeInput"
          label={label}
          accessibilityLabel={a11y.accessibilityLabel}
          accessibilityHint={a11y.accessibilityHint}
          value={value ?? ''}
          onCommit={next => onChange?.(next)}
          min={min}
          max={max}
          hasSeconds={hasSeconds}
          isTwelveHour={isTwelveHour}
          increment={increment}
          placeholder={placeholder}
          size={resolvedSize}
          status={shownStatus}
          statusVariant={group ? 'attached' : statusVariant}
          isGrouped={group !== null}
          isDisabled={disabled}
          disabledMessage={disabledMessage}
          isLoading={isLoading}
          hasClear={hasClear}
          inputRef={inner}
          control={control}
          onFocusChange={
            group ? isFocused => group.setFocused(isFocused) : undefined
          }
        />
      );

    if (group) {
      return <View style={[own.grouped, control.style]}>{segment}</View>;
    }
    return (
      <FieldShell
        label={label}
        isLabelHidden={isLabelHidden}
        isDisabled={disabled}
        isOptional={isOptional}
        isRequired={isRequired}
        labelTooltip={labelTooltip}
        description={description}
        exposure="control"
        status={status}
        statusVariant={statusVariant}
        overlapSize={
          surface === 'native'
            ? nativePickerOverlap(resolvedSize)
            : resolvedSize
        }
        rootProps={baseTargetProps({...hidden})}>
        {segment}
      </FieldShell>
    );
  },
);

TimeInput.displayName = 'TimeInput';
