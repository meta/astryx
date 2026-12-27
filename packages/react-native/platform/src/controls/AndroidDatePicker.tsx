// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Android's date and time pickers for the library's DateInput family: Material's dialogs through `AstryxDatePicker`,
 * presented from the calling surface (its root tag), one dialog at a time. `renderField` draws the field; this
 * component only opens the dialog and reports the choice (`onChange({value, feedback: 'none'})`: Material gives its own
 * feedback). A `dateTime` mode is two dialogs, date then time; a dismissed step keeps the value. A failure that is not
 * the person backing out — the module's `unavailable` (no activity to present from, or a dialog already showing),
 * `invalid-value`, `error` — reaches `onError`, or warns in a development build without one: the field never does
 * nothing silently (principle 11).
 *
 * iOS draws the UIDatePicker sheet instead (the library's `IOSDatePicker` over `DatePickerView`). @platform android
 */
import React from 'react';
import {isPickerValueInside as isInside, useRootTag} from '../host';
import type {
  AstryxFailure,
  DatePickerReason,
  NativeDatePickerProps,
  NativeDateRangePickerProps,
  NativePickerOpenChangeEvent,
} from '../index';
import {AstryxDatePicker} from './datePicker';

type PickerFailure = AstryxFailure<DatePickerReason>;

/** Hands a failure that is not a cancellation to `onError`; a development build without a handler warns instead. */
function reportFailure(
  failure: PickerFailure,
  onError: ((failure: PickerFailure) => void) | undefined,
): void {
  if (failure.reason === 'cancelled') {
    return;
  }
  if (onError !== undefined) {
    onError(failure);
  } else if (__DEV__) {
    console.warn(
      `AndroidDatePicker: the dialog failed (${failure.reason})${failure.message !== undefined ? `: ${failure.message}` : ''}; pass onError to handle it.`,
    );
  }
}

function useDialog(
  onOpenChange: ((event: NativePickerOpenChangeEvent) => void) | undefined,
) {
  const [isOpen, setOpen] = React.useState(false);
  const busy = React.useRef(false);
  const run = React.useCallback(
    async (show: () => Promise<void>) => {
      if (busy.current) {
        return;
      }
      busy.current = true;
      setOpen(true);
      onOpenChange?.({isOpen: true});
      try {
        await show();
      } finally {
        busy.current = false;
        setOpen(false);
        onOpenChange?.({isOpen: false});
      }
    },
    [onOpenChange],
  );
  return {isOpen, run};
}

/** Whether the Material picker dialogs are available here (Android with the module). */
export function isAndroidDatePickerAvailable(): boolean {
  return AstryxDatePicker.isAvailable();
}

export function AndroidDatePicker(
  props: NativeDatePickerProps,
): React.JSX.Element {
  const {
    mode,
    value,
    onChange,
    min,
    max,
    hourCycle,
    title,
    firstDayOfWeek,
    words,
    renderField,
    onOpenChange,
    onError,
  } = props;
  const {isOpen, run} = useDialog(onOpenChange);
  const rootTag = useRootTag();
  const common = {
    title,
    doneLabel: words.done,
    cancelLabel: words.cancel,
    ...(rootTag !== undefined ? {rootTag} : null),
  };
  const pickDate = (current: string, low?: string, high?: string) =>
    AstryxDatePicker.openDate({
      value: current,
      ...(low !== undefined ? {min: low} : null),
      ...(high !== undefined ? {max: high} : null),
      firstDayOfWeek,
      ...common,
    });
  const pickTime = (current: string) =>
    AstryxDatePicker.openTime({
      value: current,
      ...(hourCycle !== undefined ? {hourCycle} : null),
      ...common,
    });
  const open = () =>
    run(async () => {
      if (mode === 'date') {
        const result = await pickDate(value, min, max);
        if (result.ok) {
          onChange({value: result.value, feedback: 'none'});
        } else {
          reportFailure(result, onError);
        }
        return;
      }
      if (mode === 'time') {
        const result = await pickTime(value);
        if (!result.ok) {
          reportFailure(result, onError);
        } else if (isInside(result.value, min, max)) {
          onChange({value: result.value, feedback: 'none'});
        }
        return;
      }
      const [currentDate = '', currentTime = ''] = value.split('T');
      const date = await pickDate(
        currentDate,
        min?.split('T')[0],
        max?.split('T')[0],
      );
      if (!date.ok) {
        reportFailure(date, onError);
        return;
      }
      const time = await pickTime(currentTime);
      if (!time.ok) {
        reportFailure(time, onError);
        return;
      }
      const next = `${date.value}T${time.value}`;
      if (isInside(next, min, max)) {
        onChange({value: next, feedback: 'none'});
      }
    });
  const openField = () => {
    open().catch(() => undefined);
  };
  return <>{renderField({open: openField, isOpen})}</>;
}
AndroidDatePicker.displayName = 'AstryxAndroidDatePicker';

export function AndroidDateRangePicker(
  props: NativeDateRangePickerProps,
): React.JSX.Element {
  const {
    value,
    onChange,
    min,
    max,
    title,
    firstDayOfWeek,
    words,
    renderField,
    onOpenChange,
    onError,
  } = props;
  const {isOpen, run} = useDialog(onOpenChange);
  const rootTag = useRootTag();
  const open = () =>
    run(async () => {
      const result = await AstryxDatePicker.openDateRange({
        start: value.start,
        end: value.end,
        ...(min !== undefined ? {min} : null),
        ...(max !== undefined ? {max} : null),
        title,
        firstDayOfWeek,
        doneLabel: words.done,
        cancelLabel: words.cancel,
        ...(rootTag !== undefined ? {rootTag} : null),
      });
      if (result.ok) {
        onChange({
          value: {start: result.start, end: result.end},
          feedback: 'none',
        });
      } else {
        reportFailure(result, onError);
      }
    });
  const openField = () => {
    open().catch(() => undefined);
  };
  return <>{renderField({open: openField, isOpen})}</>;
}
AndroidDateRangePicker.displayName = 'AstryxAndroidDateRangePicker';
