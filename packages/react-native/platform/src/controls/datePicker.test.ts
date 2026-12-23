// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxDatePicker` (the Material dialogs, Android) over a scripted module: every option has a default — `openDate({})`
 * crosses with today (''), no bounds, no title, -1 for the first weekday (out of 0…6: the dialog keeps the locale's) and
 * '' for the words (the module shows Material's own OK and Cancel) — `hourCycle` is a closed union, and the results map
 * `set` / `dismissed` (cancelled) / `unavailable` (stays unavailable) / anything else (error). Render-model facts; the
 * dialogs themselves are emulator evidence.
 */
import {Platform} from 'react-native';
import {resetPlatformForTesting} from '../testing/index';
import {setNativeForTesting} from '../nativeHandles';
import {AstryxDatePicker} from './datePicker';

const os = Platform.OS;
beforeAll(() =>
  Object.defineProperty(Platform, 'OS', {value: 'android', configurable: true}),
);
afterAll(() =>
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true}),
);
afterEach(() => resetPlatformForTesting());

function fakeModule(result = {action: 'set', value: '2026-11-09', end: ''}) {
  const module = {
    getConstants: () => ({version: 2}),
    isAvailable: () => true,
    openDate: jest.fn(async () => result),
    openDateRange: jest.fn(async () => ({...result, end: '2026-11-12'})),
    openTime: jest.fn(async () => ({...result, value: '09:30'})),
  };
  setNativeForTesting({datePicker: module});
  return module;
}

test('openDate({}) crosses with every default; the words cross as "" so the module shows the platform\'s own', async () => {
  const module = fakeModule();
  await expect(AstryxDatePicker.openDate({})).resolves.toEqual({
    ok: true,
    value: '2026-11-09',
  });
  expect(module.openDate).toHaveBeenCalledWith({
    value: '',
    min: '',
    max: '',
    title: '',
    firstDayOfWeek: -1,
    positiveLabel: '',
    negativeLabel: '',
  });
  await AstryxDatePicker.openDate({
    value: '2026-01-02',
    min: '2026-01-01',
    doneLabel: 'Pick',
    cancelLabel: 'Back',
    firstDayOfWeek: 1,
    rootTag: 7,
  });
  expect(module.openDate).toHaveBeenLastCalledWith({
    value: '2026-01-02',
    min: '2026-01-01',
    max: '',
    title: '',
    firstDayOfWeek: 1,
    positiveLabel: 'Pick',
    negativeLabel: 'Back',
    rootTag: 7,
  });
});

test('openDateRange and openTime take the same defaults; hourCycle is h12 | h23 or the device setting', async () => {
  const module = fakeModule();
  await expect(AstryxDatePicker.openDateRange({})).resolves.toEqual({
    ok: true,
    start: '2026-11-09',
    end: '2026-11-12',
  });
  expect(module.openDateRange).toHaveBeenCalledWith({
    start: '',
    end: '',
    min: '',
    max: '',
    title: '',
    firstDayOfWeek: -1,
    positiveLabel: '',
    negativeLabel: '',
  });
  await expect(AstryxDatePicker.openTime({hourCycle: 'h23'})).resolves.toEqual({
    ok: true,
    value: '09:30',
  });
  expect(module.openTime).toHaveBeenCalledWith({
    value: '',
    title: '',
    hourCycle: 'h23',
    positiveLabel: '',
    negativeLabel: '',
  });
  await AstryxDatePicker.openTime({});
  expect(module.openTime).toHaveBeenLastCalledWith(
    expect.objectContaining({hourCycle: ''}),
  );
});

test('a dismissed dialog is cancelled; no module is no-module', async () => {
  fakeModule({action: 'dismissed', value: '', end: ''});
  await expect(AstryxDatePicker.openDate({})).resolves.toEqual({
    ok: false,
    reason: 'cancelled',
  });
  setNativeForTesting({datePicker: null});
  await expect(AstryxDatePicker.openTime({})).resolves.toEqual({
    ok: false,
    reason: 'no-module',
  });
  expect(AstryxDatePicker.isAvailable()).toBe(false);
});

test("the module's unavailable (no activity, or a dialog already showing) stays unavailable — never a silent cancelled; an unknown action is error", async () => {
  fakeModule({action: 'unavailable', value: '', end: ''});
  await expect(AstryxDatePicker.openDate({})).resolves.toEqual({
    ok: false,
    reason: 'unavailable',
    message: expect.stringContaining('a dialog is already showing'),
  });
  await expect(AstryxDatePicker.openDateRange({})).resolves.toMatchObject({
    ok: false,
    reason: 'unavailable',
  });
  await expect(AstryxDatePicker.openTime({})).resolves.toMatchObject({
    ok: false,
    reason: 'unavailable',
  });
  fakeModule({action: 'something-new', value: '', end: ''});
  await expect(AstryxDatePicker.openDate({})).resolves.toMatchObject({
    ok: false,
    reason: 'error',
    message: expect.stringContaining('something-new'),
  });
});
