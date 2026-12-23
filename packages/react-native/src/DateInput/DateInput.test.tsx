// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DateInput. These tests check what the view tree sets (RN TextInput props, committed values, the sheet and its
 * calendar, accessibility value/actions, announcement and focus calls), not what VoiceOver or TalkBack read.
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
  pointWithMouse,
  press,
  queryByTestID,
} from '../../test/tree';
import type {InputHandle} from '../contract/base';
import {InputGroup} from '../InputGroup/InputGroup';
import {FormInteractionContext} from '../internal/interaction';
import {DateInput} from './DateInput';
import {DATE_INPUT_CONTRACT} from './DateInput.contract';
import {examples} from './DateInput.examples';

const focus = (input: ReactTestInstance) =>
  act(() => input.props.onFocus({nativeEvent: {}}));
const blur = (input: ReactTestInstance) =>
  act(() => input.props.onBlur({nativeEvent: {}}));
const action = (input: ReactTestInstance, actionName: string) =>
  act(() => input.props.onAccessibilityAction({nativeEvent: {actionName}}));
const button = (root: ReactTestInstance, label: string | RegExp) => {
  const hit = findAllByRole(root, 'button').find(node =>
    typeof label === 'string'
      ? node.props.accessibilityLabel === label
      : label.test(String(node.props.accessibilityLabel)),
  );
  if (!hit) {
    throw new Error(`no button ${String(label)}`);
  }
  return hit;
};
const focusedLabels = () =>
  (
    fakeAccessibilityInfo.focused as Array<{
      props?: {accessibilityLabel?: string};
    }>
  ).map(node => node.props?.accessibilityLabel);

// The typed field (a mouse or trackpad seen on the field); touch is fieldOpensPicker.test.tsx.
function renderDate(node: React.ReactElement) {
  const tree = renderWithTheme(node);
  pointWithMouse(tree.root);
  return {tree, input: () => findByTestID(tree.root, 'd')};
}

beforeEach(() => {
  jest.clearAllTimers();
  jest.setSystemTime(new Date(2026, 2, 15, 12));
});

describe('DateInput', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: core defaults; presentation and nativePicker shared (library default adaptive-bottom-sheet: Astryx draws unless a theme or the provider opts in; unset nativePicker has no default); dateConstraints, changeAction web-only; base props on the control', () => {
    expect(DATE_INPUT_CONTRACT.core.placeholder?.default).toBe('Select a date');
    expect(DATE_INPUT_CONTRACT.core.format?.default).toBe('date_long');
    expect(DATE_INPUT_CONTRACT.core.statusVariant?.default).toBe('attached');
    expect(DATE_INPUT_CONTRACT.baseTarget).toBe('control');
    expect(DATE_INPUT_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['dateConstraints', 'changeAction', 'width']),
    );
    expect(DATE_INPUT_CONTRACT.core.presentation?.default).toBe(
      'adaptive-bottom-sheet',
    );
    expect(DATE_INPUT_CONTRACT.core.nativePicker?.default).toBeUndefined();
    expect(DATE_INPUT_CONTRACT.core.presentation?.values).toEqual([
      'popover',
      'bottom-sheet',
      'native',
      'adaptive-bottom-sheet',
      'adaptive-native',
    ]);
    expect(DATE_INPUT_CONTRACT.core.nativePicker?.values).toEqual([
      'touch',
      'always',
      'never',
    ]);
    expect(DATE_INPUT_CONTRACT.divergesFromUpstream).toEqual([
      'presentation',
      'nativePicker',
      'calendar',
      'pickerStyle',
    ]);
  });

  it('shows the committed value in its format; a typed date commits on blur, an invalid or out-of-range one reverts, empty clears', () => {
    const onChange = jest.fn();
    const markInteracted = jest.fn();
    const {input} = renderDate(
      <FormInteractionContext.Provider value={{markInteracted}}>
        <DateInput
          id="d"
          label="Due"
          value="2026-03-21"
          onChange={onChange}
          min="2026-01-01"
        />
      </FormInteractionContext.Provider>,
    );
    expect(input().props.value).toBe('March 21, 2026');
    focus(input());
    changeText(input(), '4/2/2026');
    expect(onChange).not.toHaveBeenCalled();
    blur(input());
    expect(onChange).toHaveBeenLastCalledWith('2026-04-02');
    expect(markInteracted).toHaveBeenCalled();
    focus(input());
    changeText(input(), 'someday');
    blur(input());
    focus(input());
    changeText(input(), '12/31/2025');
    act(() => input().props.onSubmitEditing({nativeEvent: {text: ''}}));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(input().props.value).toBe('March 21, 2026');
    focus(input());
    changeText(input(), '');
    blur(input());
    expect(onChange).toHaveBeenLastCalledWith('');
  });

  it('formats: date, date_weekday, system_date; the placeholder defaults to core’s', () => {
    const shown = (format: 'date' | 'date_weekday' | 'system_date') =>
      renderDate(
        <DateInput
          id="d"
          label="x"
          value="2026-03-21"
          onChange={() => undefined}
          format={format}
        />,
      ).input().props.value;
    expect(shown('date')).toBe('Mar 21, 2026');
    expect(shown('date_weekday')).toBe('Sat, Mar 21, 2026');
    expect(shown('system_date')).toBe('2026-03-21');
    expect(
      renderDate(
        <DateInput id="d" label="x" value="" onChange={() => undefined} />,
      ).input().props.placeholder,
    ).toBe('Select a date');
  });

  it('adjustable: the spoken date is the value; increment/decrement move a day, the month actions a month, within max', () => {
    const onChange = jest.fn();
    const {input} = renderDate(
      <DateInput
        id="d"
        label="Due"
        value="2026-03-21"
        onChange={onChange}
        max="2026-04-10"
        isRequired
      />,
    );
    expectAccessible(input(), {
      role: 'adjustable',
      label: 'Due, required',
      value: {text: 'Saturday, March 21, 2026'},
    });
    expect(
      input().props.accessibilityActions.map(
        (entry: {name: string; label?: string}) => entry.label ?? entry.name,
      ),
    ).toEqual(['increment', 'decrement', 'next month', 'last month']);
    action(input(), 'increment');
    expect(onChange).toHaveBeenLastCalledWith('2026-03-22');
    action(input(), 'decrement');
    expect(onChange).toHaveBeenLastCalledWith('2026-03-20');
    action(input(), 'nextMonth');
    expect(onChange).toHaveBeenLastCalledWith('2026-04-10');
    action(input(), 'previousMonth');
    expect(onChange).toHaveBeenLastCalledWith('2026-02-21');
    const empty = renderDate(
      <DateInput id="d" label="Due" value="" onChange={onChange} />,
    ).input();
    action(empty, 'increment');
    expect(onChange).toHaveBeenLastCalledWith('2026-03-15');
  });

  it('typed field (presentation bottom-sheet): the calendar button opens a bottom sheet; picking a day commits, closes it, and focus goes to the day then back to the button', () => {
    const onChange = jest.fn();
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        themedElement(
          <DateInput
            id="d"
            label="Due"
            value="2026-03-21"
            onChange={onChange}
            presentation="bottom-sheet"
          />,
        ),
      );
    });
    const root = tree!.root;
    pointWithMouse(root);
    expect(
      root.findAll(
        node =>
          node.props.accessibilityLabel === 'Saturday, March 21, 2026' &&
          node.props.accessibilityRole === 'button',
      ),
    ).toHaveLength(0);
    press(button(root, 'Choose date, Due'));
    act(() => {
      jest.runOnlyPendingTimers();
    });
    expect(focusedLabels()).toContain('Saturday, March 21, 2026');
    press(button(root, /^Wednesday, March 25, 2026/));
    expect(onChange).toHaveBeenCalledWith('2026-03-25');
    act(() => {
      jest.runOnlyPendingTimers();
    });
    expect(
      root.findAll(
        node =>
          node.props.accessibilityLabel === 'Saturday, March 21, 2026' &&
          node.props.accessibilityRole === 'button',
      ),
    ).toHaveLength(0);
    expect(focusedLabels()[focusedLabels().length - 1]).toBe(
      'Choose date, Due',
    );
    act(() => tree!.unmount());
  });

  it('disabled and loading: no typing, no picker, no stepping; disabled keeps the reason as hint, loading is busy; colour, not opacity', () => {
    const disabled = renderDate(
      <DateInput
        id="d"
        label="Due"
        value="2026-03-21"
        onChange={() => undefined}
        isDisabled
        disabledMessage="Locked"
      />,
    );
    expect(disabled.input().props.editable).toBe(false);
    expect(disabled.input().props.accessibilityActions).toEqual([]);
    expectAccessible(disabled.input(), {
      state: {disabled: true},
      hint: 'Locked',
    });
    expect(
      button(disabled.tree.root, 'Choose date, Due').props.accessibilityState
        .disabled,
    ).toBe(true);
    expect(flattenedStyle(disabled.input()).opacity).toBeUndefined();
    const loading = renderDate(
      <DateInput
        id="d"
        label="Due"
        value="2026-03-21"
        onChange={() => undefined}
        isLoading
      />,
    );
    expect(loading.input().props.editable).toBe(false);
    expectAccessible(loading.input(), {state: {busy: true}});
  });

  it('hasClear: a clear button named for the field reports an empty value', () => {
    const onChange = jest.fn();
    const {tree} = renderDate(
      <DateInput
        id="d"
        label="Due"
        value="2026-03-21"
        onChange={onChange}
        hasClear
      />,
    );
    press(button(tree.root, 'Clear, Due'));
    expect(onChange).toHaveBeenCalledWith('');
    expect(
      findAllByRole(
        renderDate(
          <DateInput
            id="d"
            label="Due"
            value=""
            onChange={onChange}
            hasClear
          />,
        ).tree.root,
        'button',
      ).map(node => node.props.accessibilityLabel),
    ).not.toContain('Clear, Due');
  });

  it('InputGroup: the group label joins the name and the field draws no shell of its own', () => {
    const tree = renderWithTheme(
      <InputGroup label="Deadline" isRequired>
        <DateInput
          id="d"
          label="Date"
          value="2026-03-21"
          onChange={() => undefined}
        />
      </InputGroup>,
    );
    expectAccessible(findByTestID(tree.root, 'd'), {
      label: 'Deadline, Date, required',
    });
  });

  it('ref: the InputHandle only', () => {
    const ref = React.createRef<InputHandle>();
    renderDate(
      <DateInput
        id="d"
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

  it('base props: id → testID + nativeID on the RN TextInput; isHidden hides it and the field', () => {
    expect(
      renderDate(
        <DateInput id="d" label="x" value="" onChange={() => undefined} />,
      ).input().props.nativeID,
    ).toBe('d');
    const hidden = renderDate(
      <DateInput
        id="d"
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
      <DateInput id="d" label="Due" value="" onChange={() => undefined} />,
    );
    act(() =>
      tree.update(
        themedElement(
          <DateInput
            id="d"
            label="Due"
            value=""
            onChange={() => undefined}
            status={{type: 'error', message: 'Pick a weekday'}}
          />,
        ),
      ),
    );
    expectAccessible(findByTestID(tree.root, 'd'), {
      label: 'Due, Pick a weekday, invalid',
    });
    expect(fakeAccessibilityInfo.announcements).toEqual(['Pick a weekday']);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <DateInput
        id="d"
        label="x"
        value="2026-03-21"
        onChange={() => undefined}
      />,
      root => [findByTestID(root, 'd')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <DateInput
          id="d"
          label="x"
          value="2026-03-21"
          onChange={() => undefined}
        />,
      );
    });
    expect(queryByTestID(tree!.root, 'd')).toBeTruthy();
    act(() => tree!.unmount());
  });
});
