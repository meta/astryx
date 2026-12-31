// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Calendar/internal/NativePickerField.tsx
 * @input A date-family field's resolved state (value, bounds, words, size, status, disabled/loading, clear, names) and
 *   which native control draws it
 * @output The platform's native picker (platform/presentation/pickers.ts host props), handed the theme's accent and
 *   mode, the locale, the Astryx field (PickerTrigger) the picker opens from (the iOS sheet, Android's Material dialogs),
 *   and the library's words. Focus returns to the field when the picker closes.
 * @position TimeInput and DateTimeInput (NativeDatePickerField) and DateRangeInput (NativeDateRangePickerField) render it
 *   when useDatePresentation resolves to `native` (DateInput draws only the Astryx picker); the field shell (label, description, status) stays theirs.
 * Haptics: the `select` moment when a pick commits from a surface that played no OS feedback (`feedback: 'none'`: the
 *   inline calendar and time list, the Material dialogs), never on UIDatePicker's wheels, which tick.
 */
import React from 'react';
import type {HostInstance, StyleProp, ViewStyle} from 'react-native';
import type {FieldSize} from '../../Field/Field.styles';
import type {FieldStatusValue} from '../../Field/internal/fieldA11y';
import type {IconName} from '../../icons/registry';
import {useStrings} from '../../i18n/strings';
import {composeLabel, useAccessibilityFocusReturn} from '../../internal/a11y';
import {useFormInteraction} from '../../internal/interaction';
import {isIOS} from '../../platform/constants';
import {useHaptics} from '../../platform/haptics';
import type {
  NativePickerFeedback,
  NativePickerFieldState,
  NativePickerMode,
  NativePickerStyle,
} from '../../platform/presentation/pickers';
import {useNativeControl} from '../../platform/presentation/usePresentation';
// The date controls' sheet composition joins the native-control table when a date input is in the tree (hosts/controls).
import '../../platform/hosts/datePicker/registerSheet';
import {useTokenReachWarnings} from '../../platform/presentation/tokenReach';
import {useAstryx} from '../../theme/useAstryx';
import {nativeFieldColorScheme} from '../../platform/hosts/appearance';
import {PickerTrigger} from './PickerTrigger';

interface SharedFieldProps {
  readonly label: string;
  readonly displayValue: string;
  readonly placeholder: string;
  readonly weekStartsOn: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  readonly size: FieldSize;
  readonly status?: FieldStatusValue | undefined;
  readonly statusVariant: 'attached' | 'detached' | 'tooltip';
  readonly isDisabled: boolean;
  readonly disabledMessage?: string | undefined;
  readonly isLoading: boolean;
  readonly hasClear: boolean;
  readonly icon: IconName;
  readonly accessibilityLabel: string;
  readonly accessibilityHint?: string | undefined;
  readonly testID?: string | undefined;
  readonly nativeID?: string | undefined;
  readonly style?: StyleProp<ViewStyle>;
}

/**
 * How far an attached status may slide under the native picker's field (FieldShell `overlapSize`): both platforms draw
 * the Astryx field box (PickerTrigger, through `renderField`), so as far as under the drawn field.
 */
export function nativePickerOverlap(size: FieldSize): FieldSize | null {
  return size;
}

/** The host props every picker shares, and the commit wrapper (interaction mark + haptic rule). */
function useShared(
  component: string,
  props: SharedFieldProps,
  hasValue: boolean,
  onClear: () => void,
  isNative: boolean,
) {
  const a = useAstryx();
  // The theme reaches the iOS picker through the accent and the mode, and the Material dialogs through nothing at run
  // time (the platform's token-reach map); an app override beyond that is said once in development.
  useTokenReachWarnings({
    control: isIOS() ? 'DatePickerView' : 'AstryxDatePicker',
    component,
    isNative,
  });
  const strings = useStrings();
  const haptics = useHaptics();
  const form = useFormInteraction();
  const [isOpen, setOpen] = React.useState(false);
  const field = React.useRef<HostInstance>(null);
  const reportField = React.useCallback((node: HostInstance | null) => {
    field.current = node;
  }, []);
  useAccessibilityFocusReturn(field, isOpen);
  const editable = !props.isDisabled && !props.isLoading;
  const clearLabel = composeLabel(strings, [strings.clear, props.label]);
  const clear = () => {
    form.markInteracted();
    onClear();
  };
  const felt = (feedback: NativePickerFeedback) => {
    form.markInteracted();
    if (feedback === 'none') {
      haptics.select();
    }
  };
  const renderField = ({open, isOpen: shown}: NativePickerFieldState) => (
    <PickerTrigger
      component={component}
      icon={props.icon}
      words={props.displayValue}
      placeholder={props.placeholder}
      size={props.size}
      status={props.status}
      statusVariant={props.statusVariant}
      isDisabled={props.isDisabled}
      disabledMessage={props.disabledMessage}
      isLoading={props.isLoading}
      isOpen={shown}
      onOpen={open}
      hasClear={props.hasClear}
      clearLabel={clearLabel}
      onClear={clear}
      accessibilityLabel={props.accessibilityLabel}
      accessibilityHint={props.accessibilityHint}
      testID={props.testID}
      nativeID={props.nativeID}
      reportRef={reportField}
    />
  );
  const host = {
    displayValue: props.displayValue,
    placeholder: props.placeholder,
    title: props.label,
    locale: strings.locale,
    firstDayOfWeek: props.weekStartsOn,
    size: props.size,
    isDisabled: props.isDisabled,
    isLoading: props.isLoading,
    hasClear: props.hasClear && hasValue && editable,
    onClear: clear,
    tint: a.tokens.color.accent,
    // iOS: the theme's chrome appearance (a dark-page theme's picker draws dark in light appearance too).
    colorScheme: nativeFieldColorScheme(a),
    onOpenChange: ({isOpen: next}: {isOpen: boolean}) => setOpen(next),
    words: {done: strings.done, cancel: strings.cancel, clear: clearLabel},
    renderField,
    accessibilityLabel: props.accessibilityLabel,
    ...(props.accessibilityHint !== undefined
      ? {accessibilityHint: props.accessibilityHint}
      : null),
    ...(props.testID !== undefined ? {testID: props.testID} : null),
    ...(props.nativeID !== undefined ? {nativeID: props.nativeID} : null),
    ...(props.style !== undefined ? {style: props.style} : null),
  };
  return {host, felt, isOpen};
}

export interface NativeDatePickerFieldProps extends SharedFieldProps {
  readonly control: 'DateInput' | 'TimeInput' | 'DateTimeInput';
  readonly mode: NativePickerMode;
  readonly value: string;
  readonly onCommit: (value: string) => void;
  readonly min?: string | undefined;
  readonly max?: string | undefined;
  readonly minuteInterval: number;
  readonly hourCycle?: 'h12' | 'h23' | undefined;
  readonly pickerStyle: NativePickerStyle;
}

export function NativeDatePickerField(
  props: NativeDatePickerFieldProps,
): React.JSX.Element | null {
  const Native = useNativeControl(props.control);
  const {value, onCommit} = props;
  const {host, felt} = useShared(
    props.control,
    props,
    value !== '',
    () => {
      if (value !== '') {
        onCommit('');
      }
    },
    Native !== null,
  );
  if (Native === null) {
    return null;
  }
  return (
    <Native
      {...host}
      mode={props.mode}
      value={value}
      onChange={({value: next, feedback}) => {
        felt(feedback);
        if (next !== value) {
          onCommit(next);
        }
      }}
      {...(props.min !== undefined ? {min: props.min} : null)}
      {...(props.max !== undefined ? {max: props.max} : null)}
      minuteInterval={props.minuteInterval}
      {...(props.hourCycle !== undefined ? {hourCycle: props.hourCycle} : null)}
      pickerStyle={props.pickerStyle}
    />
  );
}

export interface NativeDateRangePickerFieldProps extends SharedFieldProps {
  readonly value: {start: string; end: string} | null;
  readonly onCommit: (value: {start: string; end: string}) => void;
  readonly min?: string | undefined;
  readonly max?: string | undefined;
}

export function NativeDateRangePickerField(
  props: NativeDateRangePickerFieldProps,
): React.JSX.Element | null {
  const Native = useNativeControl('DateRangeInput');
  const strings = useStrings();
  const {value, onCommit} = props;
  const {host, felt} = useShared(
    'DateRangeInput',
    props,
    value !== null,
    () => onCommit({start: '', end: ''}),
    Native !== null,
  );
  if (Native === null) {
    return null;
  }
  return (
    <Native
      {...host}
      value={value ?? {start: '', end: ''}}
      onChange={({value: next, feedback}) => {
        felt(feedback);
        if (next.start !== value?.start || next.end !== value?.end) {
          onCommit(next);
        }
      }}
      {...(props.min !== undefined ? {min: props.min} : null)}
      {...(props.max !== undefined ? {max: props.max} : null)}
      startLabel={strings.rangeStartTitle}
      endLabel={strings.rangeEndTitle}
    />
  );
}
