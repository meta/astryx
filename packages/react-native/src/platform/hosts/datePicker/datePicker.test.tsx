// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native date pickers: the library's availability rule over the controls package (hosts/controls.tsx), the iOS
 * components over the AstryxDatePicker view (a host stub here), the Android components over a mocked TurboModule, and
 * the starting values. Render-model and call-shape facts; what UIDatePicker and the Material dialogs draw is simulator
 * evidence (README).
 */
import React from 'react';
import {Platform, RootTagContext, UIManager, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import type {HostComponent} from 'react-native';
import {pickerStartingValue as startingValue} from '../../../../platform/src/host';
import {
  AndroidDatePicker,
  AndroidDateRangePicker,
} from '../../../../platform/src/controls/index';
import type {
  NativeDatePickerProps,
  NativeDateRangePickerProps,
} from '../../../../platform/src/index';
import {
  DATE_PICKER_VIEW_NAME,
  resetPlatformForTesting,
  resetPlatformRegistryForTesting,
} from '../../../../platform/src/testing/index';
import {setNativeForTesting} from '../../../../platform/src/nativeHandles';
import type {
  DatePickerModuleResult as PickerResult,
  DatePickerModuleSpec as Spec,
  DatePickerViewNativeProps as ViewProps,
} from '../../../../platform/src/testing/index';
import {fakeAccessibilityInfo} from '../../../../test/fakeAccessibilityInfo';
import {Button} from '../../../Button/Button';
import {DateInput} from '../../../DateInput/DateInput';
import {TimeInput} from '../../../TimeInput/TimeInput';
import {AstryxProvider} from '../../../theme/AstryxProvider';
import {neutralTheme} from '../../../theme/generated/neutralTheme';
import {
  DATE_PICKER_CONTROLS,
  isDatePickerAvailable,
  isNativeControlAvailable,
  nativeControl,
  registerDatePickerSheet,
  resetDatePickerSheetForTesting,
} from '../controls';
import {
  createIOSDatePicker,
  createIOSDateRangePicker,
  sheetStyle,
} from './IOSDatePicker';
// What a date input in the tree does: the sheet composition joins the control table (tested below as well).
import './registerSheet';

afterEach(() => resetPlatformForTesting());

const NativeView = 'AstryxDatePicker' as unknown as HostComponent<ViewProps>;

function withOS<T>(os: 'ios' | 'android', run: () => T): T {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  try {
    return run();
  } finally {
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  }
}

const mounted: renderer.ReactTestRenderer[] = [];
function mount(node: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <AstryxProvider theme={neutralTheme} mode="light" textScaleOverride={1}>
        {node}
      </AstryxProvider>,
    );
  });
  mounted.push(tree);
  return tree;
}
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.restoreAllMocks();
});

const views = (root: ReactTestInstance) =>
  root.findAll(node => (node.type as unknown) === 'AstryxDatePicker');
const buttonNamed = (root: ReactTestInstance, label: string) =>
  root.findAll(
    node =>
      node.props.accessibilityRole === 'button' &&
      node.props.accessibilityLabel === label &&
      typeof node.props.onPress === 'function',
  )[0];
const nativeEvent = <T,>(payload: T) => ({nativeEvent: payload});

function baseProps(
  overrides: Partial<NativeDatePickerProps> = {},
): NativeDatePickerProps {
  return {
    mode: 'date',
    value: '2026-03-21',
    onChange: jest.fn(),
    minuteInterval: 1,
    pickerStyle: 'compact',
    displayValue: 'March 21, 2026',
    placeholder: 'Select a date',
    title: 'Due',
    locale: 'en-US',
    firstDayOfWeek: 1,
    size: 'md',
    isDisabled: false,
    isLoading: false,
    hasClear: false,
    onClear: jest.fn(),
    tint: '#0055ff',
    colorScheme: 'light',
    words: {done: 'Done', cancel: 'Cancel', clear: 'Clear, Due'},
    renderField: jest.fn(() => null),
    accessibilityLabel: 'Due',
    ...overrides,
  };
}

describe('availability (hosts/controls.tsx over the controls package)', () => {
  it('supports the date family only when the native side is linked (iOS view registered; Android module present)', () => {
    withOS('ios', () => {
      setNativeForTesting({DatePickerView: NativeView, datePicker: null});
      resetPlatformRegistryForTesting();
      expect(isNativeControlAvailable('DateInput')).toBe(false);
      // The preset's hasViewManagerConfig is itself a jest.fn, so a spy replaces its implementation: put it back after.
      const original = UIManager.hasViewManagerConfig;
      const spy = jest
        .spyOn(UIManager, 'hasViewManagerConfig')
        .mockImplementation(name => name === DATE_PICKER_VIEW_NAME);
      // The registration probe is read once per name (AstryxPlatform.isRegistered): forget the earlier answer.
      resetPlatformRegistryForTesting();
      try {
        expect(isDatePickerAvailable()).toBe(true);
        expect(isNativeControlAvailable('DateInput')).toBe(true);
        expect(isNativeControlAvailable('DateRangeInput')).toBe(true);
        expect(isNativeControlAvailable('Button')).toBe(false);
        // The library's sheet composition over the view, one component for the three single-value inputs.
        for (const control of DATE_PICKER_CONTROLS) {
          expect(nativeControl(control)).not.toBeNull();
        }
        expect(nativeControl('DateInput')).toBe(nativeControl('TimeInput'));
        expect(nativeControl('DateInput')).not.toBe(
          nativeControl('DateRangeInput'),
        );
        // Before a date input registered the sheet (a tree without one bundles none of it) the view alone has no
        // picker component; availability is unchanged. Registering again restores it.
        resetDatePickerSheetForTesting();
        expect(isNativeControlAvailable('DateInput')).toBe(true);
        expect(nativeControl('DateInput')).toBeNull();
        registerDatePickerSheet(view => ({
          single: createIOSDatePicker(view),
          range: createIOSDateRangePicker(view),
        }));
        expect(nativeControl('DateInput')).not.toBeNull();
      } finally {
        spy.mockImplementation(name => name === 'AndroidDrawerLayout');
        resetPlatformRegistryForTesting();
        expect(UIManager.hasViewManagerConfig).toBe(original);
      }
    });
    withOS('android', () => {
      const module = {isAvailable: () => true} as unknown as Spec;
      setNativeForTesting({DatePickerView: null, datePicker: module});
      resetPlatformRegistryForTesting();
      expect(isNativeControlAvailable('TimeInput')).toBe(true);
      // The platform's Material dialog fields, as they are.
      expect(nativeControl('DateInput')).toBe(AndroidDatePicker);
      expect(nativeControl('DateRangeInput')).toBe(AndroidDateRangePicker);
      setNativeForTesting({DatePickerView: null, datePicker: null});
      resetPlatformRegistryForTesting();
      expect(isNativeControlAvailable('TimeInput')).toBe(false);
    });
  });

  it('iOS: after the native sheet closes, focus is on the field that opened it, not on a control pressed before', () => {
    withOS('ios', () => {
      setNativeForTesting({DatePickerView: NativeView, datePicker: null});
      const original = UIManager.hasViewManagerConfig;
      const spy = jest
        .spyOn(UIManager, 'hasViewManagerConfig')
        .mockImplementation(name => name === DATE_PICKER_VIEW_NAME);
      resetPlatformRegistryForTesting();
      jest.useFakeTimers();
      try {
        const tree = mount(
          <>
            <Button label="Save draft" onClick={() => undefined} />
            <TimeInput
              id="due"
              label="Due"
              value="09:00"
              onChange={() => undefined}
              presentation="native"
            />
          </>,
        );
        act(() => buttonNamed(tree.root, 'Save draft')!.props.onPress());
        act(() => buttonNamed(tree.root, 'Due')!.props.onPress());
        act(() => {
          jest.runOnlyPendingTimers();
        });
        expect(views(tree.root)).toHaveLength(1);
        fakeAccessibilityInfo.focused.length = 0;
        act(() => buttonNamed(tree.root, 'Done')!.props.onPress());
        act(() => {
          jest.runAllTimers();
        });
        // The sheet's window reports itself gone (UIKit's dismissal); the sheet then gives focus back.
        for (const window of tree.root.findAll(
          node =>
            (node.type as {name?: string}).name === 'SharedSheetModal' &&
            typeof node.props.onWindowGone === 'function',
        )) {
          act(() => window.props.onWindowGone());
        }
        act(() => {
          jest.runAllTimers();
        });
        const focused = fakeAccessibilityInfo.focused as Array<{
          props?: {testID?: string; accessibilityLabel?: string};
        }>;
        expect(focused.length).toBeGreaterThan(0);
        expect(focused[focused.length - 1]?.props?.testID).toBe('due');
      } finally {
        jest.useRealTimers();
        spy.mockImplementation(name => name === 'AndroidDrawerLayout');
        resetPlatformRegistryForTesting();
        expect(UIManager.hasViewManagerConfig).toBe(original);
      }
    });
  });

  it('in Jest nothing is linked, so nothing is supported', () => {
    resetPlatformRegistryForTesting();
    expect(isDatePickerAvailable()).toBe(false);
    expect(isNativeControlAvailable('DateInput')).toBe(false);
  });

  it('DateInput draws the Astryx field in Jest (no native side), with no warning', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const tree = mount(
      <DateInput label="Due" value="2026-03-21" onChange={() => undefined} />,
    );
    // On touch the Astryx field is one press target that opens the calendar (no text input).
    expect(
      tree.root.findAll(node => (node.type as unknown) === 'TextInput'),
    ).toHaveLength(0);
    expect(
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityRole === 'button' &&
          node.props.accessibilityLabel === 'Due',
      ),
    ).toHaveLength(1);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('iOS (UIDatePicker through the AstryxDatePicker view)', () => {
  const IOSDatePicker = createIOSDatePicker(NativeView);
  const IOSDateRangePicker = createIOSDateRangePicker(NativeView);

  // The Astryx field the component hands `renderField` (PickerTrigger in the library), as a plain press target here.
  const field = jest.fn(
    ({open, isOpen}: {open: () => void; isOpen: boolean}) => (
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel="Due"
        accessibilityState={{expanded: isOpen}}
        {...({onPress: open} as object)}
      />
    ),
  );
  const openField = (root: ReactTestInstance) =>
    act(() => buttonNamed(root, 'Due')!.props.onPress());

  it('the Astryx field launches the picker: no UIDatePicker in the field row, whatever the value or style', () => {
    for (const overrides of [
      {},
      {value: '', displayValue: ''},
      {pickerStyle: 'inline' as const},
      {pickerStyle: 'wheels' as const},
    ]) {
      field.mockClear();
      const tree = mount(
        <IOSDatePicker {...baseProps({renderField: field, ...overrides})} />,
      );
      expect(views(tree.root)).toHaveLength(0);
      expect(field).toHaveBeenLastCalledWith(
        expect.objectContaining({isOpen: false, open: expect.any(Function)}),
      );
    }
  });

  it('the field opens a real UIDatePicker in the sheet: the inline calendar for a date, with mode, value, bounds, locale, first weekday, tint, scheme, name', () => {
    const onOpenChange = jest.fn();
    const tree = mount(
      <IOSDatePicker
        {...baseProps({
          renderField: field,
          min: '2026-01-01',
          max: '2026-12-31',
          onOpenChange,
        })}
      />,
    );
    openField(tree.root);
    expect(onOpenChange).toHaveBeenLastCalledWith({isOpen: true});
    expect(field).toHaveBeenLastCalledWith(
      expect.objectContaining({isOpen: true}),
    );
    const [picker] = views(tree.root);
    expect(picker!.props).toMatchObject({
      mode: 'date',
      pickerStyle: 'inline',
      value: '2026-03-21',
      minimumValue: '2026-01-01',
      maximumValue: '2026-12-31',
      localeIdentifier: 'en-US',
      firstWeekday: 2,
      minuteInterval: 1,
      pickerTint: '#0055ff',
      colorScheme: 'light',
      pickerEnabled: true,
      pickerAccessibilityLabel: 'Due',
    });
  });

  it('no value: the sheet starts on today; Done commits the pick with no OS feedback (the library plays select), Cancel commits nothing', () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 2, 15, 9, 41));
    const onChange = jest.fn();
    const onOpenChange = jest.fn();
    const tree = mount(
      <IOSDatePicker
        {...baseProps({
          renderField: field,
          value: '',
          displayValue: '',
          onChange,
          onOpenChange,
        })}
      />,
    );
    openField(tree.root);
    const sheetPicker = views(tree.root)[0]!;
    expect(sheetPicker.props).toMatchObject({
      pickerStyle: 'inline',
      value: '2026-03-15',
    });
    act(() =>
      sheetPicker.props.onValueChange(nativeEvent({value: '2026-03-18'})),
    );
    expect(onChange).not.toHaveBeenCalled();
    act(() => buttonNamed(tree.root, 'Done')!.props.onPress());
    expect(onChange).toHaveBeenCalledWith({
      value: '2026-03-18',
      feedback: 'none',
    });
    expect(onOpenChange).toHaveBeenLastCalledWith({isOpen: false});
    openField(tree.root);
    act(() =>
      views(tree.root)[0]!.props.onValueChange(
        nativeEvent({value: '2026-03-19'}),
      ),
    );
    act(() => buttonNamed(tree.root, 'Cancel')!.props.onPress());
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenLastCalledWith({isOpen: false});
    jest.useRealTimers();
  });

  it('times open the wheels (they tick: system feedback, no library haptic); inline and wheels styles are honoured; date and time opens the inline picker', () => {
    expect(sheetStyle('time', 'compact')).toBe('wheels');
    expect(sheetStyle('date', 'compact')).toBe('inline');
    expect(sheetStyle('dateTime', 'compact')).toBe('inline');
    expect(sheetStyle('date', 'wheels')).toBe('wheels');
    expect(sheetStyle('time', 'inline')).toBe('inline');
    const onChange = jest.fn();
    const tree = mount(
      <IOSDatePicker
        {...baseProps({
          renderField: field,
          mode: 'time',
          value: '08:00',
          displayValue: '8:00 AM',
          minuteInterval: 15,
          hourCycle: 'h23',
          onChange,
        })}
      />,
    );
    openField(tree.root);
    expect(views(tree.root)[0]!.props).toMatchObject({
      pickerStyle: 'wheels',
      mode: 'time',
      minuteInterval: 15,
      hourCycle: 'h23',
    });
    act(() =>
      views(tree.root)[0]!.props.onValueChange(nativeEvent({value: '08:15'})),
    );
    act(() => buttonNamed(tree.root, 'Done')!.props.onPress());
    expect(onChange).toHaveBeenCalledWith({value: '08:15', feedback: 'system'});
  });

  it("loading: the sheet's picker is disabled", () => {
    const tree = mount(
      <IOSDatePicker {...baseProps({renderField: field, isLoading: true})} />,
    );
    openField(tree.root);
    expect(views(tree.root)[0]!.props.pickerEnabled).toBe(false);
  });

  it("the fitting size the sheet's picker reports sizes it (the inline calendar's height at the sheet's width)", () => {
    const tree = mount(<IOSDatePicker {...baseProps({renderField: field})} />);
    openField(tree.root);
    act(() =>
      views(tree.root)[0]!.props.onPickerSize(
        nativeEvent({width: 320, height: 330.2}),
      ),
    );
    const style = Object.assign(
      {},
      ...[views(tree.root)[0]!.props.style].flat(3).filter(Boolean),
    );
    expect(style.height).toBe(331);
  });

  it('a range: the Astryx field opens a sheet with Starts and Ends compact pickers; the end is bounded by the start; Done commits both', () => {
    const onChange = jest.fn();
    const props: NativeDateRangePickerProps = {
      ...baseProps(),
      value: {start: '2026-03-10', end: '2026-03-14'},
      onChange,
      startLabel: 'Starts',
      endLabel: 'Ends',
      displayValue: 'Mar 10 – 14, 2026',
    } as unknown as NativeDateRangePickerProps;
    const tree = mount(
      <IOSDateRangePicker {...props} renderField={field as never} />,
    );
    expect(views(tree.root)).toHaveLength(0);
    openField(tree.root);
    const [start, end] = views(tree.root);
    expect(start!.props).toMatchObject({
      pickerStyle: 'compact',
      value: '2026-03-10',
    });
    expect(end!.props).toMatchObject({
      pickerStyle: 'compact',
      value: '2026-03-14',
      minimumValue: '2026-03-10',
    });
    act(() => start!.props.onValueChange(nativeEvent({value: '2026-03-16'})));
    expect(views(tree.root)[1]!.props.value).toBe('2026-03-16');
    act(() => buttonNamed(tree.root, 'Done')!.props.onPress());
    expect(onChange).toHaveBeenCalledWith({
      value: {start: '2026-03-16', end: '2026-03-16'},
      feedback: 'none',
    });
  });
});

describe('Android (Material dialogs through the AstryxDatePicker module)', () => {
  function moduleReturning(...results: PickerResult[]) {
    const queue = [...results];
    const next = () =>
      Promise.resolve(
        queue.shift() ?? {action: 'dismissed', value: '', end: ''},
      );
    return {
      isAvailable: () => true,
      openDate: jest.fn(next),
      openTime: jest.fn(next),
      openDateRange: jest.fn(next),
    } as unknown as Spec & {
      openDate: jest.Mock;
      openTime: jest.Mock;
      openDateRange: jest.Mock;
    };
  }
  const flush = () => act(async () => undefined);

  it('the Astryx field (renderField) is the trigger; a date pick resolves set → onChange with no OS feedback', async () => {
    const module = moduleReturning({
      action: 'set',
      value: '2026-04-02',
      end: '',
    });
    setNativeForTesting({datePicker: module});
    const Picker = AndroidDatePicker;
    let open!: () => void;
    const onChange = jest.fn();
    const onOpenChange = jest.fn();
    mount(
      <Picker
        {...baseProps({
          onChange,
          onOpenChange,
          min: '2026-01-01',
          renderField: state => {
            open = state.open;
            return null;
          },
        })}
      />,
    );
    act(() => open());
    await flush();
    expect(module.openDate).toHaveBeenCalledWith({
      value: '2026-03-21',
      min: '2026-01-01',
      max: '',
      title: 'Due',
      firstDayOfWeek: 1,
      positiveLabel: 'Done',
      negativeLabel: 'Cancel',
    });
    expect(onChange).toHaveBeenCalledWith({
      value: '2026-04-02',
      feedback: 'none',
    });
    expect(onOpenChange.mock.calls).toEqual([
      [{isOpen: true}],
      [{isOpen: false}],
    ]);
  });

  it('version 2: a picker in a surface sends its root tag, so the dialog shows over that surface’s activity', async () => {
    const module = moduleReturning(
      {action: 'dismissed', value: '', end: ''},
      {action: 'dismissed', value: '', end: ''},
    );
    setNativeForTesting({datePicker: module});
    const Picker = AndroidDatePicker;
    const Range = AndroidDateRangePicker;
    let open!: () => void;
    let openRange!: () => void;
    mount(
      <RootTagContext.Provider value={11 as never}>
        <Picker
          {...baseProps({
            renderField: state => {
              open = state.open;
              return null;
            },
          })}
        />
        <Range
          {...({
            ...baseProps(),
            value: {start: '', end: ''},
            startLabel: 'Starts',
            endLabel: 'Ends',
            renderField: (state: {open: () => void}) => {
              openRange = state.open;
              return null;
            },
          } as unknown as NativeDateRangePickerProps)}
        />
      </RootTagContext.Provider>,
    );
    act(() => open());
    await flush();
    act(() => openRange());
    await flush();
    expect(module.openDate.mock.calls[0][0]).toMatchObject({rootTag: 11});
    expect(module.openDateRange.mock.calls[0][0]).toMatchObject({rootTag: 11});
  });

  it('dismissed changes nothing; a time outside min/max is not committed (MaterialTimePicker takes no bounds)', async () => {
    const onChange = jest.fn();
    let open!: () => void;
    const renderField = (state: {open: () => void}) => {
      open = state.open;
      return null;
    };
    const dismissed = moduleReturning({
      action: 'dismissed',
      value: '',
      end: '',
    });
    setNativeForTesting({datePicker: dismissed});
    mount(
      React.createElement(
        AndroidDatePicker,
        baseProps({onChange, renderField}),
      ),
    );
    act(() => open());
    await flush();
    const late = moduleReturning({action: 'set', value: '19:00', end: ''});
    setNativeForTesting({datePicker: late});
    mount(
      React.createElement(
        AndroidDatePicker,
        baseProps({
          mode: 'time',
          value: '08:00',
          min: '08:00',
          max: '18:00',
          hourCycle: 'h23',
          onChange,
          renderField,
        }),
      ),
    );
    act(() => open());
    await flush();
    expect(late.openTime).toHaveBeenCalledWith({
      value: '08:00',
      title: 'Due',
      hourCycle: 'h23',
      positiveLabel: 'Done',
      negativeLabel: 'Cancel',
    });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('dateTime: the date picker, then the time picker; the joined value commits', async () => {
    const module = moduleReturning(
      {action: 'set', value: '2026-04-02', end: ''},
      {action: 'set', value: '09:30', end: ''},
    );
    const onChange = jest.fn();
    let open!: () => void;
    setNativeForTesting({datePicker: module});
    mount(
      React.createElement(
        AndroidDatePicker,
        baseProps({
          mode: 'dateTime',
          value: '2026-03-21T08:00',
          min: '2026-03-01T00:00',
          onChange,
          renderField: state => {
            open = state.open;
            return null;
          },
        }),
      ),
    );
    act(() => open());
    await flush();
    expect(module.openDate.mock.calls[0][0]).toMatchObject({
      value: '2026-03-21',
      min: '2026-03-01',
    });
    expect(module.openTime.mock.calls[0][0]).toMatchObject({value: '08:00'});
    expect(onChange).toHaveBeenCalledWith({
      value: '2026-04-02T09:30',
      feedback: 'none',
    });
  });

  it('a range opens MaterialDatePicker’s range picker and commits both ends', async () => {
    const module = moduleReturning({
      action: 'set',
      value: '2026-03-10',
      end: '2026-03-12',
    });
    const onChange = jest.fn();
    let open!: () => void;
    const props = {
      ...baseProps(),
      value: {start: '', end: ''},
      onChange,
      startLabel: 'Starts',
      endLabel: 'Ends',
      renderField: (state: {open: () => void}) => {
        open = state.open;
        return null;
      },
    } as unknown as NativeDateRangePickerProps;
    setNativeForTesting({datePicker: module});
    mount(React.createElement(AndroidDateRangePicker, props));
    act(() => open());
    await flush();
    expect(module.openDateRange).toHaveBeenCalledWith(
      expect.objectContaining({
        start: '',
        end: '',
        title: 'Due',
        firstDayOfWeek: 1,
      }),
    );
    expect(onChange).toHaveBeenCalledWith({
      value: {start: '2026-03-10', end: '2026-03-12'},
      feedback: 'none',
    });
  });
});

describe('starting values (local wall clock, never UTC)', () => {
  it('now in the mode’s shape, minutes rounded down to the step, inside the bounds', () => {
    const now = new Date(2026, 2, 15, 23, 47);
    expect(startingValue('date', 1, undefined, undefined, now)).toBe(
      '2026-03-15',
    );
    expect(startingValue('time', 15, undefined, undefined, now)).toBe('23:45');
    expect(startingValue('dateTime', 5, undefined, undefined, now)).toBe(
      '2026-03-15T23:45',
    );
    expect(startingValue('date', 1, '2026-04-01', undefined, now)).toBe(
      '2026-04-01',
    );
    expect(startingValue('time', 1, undefined, '18:00', now)).toBe('18:00');
  });
});
