// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DateInput — type a date or pick it from a calendar (core DateInput).
 * @input label, value + onChange (ISO `YYYY-MM-DD`; clearing reports `''`), min/max, placeholder, format,
 *   numberOfMonths, weekStartsOn, size, description, isOptional/isRequired, isLabelHidden, labelTooltip,
 *   status + statusVariant, isDisabled + disabledMessage, isLoading, hasClear, presentation; id/isHidden on the
 *   control; ref → InputHandle
 * @output label block and status around the Astryx field. On touch (every phone) the field is one press target in
 *   the bordered box (the calendar glyph and the formatted date): a tap anywhere on it opens the calendar (Calendar's
 *   body) in a BottomSheet (B09), or with `presentation="popover"` in a Popover anchored to the box, and no virtual
 *   keyboard rises. Once a mouse or trackpad is used on it (iPad, Mac Catalyst) it is core's typed field: a leading
 *   calendar toggle and an RN TextInput, the calendar in a Popover
 * @position forms, scheduling, deadlines; inside an InputGroup it joins the group's border
 * Drawn only: DateInput never shows the OS picker (core's `native` and `adaptive-native` surfaces, `nativePicker` and
 *   `calendar` are not offered). A theme's `native.presentation` or the provider's `nativePresentation` does not
 *   reach it; naming DateInput there logs one development warning.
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
import {
  drawnDateInputSurface,
  useIgnoredDateInputPresentationWarning,
  usePointerKind,
} from '../Calendar/internal/presentation';
import {
  DATE_INPUT_CONTRACT,
  type DateInputCoreProps,
} from './DateInput.contract';
import {useDateInputStyles} from './DateInput.styles';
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
    useIgnoredDateInputPresentationWarning();
    const surface = drawnDateInputSurface(presentation, pointer);
    const segment = (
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
        surface={surface}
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
        overlapSize={resolvedSize}
        rootProps={baseTargetProps({...hidden})}>
        {segment}
      </FieldShell>
    );
  },
);

DateInput.displayName = 'DateInput';
