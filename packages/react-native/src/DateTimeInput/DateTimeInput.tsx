// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DateTimeInput — a date and a time of day in one field (core DateTimeInput).
 * @input label, value + onChange (ISO `YYYY-MM-DDTHH:MM[:SS]`; clearing reports `''`), min/max (datetimes), hasSeconds,
 *   hourFormat, timeIncrement, placeholder, timePlaceholder, timeLabel, numberOfMonths, weekStartsOn, size,
 *   description, isOptional/isRequired, isLabelHidden, labelTooltip, status, isDisabled + disabledMessage, isLoading,
 *   hasClear; id/isHidden on the date field; ref → InputHandle (the date field)
 *   presentation (+ core's legacy nativePicker), calendar, pickerStyle (iOS)
 * @output label block and status around either the native picker (presentation `native`, or `adaptive-native` —
 *   the default only where a theme or the provider opts in to native — with the platform package's engine: one iOS UIDatePicker in date-and-time mode — the system
 *   draws its two pills — or, on Android, the Material date picker then the time picker opened from the Astryx field)
 *   or an unbordered row of two bordered segments — the date (on touch one press target, the calendar glyph and the
 *   date, that opens the calendar in a BottomSheet from a tap anywhere on it, no virtual keyboard; with a mouse or
 *   trackpad a leading calendar toggle + typed, the calendar in a Popover) and the time (clock glyph, typed) — that
 *   stack below 400 dp, one clear
 * @position scheduling, event creation, deadlines
 * RN/system control: React Native core has no OS date or time picker; the native one comes from the engine set
 *   (the native platform, platform/), used only where it can show the value (no seconds; a timeIncrement it can step by).
 * Value: onChange fires when both parts are set (a lone date or time waits inside the field); min/max bound the date,
 *   and the time on min's and max's own days. The closed date shows core's `date` format.
 * Composition: Field/internal FieldShell, DateInput/internal/DateSegment, TimeInput/internal/TimeSegment.
 */
import React from 'react';
import {View} from 'react-native';
import type {LayoutChangeEvent, TextInputInstance} from 'react-native';
import {
  formatDate,
  formatTime,
  localeUses12Hour,
  parseISOTime,
} from '../Calendar/internal/intl';
import {NativeDatePickerField} from '../Calendar/internal/NativePickerField';
import {
  nativeMinuteInterval,
  usePointerKind,
  useDatePresentation,
} from '../Calendar/internal/presentation';
import {DATE_TOGGLE_ICON} from '../DateInput/DateInput.styles';
import {compareISO, parseISODate} from '../Calendar/internal/dates';
import type {InputHandle, RNBaseProps} from '../contract/base';
import {DateSegment} from '../DateInput/internal/DateSegment';
import {fieldAccessibility} from '../Field/internal/fieldA11y';
import {FieldShell} from '../Field/internal/FieldShell';
import {formatMessage, useStrings} from '../i18n/strings';
import {baseTargetProps} from '../internal/base';
import {useControlledWarning} from '../internal/controlled';
import {useFormOptionality} from '../internal/formLayout';
import {useSlotSize} from '../internal/size';
import {TimeSegment} from '../TimeInput/internal/TimeSegment';
import {useInputHandle} from '../TextInput/TextInput.shared';
import {
  DATE_TIME_INPUT_CONTRACT,
  type DateTimeInputCoreProps,
} from './DateTimeInput.contract';
import {
  DATE_TIME_WRAP_WIDTH,
  useDateTimeInputStyles,
} from './DateTimeInput.styles';
import {splitDateTime} from './internal/dateTime';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {carryInspect} from '../platform/inspect/registry';

export type DateTimeInputProps = DateTimeInputCoreProps & RNBaseProps;

const DEFAULT_PLACEHOLDER = String(
  DATE_TIME_INPUT_CONTRACT.core.placeholder?.default ?? '',
);
const DEFAULT_TIME_PLACEHOLDER = String(
  DATE_TIME_INPUT_CONTRACT.core.timePlaceholder?.default ?? '',
);

export const DateTimeInput: React.ForwardRefExoticComponent<
  DateTimeInputProps & React.RefAttributes<InputHandle>
> = React.forwardRef<InputHandle, DateTimeInputProps>(
  function DateTimeInputField(props, ref) {
    useInspectable('DateTimeInput', props);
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
      hourFormat,
      timeIncrement = 1,
      hasClear = false,
      placeholder = DEFAULT_PLACEHOLDER,
      timePlaceholder = DEFAULT_TIME_PLACEHOLDER,
      timeLabel,
      size,
      status,
      labelTooltip,
      numberOfMonths = 1,
      weekStartsOn = 0,
      presentation,
      nativePicker,
      calendar,
      pickerStyle = 'compact',
      id,
      isHidden,
    } = props;
    const s = useDateTimeInputStyles();
    const strings = useStrings();
    useControlledWarning('DateTimeInput', {
      value,
      onChange,
      valueName: 'value',
      onChangeName: 'onChange',
    });
    const resolvedSize = useSlotSize(size, 'md');
    const dateRef = React.useRef<TextInputInstance>(null);
    const timeRef = React.useRef<TextInputInstance>(null);
    useInputHandle(ref, dateRef);
    const [width, setWidth] = React.useState<number | null>(null);

    const committed = splitDateTime(value);
    // A part picked while the other is still empty waits here until the value is whole.
    const [partial, setPartial] = React.useState({date: '', time: ''});
    const datePart = committed?.date ?? partial.date;
    const timePart = committed?.time ?? partial.time;
    const minParts = splitDateTime(min);
    const maxParts = splitDateTime(max);
    const minDate = minParts?.date ?? (parseISODate(min) ? min : undefined);
    const maxDate = maxParts?.date ?? (parseISODate(max) ? max : undefined);
    const timeMin =
      minParts && datePart === minParts.date ? minParts.time : undefined;
    const timeMax =
      maxParts && datePart === maxParts.date ? maxParts.time : undefined;

    const emit = (date: string, time: string) => {
      if (date && time) {
        let next = `${date}T${time}`;
        // Keep the whole value inside min/max (a date moved onto min's or max's day may carry a time outside it).
        if (min && minParts && compareISO(next, min) < 0) {
          next = min;
        }
        if (max && maxParts && compareISO(next, max) > 0) {
          next = max;
        }
        setPartial({date: '', time: ''});
        if (next !== value) {
          onChange(next);
        }
        return;
      }
      setPartial({date, time});
      if (value) {
        onChange('');
      }
    };

    const disabled = isDisabled;
    const optionality = useFormOptionality(isRequired, isOptional);
    const shared = {
      isRequired: optionality.isRequired,
      status,
      description,
      disabledMessage,
      isDisabled: disabled,
    };
    const dateA11y = fieldAccessibility(strings, {label, ...shared});
    const resolvedTimeLabel =
      timeLabel ?? formatMessage(strings.timeOf, {label});
    const timeA11y = fieldAccessibility(strings, {
      label: resolvedTimeLabel,
      ...shared,
    });
    const isTwelveHour =
      hourFormat !== undefined
        ? hourFormat === '12h'
        : localeUses12Hour(strings.locale);
    const isStacked = width !== null && width < DATE_TIME_WRAP_WIDTH;

    const hidden = isHidden !== undefined ? {isHidden} : null;
    const control = baseTargetProps(
      carryInspect(props, {...(id !== undefined ? {id} : null), ...hidden}),
    );
    const timeControl = baseTargetProps({...hidden});
    const hasAny = datePart !== '' || timePart !== '';
    const {pointer, onPointerDown} = usePointerKind();
    const minuteInterval = nativeMinuteInterval(timeIncrement);
    const surface = useDatePresentation({
      control: 'DateTimeInput',
      presentation,
      nativePicker,
      kind: 'date',
      calendar,
      canExpress: !hasSeconds && minuteInterval !== null,
      pointer,
    });
    const committedTime = committed ? parseISOTime(committed.time) : null;
    const nativeWords =
      committed && committedTime
        ? `${formatDate(committed.date, strings.locale, 'date')} ${formatTime(committedTime, strings, isTwelveHour, false)}`
        : '';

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
        statusVariant="attached"
        overlapSize={null}
        rootProps={baseTargetProps({...hidden})}>
        {surface === 'native' ? (
          <NativeDatePickerField
            control="DateTimeInput"
            mode="dateTime"
            label={label}
            value={committed ? `${committed.date}T${committed.time}` : ''}
            onCommit={next => onChange(next)}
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
            displayValue={nativeWords}
            placeholder={placeholder}
            weekStartsOn={weekStartsOn}
            size={resolvedSize}
            status={status}
            statusVariant="attached"
            isDisabled={disabled}
            disabledMessage={disabledMessage}
            isLoading={isLoading}
            hasClear={hasClear}
            icon={DATE_TOGGLE_ICON}
            accessibilityLabel={dateA11y.accessibilityLabel}
            accessibilityHint={dateA11y.accessibilityHint}
            testID={control.testID}
            nativeID={control.nativeID}
            style={control.style}
          />
        ) : (
          <View
            style={isStacked ? s.column : s.row}
            onLayout={(event: LayoutChangeEvent) =>
              setWidth(event.nativeEvent.layout.width)
            }>
            <View style={isStacked ? s.stackedCell : s.dateCell}>
              <DateSegment
                component="DateTimeInput"
                label={label}
                accessibilityLabel={dateA11y.accessibilityLabel}
                accessibilityHint={dateA11y.accessibilityHint}
                value={datePart}
                onCommit={date => emit(date, timePart)}
                min={minDate}
                max={maxDate}
                numberOfMonths={numberOfMonths}
                weekStartsOn={weekStartsOn}
                format="date"
                placeholder={placeholder}
                size={resolvedSize}
                status={status}
                statusVariant="attached"
                isGrouped={false}
                isDisabled={disabled}
                disabledMessage={disabledMessage}
                isLoading={isLoading}
                hasClear={false}
                inputRef={dateRef}
                control={control}
                surface={surface === 'popover' ? 'popover' : 'bottom-sheet'}
                onPointerDown={onPointerDown}
                pointer={pointer}
              />
            </View>
            <View style={isStacked ? s.stackedCell : s.timeCell}>
              <TimeSegment
                component="DateTimeInput"
                label={label}
                accessibilityLabel={timeA11y.accessibilityLabel}
                accessibilityHint={timeA11y.accessibilityHint}
                value={timePart}
                onCommit={time => emit(datePart, time)}
                min={timeMin}
                max={timeMax}
                hasSeconds={hasSeconds}
                isTwelveHour={isTwelveHour}
                increment={timeIncrement}
                placeholder={timePlaceholder}
                size={resolvedSize}
                status={status}
                statusVariant="attached"
                isGrouped={false}
                isDisabled={disabled}
                disabledMessage={disabledMessage}
                isLoading={isLoading}
                hasClear={hasClear && hasAny}
                onClear={() => {
                  setPartial({date: '', time: ''});
                  if (value) {
                    onChange('');
                  }
                }}
                inputRef={timeRef}
                control={timeControl}
              />
            </View>
          </View>
        )}
      </FieldShell>
    );
  },
);

DateTimeInput.displayName = 'DateTimeInput';
