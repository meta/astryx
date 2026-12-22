// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AndroidDatePicker` never does nothing silently (principle 11): a dialog the module could
 * not show (`unavailable`: no activity to present from, or a dialog already showing) reaches `onError` — or a
 * development warning without a handler — while a dismissed dialog (`cancelled`) stays quiet and a pick commits
 * `onChange({value, feedback: 'none'})`. Render-model facts over the scripted module; the dialogs are emulator evidence.
 */
import React from 'react';
import {Platform, Pressable, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {NativeDatePickerProps} from '../index';
import {resetPlatformForTesting} from '../testing/index';
import {setNativeForTesting} from '../nativeHandles';
import {AndroidDatePicker} from './AndroidDatePicker';

const os = Platform.OS;
beforeAll(() =>
  Object.defineProperty(Platform, 'OS', {value: 'android', configurable: true}),
);
afterAll(() =>
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true}),
);
afterEach(() => {
  jest.restoreAllMocks();
  resetPlatformForTesting();
});

function fakeModule(result: {action: string; value?: string; end?: string}) {
  const module = {
    getConstants: () => ({version: 2}),
    isAvailable: () => true,
    openDate: jest.fn(async () => ({value: '', end: '', ...result})),
    openDateRange: jest.fn(async () => ({value: '', end: '', ...result})),
    openTime: jest.fn(async () => ({value: '', end: '', ...result})),
  };
  setNativeForTesting({datePicker: module});
  return module;
}

const words = {done: 'Done', cancel: 'Cancel', clear: 'Clear'};
const base: Omit<NativeDatePickerProps, 'onChange' | 'onError'> = {
  mode: 'date',
  value: '2026-03-21',
  minuteInterval: 1,
  pickerStyle: 'compact',
  displayValue: '21 Mar 2026',
  placeholder: 'Pick a date',
  title: 'Due',
  locale: 'en-US',
  firstDayOfWeek: 0,
  size: 'md',
  isDisabled: false,
  isLoading: false,
  hasClear: false,
  onClear: () => undefined,
  tint: '#0000ff',
  colorScheme: 'light',
  words,
  renderField: ({open}) => (
    <Pressable testID="field" onPress={open}>
      <Text>field</Text>
    </Pressable>
  ),
  accessibilityLabel: 'Due',
};

async function openField(node: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node);
  });
  await act(async () => {
    tree.root.findByProps({testID: 'field'}).props.onPress();
    await Promise.resolve();
  });
  return tree;
}

test('a pick commits onChange with no OS feedback; a dismissed dialog reports nothing', async () => {
  fakeModule({action: 'set', value: '2026-04-02'});
  const onChange = jest.fn();
  const onError = jest.fn();
  await openField(
    <AndroidDatePicker {...base} onChange={onChange} onError={onError} />,
  );
  expect(onChange).toHaveBeenCalledWith({
    value: '2026-04-02',
    feedback: 'none',
  });
  expect(onError).not.toHaveBeenCalled();
  fakeModule({action: 'dismissed'});
  onChange.mockClear();
  await openField(
    <AndroidDatePicker {...base} onChange={onChange} onError={onError} />,
  );
  expect(onChange).not.toHaveBeenCalled();
  expect(onError).not.toHaveBeenCalled();
});

test('a dialog the module could not show reaches onError as unavailable; without a handler a development build warns', async () => {
  fakeModule({action: 'unavailable'});
  const onChange = jest.fn();
  const onError = jest.fn();
  await openField(
    <AndroidDatePicker {...base} onChange={onChange} onError={onError} />,
  );
  expect(onChange).not.toHaveBeenCalled();
  expect(onError).toHaveBeenCalledTimes(1);
  expect(onError).toHaveBeenCalledWith({
    ok: false,
    reason: 'unavailable',
    message: expect.stringContaining('a dialog is already showing'),
  });
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  await openField(<AndroidDatePicker {...base} onChange={onChange} />);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(warn.mock.calls[0]?.[0]).toContain('unavailable');
});
