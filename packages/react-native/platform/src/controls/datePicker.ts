// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Native date and time pickers for direct use: `DatePickerView`, the UIDatePicker view (iOS; the library's DateInput
 * sheet draws it; `isDatePickerViewAvailable()`), and `AstryxDatePicker`, the Material picker dialogs (Android;
 * `openDate`, `openDateRange`, `openTime` resolve the person's choice, `cancelled`, or `unavailable` when no dialog can
 * show right now; every option has a default —
 * `openDate({})` opens at today with the platform's words). Values are ISO strings (`YYYY-MM-DD`, `HH:mm`,
 * `YYYY-MM-DDTHH:mm`), never Date objects. An omitted `doneLabel`/`cancelLabel` crosses as '' and the module shows
 * Material's own OK and Cancel; an omitted `firstDayOfWeek` crosses as -1 and the dialog keeps the locale's. Engine: the
 * view is simulated; the dialogs resolve the request's value.
 */
import {Platform} from 'react-native';
import type {HostComponent} from 'react-native';
import {AstryxPlatform, fail, ok} from '../index';
import type {
  AstryxDatePickerApi,
  AstryxResult,
  DatePickerReason,
} from '../index';
import {DATE_PICKER_VIEW_NAME, moduleVersion} from '../host';
import {controlsHandles} from './handles';
import type {NativeProps as DatePickerViewProps} from '../specs/controls/AstryxDatePickerNativeComponent';
import type {
  DateRequest,
  PickerResult,
  RangeRequest,
  TimeRequest,
} from '../specs/controls/NativeAstryxDatePicker';
import {missingReason} from '../capabilityLink';

/** The UIDatePicker view's host component, or null where it is not linked. @platform ios */
export function datePickerView(): HostComponent<DatePickerViewProps> | null {
  return Platform.OS === 'ios' ? controlsHandles().DatePickerView : null;
}

/** Whether the UIDatePicker view is linked here. @platform ios */
export function isDatePickerViewAvailable(): boolean {
  return (
    Platform.OS === 'ios' &&
    controlsHandles().DatePickerView !== null &&
    AstryxPlatform.isRegistered(DATE_PICKER_VIEW_NAME)
  );
}

/** `firstDayOfWeek` on the wire when the request names none: out of 0…6, so the Material dialog keeps the locale's (0 would force Sunday). */
const LOCALE_FIRST_DAY = -1;

/** The dialog words for the wire: '' asks the module for the platform's own (Material's OK and Cancel). */
const labels = (request: {
  doneLabel?: string;
  cancelLabel?: string;
  rootTag?: number;
}) => ({
  positiveLabel: request.doneLabel ?? '',
  negativeLabel: request.cancelLabel ?? '',
  ...(request.rootTag !== undefined ? {rootTag: request.rootTag} : null),
});

/**
 * The module's `action` as a result: `set` carries the value; `dismissed` is the person backing out (`cancelled`, the one
 * failure that is not an error); `unavailable` is the module's "cannot show a dialog right now" (no activity to
 * present from, or a dialog already showing) and stays `unavailable` (result.ts) — never a silent `cancelled`; anything
 * else is `error` (an unknown native token).
 */
async function open<T extends object>(
  call: () => Promise<PickerResult> | undefined,
  read: (result: PickerResult) => T | null,
): Promise<AstryxResult<T, DatePickerReason>> {
  const module = controlsHandles().datePicker;
  if (module === null || !module.isAvailable())
    return fail(missingReason('controls'));
  try {
    const result = await call();
    if (result === undefined) return fail(missingReason('controls'));
    if (result.action === 'set') {
      const value = read(result);
      return value === null
        ? fail<DatePickerReason>(
            'invalid-value',
            'The dialog returned no value',
          )
        : ok(value);
    }
    if (result.action === 'dismissed') return fail('cancelled');
    if (result.action === 'unavailable')
      return fail<DatePickerReason>(
        'unavailable',
        'The dialog could not be shown now: no activity to present from, or a dialog is already showing',
      );
    return fail(
      'error',
      `The date picker module answered an unknown action "${result.action}"`,
    );
  } catch (error) {
    return fail(
      'error',
      error instanceof Error ? error.message : String(error),
    );
  }
}

export const AstryxDatePicker: AstryxDatePickerApi = {
  isAvailable: () =>
    Platform.OS === 'android' &&
    controlsHandles().datePicker?.isAvailable() === true,
  version: () => moduleVersion(controlsHandles().datePicker),
  openDate: request => {
    const native: DateRequest = {
      value: request.value ?? '',
      min: request.min ?? '',
      max: request.max ?? '',
      title: request.title ?? '',
      firstDayOfWeek: request.firstDayOfWeek ?? LOCALE_FIRST_DAY,
      ...labels(request),
    };
    return open(
      () => controlsHandles().datePicker?.openDate(native),
      result => (result.value !== '' ? {value: result.value} : null),
    );
  },
  openDateRange: request => {
    const native: RangeRequest = {
      start: request.start ?? '',
      end: request.end ?? '',
      min: request.min ?? '',
      max: request.max ?? '',
      title: request.title ?? '',
      firstDayOfWeek: request.firstDayOfWeek ?? LOCALE_FIRST_DAY,
      ...labels(request),
    };
    return open(
      () => controlsHandles().datePicker?.openDateRange(native),
      result =>
        result.value !== '' && result.end !== ''
          ? {start: result.value, end: result.end}
          : null,
    );
  },
  openTime: request => {
    const native: TimeRequest = {
      value: request.value ?? '',
      title: request.title ?? '',
      hourCycle: request.hourCycle ?? '',
      ...labels(request),
    };
    return open(
      () => controlsHandles().datePicker?.openTime(native),
      result => (result.value !== '' ? {value: result.value} : null),
    );
  },
};
