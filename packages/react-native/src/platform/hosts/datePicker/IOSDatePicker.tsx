// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/datePicker/IOSDatePicker.tsx
 * @input The library's native picker host props (NativeDatePickerProps / NativeDateRangePickerProps) and the
 *   AstryxDatePicker host component
 * @output iOS's date pickers, launched from the Astryx field (`renderField`: the component's bordered field, one press
 *   target, no text input), so the field looks like the other inputs:
 *   - one value: the field opens a real UIDatePicker in a native sheet (the library's BottomSheet, presented by the
 *     platform presentation host; centred on iPad) with Cancel leading and Done trailing (HIG R18): the inline calendar
 *     for dates and dates with times (`compact`, the default, and `inline`), the wheels for times (`compact`) and under
 *     `wheels`, a time list for times under `inline`; Done commits the draft, Cancel and a dismissal commit nothing;
 *   - a range: the field opens a sheet with Starts and Ends rows of compact date pickers (the Calendar app's event
 *     editor pattern; iOS has no range picker), each bounding the other; Done commits both.
 *   What is UIKit's: the UIDatePicker in the sheet (its calendar, wheels and time list, and the range rows' compact
 *   pickers with their own popups). What Astryx presents: the field, the sheet and its Cancel and Done. The field never
 *   shows the compact picker's pill; nothing opens or re-anchors the compact picker's popup from the field.
 * @position The DateInput/TimeInput/DateTimeInput/DateRangeInput controls on iOS (hosts/controls.tsx).
 * Feedback: the wheels tick on their own (`system`); the inline calendar and time list play nothing (`none`), so the
 *   library plays its `select` moment for those.
 */
import React from 'react';
import {StyleSheet, View} from 'react-native';
import type {NativeSyntheticEvent} from 'react-native';
import {useNativeAppearance} from '../../../../platform/src/appearance';
import {startingValue} from '../../../../platform/src/datePicker/values';
import type {
  DatePickerViewHostProps,
  NativeDatePickerProps,
  NativeDateRangePickerProps,
  NativePickerStyle,
} from '../../../../platform/src/index';
import {BottomSheet} from '../../../BottomSheet/BottomSheet';
import {Button} from '../../../Button/Button';
import {Text} from '../../../Text/Text';

type DatePickerView = React.ComponentType<DatePickerViewHostProps>;

/** UIDatePicker's compact pill is 34–36 pt tall (the range sheet's rows); the view is given this until it reports its fitting size. */
export const PILL_HEIGHT = 36;

const NATIVE_MODE = {
  date: 'date',
  time: 'time',
  dateTime: 'dateAndTime',
} as const;

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerTitle: {flexGrow: 1, flexShrink: 1, alignItems: 'center'},
  sheetPicker: {alignSelf: 'stretch'},
  rangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    gap: 12,
  },
  rangePicker: {flexGrow: 1, flexShrink: 1},
});

/** The view's fitting size, reported by the native side (a pill's size, the inline calendar's height at this width). */
function useFittingSize(
  initialHeight: number,
): [
  {width: number; height: number},
  (
    event: NativeSyntheticEvent<Readonly<{width: number; height: number}>>,
  ) => void,
] {
  const [size, setSize] = React.useState({width: 0, height: initialHeight});
  const onPickerSize = React.useCallback(
    (
      event: NativeSyntheticEvent<Readonly<{width: number; height: number}>>,
    ) => {
      const width = Math.ceil(event.nativeEvent.width);
      const height = Math.ceil(event.nativeEvent.height);
      if (height > 0) {
        setSize(current =>
          current.width === width && current.height === height
            ? current
            : {width, height},
        );
      }
    },
    [],
  );
  return [size, onPickerSize];
}

function SheetHeader({
  title,
  cancel,
  done,
  onCancel,
  onDone,
}: {
  title: string;
  cancel: string;
  done: string;
  onCancel: () => void;
  onDone: () => void;
}): React.JSX.Element {
  return (
    <View style={styles.header}>
      <Button label={cancel} variant="ghost" onClick={onCancel} />
      <View style={styles.headerTitle}>
        <Text type="label" weight="semibold" maxLines={1}>
          {title}
        </Text>
      </View>
      <Button label={done} variant="primary" onClick={onDone} />
    </View>
  );
}

/** The style the sheet's picker takes: `compact` (the default) opens the calendar for dates and the wheels for times. */
export function sheetStyle(
  mode: NativeDatePickerProps['mode'],
  pickerStyle: NativePickerStyle,
): 'inline' | 'wheels' {
  if (pickerStyle === 'wheels') {
    return 'wheels';
  }
  if (pickerStyle === 'inline') {
    return 'inline';
  }
  return mode === 'time' ? 'wheels' : 'inline';
}

function pickerProps(
  props: Pick<
    NativeDatePickerProps,
    | 'locale'
    | 'firstDayOfWeek'
    | 'tint'
    | 'colorScheme'
    | 'isDisabled'
    | 'isLoading'
  >,
) {
  return {
    localeIdentifier: props.locale,
    firstWeekday: props.firstDayOfWeek + 1,
    pickerTint: props.tint,
    colorScheme: props.colorScheme,
    pickerEnabled: !props.isDisabled && !props.isLoading,
  };
}

export function createIOSDatePicker(
  NativeView: DatePickerView,
): React.ComponentType<NativeDatePickerProps> {
  function IOSDatePicker(props: NativeDatePickerProps): React.JSX.Element {
    const {
      mode,
      value,
      onChange,
      min,
      max,
      minuteInterval,
      hourCycle,
      pickerStyle,
      title,
      onOpenChange,
      words,
      accessibilityLabel,
      renderField,
    } = props;
    const [sheet, onSheetSize] = useFittingSize(
      mode === 'date' || mode === 'dateTime' ? 360 : 216,
    );
    const [isOpen, setOpen] = React.useState(false);
    const [draft, setDraft] = React.useState(value);
    const style_ = sheetStyle(mode, pickerStyle);
    // Names and a mode across the bridge (README, "Appearance across the bridge"); `pickerTint`/`colorScheme` stay for
    // older binaries.
    const appearance = useNativeAppearance(props.colorScheme, props.tint);
    const shared = {
      mode: NATIVE_MODE[mode],
      minimumValue: min ?? '',
      maximumValue: max ?? '',
      minuteInterval,
      hourCycle: hourCycle ?? '',
      ...pickerProps(props),
      appearance,
    };
    // The seam's events are one object each (principle 9): `onChange({value, feedback})`, `onOpenChange({isOpen})`.
    const openSheet = () => {
      setDraft(
        value !== '' ? value : startingValue(mode, minuteInterval, min, max),
      );
      setOpen(true);
      onOpenChange?.({isOpen: true});
    };
    const close = () => {
      setOpen(false);
      onOpenChange?.({isOpen: false});
    };
    return (
      <>
        {renderField({open: openSheet, isOpen})}
        <BottomSheet
          label={title}
          isOpen={isOpen}
          onOpenChange={next => {
            if (!next) {
              close();
            }
          }}
          height="hug"
          header={
            <SheetHeader
              title={title}
              cancel={words.cancel}
              done={words.done}
              onCancel={close}
              onDone={() => {
                close();
                // The wheels ticked as they turned; the calendar played nothing.
                if (draft !== '' && draft !== value) {
                  onChange({
                    value: draft,
                    feedback: style_ === 'wheels' ? 'system' : 'none',
                  });
                }
              }}
            />
          }>
          {isOpen ? (
            <NativeView
              {...shared}
              style={[styles.sheetPicker, {height: sheet.height}]}
              pickerStyle={style_}
              value={draft}
              pickerAccessibilityLabel={accessibilityLabel}
              onValueChange={event => setDraft(event.nativeEvent.value)}
              onPickerSize={onSheetSize}
            />
          ) : null}
        </BottomSheet>
      </>
    );
  }
  IOSDatePicker.displayName = 'AstryxIOSDatePicker';
  return IOSDatePicker;
}

export function createIOSDateRangePicker(
  NativeView: DatePickerView,
): React.ComponentType<NativeDateRangePickerProps> {
  function IOSDateRangePicker(
    props: NativeDateRangePickerProps,
  ): React.JSX.Element {
    const {
      value,
      onChange,
      min,
      max,
      title,
      onOpenChange,
      words,
      startLabel,
      endLabel,
      renderField,
    } = props;
    const [startSize, onStartSize] = useFittingSize(PILL_HEIGHT);
    const [endSize, onEndSize] = useFittingSize(PILL_HEIGHT);
    const [isOpen, setOpen] = React.useState(false);
    const [draft, setDraft] = React.useState(value);
    const appearance = useNativeAppearance(props.colorScheme, props.tint);
    const shared = {...pickerProps(props), appearance};
    const hasValue = value.start !== '' && value.end !== '';
    const openSheet = () => {
      const today = startingValue('date', 1, min, max);
      setDraft(hasValue ? value : {start: today, end: today});
      setOpen(true);
      onOpenChange?.({isOpen: true});
    };
    const close = () => {
      setOpen(false);
      onOpenChange?.({isOpen: false});
    };
    return (
      <>
        {renderField({open: openSheet, isOpen})}
        <BottomSheet
          label={title}
          isOpen={isOpen}
          onOpenChange={next => {
            if (!next) {
              close();
            }
          }}
          height="hug"
          header={
            <SheetHeader
              title={title}
              cancel={words.cancel}
              done={words.done}
              onCancel={close}
              onDone={() => {
                close();
                if (draft.start !== value.start || draft.end !== value.end) {
                  onChange({value: draft, feedback: 'none'});
                }
              }}
            />
          }>
          {isOpen ? (
            <View>
              <View style={styles.rangeRow}>
                <Text>{startLabel}</Text>
                <NativeView
                  {...shared}
                  style={[
                    styles.rangePicker,
                    {height: startSize.height, minWidth: startSize.width},
                  ]}
                  mode="date"
                  pickerStyle="compact"
                  value={draft.start}
                  minimumValue={min ?? ''}
                  maximumValue={max ?? ''}
                  pickerAccessibilityLabel={`${title}, ${startLabel}`}
                  // Moving the start past the end moves the end with it (the event editor's behaviour).
                  onValueChange={event => {
                    const start = event.nativeEvent.value;
                    setDraft(current => ({
                      start,
                      end: current.end < start ? start : current.end,
                    }));
                  }}
                  onPickerSize={onStartSize}
                />
              </View>
              <View style={styles.rangeRow}>
                <Text>{endLabel}</Text>
                <NativeView
                  {...shared}
                  style={[
                    styles.rangePicker,
                    {height: endSize.height, minWidth: endSize.width},
                  ]}
                  mode="date"
                  pickerStyle="compact"
                  value={draft.end}
                  minimumValue={draft.start !== '' ? draft.start : (min ?? '')}
                  maximumValue={max ?? ''}
                  pickerAccessibilityLabel={`${title}, ${endLabel}`}
                  onValueChange={event => {
                    const end = event.nativeEvent.value;
                    setDraft(current => ({start: current.start, end}));
                  }}
                  onPickerSize={onEndSize}
                />
              </View>
            </View>
          ) : null}
        </BottomSheet>
      </>
    );
  }
  IOSDateRangePicker.displayName = 'AstryxIOSDateRangePicker';
  return IOSDateRangePicker;
}
