// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * P0 regression (a crash after typing): Hermes's Intl on iOS has no `Intl.NumberFormat.prototype.formatToParts`,
 * and NumberInput read the locale's separators with it on every commit, so Return/Done (or a blur commit) threw
 * `TypeError: undefined is not a function` and the Release app aborted. These tests remove formatToParts, as the device
 * engine lacks it, and drive the commit through a native-shaped submit event.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import {renderWithTheme} from '../../../test/render';
import {NumberInput} from '../NumberInput';
import {parseLocaleNumber} from './number';

const original = Intl.NumberFormat.prototype.formatToParts;

beforeEach(() => {
  // The iOS Hermes engine: NumberFormat without formatToParts.
  Object.defineProperty(Intl.NumberFormat.prototype, 'formatToParts', {
    value: undefined,
    configurable: true,
    writable: true,
  });
});
afterEach(() => {
  Object.defineProperty(Intl.NumberFormat.prototype, 'formatToParts', {
    value: original,
    configurable: true,
    writable: true,
  });
});

describe('NumberInput without Intl.NumberFormat formatToParts (iOS Hermes)', () => {
  it('parses typed and pasted numbers under the locale from format() alone', () => {
    expect(parseLocaleNumber('2', 'en-US')).toBe(2);
    expect(parseLocaleNumber('1,234,234,234', 'en-US')).toBe(1234234234);
    expect(parseLocaleNumber('-12.5', 'en-US')).toBe(-12.5);
    expect(parseLocaleNumber('1.234,5', 'de-DE')).toBe(1234.5);
    expect(parseLocaleNumber('1 234,5', 'fr-FR')).toBe(1234.5);
    expect(parseLocaleNumber('abc', 'en-US')).toBeNull();
  });

  it('Return/Done (a native submit event) and the blur that follows commit without throwing', () => {
    const onChange = jest.fn();
    const onEnter = jest.fn();
    const tree = renderWithTheme(
      <NumberInput
        label="Quantity"
        value={1}
        onChange={onChange}
        onEnter={onEnter}
        min={0}
      />,
    );
    const input = tree.root.findAll(
      node => (node.type as unknown) === 'TextInput',
    )[0]!;
    act(() => input.props.onFocus({nativeEvent: {target: 12}}));
    act(() => input.props.onChangeText('2'));
    // The shape React Native delivers on iOS: nativeEvent {text, target, eventCount}, no web-only methods.
    act(() =>
      input.props.onSubmitEditing({
        nativeEvent: {text: '2', target: 12, eventCount: 2},
      }),
    );
    expect(onChange).toHaveBeenLastCalledWith(2);
    expect(onEnter).toHaveBeenCalledTimes(1);
    act(() => input.props.onBlur({nativeEvent: {target: 12}}));
    // Done with no typing: the draft is the shown value, committed unchanged.
    act(() => input.props.onFocus({nativeEvent: {target: 12}}));
    act(() =>
      input.props.onSubmitEditing({
        nativeEvent: {text: '1', target: 12, eventCount: 3},
      }),
    );
    act(() => input.props.onBlur({nativeEvent: {target: 12}}));
    expect(onEnter).toHaveBeenCalledTimes(2);
  });
});
