// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Test double for the platform's controls package (`@astryxdesign/react-native/controls`) as the
 * library reads it through `AstryxPlatform.capability('controls')` (src/platform/hosts/controls.tsx, src/platform/
 * gestures/native.ts): native controls, date pickers and gesture views that render a plain View carrying the props the
 * library hands them, with switchable availability per control. Render-model facts only; the native controls are the
 * platform package's.
 *
 * The double offers no UIDatePicker view (`datePickerView()` null), so the library takes the dialog-field path the
 * platform takes on Android: the picker doubles receive the date family's host props (NativeDatePickerProps) directly.
 * Scripted through the platform's `/testing` (test/platformPackages); `restore()` (or the platform's
 * `resetPlatformForTesting()`) puts the real loader back.
 */
import React from 'react';
import {View} from 'react-native';
import type {
  ControlsCapabilityModule,
  NativeDatePickerProps,
  NativeDateRangePickerProps,
  OpenDateRangeResult,
  OpenDateResult,
} from '../platform/src/index';
import type {
  NativeControlName,
  NativeTextInputHandle,
} from '../src/platform/presentation/controls';
import {
  installedCapabilityPackage,
  restoreCapabilityPackages,
  scriptCapabilityPackage,
} from './platformPackages';

export const RECORDED_NATIVE_BUTTON = 'RecordedNativeButton';
export const RECORDED_NATIVE_TEXT_INPUT = 'RecordedNativeTextInput';
export const RECORDED_NATIVE_DATE_PICKER = 'RecordedNativeDatePicker';
export const RECORDED_NATIVE_DATE_RANGE_PICKER =
  'RecordedNativeDateRangePicker';

/** Whether the picker doubles draw the component's Astryx field (as the Android dialogs do) through `renderField`. */
const pickerOptions = {rendersField: false};

type HostProps = Record<string, unknown> & {
  style?: unknown;
  testID?: string;
  nativeID?: string;
};

/** The native Button's props as the library hands them (`symbolName` already resolved from the Astryx icon name). */
function RecordedNativeButton({
  style,
  testID,
  nativeID,
  ...props
}: HostProps): React.JSX.Element {
  return (
    <View
      style={style as never}
      {...(testID !== undefined ? {testID} : null)}
      {...(nativeID !== undefined ? {nativeID} : null)}
      {...({hostProps: props} as object)}
    />
  );
}
RecordedNativeButton.displayName = RECORDED_NATIVE_BUTTON;

/** The text field double keeps a focus flag behind its handle, so InputHandle forwarding can be checked. */
function RecordedNativeTextInput({
  style,
  testID,
  nativeID,
  ref,
  handleRef,
  ...props
}: HostProps & {
  ref?: React.Ref<NativeTextInputHandle>;
  handleRef?: React.Ref<NativeTextInputHandle>;
  onFocus?: () => void;
  onBlur?: () => void;
}): React.JSX.Element {
  const focused = React.useRef(false);
  // The handle comes through `ref` (React 19: a prop) or, until 0.8.0, `handleRef`.
  React.useImperativeHandle<NativeTextInputHandle, NativeTextInputHandle>(
    ref ?? handleRef,
    () => ({
      focus: () => {
        focused.current = true;
        props.onFocus?.();
      },
      blur: () => {
        focused.current = false;
        props.onBlur?.();
      },
      isFocused: () => focused.current,
    }),
  );
  return (
    <View
      style={style as never}
      {...(testID !== undefined ? {testID} : null)}
      {...(nativeID !== undefined ? {nativeID} : null)}
      {...({hostProps: props} as object)}
    />
  );
}
RecordedNativeTextInput.displayName = RECORDED_NATIVE_TEXT_INPUT;

/**
 * The date pickers' double: a View carrying the host props (functions included), and — when the recording's
 * `state.rendersField` is set — the Astryx field the component hands `renderField`, opened by the double's `open`.
 */
function RecordedNativeDatePicker({
  style,
  testID,
  nativeID,
  ...props
}: NativeDatePickerProps): React.JSX.Element {
  return (
    <View
      style={style}
      {...(testID !== undefined ? {testID} : null)}
      {...(nativeID !== undefined ? {nativeID} : null)}
      {...({hostProps: props} as object)}>
      {pickerOptions.rendersField
        ? props.renderField({
            open: () => props.onOpenChange?.({isOpen: true}),
            isOpen: false,
          })
        : null}
    </View>
  );
}
RecordedNativeDatePicker.displayName = RECORDED_NATIVE_DATE_PICKER;

function RecordedNativeDateRangePicker({
  style,
  testID,
  nativeID,
  ...props
}: NativeDateRangePickerProps): React.JSX.Element {
  return (
    <View
      style={style}
      {...(testID !== undefined ? {testID} : null)}
      {...(nativeID !== undefined ? {nativeID} : null)}
      {...({hostProps: props} as object)}>
      {pickerOptions.rendersField
        ? props.renderField({
            open: () => props.onOpenChange?.({isOpen: true}),
            isOpen: false,
          })
        : null}
    </View>
  );
}
RecordedNativeDateRangePicker.displayName = RECORDED_NATIVE_DATE_RANGE_PICKER;

const DATE_CONTROLS: readonly NativeControlName[] = [
  'DateInput',
  'TimeInput',
  'DateTimeInput',
  'DateRangeInput',
];

export interface RecordingControls {
  /** Flip the package's probes: `available` for every control, `supported` per control. */
  readonly state: {
    available: boolean;
    supported: Set<NativeControlName>;
    rendersField: boolean;
  };
  /** Puts the real controls loader back. */
  restore(): void;
}

const unsupported = async (): Promise<OpenDateResult> => ({
  ok: false,
  reason: 'unsupported',
});
const unsupportedRange = async (): Promise<OpenDateRangeResult> => ({
  ok: false,
  reason: 'unsupported',
});
const Nothing = (): null => null;

/** A controls package with nothing registered: every probe false, every view rendering nothing (what a patch lays over). */
const ABSENT: ControlsCapabilityModule = {
  NativeButton: Nothing,
  isNativeButtonAvailable: () => false,
  NativeTextField:
    Nothing as unknown as ControlsCapabilityModule['NativeTextField'],
  isNativeTextFieldAvailable: () => false,
  AstryxDatePicker: {
    isAvailable: () => false,
    version: () => null,
    openDate: unsupported,
    openDateRange: unsupportedRange,
    openTime: unsupported,
  },
  datePickerView: () => null,
  isDatePickerViewAvailable: () => false,
  AndroidDatePicker: Nothing,
  AndroidDateRangePicker: Nothing,
  isAndroidDatePickerAvailable: () => false,
  SwipeRowView: Nothing,
  isSwipeRowViewAvailable: () => false,
  DragSnapView: Nothing,
  isDragSnapViewAvailable: () => false,
  ZoomPagerView: Nothing,
  isZoomPagerViewAvailable: () => false,
};

/** Installs (or extends) the controls-package double the library's loader answers with (over an all-absent package). */
export function scriptControlsPackage(
  patch: Partial<ControlsCapabilityModule>,
): void {
  scriptCapabilityPackage('controls', {
    ...(installedCapabilityPackage('controls') ?? ABSENT),
    ...patch,
  });
}

/** Removes every package double (the real loader answers again). */
export function restoreControlsPackage(): void {
  restoreCapabilityPackages();
}

/**
 * Scripts the controls package with the recording controls: Button and TextInput by default (`supported` names which
 * controls have a host); the date family's pickers when their names are listed.
 */
export function createRecordingControls(
  supported: readonly NativeControlName[] = ['Button', 'TextInput'],
): RecordingControls {
  const state = {
    available: true,
    supported: new Set<NativeControlName>(supported),
    get rendersField() {
      return pickerOptions.rendersField;
    },
    set rendersField(value: boolean) {
      pickerOptions.rendersField = value;
    },
  };
  pickerOptions.rendersField = false;
  const has = (control: NativeControlName) =>
    state.available && state.supported.has(control);
  const datesAvailable = () => DATE_CONTROLS.some(has);
  scriptControlsPackage({
    NativeButton:
      RecordedNativeButton as unknown as ControlsCapabilityModule['NativeButton'],
    isNativeButtonAvailable: () => has('Button'),
    NativeTextField:
      RecordedNativeTextInput as unknown as ControlsCapabilityModule['NativeTextField'],
    isNativeTextFieldAvailable: () => has('TextInput'),
    datePickerView: () => null,
    isDatePickerViewAvailable: () => false,
    AstryxDatePicker: {
      isAvailable: datesAvailable,
      version: () => (datesAvailable() ? 2 : null),
      openDate: unsupported,
      openDateRange: unsupportedRange,
      openTime: unsupported,
    },
    AndroidDatePicker: RecordedNativeDatePicker,
    AndroidDateRangePicker: RecordedNativeDateRangePicker,
    isAndroidDatePickerAvailable: datesAvailable,
  });
  return {state, restore: restoreControlsPackage};
}
