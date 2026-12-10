// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TimeInput. These tests check what the view tree sets (RN TextInput props, committed values, accessibility
 * value/actions, announcement calls), not what VoiceOver or TalkBack read or what a keyboard shows.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  changeText,
  findAllByRole,
  findByTestID,
  press,
  queryByTestID,
} from '../../test/tree';
import {EN_US_STRINGS} from '../i18n/strings';
import {
  formatTime,
  localeUses12Hour,
  parseTimeText,
} from '../Calendar/internal/intl';
import type {InputHandle} from '../contract/base';
import {FormInteractionContext} from '../internal/interaction';
import {TimeInput} from './TimeInput';
import {TIME_INPUT_CONTRACT} from './TimeInput.contract';
import {examples} from './TimeInput.examples';

const focus = (input: ReactTestInstance) =>
  act(() => input.props.onFocus({nativeEvent: {}}));
const blur = (input: ReactTestInstance) =>
  act(() => input.props.onBlur({nativeEvent: {}}));
const action = (input: ReactTestInstance, actionName: string) =>
  act(() => input.props.onAccessibilityAction({nativeEvent: {actionName}}));

function renderTime(
  node: React.ReactElement,
  options?: Parameters<typeof renderWithTheme>[1],
) {
  const tree = renderWithTheme(node, options);
  return {tree, input: () => findByTestID(tree.root, 't')};
}

beforeEach(() => {
  jest.setSystemTime(new Date(2026, 2, 15, 10, 7));
});

describe('TimeInput', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: core defaults; presentation shared (text-input included); changeAction web-only', () => {
    expect(TIME_INPUT_CONTRACT.core.increment?.default).toBe(1);
    expect(TIME_INPUT_CONTRACT.core.placeholder?.default).toBe('Select a time');
    expect(TIME_INPUT_CONTRACT.core.hourFormat?.values).toEqual(['12h', '24h']);
    expect(TIME_INPUT_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['changeAction']),
    );
    expect(TIME_INPUT_CONTRACT.core.presentation?.values).toEqual([
      'text-input',
      'popover',
      'bottom-sheet',
      'native',
      'adaptive-bottom-sheet',
      'adaptive-native',
    ]);
    // Library default: Astryx draws unless a theme or the provider opts in to native.
    expect(TIME_INPUT_CONTRACT.core.presentation?.default).toBe(
      'adaptive-bottom-sheet',
    );
    // Unset, the deprecated alias has no value of its own: presentation decides (no core 'touch' default).
    expect(TIME_INPUT_CONTRACT.core.nativePicker?.default).toBeUndefined();
  });

  it('Intl: hour cycle from the locale (and a -u-hc- tag), typed times in 24-hour, day periods and compact digits', () => {
    expect(localeUses12Hour('en-US')).toBe(true);
    expect(localeUses12Hour('en-GB')).toBe(false);
    expect(localeUses12Hour('en-US-u-hc-h23')).toBe(false);
    expect(parseTimeText('2:30 pm', EN_US_STRINGS)).toEqual({
      hour: 14,
      minute: 30,
      second: 0,
    });
    expect(parseTimeText('2:30p', EN_US_STRINGS)).toEqual({
      hour: 14,
      minute: 30,
      second: 0,
    });
    expect(parseTimeText('1430', EN_US_STRINGS)).toEqual({
      hour: 14,
      minute: 30,
      second: 0,
    });
    expect(parseTimeText('12 am', EN_US_STRINGS)).toEqual({
      hour: 0,
      minute: 0,
      second: 0,
    });
    expect(
      parseTimeText('오후 2:30', {...EN_US_STRINGS, locale: 'ko-KR'}),
    ).toEqual({hour: 14, minute: 30, second: 0});
    expect(parseTimeText('13 pm', EN_US_STRINGS)).toBeNull();
    expect(parseTimeText('25:00', EN_US_STRINGS)).toBeNull();
    expect(
      formatTime({hour: 14, minute: 5, second: 0}, EN_US_STRINGS, true, false),
    ).toMatch(/^2:05\sPM$/);
    expect(
      formatTime({hour: 9, minute: 5, second: 7}, EN_US_STRINGS, false, true),
    ).toBe('09:05:07');
  });

  it('shows the time in the locale’s hour cycle; hourFormat overrides it', () => {
    expect(
      renderTime(
        <TimeInput id="t" label="x" value="14:30" onChange={() => undefined} />,
      ).input().props.value,
    ).toMatch(/^2:30\sPM$/);
    expect(
      renderTime(
        <TimeInput id="t" label="x" value="14:30" onChange={() => undefined} />,
        {strings: {locale: 'en-GB'}},
      ).input().props.value,
    ).toBe('14:30');
    expect(
      renderTime(
        <TimeInput
          id="t"
          label="x"
          value="14:30"
          onChange={() => undefined}
          hourFormat="24h"
        />,
      ).input().props.value,
    ).toBe('14:30');
  });

  it('a typed time commits on blur in ISO form; invalid or out-of-range reverts; empty clears; seconds only with hasSeconds', () => {
    const onChange = jest.fn();
    const markInteracted = jest.fn();
    const {input} = renderTime(
      <FormInteractionContext.Provider value={{markInteracted}}>
        <TimeInput
          id="t"
          label="Start"
          value="10:00"
          onChange={onChange}
          min="09:00"
          max="17:00"
        />
      </FormInteractionContext.Provider>,
    );
    focus(input());
    changeText(input(), '3:15:42 pm');
    blur(input());
    expect(onChange).toHaveBeenLastCalledWith('15:15');
    expect(markInteracted).toHaveBeenCalled();
    focus(input());
    changeText(input(), '8:00');
    blur(input());
    focus(input());
    changeText(input(), 'noon-ish');
    act(() => input().props.onSubmitEditing({nativeEvent: {text: ''}}));
    expect(onChange).toHaveBeenCalledTimes(1);
    focus(input());
    changeText(input(), '');
    blur(input());
    expect(onChange).toHaveBeenLastCalledWith('');
    const seconds = jest.fn();
    const withSeconds = renderTime(
      <TimeInput id="t" label="x" value="" onChange={seconds} hasSeconds />,
    ).input();
    focus(withSeconds);
    changeText(withSeconds, '14:30:15');
    blur(withSeconds);
    expect(seconds).toHaveBeenCalledWith('14:30:15');
  });

  it('adjustable: the shown time is the value; increment/decrement step by `increment`, wrap at midnight, stop at min/max', () => {
    const onChange = jest.fn();
    const {input} = renderTime(
      <TimeInput
        id="t"
        label="Meeting"
        value="16:50"
        onChange={onChange}
        increment={15}
        max="17:00"
        isRequired
      />,
    );
    expectAccessible(input(), {
      role: 'adjustable',
      label: 'Meeting, required',
      value: {text: expect.stringMatching(/^4:50\sPM$/) as unknown as string},
    });
    action(input(), 'increment');
    expect(onChange).toHaveBeenLastCalledWith('17:00');
    action(input(), 'decrement');
    expect(onChange).toHaveBeenLastCalledWith('16:35');
    const midnight = renderTime(
      <TimeInput
        id="t"
        label="x"
        value="23:55"
        onChange={onChange}
        increment={10}
      />,
    ).input();
    action(midnight, 'increment');
    expect(onChange).toHaveBeenLastCalledWith('00:05');
    const empty = renderTime(
      <TimeInput id="t" label="x" value="" onChange={onChange} increment={5} />,
    ).input();
    action(empty, 'increment');
    expect(onChange).toHaveBeenLastCalledWith('10:05');
    const fractional = jest.fn();
    const fraction = renderTime(
      <TimeInput
        id="t"
        label="x"
        value="10:00"
        onChange={fractional}
        increment={1.5}
      />,
    ).input();
    expect(fraction.props.accessibilityActions).toEqual([]);
    action(fraction, 'increment');
    expect(fractional).not.toHaveBeenCalled();
  });

  it('disabled and loading: not editable, no stepping; disabled keeps its reason as hint; loading is busy; colour, not opacity', () => {
    const disabled = renderTime(
      <TimeInput
        id="t"
        label="x"
        value="10:00"
        onChange={() => undefined}
        isDisabled
        disabledMessage="Locked"
      />,
    ).input();
    expect(disabled.props.editable).toBe(false);
    expect(disabled.props.accessibilityActions).toEqual([]);
    expectAccessible(disabled, {state: {disabled: true}, hint: 'Locked'});
    expect(flattenedStyle(disabled).opacity).toBeUndefined();
    const loading = renderTime(
      <TimeInput
        id="t"
        label="x"
        value="10:00"
        onChange={() => undefined}
        isLoading
      />,
    ).input();
    expectAccessible(loading, {state: {busy: true}});
    expect(loading.props.editable).toBe(false);
  });

  it('hasClear: a clear button named for the field reports an empty value', () => {
    const onChange = jest.fn();
    const {tree} = renderTime(
      <TimeInput
        id="t"
        label="Start"
        value="10:00"
        onChange={onChange}
        hasClear
      />,
    );
    press(
      findAllByRole(tree.root, 'button').find(
        node => node.props.accessibilityLabel === 'Clear, Start',
      )!,
    );
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('one focusable element without clear; ref is the InputHandle only', () => {
    expectSingleFocusable(
      renderWithTheme(
        <TimeInput label="x" value="10:00" onChange={() => undefined} />,
      ).root,
    );
    const ref = React.createRef<InputHandle>();
    renderTime(
      <TimeInput
        id="t"
        ref={ref}
        label="x"
        value=""
        onChange={() => undefined}
      />,
    );
    expect(Object.keys(ref.current!).sort()).toEqual([
      'blur',
      'focus',
      'isFocused',
    ]);
  });

  it('base props: id → testID + nativeID on the RN TextInput; isHidden hides it', () => {
    expect(
      renderTime(
        <TimeInput id="t" label="x" value="" onChange={() => undefined} />,
      ).input().props.nativeID,
    ).toBe('t');
    const hidden = renderTime(
      <TimeInput
        id="t"
        label="x"
        value=""
        onChange={() => undefined}
        isHidden
      />,
    ).input();
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('status error joins the name and is announced once when it appears', () => {
    const tree = renderWithTheme(
      <TimeInput id="t" label="Start" value="" onChange={() => undefined} />,
    );
    act(() =>
      tree.update(
        themedElement(
          <TimeInput
            id="t"
            label="Start"
            value=""
            onChange={() => undefined}
            status={{type: 'error', message: 'Too early'}}
          />,
        ),
      ),
    );
    expectAccessible(findByTestID(tree.root, 't'), {
      label: 'Start, Too early, invalid',
    });
    expect(fakeAccessibilityInfo.announcements).toEqual(['Too early']);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <TimeInput id="t" label="x" value="10:00" onChange={() => undefined} />,
      root => [findByTestID(root, 't')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <TimeInput id="t" label="x" value="10:00" onChange={() => undefined} />,
      );
    });
    expect(queryByTestID(tree!.root, 't')).toBeTruthy();
    act(() => tree!.unmount());
  });
});
