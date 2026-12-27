// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SegmentedControl. These tests check what the view tree sets (segments' checked states, the value reported, the group
 * context the segments read, the hidden name), not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  findByText,
  press,
  queryByTestID,
} from '../../test/tree';
import {Item} from '../Item/Item';
import {resetSlotWarnings} from '../internal/composition';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {SegmentedControl, type SegmentedControlProps} from './SegmentedControl';
import {SEGMENTED_CONTROL_CONTRACT} from './SegmentedControl.contract';
import {examples} from './SegmentedControl.examples';
import {SegmentedControlItem} from './SegmentedControlItem';
import {
  breaksInsideAWord,
  resetSegmentWrapWarnings,
  wordParts,
} from './internal/wrapWarning';

const noop = () => undefined;

function Control(props: Partial<SegmentedControlProps>): React.JSX.Element {
  return (
    <SegmentedControl id="sc" label="View" value="a" onChange={noop} {...props}>
      <SegmentedControlItem id="a" value="a" label="Alpha" />
      <SegmentedControlItem id="b" value="b" label="Beta" />
      <SegmentedControlItem id="c" value="c" label="Gamma" />
    </SegmentedControl>
  );
}

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

/** Whether the track (or the row inside it) wraps its segments. */
function wrapping(root: ReactTestInstance, id: string): boolean {
  const track = findByTestID(root, id);
  return [
    track,
    ...track.findAll(node => (node.type as unknown) === 'View'),
  ].some(node => flattenedStyle(node).flexWrap === 'wrap');
}

/** The track's rows of segments (balanced, or the one greedy row): each row's segment ids, in order. */
function rowsOf(
  root: ReactTestInstance,
  id: string,
  ids: readonly string[],
): string[][] {
  const track = findByTestID(root, id);
  const rows: ReactTestInstance[] = [];
  const grouped = new Map<ReactTestInstance, string[]>();
  for (const segment of ids) {
    let node: ReactTestInstance | null = findByTestID(track, segment).parent;
    while (
      node !== null &&
      node !== track &&
      !(
        (node.type as unknown) === 'View' &&
        flattenedStyle(node).flexDirection === 'row' &&
        flattenedStyle(node).alignSelf === 'stretch'
      )
    ) {
      node = node.parent;
    }
    const row = node ?? track;
    if (!grouped.has(row)) {
      grouped.set(row, []);
      rows.push(row);
    }
    grouped.get(row)!.push(segment);
  }
  return rows.map(row => grouped.get(row)!);
}

function pressableOf(root: ReactTestInstance, id: string): ReactTestInstance {
  return root.find(
    node =>
      typeof node.type !== 'string' &&
      node.props.testID === id &&
      typeof node.props.onPress === 'function',
  );
}

describe('SegmentedControl', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: md and hug by default; value, onChange and label required; base props on the track', () => {
    expect(SEGMENTED_CONTROL_CONTRACT.core.size?.default).toBe('md');
    expect(SEGMENTED_CONTROL_CONTRACT.core.layout?.default).toBe('hug');
    expect(SEGMENTED_CONTROL_CONTRACT.core.label?.required).toBe(true);
    expect(SEGMENTED_CONTROL_CONTRACT.baseTarget).toBe('root');
    expect(SEGMENTED_CONTROL_CONTRACT.webOnly).toEqual(['xstyle']);
  });

  it('the selected segment is checked; a tap on another reports its value; the selected one again reports nothing', () => {
    const onChange = jest.fn();
    const tree = renderWithTheme(<Control onChange={onChange} />);
    expect(
      findAllByRole(tree.root, 'radio').map(
        node => node.props.accessibilityState.checked,
      ),
    ).toEqual([true, false, false]);
    press(findByTestID(tree.root, 'b'));
    expect(onChange).toHaveBeenCalledWith('b');
    press(findByTestID(tree.root, 'a'));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('the track: neutral fill (core `color-neutral`), element radius, core padding, element height per size grown with text; hug or fill', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <Control size="lg" />
        <Probe onValue={value => (a = value)} />
      </>,
      {textScale: 1.5},
    );
    const track = flattenedStyle(findByTestID(tree.root, 'sc'));
    expect(track).toMatchObject({
      backgroundColor: a?.tokens.color.neutral,
      borderRadius: a?.tokens.radius.element,
      padding: a?.tokens.space.s1,
      alignSelf: 'flex-start',
    }); // Neutral's theme component override (DECISIONS I13): track padding spacing-1
    expect(track.minHeight).toBe(
      (a as Astryx).scaled((a as Astryx).tokens.size.elementLg),
    );
    expect(
      flattenedStyle(
        findByTestID(renderWithTheme(<Control layout="fill" />).root, 'sc'),
      ).alignSelf,
    ).toBe('stretch');
    expect(
      flattenedStyle(
        findByTestID(renderWithTheme(<Control layout="fill" />).root, 'b'),
      ),
    ).toMatchObject({flexGrow: 1, flexBasis: 0});
  });

  it('isDisabled reaches every segment through the connected group; the reason is each hint and keeps them enabled', () => {
    const onChange = jest.fn();
    expect(
      pressableOf(
        renderWithTheme(<Control onChange={onChange} isDisabled />).root,
        'b',
      ).props.disabled,
    ).toBe(true);
    const segment = pressableOf(
      renderWithTheme(
        <Control
          onChange={onChange}
          isDisabled
          disabledMessage="After setup"
        />,
      ).root,
      'b',
    );
    expect(segment.props.disabled).toBeUndefined();
    expect(segment.props.accessibilityHint).toBe('After setup');
    expect(segment.props.accessibilityState).toMatchObject({disabled: true});
    act(() => segment.props.onPress());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('accessibility: a radiogroup track that is not an element, named by a VisuallyHidden label read first', () => {
    const tree = renderWithTheme(<Control />);
    const track = findByTestID(tree.root, 'sc');
    expect(track.props.accessible).toBe(false);
    expect(track.props.accessibilityRole).toBe('radiogroup');
    expect(findByText(tree.root, 'View')).toBeTruthy();
    expectAccessible(findByTestID(tree.root, 'c'), {
      role: 'radio',
      label: 'Gamma',
      state: {checked: false},
    });
  });

  it('development: warns once when the slot holds something other than SegmentedControlItem', () => {
    resetSlotWarnings();
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    renderWithTheme(
      <SegmentedControl label="x" value="a" onChange={noop}>
        <Item label="not a segment" />
      </SegmentedControl>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('base props: id → testID + nativeID on the track; isHidden hides it', () => {
    expect(
      findByTestID(renderWithTheme(<Control />).root, 'sc').props.nativeID,
    ).toBe('sc');
    const hidden = findByTestID(
      renderWithTheme(<Control isHidden />).root,
      'sc',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('large text (AX1 and up): the track wraps and its segments grow to fill their row instead of cutting every label', () => {
    const at = (
      textScale: number,
      props: Partial<SegmentedControlProps> = {},
    ) => renderWithTheme(<Control {...props} />, {textScale});
    const regular = at(1);
    expect(wrapping(regular.root, 'sc')).toBe(false);
    expect(
      flattenedStyle(findByTestID(regular.root, 'a')).flexGrow,
    ).toBeUndefined();
    expect(
      findByText(regular.root, 'Alpha').props.numberOfLines,
    ).toBeUndefined();
    for (const textScale of [1.6, 28 / 17, 3.1]) {
      for (const layout of ['hug', 'fill'] as const) {
        const large = at(textScale, {layout});
        expect(wrapping(large.root, 'sc')).toBe(true);
        const segment = flattenedStyle(findByTestID(large.root, 'a'));
        // Each segment starts from its words' width (a 0 basis would never wrap) and keeps the segment height on its row.
        expect(segment).toMatchObject({
          flexGrow: 1,
          flexShrink: 1,
          flexBasis: 'auto',
        });
        expect(segment.minHeight).toBeGreaterThan(0);
        // A label alone wider than the track wraps too (never cut).
        expect(
          findByText(large.root, 'Alpha').props.numberOfLines,
        ).toBeUndefined();
      }
    }
  });

  it('announces nothing when the selection changes (the checked state is the feedback)', () => {
    const tree = renderWithTheme(<Control />);
    press(findByTestID(tree.root, 'b'));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<Control />, root => [
      findByTestID(root, 'sc'),
      findByText(root, 'Alpha'),
    ]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Control />);
    });
    expect(queryByTestID(tree!.root, 'sc')).toBeTruthy();
  });

  describe('labels never cut', () => {
    const LONG = 'Everything shared with the planning committee';
    const tree = (layout: 'fill' | 'hug', textScale = 1) =>
      renderWithTheme(
        <SegmentedControl
          label="View"
          value="a"
          onChange={() => undefined}
          layout={layout}>
          <SegmentedControlItem value="a" label={LONG} id="long" />
          <SegmentedControlItem value="b" label="Week" />
        </SegmentedControl>,
        {textScale},
      );

    for (const layout of ['fill', 'hug'] as const) {
      for (const textScale of [1, 3.1]) {
        it(`${layout} at text scale ${textScale}: the label has no line limit and no ellipsis; it wraps, centred`, () => {
          const words = findByText(tree(layout, textScale).root, LONG);
          expect(words.props.numberOfLines).toBeUndefined();
          expect(words.props.ellipsizeMode).toBeUndefined();
          expect(flattenedStyle(words).textAlign).toBe('center');
        });
      }
    }

    it("a label that breaks inside a word switches the track to wrapping (segments keep their words' width), never mid-word", () => {
      const t = renderWithTheme(
        <SegmentedControl
          label="Day"
          value="mon"
          onChange={() => undefined}
          layout="fill"
          id="days">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'All'].map(day => (
            <SegmentedControlItem
              key={day}
              value={day.toLowerCase()}
              label={day}
              id={`d-${day}`}
            />
          ))}
        </SegmentedControl>,
      );
      expect(wrapping(t.root, 'days')).toBe(false);
      // A word break (at a space) changes nothing; a break inside "Tue" does.
      act(() =>
        findByText(t.root, 'Mon').props.onTextLayout({
          nativeEvent: {lines: [{text: 'Mon'}]},
        }),
      );
      expect(wrapping(t.root, 'days')).toBe(false);
      act(() =>
        findByText(t.root, 'Tue').props.onTextLayout({
          nativeEvent: {lines: [{text: 'T'}, {text: 'u'}, {text: 'e'}]},
        }),
      );
      expect(wrapping(t.root, 'days')).toBe(true);
      expect(flattenedStyle(findByTestID(t.root, 'd-Tue'))).toMatchObject({
        flexGrow: 1,
        flexShrink: 1,
        flexBasis: 'auto',
      });
    });

    it("without text-line events (some renderers), the label's box narrower than its longest word also switches the track to wrapping", () => {
      const t = renderWithTheme(
        <SegmentedControl
          label="Day"
          value="mon"
          onChange={() => undefined}
          layout="fill"
          id="days">
          <SegmentedControlItem value="mon" label="Monday" id="d-mon" />
          <SegmentedControlItem value="tue" label="Tuesday" id="d-tue" />
        </SegmentedControl>,
      );
      const withLayout = (children: string) =>
        t.root.findAll(
          node =>
            typeof node.type !== 'string' &&
            node.props.children === children &&
            typeof node.props.onLayout === 'function',
        )[0];
      const visible = withLayout('Tuesday');
      const measure = t.root.findAll(
        node =>
          typeof node.type !== 'string' &&
          Array.isArray(node.props.children) === false &&
          String(node.props.children).startsWith('Tuesday\u2060') &&
          typeof node.props.onLayout === 'function',
      )[0];
      expect(visible).toBeDefined();
      expect(measure).toBeDefined();
      jest.useFakeTimers();
      try {
        act(() =>
          visible!.props.onLayout({
            nativeEvent: {layout: {x: 0, y: 0, width: 60, height: 24}},
          }),
        );
        act(() =>
          measure!.props.onLayout({
            nativeEvent: {layout: {x: 0, y: 0, width: 59, height: 24}},
          }),
        );
        act(() => jest.runOnlyPendingTimers());
        expect(wrapping(t.root, 'days')).toBe(false);
        act(() =>
          measure!.props.onLayout({
            nativeEvent: {layout: {x: 0, y: 0, width: 64, height: 24}},
          }),
        );
        // The check runs once the commit's layout events are all in (the next task).
        act(() => jest.runOnlyPendingTimers());
        expect(wrapping(t.root, 'days')).toBe(true);
      } finally {
        jest.useRealTimers();
      }
    });

    it('a selection change whose label and word measures arrive one at a time keeps the track in one row (no segment remounts)', () => {
      // The selected label is semibold: selecting a segment widens its label and its word measure in one commit, but the two
      // layout events arrive one after the other. Until both are in, the new word width meets the old (narrower) box; that
      // must not switch the track to wrapping for good, which would re-parent and so remount every segment.
      let select: (value: string) => void = () => undefined;
      function Host() {
        const [value, setValue] = React.useState('light');
        select = setValue;
        return (
          <SegmentedControl
            label="Appearance"
            value={value}
            onChange={setValue}
            layout="fill"
            id="mode">
            <SegmentedControlItem value="system" label="System" id="m-system" />
            <SegmentedControlItem value="light" label="Light" id="m-light" />
            <SegmentedControlItem value="dark" label="Dark" id="m-dark" />
          </SegmentedControl>
        );
      }
      const t = renderWithTheme(<Host />);
      const label = () =>
        t.root.findAll(
          node =>
            typeof node.type !== 'string' &&
            node.props.children === 'Dark' &&
            typeof node.props.onLayout === 'function',
        )[0];
      const word = () =>
        t.root.findAll(
          node =>
            typeof node.type !== 'string' &&
            String(node.props.children) === 'Dark\u2060' &&
            typeof node.props.onLayout === 'function',
        )[0];
      expect(label()).toBeDefined();
      expect(word()).toBeDefined();
      jest.useFakeTimers();
      try {
        // Settled at the regular weight: the word fits its box.
        act(() =>
          label()!.props.onLayout({
            nativeEvent: {layout: {x: 0, y: 0, width: 30, height: 20}},
          }),
        );
        act(() =>
          word()!.props.onLayout({
            nativeEvent: {layout: {x: 0, y: 0, width: 30, height: 20}},
          }),
        );
        act(() => jest.runOnlyPendingTimers());
        act(() => select('dark'));
        // Semibold now: the word's event first (32 against the old box of 30), then the label's (32).
        act(() =>
          word()!.props.onLayout({
            nativeEvent: {layout: {x: 0, y: 0, width: 32, height: 20}},
          }),
        );
        act(() =>
          label()!.props.onLayout({
            nativeEvent: {layout: {x: 0, y: 0, width: 32, height: 20}},
          }),
        );
        act(() => jest.runOnlyPendingTimers());
      } finally {
        jest.useRealTimers();
      }
      expect(wrapping(t.root, 'mode')).toBe(false);
      // Still the one-row track: the word measures are there (a wrapping track measures each segment's row instead).
      expect(word()).toBeDefined();
    });

    it('wordParts: split at spaces and after hyphens and slashes (as line breaks are), the whole label without spaces', () => {
      expect(wordParts('Overview of every project')).toEqual([
        'Overview',
        'of',
        'every',
        'project',
      ]);
      expect(wordParts('quarterly-report-final-reviewed')).toEqual([
        'quarterly-',
        'report-',
        'final-',
        'reviewed',
      ]);
      expect(wordParts('Read/Write')).toEqual(['Read/', 'Write']);
      expect(wordParts('Tue')).toEqual(['Tue']);
      expect(wordParts('週間の予定')).toEqual(['週間の予定']);
    });

    it('breaksInsideAWord: a break between two letters or digits of the label; spaces, hyphens and slashes are word breaks', () => {
      expect(breaksInsideAWord('Tue', ['T', 'u', 'e'])).toBe(true);
      // With or without the line's trailing space (platforms differ), a break at a space is a word break.
      expect(
        breaksInsideAWord('Overview of every project', [
          'Overview ',
          'of every ',
          'project',
        ]),
      ).toBe(false);
      expect(
        breaksInsideAWord('Overview of every project', [
          'Overview',
          ' of every',
          ' project',
        ]),
      ).toBe(false);
      expect(
        breaksInsideAWord('Overview of every project', [
          'Overview',
          'of every',
          'project',
        ]),
      ).toBe(false);
      expect(breaksInsideAWord('Overview', ['Over', 'view'])).toBe(true);
      expect(
        breaksInsideAWord('quarterly-report-final-reviewed', [
          'quarterly-',
          'report-final-',
          'reviewed',
        ]),
      ).toBe(false);
      expect(breaksInsideAWord('مكتبة الملفات', ['مكتبة ', 'الملفات'])).toBe(
        false,
      );
      expect(breaksInsideAWord('One line', ['One line'])).toBe(false);
    });

    it('development warns once when a label wraps at the default text size', () => {
      resetSegmentWrapWarnings();
      const warn = jest
        .spyOn(console, 'warn')
        .mockImplementation(() => undefined);
      const words = findByText(tree('fill').root, LONG);
      const wrapped = {
        nativeEvent: {
          lines: [
            {text: 'Everything shared'},
            {text: 'with the planning committee'},
          ],
        },
      };
      act(() => words.props.onTextLayout(wrapped));
      act(() => words.props.onTextLayout(wrapped));
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0]![0])).toContain(
        'wraps (labels are never cut)',
      );
      warn.mockRestore();
    });
  });

  describe('balanced rows when the track wraps (large text)', () => {
    const tracks = (labels: readonly string[]) =>
      renderWithTheme(
        <SegmentedControl
          id="cal"
          label="Range"
          value={labels[0]!}
          onChange={noop}
          layout="fill"
          size="sm">
          {labels.map(label => (
            <SegmentedControlItem
              key={label}
              id={label}
              value={label}
              label={label}
            />
          ))}
        </SegmentedControl>,
        {textScale: 3.1},
      );
    // The unseen one-line copy each segment reports, and the row's room inside the track.
    const naturalFrames = (root: ReactTestInstance) =>
      root.findAll(
        node =>
          (node.type as unknown) === 'View' &&
          typeof node.props.onLayout === 'function' &&
          flattenedStyle(node).flexShrink === 0 &&
          flattenedStyle(node).flexDirection === 'row',
      );
    const layoutEvent = (width: number) => ({
      nativeEvent: {layout: {x: 0, y: 0, width, height: 40}},
    });
    const measure = (
      root: ReactTestInstance,
      widths: readonly number[],
      room: number,
    ) => {
      const frames = naturalFrames(root);
      expect(frames).toHaveLength(widths.length);
      frames.forEach((frame, index) =>
        act(() => frame.props.onLayout(layoutEvent(widths[index]!))),
      );
      const row = findByTestID(root, 'cal').find(
        node =>
          (node.type as unknown) === 'View' &&
          typeof node.props.onLayout === 'function' &&
          flattenedStyle(node).flexDirection === 'row' &&
          flattenedStyle(node).flexWrap === 'wrap',
      );
      act(() => row.props.onLayout(layoutEvent(room)));
    };
    const noCut = (root: ReactTestInstance, labels: readonly string[]) => {
      for (const label of labels) {
        const words = findByText(root, label);
        expect(words.props.numberOfLines).toBeUndefined();
        expect(words.props.ellipsizeMode).toBeUndefined();
      }
    };

    it('4 segments that greedy wrapping lays 3 + 1 (the Calendar Day/Week/Month/List repro) sit 2 + 2', () => {
      const labels = ['Day', 'Week', 'Month', 'List'];
      const tree = tracks(labels);
      // Until measured: one greedily wrapping row (today's behaviour).
      expect(rowsOf(tree.root, 'cal', labels)).toEqual([labels]);
      // AX5 widths on a 362 pt room: Day + Week + Month fit (greedy 3 + 1), all four do not.
      measure(tree.root, [90, 110, 130, 90], 362);
      expect(rowsOf(tree.root, 'cal', labels)).toEqual([
        ['Day', 'Week'],
        ['Month', 'List'],
      ]);
      expect(wrapping(tree.root, 'cal')).toBe(false);
      // Segments still grow to fill their row; a hugging track spans the container once its rows are balanced.
      expect(flattenedStyle(findByTestID(tree.root, 'List'))).toMatchObject({
        flexGrow: 1,
        flexShrink: 1,
        flexBasis: 'auto',
      });
      expect(flattenedStyle(findByTestID(tree.root, 'cal')).alignSelf).toBe(
        'stretch',
      );
      noCut(tree.root, labels);
      // Selection, roles and order are unchanged.
      expect(
        findAllByRole(tree.root, 'radio').map(
          node => node.props.accessibilityLabel,
        ),
      ).toEqual(labels);
      expect(
        findAllByRole(tree.root, 'radio').map(
          node => node.props.accessibilityState.checked,
        ),
      ).toEqual([true, false, false, false]);
      expect(findByTestID(tree.root, 'cal').props.accessibilityRole).toBe(
        'radiogroup',
      );
    });

    it('5 segments sit 3 + 2; 7 sit 3 + 2 + 2', () => {
      const five = ['One', 'Two', 'Three', 'Four', 'Five'];
      const tree = tracks(five);
      measure(tree.root, [80, 80, 80, 80, 80], 300);
      expect(rowsOf(tree.root, 'cal', five)).toEqual([
        ['One', 'Two', 'Three'],
        ['Four', 'Five'],
      ]);
      noCut(tree.root, five);
      const seven = ['A1', 'B2', 'C3', 'D4', 'E5', 'F6', 'G7'];
      const t7 = tracks(seven);
      measure(t7.root, Array(7).fill(100), 330);
      expect(rowsOf(t7.root, 'cal', seven)).toEqual([
        ['A1', 'B2', 'C3'],
        ['D4', 'E5'],
        ['F6', 'G7'],
      ]);
    });

    it('3 segments that fit stay on one row; 3 that do not take balanced rows (2 + 1 only when two do not fit with the third)', () => {
      const labels = ['Day', 'Week', 'Month'];
      const fits = tracks(labels);
      measure(fits.root, [90, 100, 110], 362);
      expect(rowsOf(fits.root, 'cal', labels)).toEqual([labels]);
      const tight = tracks(labels);
      measure(tight.root, [150, 150, 150], 362);
      expect(rowsOf(tight.root, 'cal', labels)).toEqual([
        ['Day', 'Week'],
        ['Month'],
      ]);
    });

    it('a segment wider than the track: one per row, its words wrap (never cut)', () => {
      const labels = ['Everything shared with the planning committee', 'Week'];
      const tree = tracks(labels);
      measure(tree.root, [900, 100], 362);
      expect(rowsOf(tree.root, 'cal', labels)).toEqual([[labels[0]], ['Week']]);
      noCut(tree.root, labels);
    });
  });
});
