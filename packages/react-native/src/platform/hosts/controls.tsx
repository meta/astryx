// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native controls the library's components draw for `presentation: 'native'` (platform/presentation), read straight
 * from the controls capability (`@astryxdesign/react-native/controls`) through core's guarded
 * loader, `AstryxPlatform.capability('controls')`: an app that did not install the package bundles nothing of it and
 * every control draws its Astryx default. The Astryx mapping lives here: the library's icon
 * names become SF Symbol names for the native Button and TextField (`platformSymbolName`), and the date family is the
 * library's own composition — the drawn sheet over the platform's UIDatePicker view (`datePicker/IOSDatePicker`) where
 * the package offers the view (iOS), the platform's Material dialog fields where it does not (Android). Availability is
 * the platform's answer (`isNativeButtonAvailable()`, `isDatePickerViewAvailable()`, `AstryxDatePicker.isAvailable()`),
 * read at call time so a test can script it.
 *
 * The sheet composition is not imported here: it draws BottomSheet, Button, Field and their dependencies, and Metro
 * bundles every static import whole, so one Button (which resolves its presentation through this module) would carry
 * the date family's sheet. The date inputs register it when they load (`datePicker/registerSheet`); until then the
 * date controls answer the platform's dialog fields where there are some, else none.
 */
import React from 'react';
import {AstryxPlatform} from '../../../platform/src/platform';
import type {
  ControlsCapabilityModule,
  DatePickerViewHostProps,
  NativeDatePickerProps,
  NativeDateRangePickerProps,
  NativePasteControlProps,
} from '../../../platform/src/index';
import {isNamespacedRuntime} from '../../../platform/src/hostPrelude';
import {platformSymbolName} from '../capabilities/symbolNames';
import type {
  NativeButtonHostProps,
  NativeControlName,
  NativeControlPropsMap,
  NativeSliderHostProps,
  NativeSegmentedControlHostProps,
  NativeTextInputProps,
} from '../presentation/controls';
import {capabilityRevision} from '../../../platform/src/capabilityRevision';
import {reportUnsupportedNames} from '../../../platform/src/unsupportedNames';

export const DATE_PICKER_CONTROLS: readonly (
  'DateInput' | 'TimeInput' | 'DateTimeInput' | 'DateRangeInput'
)[] = ['DateInput', 'TimeInput', 'DateTimeInput', 'DateRangeInput'];

/** The controls package, or null (not installed). */
export function controlsPackage(): ControlsCapabilityModule | null {
  return AstryxPlatform.capability('controls');
}

function safe(isAvailable: () => boolean): boolean {
  try {
    return isAvailable();
  } catch {
    return false;
  }
}

/** The package's UIDatePicker view component, or null (Android, or a package without it). */
function pickerView(
  controls: ControlsCapabilityModule,
): React.ComponentType<DatePickerViewHostProps> | null {
  try {
    return controls.datePickerView();
  } catch {
    return null;
  }
}

/** The native Button with the library's icon name resolved to its SF Symbol. */
function AstryxNativeButton({
  icon,
  ...rest
}: NativeButtonHostProps): React.JSX.Element | null {
  const NativeButton = controlsPackage()?.NativeButton;
  if (!NativeButton) {
    return null;
  }
  const symbolName =
    icon !== undefined ? platformSymbolName(icon)?.ios?.name : undefined;
  return (
    <NativeButton
      {...rest}
      {...(symbolName !== undefined ? {symbolName} : null)}
    />
  );
}

/**
 * The system paste control (iOS 16+ UIPasteControl) for PasteButton, or null: the controls package is not installed or
 * has no such view, the system is older than iOS 16 or not iOS, or this runtime is a namespaced runtime (whose paste reads
 * the clipboard through the `clipboard-read` consent instead; the native view also refuses to deliver there).
 */
export function nativePasteControl(): React.ComponentType<NativePasteControlProps> | null {
  if (isNamespacedRuntime()) {
    return null;
  }
  const controls = controlsPackage();
  const NativePasteControl = controls?.NativePasteControl;
  const isAvailable = controls?.isNativePasteControlAvailable;
  if (
    NativePasteControl === undefined ||
    isAvailable === undefined ||
    !safe(() => isAvailable())
  ) {
    return null;
  }
  return NativePasteControl;
}

/** The native slider (iOS UISlider). */
function AstryxNativeSlider(
  props: NativeSliderHostProps,
): React.JSX.Element | null {
  const NativeSlider = controlsPackage()?.NativeSlider;
  if (!NativeSlider) {
    return null;
  }
  return <NativeSlider {...props} />;
}

/** The native segmented control (iOS) with each segment's icon name resolved to its SF Symbol. */
function AstryxNativeSegmentedControl({
  items,
  onSelect,
  ...rest
}: NativeSegmentedControlHostProps): React.JSX.Element | null {
  const NativeSegmentedControl = controlsPackage()?.NativeSegmentedControl;
  const segments = React.useMemo(
    () =>
      items.map(item => {
        const symbolName =
          item.icon !== undefined
            ? platformSymbolName(item.icon)?.ios?.name
            : undefined;
        return {
          title: item.label,
          isTitleHidden: item.isLabelHidden,
          isDisabled: item.isDisabled,
          accessibilityLabel: item.label,
          ...(symbolName !== undefined ? {symbolName} : null),
        };
      }),
    [items],
  );
  if (!NativeSegmentedControl) {
    return null;
  }
  return (
    <NativeSegmentedControl {...rest} segments={segments} onChange={onSelect} />
  );
}

/** The native TextField with the library's start icon resolved to its SF Symbol. */
function AstryxNativeTextField(
  props: NativeTextInputProps,
): React.JSX.Element | null {
  reportUnsupportedNames('NativeTextInputProps', props);
  const {startIcon, ref, ...rest} = props;
  const NativeTextField = controlsPackage()?.NativeTextField;
  if (!NativeTextField) {
    return null;
  }
  const startSymbolName =
    startIcon !== undefined
      ? platformSymbolName(startIcon)?.ios?.name
      : undefined;
  // The handle goes down as `ref`.
  let handle = ref;
  return (
    <NativeTextField
      {...rest}
      {...(handle !== undefined ? {ref: handle} : null)}
      {...(startSymbolName !== undefined ? {startSymbolName} : null)}
    />
  );
}

export type DatePickers = {
  readonly single: React.ComponentType<NativeDatePickerProps>;
  readonly range: React.ComponentType<NativeDateRangePickerProps>;
};
/** Builds the date family's sheet pickers over the platform's UIDatePicker view component. */
export type DatePickerSheetFactory = (
  view: React.ComponentType<DatePickerViewHostProps>,
) => DatePickers;

let sheetFactory: DatePickerSheetFactory | null = null;
/** The sheets built over each UIDatePicker view component (one per view: a test that swaps the package gets new ones). */
const sheetPickers = new Map<unknown, DatePickers>();

/**
 * Registers the sheet composition the date controls draw over the UIDatePicker view (`datePicker/registerSheet`, which
 * the date inputs import). Idempotent; a new factory replaces the built sheets.
 */
export function registerDatePickerSheet(factory: DatePickerSheetFactory): void {
  if (sheetFactory === factory) {
    return;
  }
  sheetFactory = factory;
  sheetPickers.clear();
}

/** @internal Test seam: forgets the registered sheet composition and the built sheets. */
export function resetDatePickerSheetForTesting(): void {
  sheetFactory = null;
  sheetPickers.clear();
}

/**
 * The date family's pickers: the registered sheet over the platform's UIDatePicker view where the package offers one
 * (iOS), else the platform's Material dialog fields (Android); null without the controls package, or on iOS before a
 * date input registered the sheet.
 */
function datePickers(): DatePickers | null {
  const controls = controlsPackage();
  if (controls === null) {
    return null;
  }
  const view = pickerView(controls);
  if (view === null) {
    return {
      single: controls.AndroidDatePicker,
      range: controls.AndroidDateRangePicker,
    };
  }
  if (sheetFactory === null) {
    return null;
  }
  let built = sheetPickers.get(view);
  if (built === undefined) {
    built = sheetFactory(view);
    sheetPickers.set(view, built);
  }
  return built;
}

/** Whether the date pickers can show here now: the UIDatePicker view is registered, or the dialog module is linked. */
export function isDatePickerAvailable(): boolean {
  const controls = controlsPackage();
  if (controls === null) {
    return false;
  }
  return pickerView(controls) !== null
    ? safe(() => controls.isDatePickerViewAvailable())
    : safe(() => controls.AstryxDatePicker.isAvailable());
}

/** The date pickers' behaviour revision: the dialog module's where the dialogs show; the UIDatePicker view has none (null). */
export function datePickerVersion(): number | null {
  const controls = controlsPackage();
  if (controls === null || pickerView(controls) !== null) {
    return null;
  }
  try {
    return capabilityRevision(controls.AstryxDatePicker);
  } catch {
    return null;
  }
}

/**
 * Whether `control` has a native host on this platform now (the package is installed, its view linked, the OS has an
 * equivalent). Switch's host is React Native's own `Switch` (UISwitch / Material switch), always present: it needs no
 * controls package, so a native opt-in (theme or provider) is all it takes.
 */
export function isNativeControlAvailable(control: NativeControlName): boolean {
  if (control === 'Switch') {
    return true;
  }
  const controls = controlsPackage();
  if (controls === null) {
    return false;
  }
  if (control === 'Button') {
    return safe(() => controls.isNativeButtonAvailable());
  }
  if (control === 'TextInput') {
    return safe(() => controls.isNativeTextFieldAvailable());
  }
  if (control === 'Slider') {
    return safe(() => controls.isNativeSliderAvailable?.() === true);
  }
  if (control === 'SegmentedControl') {
    return safe(() => controls.isNativeSegmentedControlAvailable?.() === true);
  }
  if (
    (DATE_PICKER_CONTROLS as readonly NativeControlName[]).includes(control)
  ) {
    return isDatePickerAvailable();
  }
  return false;
}

/** The library's component for `control` over the platform's native control, or null (no package, or no host for it here now). */
export function nativeControl<K extends keyof NativeControlPropsMap>(
  control: K,
): React.ComponentType<NativeControlPropsMap[K]> | null {
  if (!isNativeControlAvailable(control)) {
    return null;
  }
  let component: React.ComponentType<
    NativeControlPropsMap[keyof NativeControlPropsMap]
  > | null = null;
  if (control === 'Button') {
    component = AstryxNativeButton as React.ComponentType<
      NativeControlPropsMap[keyof NativeControlPropsMap]
    >;
  } else if (control === 'TextInput') {
    component = AstryxNativeTextField as React.ComponentType<
      NativeControlPropsMap[keyof NativeControlPropsMap]
    >;
  } else if (control === 'Slider') {
    component = AstryxNativeSlider as React.ComponentType<
      NativeControlPropsMap[keyof NativeControlPropsMap]
    >;
  } else if (control === 'SegmentedControl') {
    component = AstryxNativeSegmentedControl as React.ComponentType<
      NativeControlPropsMap[keyof NativeControlPropsMap]
    >;
  } else if (control === 'DateRangeInput') {
    component = (datePickers()?.range ?? null) as React.ComponentType<
      NativeControlPropsMap[keyof NativeControlPropsMap]
    > | null;
  } else if (
    (DATE_PICKER_CONTROLS as readonly NativeControlName[]).includes(control)
  ) {
    component = (datePickers()?.single ?? null) as React.ComponentType<
      NativeControlPropsMap[keyof NativeControlPropsMap]
    > | null;
  }
  return component as React.ComponentType<NativeControlPropsMap[K]> | null;
}
