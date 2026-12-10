// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native date and time pickers' contracts: the modes, styles and words a picker takes, the field state it reports and
 * the props of the date and date-range pickers. `DatePickerView` (iOS) and `AstryxDatePicker` (Android) implement them;
 * the library's DateInput family composes them with its sheet.
 */
import type {
  ColorValue,
  NativeSyntheticEvent,
  StyleProp,
  ViewProps,
  ViewStyle,
} from 'react-native';
import type {AccessibilityProps} from '../accessibility';
import type {NativeColorScheme} from '../controls/types';
import type {AstryxCapability} from '../capability';
import type {AstryxFailure, AstryxResult} from '../result';

/** What the picker picks: DateInput `date`, TimeInput `time`, DateTimeInput `dateTime`. */
export type NativePickerMode = 'date' | 'time' | 'dateTime';

/** iOS UIDatePicker style (DateInput/TimeInput/DateTimeInput `pickerStyle`); Android ignores it. */
export type NativePickerStyle = 'compact' | 'inline' | 'wheels';

/**
 * Whether the surface that committed a value already played the OS's own feedback: `system` (UIDatePicker's wheels tick
 * as they turn) or `none` (the compact pill's calendar, the inline calendar, the Material dialogs). The component plays
 * the `select` haptic moment for `none` only, so a pick is felt once.
 */
export type NativePickerFeedback = 'system' | 'none';

/** What an engine that opens a dialog from the Astryx field (Android) gets to draw that field. */
export interface NativePickerFieldState {
  /** Opens the native picker (a dialog). */
  readonly open: () => void;
  /** The dialog is showing (the field draws its focused look). */
  readonly isOpen: boolean;
}

/** `onOpenChange`: the sheet, the pill's calendar or the dialog showed (`isOpen` true) or went away (false). */
export interface NativePickerOpenChangeEvent {
  readonly isOpen: boolean;
}

/** `onClear`: the person pressed the field's clear button (the component empties its value). No fields yet. */
export type NativePickerClearEvent = Readonly<Record<string, never>>;

/**
 * `onChange`: the picked `value` (the mode's ISO shape, or a range) and whether the surface that committed it already
 * played the OS's own `feedback` (one object per event, principle 9).
 */
export interface NativePickerChangeEvent<V = string> {
  readonly value: V;
  readonly feedback: NativePickerFeedback;
}

/** The words a native sheet or dialog shows (the library's strings catalog). */
export interface NativePickerWords {
  readonly done: string;
  readonly cancel: string;
  /** The clear button's accessible name ("Clear, <label>"). */
  readonly clear: string;
}

/**
 * What every picker takes. Accessibility: `accessibilityLabel` (the composed field name) and `accessibilityHint` are
 * required; the rest of `AccessibilityProps` is forwarded by whatever draws the field — the iOS sheet's pill, or the
 * field `renderField` draws on Android (the Material dialogs are the OS's own elements).
 */
export interface NativePickerShared extends Omit<
  AccessibilityProps,
  'accessibilityLabel' | 'accessibilityHint'
> {
  /** The value formatted the way the Astryx field shows it (the pill or field words when the system cannot format it). */
  readonly displayValue: string;
  readonly placeholder: string;
  /** The field label: the sheet's title (iOS) and the dialog's title (Android). */
  readonly title: string;
  /** BCP 47 locale (InternationalizationProvider). */
  readonly locale: string;
  /** 0 = Sunday … 6 = Saturday (weekStartsOn). */
  readonly firstDayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  readonly size: 'sm' | 'md' | 'lg';
  readonly isDisabled: boolean;
  readonly isLoading: boolean;
  /** The clear button is offered (hasClear with a value, editable). UIDatePicker cannot be empty, so clearing is the component's. */
  readonly hasClear: boolean;
  readonly onClear: (event: NativePickerClearEvent) => void;
  /** The theme's accent: UIDatePicker `tintColor`; Android's dialogs take the accent through their theme where they can. */
  readonly tint: ColorValue;
  /** The Astryx mode the picker sits in (Gothic is dark in light mode). */
  readonly colorScheme: NativeColorScheme;
  /** The sheet, the pill's calendar or the dialog showed or went away. */
  readonly onOpenChange?: (event: NativePickerOpenChangeEvent) => void;
  /**
   * A failure that is not a cancellation (Android: the dialog could not be shown, `unavailable`; `invalid-value`;
   * `error`). Without a handler a development build warns once per failure; the field never fails silently.
   */
  readonly onError?: (failure: AstryxFailure<DatePickerReason>) => void;
  readonly words: NativePickerWords;
  /** Android (and any engine that opens a dialog from the field): draws the Astryx field as the trigger. */
  readonly renderField: (state: NativePickerFieldState) => React.ReactNode;
  /** The composed field name (label, required, error). */
  readonly accessibilityLabel: string;
  /** Description, other status, disabled reason. */
  readonly accessibilityHint?: string;
  readonly testID?: string;
  readonly nativeID?: string;
  readonly style?: StyleProp<ViewStyle>;
}

/** DateInput, TimeInput, DateTimeInput: one value. */
export interface NativeDatePickerProps extends NativePickerShared {
  readonly mode: NativePickerMode;
  /** Core's ISO string in the mode's shape (`YYYY-MM-DD`, `HH:MM[:SS]`, `YYYY-MM-DDTHH:MM`); `''` = no value. */
  readonly value: string;
  /** The picked value in the same shape, with the surface's `feedback`. */
  readonly onChange: (event: NativePickerChangeEvent<string>) => void;
  /** Bounds in the mode's shape (a time mode's bounds are times of day). */
  readonly min?: string;
  readonly max?: string;
  /** Minutes between choices (TimeInput `increment`, DateTimeInput `timeIncrement`); the component guarantees the engine can show it. */
  readonly minuteInterval: number;
  /** From hourFormat; absent: the locale's. */
  readonly hourCycle?: 'h12' | 'h23';
  readonly pickerStyle: NativePickerStyle;
}

/** A range: `{start, end}` ISO dates, `''` for none. */
export interface NativeDateRangeValue {
  readonly start: string;
  readonly end: string;
}

/** DateRangeInput (RN extension of core's vocabulary). */
export interface NativeDateRangePickerProps extends NativePickerShared {
  readonly value: NativeDateRangeValue;
  readonly onChange: (
    event: NativePickerChangeEvent<NativeDateRangeValue>,
  ) => void;
  readonly min?: string;
  readonly max?: string;
  /** The iOS sheet's row labels. */
  readonly startLabel: string;
  readonly endLabel: string;
}

/**
 * `AstryxDatePicker`'s own reasons: `invalid-value` (the dialog returned no value for a confirmed pick), `unavailable`
 * (the module is linked and current but cannot show a dialog right now: no activity to present from, or a dialog is
 * already showing — result.ts's meaning of `unavailable`). A dialog the person dismissed is `cancelled`; an unknown
 * native action is `error`.
 */
export type DatePickerReason = 'invalid-value' | 'unavailable';

/** The words every dialog takes; omitted, the platform's own (Material's OK and Cancel). */
export interface DatePickerDialogWords {
  /** The confirm button; default: the platform's word. */
  readonly doneLabel?: string;
  /** The dismiss button; default: the platform's word. */
  readonly cancelLabel?: string;
}

export interface OpenDateRequest extends DatePickerDialogWords {
  /** `YYYY-MM-DD`; default (or empty): today. */
  readonly value?: string;
  readonly min?: string;
  readonly max?: string;
  readonly title?: string;
  /** 0 = Sunday … 6 = Saturday (as `Date.getDay()`); default: the locale's. */
  readonly firstDayOfWeek?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  readonly rootTag?: number;
}

export interface OpenDateRangeRequest extends Omit<OpenDateRequest, 'value'> {
  /** `YYYY-MM-DD`; default (or empty): no selection. */
  readonly start?: string;
  readonly end?: string;
}

export interface OpenTimeRequest extends DatePickerDialogWords {
  /** `HH:mm`; default (or empty): now. */
  readonly value?: string;
  readonly title?: string;
  /** `h12` or `h23`; default: the device setting. */
  readonly hourCycle?: 'h12' | 'h23';
  readonly rootTag?: number;
}

export type OpenDateResult = AstryxResult<
  {readonly value: string},
  DatePickerReason
>;
export type OpenDateRangeResult = AstryxResult<
  {readonly start: string; readonly end: string},
  DatePickerReason
>;
/** `openTime`'s result: the picked `HH:mm`. */
export type OpenTimeResult = AstryxResult<
  {readonly value: string},
  DatePickerReason
>;

export interface AstryxDatePickerApi extends AstryxCapability {
  /** Shows the Material date picker dialog. @platform android */
  openDate(request: OpenDateRequest): Promise<OpenDateResult>;
  /** Shows the Material date range picker dialog. @platform android */
  openDateRange(request: OpenDateRangeRequest): Promise<OpenDateRangeResult>;
  /** Shows the Material time picker dialog. @platform android */
  openTime(request: OpenTimeRequest): Promise<OpenTimeResult>;
}

/**
 * The iOS date picker host view's props: the controls package's Fabric spec (`AstryxDatePicker`) in plain types, so the
 * library's date-picker sheet types the view `datePickerView()` returns without importing the spec. These are the
 * spec's own names and conventions, not the public JavaScript's: `firstWeekday` is NSCalendar's 1 = Sunday … 7,
 * where `NativePickerShared.firstDayOfWeek` and `OpenDateRequest.firstDayOfWeek` are 0 = Sunday … 6 — the library's
 * sheet converts; `''` means "none" for the string props. A thin `DatePickerView` wrapper over it is 0.2 work.
 * @platform ios
 */
export interface DatePickerViewHostProps extends ViewProps {
  readonly mode?: 'date' | 'time' | 'dateAndTime';
  readonly pickerStyle?: 'compact' | 'inline' | 'wheels' | 'pill';
  readonly value?: string;
  readonly minimumValue?: string;
  readonly maximumValue?: string;
  readonly localeIdentifier?: string;
  /** 1 = Sunday … 7 = Saturday (NSCalendar firstWeekday); 0 = the locale's. */
  readonly firstWeekday?: number;
  readonly minuteInterval?: number;
  /** `h12`, `h23`, or '' for the locale's. */
  readonly hourCycle?: string;
  readonly pillTitle?: string;
  readonly pillIsPlaceholder?: boolean;
  readonly pickerEnabled?: boolean;
  readonly appearance?: Readonly<{
    colorScheme?: string;
    themeName?: string;
    accent?: ColorValue;
    radius?: number;
  }>;
  readonly pickerTint?: ColorValue;
  readonly colorScheme?: string;
  readonly pickerAccessibilityLabel?: string;
  readonly pickerAccessibilityHint?: string;
  readonly onValueChange?: (
    event: NativeSyntheticEvent<Readonly<{value: string}>>,
  ) => void;
  readonly onPillPress?: (event: NativeSyntheticEvent<Readonly<{}>>) => void;
  readonly onEditingChange?: (
    event: NativeSyntheticEvent<Readonly<{isEditing: boolean}>>,
  ) => void;
  readonly onPickerSize?: (
    event: NativeSyntheticEvent<Readonly<{width: number; height: number}>>,
  ) => void;
}
