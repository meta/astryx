// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the iOS date picker view (ios/datePicker/AstryxDatePicker.mm hosting AstryxDatePickerContentView,
 * ios/datePicker/AstryxDatePickerView.swift). One UIDatePicker, or the pill that stands in for it:
 * - `pickerStyle`: `compact` (UIDatePicker's system pill; its own popover calendar or wheels), `inline` (the calendar,
 *   or a time list) and `wheels` (both in the native sheet the JS component presents), or `pill` (no picker: a button
 *   drawn like the compact pill — the placeholder when there is no value, or the trigger of the inline/wheels sheet).
 * - Values are ISO wall-clock strings in the mode's shape (`YYYY-MM-DD`, `HH:MM`, `YYYY-MM-DDTHH:MM`), read and written
 *   through a Gregorian calendar in the device time zone, never through UTC; `''` = none (the picker shows now).
 * - Events: `onValueChange` (the user moved the picker), `onPillPress`, `onEditingChange` (the compact pill's popover
 *   showed or went away), `onPickerSize` (the content's fitting size, so the JS side can size the view).
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS. Since: 2026-11-06. Stability:
 * exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {
  CodegenTypes,
  ColorValue,
  HostComponent,
  ViewProps,
} from 'react-native';

export interface NativeProps extends ViewProps {
  mode?: CodegenTypes.WithDefault<'date' | 'time' | 'dateAndTime', 'date'>;
  pickerStyle?: CodegenTypes.WithDefault<
    'compact' | 'inline' | 'wheels' | 'pill',
    'compact'
  >;
  value?: string;
  minimumValue?: string;
  maximumValue?: string;
  localeIdentifier?: string;
  /** 1 = Sunday … 7 = Saturday (NSCalendar firstWeekday); 0 = the locale's. */
  firstWeekday?: CodegenTypes.Int32;
  minuteInterval?: CodegenTypes.WithDefault<CodegenTypes.Int32, 1>;
  /** `h12`, `h23`, or '' for the locale's. */
  hourCycle?: string;
  pillTitle?: string;
  pillIsPlaceholder?: boolean;
  pickerEnabled?: CodegenTypes.WithDefault<boolean, true>;
  /**
   * The Astryx appearance (README, "Appearance across the bridge"): the mode (`light`, `dark`; '' = not given), the
   * theme's name and the accent — the one token colour that crosses — plus the theme's element radius. Native resolves
   * its own chrome from them and prefers them, when `colorScheme` is set, over the legacy colour props, which stay
   * for an older JavaScript.
   */
  appearance?: Readonly<{
    colorScheme?: string;
    themeName?: string;
    accent?: ColorValue;
    radius?: CodegenTypes.Float;
  }>;
  pickerTint?: ColorValue;
  /** `light` or `dark`: the picker's user interface style (the Astryx mode). */
  colorScheme?: string;
  pickerAccessibilityLabel?: string;
  pickerAccessibilityHint?: string;
  onValueChange?: CodegenTypes.DirectEventHandler<Readonly<{value: string}>>;
  onPillPress?: CodegenTypes.DirectEventHandler<Readonly<{}>>;
  onEditingChange?: CodegenTypes.DirectEventHandler<
    Readonly<{isEditing: boolean}>
  >;
  onPickerSize?: CodegenTypes.DirectEventHandler<
    Readonly<{width: CodegenTypes.Double; height: CodegenTypes.Double}>
  >;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxDatePicker',
) as HostComponent<NativeProps>;
