// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DateTimeInput. These tests check what the view tree sets (the two RN TextInputs, values reported, layout of the
 * segment row, accessibility names, announcement calls), not what VoiceOver or TalkBack read.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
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
  isHost,
  pointWithMouse,
  press,
  queryByTestID,
} from '../../test/tree';
import type {InputHandle} from '../contract/base';
import {DateTimeInput} from './DateTimeInput';
import {DATE_TIME_INPUT_CONTRACT} from './DateTimeInput.contract';
import {examples} from './DateTimeInput.examples';
import {splitDateTime} from './internal/dateTime';

const focus = (input: ReactTestInstance) =>
  act(() => input.props.onFocus({nativeEvent: {}}));
const blur = (input: ReactTestInstance) =>
  act(() => input.props.onBlur({nativeEvent: {}}));
const type = (input: ReactTestInstance, text: string) => {
  focus(input);
  changeText(input, text);
  blur(input);
};
const field = (root: ReactTestInstance, label: string) => {
  const hit = root.findAll(
    node =>
      isHost(node) &&
      typeof node.props.onChangeText === 'function' &&
      String(node.props.accessibilityLabel).startsWith(label),
  );
  if (hit.length !== 1) {
    throw new Error(`expected one field named ${label}, found ${hit.length}`);
  }
  return hit[0] as ReactTestInstance;
};

// The typed date field (a mouse or trackpad seen on the field); touch draws a press target that opens the calendar
// (src/DateInput/fieldOpensPicker.test.tsx).
function renderTyped(node: React.ReactElement): renderer.ReactTestRenderer {
  const tree = renderWithTheme(node);
  pointWithMouse(tree.root);
  return tree;
}

beforeEach(() => {
  jest.clearAllTimers();
  jest.setSystemTime(new Date(2026, 2, 15, 10, 0));
});

describe('DateTimeInput', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: onChange required; placeholders and step defaults; timeOptionInterval web-only, presentation shared', () => {
    expect(DATE_TIME_INPUT_CONTRACT.core.onChange?.required).toBe(true);
    expect(DATE_TIME_INPUT_CONTRACT.core.placeholder?.default).toBe(
      'Select a date',
    );
    expect(DATE_TIME_INPUT_CONTRACT.core.timePlaceholder?.default).toBe(
      'Select a time',
    );
    expect(DATE_TIME_INPUT_CONTRACT.core.timeIncrement?.values).toEqual([
      1, 5, 10, 15, 30,
    ]);
    expect(DATE_TIME_INPUT_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['timeOptionInterval', 'dateConstraints']),
    );
    // Library default: Astryx draws unless a theme or the provider opts in to native.
    expect(DATE_TIME_INPUT_CONTRACT.core.presentation?.default).toBe(
      'adaptive-bottom-sheet',
    );
    expect(DATE_TIME_INPUT_CONTRACT.core.nativePicker?.default).toBeUndefined();
    expect(splitDateTime('2026-03-21T14:30:05')).toEqual({
      date: '2026-03-21',
      time: '14:30:05',
    });
    expect(splitDateTime('2026-03-21')).toBeNull();
  });

  it('shows both parts; editing either reports the whole ISO datetime', () => {
    const onChange = jest.fn();
    const tree = renderTyped(
      <DateTimeInput
        id="dt"
        label="Start"
        value="2026-03-21T14:30"
        onChange={onChange}
      />,
    );
    expect(findByTestID(tree.root, 'dt').props.value).toBe('Mar 21, 2026');
    expect(field(tree.root, 'Start time').props.value).toMatch(/^2:30\sPM$/);
    type(findByTestID(tree.root, 'dt'), '3/25/2026');
    expect(onChange).toHaveBeenLastCalledWith('2026-03-25T14:30');
    type(field(tree.root, 'Start time'), '9:05 am');
    expect(onChange).toHaveBeenLastCalledWith('2026-03-21T09:05');
  });

  it('a lone part waits: onChange fires once both are set; clearing a part reports an empty value', () => {
    const onChange = jest.fn();
    const tree = renderTyped(
      <DateTimeInput id="dt" label="Start" value="" onChange={onChange} />,
    );
    type(findByTestID(tree.root, 'dt'), '3/25/2026');
    expect(onChange).not.toHaveBeenCalled();
    expect(findByTestID(tree.root, 'dt').props.value).toBe('Mar 25, 2026');
    type(field(tree.root, 'Start time'), '18:00');
    expect(onChange).toHaveBeenLastCalledWith('2026-03-25T18:00');
    const set = jest.fn();
    const full = renderTyped(
      <DateTimeInput
        id="dt"
        label="Start"
        value="2026-03-21T14:30"
        onChange={set}
      />,
    );
    type(field(full.root, 'Start time'), '');
    expect(set).toHaveBeenLastCalledWith('');
  });

  it('min/max bound the date, and the time on min’s day; a whole value is kept inside them', () => {
    const onChange = jest.fn();
    const tree = renderTyped(
      <DateTimeInput
        id="dt"
        label="Deadline"
        value="2026-03-20T08:00"
        onChange={onChange}
        min="2026-03-16T09:00"
        max="2026-03-27T18:00"
      />,
    );
    type(findByTestID(tree.root, 'dt'), '3/10/2026');
    expect(onChange).not.toHaveBeenCalled();
    type(findByTestID(tree.root, 'dt'), '3/16/2026');
    expect(onChange).toHaveBeenLastCalledWith('2026-03-16T09:00');
    const onMinDay = renderTyped(
      <DateTimeInput
        id="dt"
        label="Deadline"
        value="2026-03-16T10:00"
        onChange={onChange}
        min="2026-03-16T09:00"
      />,
    );
    onChange.mockClear();
    type(field(onMinDay.root, 'Deadline time'), '8:00');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('accessibility: the date carries the label, the time "<label> time" (or timeLabel); both adjustable; required/error on both', () => {
    const tree = renderTyped(
      <DateTimeInput
        id="dt"
        label="Start"
        value="2026-03-21T14:30"
        onChange={() => undefined}
        isRequired
        status={{type: 'error', message: 'In the past'}}
      />,
    );
    expectAccessible(findByTestID(tree.root, 'dt'), {
      role: 'adjustable',
      label: 'Start, required, In the past, invalid',
    });
    expectAccessible(field(tree.root, 'Start time'), {
      role: 'adjustable',
      label: 'Start time, required, In the past, invalid',
    });
    const custom = renderTyped(
      <DateTimeInput
        label="Pickup"
        timeLabel="Pickup hour"
        value=""
        onChange={() => undefined}
      />,
    );
    expect(field(custom.root, 'Pickup hour').props.placeholder).toBe(
      'Select a time',
    );
  });

  it('time steps by timeIncrement; hourFormat sets the hour cycle', () => {
    const onChange = jest.fn();
    const tree = renderTyped(
      <DateTimeInput
        label="Start"
        value="2026-03-21T14:30"
        onChange={onChange}
        timeIncrement={15}
        hourFormat="24h"
      />,
    );
    const time = field(tree.root, 'Start time');
    expect(time.props.value).toBe('14:30');
    act(() =>
      time.props.onAccessibilityAction({
        nativeEvent: {actionName: 'increment'},
      }),
    );
    expect(onChange).toHaveBeenLastCalledWith('2026-03-21T14:45');
  });

  it('the segments sit in a row from 400 dp and stack below it', () => {
    const tree = renderTyped(
      <DateTimeInput
        id="dt"
        label="Start"
        value=""
        onChange={() => undefined}
      />,
    );
    const row = tree.root.findAll(
      node =>
        isHost(node) &&
        typeof node.props.onLayout === 'function' &&
        flattenedStyle(node).flexDirection !== undefined,
    )[0]!;
    expect(flattenedStyle(row).flexDirection).toBe('row');
    act(() =>
      row.props.onLayout({
        nativeEvent: {layout: {width: 360, height: 40, x: 0, y: 0}},
      }),
    );
    const stacked = tree.root.findAll(
      node =>
        isHost(node) &&
        typeof node.props.onLayout === 'function' &&
        flattenedStyle(node).flexDirection !== undefined,
    )[0]!;
    expect(flattenedStyle(stacked).flexDirection).toBe('column');
  });

  it('hasClear: one clear button clears the whole value', () => {
    const onChange = jest.fn();
    const tree = renderTyped(
      <DateTimeInput
        label="Start"
        value="2026-03-21T14:30"
        onChange={onChange}
        hasClear
      />,
    );
    const clears = findAllByRole(tree.root, 'button').filter(
      node => node.props.accessibilityLabel === 'Clear, Start',
    );
    expect(clears).toHaveLength(1);
    press(clears[0]!);
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('disabled and loading block both segments; ref is the InputHandle of the date field', () => {
    const tree = renderTyped(
      <DateTimeInput
        id="dt"
        label="Start"
        value="2026-03-21T14:30"
        onChange={() => undefined}
        isDisabled
        disabledMessage="Locked"
      />,
    );
    expect(findByTestID(tree.root, 'dt').props.editable).toBe(false);
    expect(field(tree.root, 'Start time').props.editable).toBe(false);
    expectAccessible(field(tree.root, 'Start time'), {
      state: {disabled: true},
      hint: 'Locked',
    });
    const loading = renderTyped(
      <DateTimeInput
        id="dt"
        label="Start"
        value=""
        onChange={() => undefined}
        isLoading
      />,
    );
    expectAccessible(findByTestID(loading.root, 'dt'), {state: {busy: true}});
    const ref = React.createRef<InputHandle>();
    renderTyped(
      <DateTimeInput ref={ref} label="x" value="" onChange={() => undefined} />,
    );
    expect(Object.keys(ref.current!).sort()).toEqual([
      'blur',
      'focus',
      'isFocused',
    ]);
  });

  it('base props: id → testID + nativeID on the date field; isHidden hides the field', () => {
    expect(
      findByTestID(
        renderTyped(
          <DateTimeInput
            id="dt"
            label="x"
            value=""
            onChange={() => undefined}
          />,
        ).root,
        'dt',
      ).props.nativeID,
    ).toBe('dt');
    const hidden = findByTestID(
      renderTyped(
        <DateTimeInput
          id="dt"
          label="x"
          value=""
          onChange={() => undefined}
          isHidden
        />,
      ).root,
      'dt',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('a status message is announced once when it appears', () => {
    const tree = renderTyped(
      <DateTimeInput label="Start" value="" onChange={() => undefined} />,
    );
    act(() =>
      tree.update(
        themedElement(
          <DateTimeInput
            label="Start"
            value=""
            onChange={() => undefined}
            status={{type: 'error', message: 'In the past'}}
          />,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual(['In the past']);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <DateTimeInput
        id="dt"
        label="x"
        value="2026-03-21T14:30"
        onChange={() => undefined}
      />,
      root => [findByTestID(root, 'dt')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <DateTimeInput
          id="dt"
          label="x"
          value="2026-03-21T14:30"
          onChange={() => undefined}
        />,
      );
    });
    expect(queryByTestID(tree!.root, 'dt')).toBeTruthy();
    act(() => tree!.unmount());
  });
});
