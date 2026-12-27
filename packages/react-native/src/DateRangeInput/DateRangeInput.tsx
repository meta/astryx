// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DateRangeInput — pick a start and an end date from a calendar sheet, with optional presets (core DateRangeInput).
 * @input label, value + onChange (`{start, end}` ISO dates; no range is `{start: '', end: ''}`), presets, min/max,
 *   minRangeSpan/maxRangeSpan, numberOfMonths, weekStartsOn, placeholder, size, description, isOptional/isRequired,
 *   isLabelHidden, labelTooltip, status + statusVariant, isDisabled + disabledMessage, isLoading, hasClear;
 *   presentation (RN extension, DateInput's vocabulary), calendar; id/isHidden on the trigger
 * @output with presentation `native` (or `adaptive-native`, the default only where a theme or the provider opts in to native, with the platform package's engine): the native
 *   range picker opened from the Astryx field — Android's Material date range picker; on iOS a native sheet with
 *   Starts/Ends rows of system date pickers. Otherwise: label block, a bordered box holding the range trigger (a leading calendar glyph, as core's toggle button
 *   before the field, then the formatted range or the placeholder) and the clear button, the status; the trigger opens a BottomSheet (B09) with the presets above a
 *   range calendar (Calendar's body)
 * @position filters, reports, bookings; inside an InputGroup it joins the group's border
 * RN/system control: React Native core has no date or range picker; the native ones come from the engine set
 *   (the native platform, platform/), used only where they can show the props (no presets, span limits or non-Gregorian
 *   calendar; never inside an InputGroup). The Astryx trigger is an RN `Pressable` (role button, the range as its
 *   value); presets are drawn buttons. On a fine pointer (or `presentation="popover"`) the range calendar opens
 *   in a Popover anchored to the field instead of the sheet.
 * Range words: `Intl.DateTimeFormat#formatRange` where the engine has it, else the two dates joined by an en dash.
 * Focus: the sheet's calendar takes screen-reader focus on the range start when it opens; focus returns to the
 *   trigger when it closes (the events are sent; what VoiceOver/TalkBack do is not measured). No InputHandle (A6):
 *   the trigger is a button, not a text field.
 */
import React from 'react';
import {Text, View} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance} from 'react-native';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {CalendarView} from '../Calendar/internal/CalendarView';
import {
  NativeDateRangePickerField,
  nativePickerOverlap,
} from '../Calendar/internal/NativePickerField';
import {
  usePointerKind,
  useDatePresentation,
} from '../Calendar/internal/presentation';
import {Popover} from '../Popover/Popover';
import {SwitchesWhileOpenContext} from '../internal/floatingReserve';
import {
  clampISO,
  compareISO,
  formatInterval,
  isOutOfBounds,
  parseInterval,
  parseISODate,
  rangeSpan,
  todayISO,
} from '../Calendar/internal/dates';
import {formatDateRange} from '../Calendar/internal/intl';
import type {RNBaseProps} from '../contract/base';
import {InputClearButton} from '../Field/InputClearButton';
import {ControlBox} from '../Field/internal/ControlBox';
import {fieldAccessibility} from '../Field/internal/fieldA11y';
import {FieldShell} from '../Field/internal/FieldShell';
import {Icon} from '../Icon/Icon';
import {useStrings} from '../i18n/strings';
import {
  useInputGroup,
  useInputGroupFocusReport,
} from '../InputGroup/internal/context';
import {
  composeLabel,
  useAccessibilityFocusReturn,
  useTargetAudit,
} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useControlledWarning} from '../internal/controlled';
import {useFormOptionality} from '../internal/formLayout';
import {useFormInteraction} from '../internal/interaction';
import {useSlotSize} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {useHitSlopLayout} from '../platform/hitTarget';
import {textRamp} from '../theme/typography';
import {
  DATE_RANGE_INPUT_CONTRACT,
  type DateRange,
  type DateRangeInputCoreProps,
  type DateRangePreset,
} from './DateRangeInput.contract';
import {
  RANGE_TOGGLE_ICON,
  useDateRangeInputStyles,
} from './DateRangeInput.styles';
import {PresetButton} from './internal/PresetButton';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {carryInspect, withInspectRef} from '../platform/inspect/registry';

export type DateRangeInputProps = DateRangeInputCoreProps & RNBaseProps;

const DEFAULT_PLACEHOLDER = String(
  DATE_RANGE_INPUT_CONTRACT.core.placeholder?.default ?? '',
);
/** No range: core's `null`. */
const EMPTY_DATE_RANGE: DateRange = {start: '', end: ''};

/** A value that names two valid dates, in order; else null (no range). */
function readRange(value: DateRange | undefined): DateRange | null {
  if (
    !value ||
    parseISODate(value.start) === null ||
    parseISODate(value.end) === null
  ) {
    return null;
  }
  return compareISO(value.start, value.end) <= 0
    ? value
    : {start: value.end, end: value.start};
}

interface RangeRules {
  readonly min?: string | undefined;
  readonly max?: string | undefined;
  readonly minRangeSpan?: number | undefined;
  readonly maxRangeSpan?: number | undefined;
}

/** Core: a preset is disabled when an endpoint breaks min/max or its span breaks the span rules. */
function isPresetDisabled(preset: DateRangePreset, rules: RangeRules): boolean {
  const range = readRange(preset.value);
  if (!range) {
    return true;
  }
  if (isOutOfBounds(range.start, rules) || isOutOfBounds(range.end, rules)) {
    return true;
  }
  const span = rangeSpan(range.start, range.end);
  return (
    (rules.minRangeSpan !== undefined && span < rules.minRangeSpan) ||
    (rules.maxRangeSpan !== undefined && span > rules.maxRangeSpan)
  );
}

export function DateRangeInput(props: DateRangeInputProps): React.JSX.Element {
  useInspectable('DateRangeInput', props);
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
    maxRangeSpan,
    minRangeSpan,
    presets,
    hasClear = true,
    placeholder = DEFAULT_PLACEHOLDER,
    size,
    status,
    statusVariant = 'attached',
    labelTooltip,
    numberOfMonths = 2,
    weekStartsOn = 0,
    presentation,
    calendar,
    id,
    isHidden,
  } = props;
  const s = useDateRangeInputStyles();
  const strings = useStrings();
  const group = useInputGroup();
  const form = useFormInteraction();
  useControlledWarning('DateRangeInput', {
    value,
    onChange,
    valueName: 'value',
    onChangeName: 'onChange',
  });
  const resolvedSize = useSlotSize(size ?? group?.size, 'md');
  const [isOpen, setOpen] = React.useState(false);
  // The first month the open calendar shows, kept here: when the popover switches to the bottom sheet (its room shrank)
  // the calendar mounts again there on the same month. Each opening starts at the range's month (else today's).
  const [shownMonth, setShownMonth] = React.useState<string | null>(null);
  if (!isOpen && shownMonth !== null) {
    setShownMonth(null);
  }
  const trigger = React.useRef<HostInstance>(null);
  const {hitSlop, onLayout} = useHitSlopLayout();
  useTargetAudit(trigger, {
    component: 'DateRangeInput',
    part: 'trigger',
    hitSlop,
  });
  useAccessibilityFocusReturn(trigger, isOpen);

  const disabled = isDisabled || group?.isDisabled === true;
  const editable = !disabled && !isLoading;
  useInputGroupFocusReport(group, isOpen && editable);
  const range = readRange(value);
  const rules: RangeRules = {min, max, minRangeSpan, maxRangeSpan};
  const words = range
    ? formatDateRange(range.start, range.end, strings, 'date')
    : '';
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

  const commit = (next: DateRange) => {
    form.markInteracted();
    if (next.start !== value.start || next.end !== value.end) {
      onChange(next);
    }
  };
  const {pointer, onPointerDown} = usePointerKind();
  const canExpress =
    group === null &&
    !(presets && presets.length > 0) &&
    minRangeSpan === undefined &&
    maxRangeSpan === undefined;
  const surface = useDatePresentation({
    control: 'DateRangeInput',
    presentation,
    kind: 'date',
    calendar,
    canExpress,
    pointer,
  });
  const open = () => {
    // The popover's anchor toggles it from the touch itself.
    if (editable && surface !== 'popover') {
      setOpen(true);
    }
  };

  const hidden = isHidden !== undefined ? {isHidden} : null;
  const base = baseTargetProps(
    carryInspect(props, {...(id !== undefined ? {id} : null), ...hidden}),
  );
  const box = (
    <ControlBox
      component="DateRangeInput"
      size={resolvedSize}
      isGrouped={group !== null}
      isFocused={isOpen}
      isDisabled={disabled}
      isLoading={isLoading}
      status={shownStatus}
      statusVariant={group ? 'attached' : statusVariant}
      disabledMessage={disabledMessage}
      onBoxTap={open}
      onPointerDown={onPointerDown}
      end={
        hasClear && range && editable ? (
          <InputClearButton
            label={composeLabel(strings, [strings.clear, label])}
            onClick={() => commit(EMPTY_DATE_RANGE)}
          />
        ) : null
      }>
      <Pressable
        {...base}
        ref={withInspectRef(base, trigger)}
        onLayout={onLayout}
        hitSlop={hitSlop}
        onPress={open}
        {...(disabled && disabledMessage === undefined
          ? {disabled: true}
          : null)}
        accessibilityRole="button"
        accessibilityLabel={a11y.accessibilityLabel}
        {...(a11y.accessibilityHint !== undefined
          ? {accessibilityHint: a11y.accessibilityHint}
          : null)}
        accessibilityValue={{text: words}}
        accessibilityState={{
          disabled: !editable,
          busy: isLoading,
          expanded: isOpen,
        }}
        style={[s.trigger, base.style]}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          <SurroundingText
            color={disabled ? s.iconDisabled.color : s.icon.color}>
            <Icon icon={RANGE_TOGGLE_ICON} size="sm" />
          </SurroundingText>
        </View>
        <Text
          style={[
            s.words,
            !range && s.placeholder,
            disabled && s.wordsDisabled,
          ]}
          numberOfLines={1}
          {...textRamp('body')}>
          {range ? words : placeholder}
        </Text>
      </Pressable>
    </ControlBox>
  );

  const content = isOpen ? (
    <View style={s.sheet}>
      {presets && presets.length > 0 ? (
        <View style={s.presets}>
          {presets.map(preset => (
            <PresetButton
              key={preset.label}
              label={preset.label}
              isSelected={
                range !== null &&
                preset.value.start === range.start &&
                preset.value.end === range.end
              }
              isDisabled={isPresetDisabled(preset, rules)}
              onPick={() => {
                const next = readRange(preset.value);
                if (next) {
                  commit(next);
                }
                setOpen(false);
              }}
            />
          ))}
        </View>
      ) : null}
      <CalendarView
        mode="range"
        value={range ? formatInterval(range) : ''}
        onChange={interval => {
          const next = parseInterval(interval);
          if (next) {
            commit(next);
          }
          setOpen(false);
        }}
        numberOfMonths={numberOfMonths}
        weekStartsOn={weekStartsOn}
        focusDate={shownMonth ?? range?.start ?? clampISO(todayISO(), min, max)}
        onFocusDateChange={setShownMonth}
        // The popover sizes to the months it shows (four to six week rows each) and is placed for six rows per line of
        // months (the surface's reserve: side by side the taller month counts, stacked each one). The sheet keeps six
        // rows.
        hasVariableRowCount={surface === 'popover'}
        hasArrowSlopInset={surface === 'popover'}
        {...(min !== undefined ? {min} : null)}
        {...(max !== undefined ? {max} : null)}
        {...(minRangeSpan !== undefined ? {minRangeSpan} : null)}
        {...(maxRangeSpan !== undefined ? {maxRangeSpan} : null)}
        isAutoFocus
      />
    </View>
  ) : null;
  const sheet =
    surface === 'bottom-sheet' ? (
      <BottomSheet
        label={label}
        isOpen={isOpen && editable}
        onOpenChange={setOpen}
        height="hug">
        {content}
      </BottomSheet>
    ) : null;
  const field =
    surface === 'popover' ? (
      <SwitchesWhileOpenContext.Provider value>
        <Popover
          label={label}
          presentation="popover"
          placement="below"
          alignment="start"
          isOpen={isOpen && editable}
          onOpenChange={next => setOpen(next && editable)}
          isEnabled={editable}
          // The field keeps the row's width, as it does without the popover (the Popover's trigger hugs by default).
          triggerWidth="fill"
          content={content}>
          {box}
        </Popover>
      </SwitchesWhileOpenContext.Provider>
    ) : (
      box
    );

  if (surface === 'native') {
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
        overlapSize={nativePickerOverlap(resolvedSize)}
        rootProps={baseTargetProps({...hidden})}>
        <NativeDateRangePickerField
          label={label}
          value={range}
          onCommit={commit}
          min={min}
          max={max}
          displayValue={words}
          placeholder={placeholder}
          weekStartsOn={weekStartsOn}
          size={resolvedSize}
          status={shownStatus}
          statusVariant={statusVariant}
          isDisabled={disabled}
          disabledMessage={disabledMessage}
          isLoading={isLoading}
          hasClear={hasClear}
          icon={RANGE_TOGGLE_ICON}
          accessibilityLabel={a11y.accessibilityLabel}
          accessibilityHint={a11y.accessibilityHint}
          testID={base.testID}
          nativeID={base.nativeID}
          style={base.style}
        />
      </FieldShell>
    );
  }

  if (group) {
    return (
      <View style={[s.grouped, base.style]}>
        {field}
        {sheet}
      </View>
    );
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
      {field}
      {sheet}
    </FieldShell>
  );
}
