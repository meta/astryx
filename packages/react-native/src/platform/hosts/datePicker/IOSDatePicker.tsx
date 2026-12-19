// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/datePicker/IOSDatePicker.tsx
 * @input The library's native picker host props (NativeDatePickerProps / NativeDateRangePickerProps) and the
 *   AstryxDatePicker host component
 * @output iOS's date pickers:
 *   - a value with `pickerStyle="compact"`: UIDatePicker's compact pill in the field row (system chrome; its own
 *     popover calendar or time wheels), the library's clear button beside it;
 *   - no value, or `inline`/`wheels`: a pill drawn like the compact one (the placeholder, or the value) that opens the
 *     full picker — the inline calendar for dates (a time list for times under `inline`), the wheels for times and
 *     under `wheels` — in a native sheet (the library's BottomSheet, presented by the platform presentation host) with
 *     Cancel leading and Done trailing (HIG R18); Done commits the draft;
 *   - a range: the pill opens a sheet with Starts and Ends rows of compact date pickers (the Calendar app's event
 *     editor pattern; iOS has no range picker), each bounding the other; Done commits both.
 * @position The DateInput/TimeInput/DateTimeInput/DateRangeInput controls on iOS (hosts/controls.tsx).
 * Feedback: the wheels tick on their own (`system`); the compact pill's calendar and the inline calendar play nothing
 *   (`none`), so the library plays its `select` moment for those.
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
import {InputClearButton} from '../../../Field/InputClearButton';
import {Spinner} from '../../../Spinner/Spinner';
import {Text} from '../../../Text/Text';
import {useAstryx} from '../../../theme/useAstryx';

type DatePickerView = React.ComponentType<DatePickerViewHostProps>;

/** UIDatePicker's compact pill is 34–36 pt tall; the view is given this until it reports its fitting size. */
export const PILL_HEIGHT = 36;

const NATIVE_MODE = {
  date: 'date',
  time: 'time',
  dateTime: 'dateAndTime',
} as const;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    gap: 8,
  },
  pill: {flexGrow: 1, flexShrink: 1, minWidth: 0},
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

/** The rows of a field in the Astryx sizes, so the pill sits where the bordered box would. */
function useRowHeight(size: 'sm' | 'md' | 'lg'): number {
  const a = useAstryx();
  const element =
    size === 'sm'
      ? a.tokens.size.elementSm
      : size === 'lg'
        ? a.tokens.size.elementLg
        : a.tokens.size.elementMd;
  return Math.max(a.scaled(element), PILL_HEIGHT);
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

/** The style the sheet's picker takes: `compact` (empty value) opens the calendar for dates and the wheels for times. */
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
      displayValue,
      placeholder,
      title,
      size,
      hasClear,
      onClear,
      onOpenChange,
      words,
      accessibilityLabel,
      accessibilityHint,
      testID,
      nativeID,
      style,
    } = props;
    const rowHeight = useRowHeight(size);
    const [pill, onPillSize] = useFittingSize(PILL_HEIGHT);
    const [sheet, onSheetSize] = useFittingSize(
      mode === 'date' || mode === 'dateTime' ? 360 : 216,
    );
    const [isOpen, setOpen] = React.useState(false);
    const [draft, setDraft] = React.useState(value);
    const style_ = sheetStyle(mode, pickerStyle);
    // Names and a mode across the bridge (README, "Appearance across the bridge"); `pickerTint`/`colorScheme` stay for
    // older binaries.
    const appearance = useNativeAppearance(props.colorScheme, props.tint);
    const showsSystemPill = value !== '' && pickerStyle === 'compact';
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
        <View
          style={[styles.row, {minHeight: rowHeight}, style]}
          {...(testID !== undefined ? {testID} : null)}
          {...(nativeID !== undefined ? {nativeID} : null)}>
          <NativeView
            {...shared}
            style={[styles.pill, {height: pill.height, minWidth: pill.width}]}
            pickerStyle={showsSystemPill ? 'compact' : 'pill'}
            value={value}
            pillTitle={displayValue !== '' ? displayValue : placeholder}
            pillIsPlaceholder={value === ''}
            pickerAccessibilityLabel={accessibilityLabel}
            {...(accessibilityHint !== undefined
              ? {pickerAccessibilityHint: accessibilityHint}
              : null)}
            onValueChange={event =>
              onChange({value: event.nativeEvent.value, feedback: 'none'})
            }
            onPillPress={openSheet}
            onEditingChange={event =>
              onOpenChange?.({isOpen: event.nativeEvent.isEditing})
            }
            onPickerSize={onPillSize}
          />
          {props.isLoading ? <Spinner size="sm" shade="subtle" /> : null}
          {hasClear ? (
            <InputClearButton label={words.clear} onClick={() => onClear({})} />
          ) : null}
        </View>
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
      displayValue,
      placeholder,
      title,
      size,
      hasClear,
      onClear,
      onOpenChange,
      words,
      startLabel,
      endLabel,
      accessibilityLabel,
      accessibilityHint,
      testID,
      nativeID,
      style,
    } = props;
    const rowHeight = useRowHeight(size);
    const [pill, onPillSize] = useFittingSize(PILL_HEIGHT);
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
        <View
          style={[styles.row, {minHeight: rowHeight}, style]}
          {...(testID !== undefined ? {testID} : null)}
          {...(nativeID !== undefined ? {nativeID} : null)}>
          <NativeView
            {...shared}
            style={[styles.pill, {height: pill.height, minWidth: pill.width}]}
            mode="date"
            pickerStyle="pill"
            pillTitle={displayValue !== '' ? displayValue : placeholder}
            pillIsPlaceholder={!hasValue}
            pickerAccessibilityLabel={accessibilityLabel}
            {...(accessibilityHint !== undefined
              ? {pickerAccessibilityHint: accessibilityHint}
              : null)}
            onPillPress={openSheet}
            onPickerSize={onPillSize}
          />
          {props.isLoading ? <Spinner size="sm" shade="subtle" /> : null}
          {hasClear ? (
            <InputClearButton label={words.clear} onClick={() => onClear({})} />
          ) : null}
        </View>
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
