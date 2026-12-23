// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DateRangeInput. These tests check what the view tree sets (the trigger's name/value/state, the sheet's presets and
 * range calendar, values reported, announcement and focus calls), not what VoiceOver or TalkBack read.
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
  findAllByRole,
  findByTestID,
  findByText,
  press,
  queryByTestID,
} from '../../test/tree';
import {InputGroup} from '../InputGroup/InputGroup';
import {DateRangeInput} from './DateRangeInput';
import {
  DATE_RANGE_INPUT_CONTRACT,
  type DateRange,
} from './DateRangeInput.contract';
import {examples} from './DateRangeInput.examples';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {selectionFill} from '../internal/selection';

const WEEK: DateRange = {start: '2026-03-09', end: '2026-03-13'};
const NONE: DateRange = {start: '', end: ''};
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
const flush = () =>
  act(() => {
    jest.runOnlyPendingTimers();
  });

beforeEach(() => {
  jest.clearAllTimers();
  jest.setSystemTime(new Date(2026, 2, 15, 12));
});

describe('DateRangeInput', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: value/onChange required; hasClear on and two months by default; DateRange and DateRangePreset records; base on the trigger', () => {
    expect(DATE_RANGE_INPUT_CONTRACT.core.value?.required).toBe(true);
    expect(DATE_RANGE_INPUT_CONTRACT.core.hasClear?.default).toBe(true);
    expect(DATE_RANGE_INPUT_CONTRACT.core.numberOfMonths?.default).toBe(2);
    expect(DATE_RANGE_INPUT_CONTRACT.core.placeholder?.default).toBe(
      'Select date range',
    );
    expect(DATE_RANGE_INPUT_CONTRACT.baseTarget).toBe('trigger');
    expect(DATE_RANGE_INPUT_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['dateConstraints', 'changeAction']),
    );
  });

  it('the trigger: a button named for the field with the range as its value, or the placeholder when empty', () => {
    const tree = renderWithTheme(
      <DateRangeInput
        id="r"
        label="Period"
        value={WEEK}
        onChange={() => undefined}
        isRequired
      />,
    );
    expectAccessible(findByTestID(tree.root, 'r'), {
      role: 'button',
      label: 'Period, required',
      value: {
        text: expect.stringMatching(
          /^Mar 9\s?–\s?13, 2026$/,
        ) as unknown as string,
      },
      state: {expanded: false},
    });
    const empty = renderWithTheme(
      <DateRangeInput
        id="r"
        label="Period"
        value={NONE}
        onChange={() => undefined}
      />,
    );
    expect(findByText(empty.root, 'Select date range')).toBeTruthy();
  });

  it('opens a sheet with a range calendar: start then end reports {start, end} and closes; focus goes to the start, then back', () => {
    const onChange = jest.fn();
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        themedElement(
          <DateRangeInput
            id="r"
            label="Period"
            value={WEEK}
            onChange={onChange}
          />,
        ),
      );
    });
    const root = tree!.root;
    press(findByTestID(root, 'r'));
    flush();
    expect(focusedLabels()).toContain('Monday, March 9, 2026, start date');
    press(button(root, /^Tuesday, March 17, 2026/));
    expect(onChange).not.toHaveBeenCalled();
    press(button(root, /^Saturday, March 21, 2026/));
    expect(onChange).toHaveBeenCalledWith({
      start: '2026-03-17',
      end: '2026-03-21',
    });
    flush();
    expect(
      findAllByRole(root, 'button').some(node =>
        /^Tuesday, March 17/.test(String(node.props.accessibilityLabel)),
      ),
    ).toBe(false);
    expect(focusedLabels()[focusedLabels().length - 1]).toBe('Period');
    act(() => tree!.unmount());
  });

  it('presets: selected when they match, disabled when they break max or the spans, and picking one reports it', () => {
    const onChange = jest.fn();
    const tree = renderWithTheme(
      <DateRangeInput
        id="r"
        label="Period"
        value={WEEK}
        onChange={onChange}
        max="2026-03-31"
        maxRangeSpan={10}
        presets={[
          {label: 'Week', value: WEEK},
          {label: 'March', value: {start: '2026-03-01', end: '2026-03-31'}},
          {
            label: 'Spring break',
            value: {start: '2026-03-28', end: '2026-04-03'},
          },
          {label: 'Early', value: {start: '2026-03-02', end: '2026-03-06'}},
        ]}
      />,
    );
    press(findByTestID(tree.root, 'r'));
    expectAccessible(button(tree.root, 'Week'), {
      state: {selected: true, disabled: false},
    });
    expectAccessible(button(tree.root, 'March'), {
      state: {selected: false, disabled: true},
    });
    expectAccessible(button(tree.root, 'Spring break'), {
      state: {disabled: true},
    });
    press(button(tree.root, 'March'));
    expect(onChange).not.toHaveBeenCalled();
    press(button(tree.root, 'Early'));
    expect(onChange).toHaveBeenCalledWith({
      start: '2026-03-02',
      end: '2026-03-06',
    });
  });

  it('web parity (core DateRangeInput.tsx presetButton): ghost presets in radius.element; selected = accent-muted fill, accent words', () => {
    const t = neutralTheme.light;
    const tree = renderWithTheme(
      <DateRangeInput
        id="r"
        label="Period"
        value={WEEK}
        onChange={() => undefined}
        presets={[
          {label: 'Week', value: WEEK},
          {label: 'Early', value: {start: '2026-03-02', end: '2026-03-06'}},
        ]}
      />,
    );
    press(findByTestID(tree.root, 'r'));
    const week = button(tree.root, 'Week');
    expect(flattenedStyle(week)).toMatchObject({
      borderRadius: t.radius.element,
      backgroundColor: selectionFill({tokens: t}),
      paddingHorizontal: t.space.s2,
    });
    expect(flattenedStyle(week).borderWidth).toBeUndefined();
    expect(
      flattenedStyle(button(tree.root, 'Early')).backgroundColor,
    ).toBeUndefined();
    expect(flattenedStyle(findByText(week, 'Week')).color).toBe(t.color.accent);
  });

  it('hasClear (default on) reports no range; off draws no clear button', () => {
    const onChange = jest.fn();
    const tree = renderWithTheme(
      <DateRangeInput label="Period" value={WEEK} onChange={onChange} />,
    );
    press(button(tree.root, 'Clear, Period'));
    expect(onChange).toHaveBeenCalledWith(NONE);
    const off = renderWithTheme(
      <DateRangeInput
        label="Period"
        value={WEEK}
        onChange={onChange}
        hasClear={false}
      />,
    );
    expect(
      findAllByRole(off.root, 'button').some(
        node => node.props.accessibilityLabel === 'Clear, Period',
      ),
    ).toBe(false);
  });

  it('disabled and loading: the trigger opens nothing; disabled keeps its reason as hint; loading is busy; colour, not opacity', () => {
    const tree = renderWithTheme(
      <DateRangeInput
        id="r"
        label="Period"
        value={WEEK}
        onChange={() => undefined}
        isDisabled
        disabledMessage="Locked"
      />,
    );
    const trigger = findByTestID(tree.root, 'r');
    expectAccessible(trigger, {state: {disabled: true}, hint: 'Locked'});
    act(() => trigger.props.onPress?.({nativeEvent: {}}));
    expect(
      findAllByRole(tree.root, 'button').some(node =>
        /^Monday, March 9/.test(String(node.props.accessibilityLabel)),
      ),
    ).toBe(false);
    expect(flattenedStyle(trigger).opacity).toBeUndefined();
    const loading = renderWithTheme(
      <DateRangeInput
        id="r"
        label="Period"
        value={WEEK}
        onChange={() => undefined}
        isLoading
      />,
    );
    expectAccessible(findByTestID(loading.root, 'r'), {
      state: {busy: true, disabled: true},
    });
  });

  it('InputGroup: the group label joins the trigger name', () => {
    const tree = renderWithTheme(
      <InputGroup label="Filter">
        <DateRangeInput
          id="r"
          label="Dates"
          value={WEEK}
          onChange={() => undefined}
        />
      </InputGroup>,
    );
    expectAccessible(findByTestID(tree.root, 'r'), {label: 'Filter, Dates'});
  });

  it('base props: id → testID + nativeID on the trigger; isHidden hides it', () => {
    expect(
      findByTestID(
        renderWithTheme(
          <DateRangeInput
            id="r"
            label="x"
            value={NONE}
            onChange={() => undefined}
          />,
        ).root,
        'r',
      ).props.nativeID,
    ).toBe('r');
    const hidden = findByTestID(
      renderWithTheme(
        <DateRangeInput
          id="r"
          label="x"
          value={NONE}
          onChange={() => undefined}
          isHidden
        />,
      ).root,
      'r',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('status error joins the name and is announced once when it appears', () => {
    const tree = renderWithTheme(
      <DateRangeInput
        id="r"
        label="Period"
        value={NONE}
        onChange={() => undefined}
      />,
    );
    act(() =>
      tree.update(
        themedElement(
          <DateRangeInput
            id="r"
            label="Period"
            value={NONE}
            onChange={() => undefined}
            status={{type: 'error', message: 'Too long'}}
          />,
        ),
      ),
    );
    expectAccessible(findByTestID(tree.root, 'r'), {
      label: 'Period, Too long, invalid',
    });
    expect(fakeAccessibilityInfo.announcements).toEqual(['Too long']);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <DateRangeInput
        id="r"
        label="x"
        value={WEEK}
        onChange={() => undefined}
      />,
      root => [findByText(root, /Mar 9/)],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <DateRangeInput
          id="r"
          label="x"
          value={WEEK}
          onChange={() => undefined}
        />,
      );
    });
    expect(queryByTestID(tree!.root, 'r')).toBeTruthy();
    act(() => tree!.unmount());
  });
});
