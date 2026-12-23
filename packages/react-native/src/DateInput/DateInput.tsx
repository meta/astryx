// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DateInput — type a date or pick it from a calendar (core DateInput).
 * @input label, value + onChange (ISO `YYYY-MM-DD`; clearing reports `''`), min/max, placeholder, format,
 *   numberOfMonths, weekStartsOn, size, description, isOptional/isRequired, isLabelHidden, labelTooltip,
 *   status + statusVariant, isDisabled + disabledMessage, isLoading, hasClear; id/isHidden on the control;
 *   ref → InputHandle
 *   presentation (+ core's legacy nativePicker), calendar, pickerStyle (iOS)
 * @output label block and status around either the native picker (presentation `native`, or `adaptive-native` —
 *   the default only where a theme or the provider opts in to native — with the platform package's engine: iOS UIDatePicker in a native sheet, Android's Material date
 *   picker; both opened from the Astryx field) or the Astryx field. On touch (every phone) that field is one press target in
 *   the bordered box (the calendar glyph and the formatted date): a tap anywhere on it opens the calendar (Calendar's
 *   body) in a BottomSheet (B09), or with `presentation="popover"` in a Popover anchored to the box, and no virtual
 *   keyboard rises. Once a mouse or trackpad is used on it (iPad, Mac Catalyst) it is core's typed field: a leading
 *   calendar toggle and an RN TextInput, the calendar in a Popover
 * @position forms, scheduling, deadlines; inside an InputGroup it joins the group's border (always the Astryx field)
 * Default: the Astryx field and picker (library default `adaptive-bottom-sheet`; core's is `adaptive-native`).
 * RN/system control: React Native core has no OS date picker (DatePickerIOS/DatePickerAndroid were removed); the
 *   native pickers are the platform's (`@astryxdesign/react-native/controls`: the iOS UIDatePicker in the
 *   library's sheet, Android's Material dialogs). Without them — Jest, the web, an app without the controls package, the
 *   provider's `isPlatformEnabled={false}` — `native`/`adaptive-native` draw the Astryx bottom sheet
 *   (has the whole rule, in core's vocabulary).
 * Accessibility: on touch the press target is the one element (role button; name, hint, value = the spoken date,
 *   expanded while the calendar is open); a screen reader's activation and Enter or Space on a hardware keyboard open
 *   the calendar, and focus returns to the field when it closes. The typed field's text field is the one element there,
 *   with role adjustable. Both keep the adjust actions: increment/decrement move a day, custom actions a month (words
 *   from Intl.RelativeTimeFormat).
 * Composition: Field/internal FieldShell + ControlBox, internal/DateSegment, Calendar/internal (dates, Intl).
 */
import React from 'react';
import {View} from 'react-native';
import type {TextInputInstance} from 'react-native';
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
import {formatDate} from '../Calendar/internal/intl';
import {
  NativeDatePickerField,
  nativePickerOverlap,
} from '../Calendar/internal/NativePickerField';
import {
  usePointerKind,
  useDatePresentation,
} from '../Calendar/internal/presentation';
import {
  DATE_INPUT_CONTRACT,
  type DateInputCoreProps,
} from './DateInput.contract';
import {DATE_TOGGLE_ICON, useDateInputStyles} from './DateInput.styles';
import {DateSegment} from './internal/DateSegment';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {carryInspect} from '../platform/inspect/registry';

export type DateInputProps = DateInputCoreProps & RNBaseProps;

const DEFAULT_PLACEHOLDER = String(
  DATE_INPUT_CONTRACT.core.placeholder?.default ?? '',
);

export const DateInput: React.ForwardRefExoticComponent<
  DateInputProps & React.RefAttributes<InputHandle>
> = React.forwardRef<InputHandle, DateInputProps>(
  function DateInputField(props, ref) {
    useInspectable('DateInput', props);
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
      placeholder = DEFAULT_PLACEHOLDER,
      size,
      status,
      statusVariant = 'attached',
      labelTooltip,
      hasClear = false,
      numberOfMonths = 1,
      weekStartsOn = 0,
      format = 'date_long',
      presentation,
      nativePicker,
      calendar,
      pickerStyle = 'compact',
      id,
      isHidden,
    } = props;
    const own = useDateInputStyles();
    const strings = useStrings();
    const group = useInputGroup();
    useControlledWarning('DateInput', {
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
    // FormLayout `defaultOptionality: 'required'` makes every field not marked optional required (core).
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

    const hidden = isHidden !== undefined ? {isHidden} : null;
    const control = baseTargetProps(
      carryInspect(props, {...(id !== undefined ? {id} : null), ...hidden}),
    );
    const {pointer, onPointerDown} = usePointerKind();
    // Inside an InputGroup the field joins the group's border: always the Astryx field.
    const surface = useDatePresentation({
      control: 'DateInput',
      presentation,
      nativePicker,
      kind: 'date',
      calendar,
      canExpress: group === null,
      pointer,
    });
    const segment =
      surface === 'native' ? (
        <NativeDatePickerField
          control="DateInput"
          mode="date"
          label={label}
          value={value ?? ''}
          onCommit={next => onChange?.(next)}
          min={min}
          max={max}
          minuteInterval={1}
          pickerStyle={pickerStyle}
          displayValue={value ? formatDate(value, strings.locale, format) : ''}
          placeholder={placeholder}
          weekStartsOn={weekStartsOn}
          size={resolvedSize}
          status={shownStatus}
          statusVariant={statusVariant}
          isDisabled={disabled}
          disabledMessage={disabledMessage}
          isLoading={isLoading}
          hasClear={hasClear}
          icon={DATE_TOGGLE_ICON}
          accessibilityLabel={a11y.accessibilityLabel}
          accessibilityHint={a11y.accessibilityHint}
          testID={control.testID}
          nativeID={control.nativeID}
          style={control.style}
        />
      ) : (
        <DateSegment
          component="DateInput"
          label={label}
          accessibilityLabel={a11y.accessibilityLabel}
          accessibilityHint={a11y.accessibilityHint}
          value={value ?? ''}
          onCommit={next => onChange?.(next)}
          min={min}
          max={max}
          numberOfMonths={numberOfMonths}
          weekStartsOn={weekStartsOn}
          format={format}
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
          surface={surface === 'popover' ? 'popover' : 'bottom-sheet'}
          onPointerDown={onPointerDown}
          pointer={pointer}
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

DateInput.displayName = 'DateInput';
