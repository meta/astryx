// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * On touch, the drawn date field opens its picker from any tap on the field and never holds a TextInput (no virtual
 * keyboard): the words, the blank part of the box and the glyph are one press target. A mouse or trackpad seen on the
 * field keeps the typed field. These tests check the view tree (host types, roles, which surface opens), not what
 * VoiceOver or TalkBack read or what a device keyboard does.
 */
import React from 'react';
import {Keyboard, TextInput as RNTextInput, View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {renderWithTheme} from '../../test/render';
import {
  findAllByRole,
  findByTestID,
  isHost,
  pointWithMouse,
  press,
} from '../../test/tree';
import {DateTimeInput} from '../DateTimeInput/DateTimeInput';
import {DateInput} from './DateInput';

const textInputs = (root: ReactTestInstance) =>
  root.findAll(node => isHost(node) && (node.type as unknown) === 'TextInput');
// The calendar renders only while its surface is open: its day buttons tell an open picker.
const dayButtons = (root: ReactTestInstance) =>
  findAllByRole(root, 'button').filter(node =>
    /, 2026/.test(String(node.props.accessibilityLabel)),
  );
// The control box: the field family's Pressable that hears pointer events.
const box = (root: ReactTestInstance) => {
  const found = root.findAll(
    node =>
      !isHost(node) &&
      typeof node.props.onPointerDown === 'function' &&
      typeof node.props.onPress === 'function',
  );
  if (found.length === 0) {
    throw new Error('no control box');
  }
  return found[0] as ReactTestInstance;
};
const settle = () =>
  act(() => {
    jest.runOnlyPendingTimers();
  });

beforeEach(() => {
  jest.clearAllTimers();
  jest.setSystemTime(new Date(2026, 2, 15, 12));
});

describe('DateInput on touch: the field opens the picker', () => {
  it('holds no TextInput: the field is one button named for the field with the spoken date as its value', () => {
    const tree = renderWithTheme(
      <DateInput
        id="d"
        label="Due"
        value="2026-03-21"
        onChange={() => undefined}
      />,
    );
    expect(textInputs(tree.root)).toHaveLength(0);
    const field = findByTestID(tree.root, 'd');
    expectAccessible(field, {
      role: 'button',
      label: 'Due',
      value: {text: 'Saturday, March 21, 2026'},
      state: {expanded: false},
    });
  });

  it('a tap on the words opens the bottom sheet once; picking a day commits and focus returns to the field', () => {
    const onChange = jest.fn();
    const tree = renderWithTheme(
      <DateInput id="d" label="Due" value="2026-03-21" onChange={onChange} />,
    );
    expect(dayButtons(tree.root)).toHaveLength(0);
    press(findByTestID(tree.root, 'd'));
    settle();
    expect(dayButtons(tree.root).length).toBeGreaterThan(0);
    expect(findByTestID(tree.root, 'd').props.accessibilityState.expanded).toBe(
      true,
    );
    expect(textInputs(tree.root)).toHaveLength(0);
    press(
      dayButtons(tree.root).find(node =>
        /^Wednesday, March 25, 2026/.test(node.props.accessibilityLabel),
      )!,
    );
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('2026-03-25');
    settle();
    expect(dayButtons(tree.root)).toHaveLength(0);
    const focused = fakeAccessibilityInfo.focused as Array<{
      props?: {testID?: string};
    }>;
    expect(focused[focused.length - 1]?.props?.testID).toBe('d');
  });

  it('a tap on the blank part of the box opens the bottom sheet', () => {
    const tree = renderWithTheme(
      <DateInput id="d" label="Due" value="" onChange={() => undefined} />,
    );
    press(box(tree.root));
    settle();
    expect(dayButtons(tree.root).length).toBeGreaterThan(0);
    expect(textInputs(tree.root)).toHaveLength(0);
  });

  it('presentation popover: the field opens the popover anchored to the whole box', () => {
    const tree = renderWithTheme(
      <DateInput
        id="d"
        label="Due"
        value="2026-03-21"
        onChange={() => undefined}
        presentation="popover"
      />,
    );
    expect(textInputs(tree.root)).toHaveLength(0);
    press(findByTestID(tree.root, 'd'));
    settle();
    expect(dayButtons(tree.root).length).toBeGreaterThan(0);
  });

  it('disabled and loading: the field opens nothing', () => {
    for (const state of [{isDisabled: true}, {isLoading: true}]) {
      const tree = renderWithTheme(
        <DateInput
          id="d"
          label="Due"
          value="2026-03-21"
          onChange={() => undefined}
          {...state}
        />,
      );
      expect(textInputs(tree.root)).toHaveLength(0);
      expect(
        findByTestID(tree.root, 'd').props.accessibilityState.disabled,
      ).toBe(true);
      act(() => box(tree.root).props.onPress());
      settle();
      expect(dayButtons(tree.root)).toHaveLength(0);
    }
  });

  it('the adjust actions stay on the field: a day and a month, within max', () => {
    const onChange = jest.fn();
    const tree = renderWithTheme(
      <DateInput
        id="d"
        label="Due"
        value="2026-03-21"
        onChange={onChange}
        max="2026-04-10"
      />,
    );
    const field = () => findByTestID(tree.root, 'd');
    expect(
      field().props.accessibilityActions.map(
        (entry: {name: string; label?: string}) => entry.label ?? entry.name,
      ),
    ).toEqual(['increment', 'decrement', 'next month', 'last month']);
    const run = (actionName: string) =>
      act(() =>
        field().props.onAccessibilityAction({nativeEvent: {actionName}}),
      );
    run('increment');
    expect(onChange).toHaveBeenLastCalledWith('2026-03-22');
    run('nextMonth');
    expect(onChange).toHaveBeenLastCalledWith('2026-04-10');
  });

  it('hasClear: the clear button reports an empty value, opens nothing and returns focus to the field', () => {
    const onChange = jest.fn();
    const tree = renderWithTheme(
      <DateInput
        id="d"
        label="Due"
        value="2026-03-21"
        onChange={onChange}
        hasClear
      />,
    );
    press(
      findAllByRole(tree.root, 'button').find(
        node => node.props.accessibilityLabel === 'Clear, Due',
      )!,
    );
    settle();
    expect(onChange).toHaveBeenCalledWith('');
    expect(dayButtons(tree.root)).toHaveLength(0);
    const focused = fakeAccessibilityInfo.focused as Array<{
      props?: {testID?: string};
    }>;
    expect(focused[focused.length - 1]?.props?.testID).toBe('d');
  });

  it('the first mouse or trackpad press turns the field into the typed one and focuses its input', () => {
    const tree = renderWithTheme(
      <DateInput
        id="d"
        label="Due"
        value="2026-03-21"
        onChange={() => undefined}
      />,
    );
    pointWithMouse(tree.root);
    expect(findByTestID(tree.root, 'd').type).toBe('TextInput');
    // The React Native TextInput (the composite above the host): its focus() ran on this instance.
    const input = tree.root.find(
      node =>
        !isHost(node) &&
        node.props.testID === 'd' &&
        typeof node.instance?.focus === 'function',
    );
    const focusCalls = (input.instance.focus as jest.Mock).mock.contexts;
    expect(focusCalls).toContain(input.instance);
  });

  it('a mouse or trackpad on the field keeps the typed field', () => {
    const tree = renderWithTheme(
      <DateInput
        id="d"
        label="Due"
        value="2026-03-21"
        onChange={() => undefined}
      />,
    );
    pointWithMouse(tree.root);
    expect(findByTestID(tree.root, 'd').type).toBe('TextInput');
  });
});

describe('DateTimeInput on touch: the date half opens the picker', () => {
  it('the date half is a button that opens the calendar; the time half stays typed', () => {
    const tree = renderWithTheme(
      <DateTimeInput
        id="dt"
        label="Start"
        value="2026-03-21T09:30"
        onChange={() => undefined}
      />,
    );
    const date = findByTestID(tree.root, 'dt');
    expect(date.type).not.toBe('TextInput');
    expectAccessible(date, {role: 'button', label: 'Start'});
    expect(textInputs(tree.root)).toHaveLength(1);
    press(date);
    settle();
    expect(dayButtons(tree.root).length).toBeGreaterThan(0);
  });
});

describe('DateInput on touch: a text field focused before the picker opens', () => {
  // As React Native's: Keyboard.dismiss() blurs the focused TextInput. A stand-in that tracks the focus: on iOS a
  // presented sheet gives its opener's first responder back as it closes, so a field still focused there takes the
  // keyboard again (what a device does is checked on device rows).
  let focusedField: {blur: () => void} | null = null;
  beforeEach(() => {
    focusedField = null;
    jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {
      focusedField?.blur();
      focusedField = null;
    });
  });
  afterEach(() => jest.restoreAllMocks());

  const titleRef = React.createRef<React.ComponentRef<typeof RNTextInput>>();
  function Form({presentation}: {presentation?: 'popover' | undefined}) {
    return (
      <View>
        <RNTextInput ref={titleRef} testID="title" />
        <DateInput
          id="d"
          label="Starts"
          value="2026-03-21"
          onChange={() => undefined}
          {...(presentation !== undefined ? {presentation} : null)}
        />
      </View>
    );
  }

  it.each([
    ['bottom sheet', undefined],
    ['popover', 'popover' as const],
  ])(
    '%s: opening ends the text field’s focus; closing returns focus to the date field and focuses no text field',
    (_, presentation) => {
      const tree = renderWithTheme(<Form presentation={presentation} />);
      const blur = jest.fn();
      // React Native's TextInput mock shares one focus mock between instances: count from here.
      const focus = jest.spyOn(titleRef.current!, 'focus');
      focus.mockClear();
      // The person typed a title: that field has the focus (and the keyboard).
      focusedField = {blur};
      press(findByTestID(tree.root, 'd'));
      settle();
      expect(dayButtons(tree.root).length).toBeGreaterThan(0);
      expect(blur).toHaveBeenCalledTimes(1);
      expect(focusedField).toBeNull();
      press(
        dayButtons(tree.root).find(node =>
          /^Wednesday, March 25, 2026/.test(node.props.accessibilityLabel),
        )!,
      );
      settle();
      expect(dayButtons(tree.root)).toHaveLength(0);
      expect(focus).not.toHaveBeenCalled();
      const focused = fakeAccessibilityInfo.focused as Array<{
        props?: {testID?: string};
      }>;
      expect(focused[focused.length - 1]?.props?.testID).toBe('d');
    },
  );
});
