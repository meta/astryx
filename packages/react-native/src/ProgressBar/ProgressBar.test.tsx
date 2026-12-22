// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ProgressBar. These tests check what the view tree sets (fill width and colour, marks, words, accessibility
 * properties), not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Animated} from 'react-native';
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
import {findByTestID, findByText, queryByTestID} from '../../test/tree';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {placeMarkLabels} from './internal/markLabels';
import {formatPercent, ProgressBar, progressFraction} from './ProgressBar';
import {PROGRESS_BAR_CONTRACT} from './ProgressBar.contract';
import {TRACK_HEIGHT} from './ProgressBar.styles';
import {examples} from './ProgressBar.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function render(
  node: React.ReactElement,
  options: {strings?: {locale: string}} = {},
) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
    options,
  );
  const root = findByTestID(tree.root, 'p');
  return {tree, root, a: a as Astryx};
}

const track = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      typeof node.type === 'string' &&
      typeof node.props.onLayout === 'function',
    {deep: true},
  )[0]!;
const inTrack = (root: ReactTestInstance) =>
  track(root).findAll(
    node => typeof node.type === 'string' && node !== track(root),
    {deep: true},
  );

describe('ProgressBar', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('large text: the value sits under the label, so the label takes the whole row and breaks between words', () => {
    const at = (
      textScale: number,
      props: Partial<React.ComponentProps<typeof ProgressBar>> = {},
    ) =>
      renderWithTheme(
        <ProgressBar
          id="p"
          label="Uploading"
          value={64}
          hasValueLabel
          {...props}
        />,
        {textScale},
      );
    const rowHost = (root: ReactTestInstance) => {
      let node: ReactTestInstance | null = findByText(root, '64%');
      while (
        node !== null &&
        !(typeof node.type === 'string' && (node.type as string) === 'View')
      ) {
        node = node.parent;
      }
      return node!;
    };
    // Default size: label and value share one row; the label may shrink to the row (minWidth 0) beside the value.
    const normal = at(1);
    expect(flattenedStyle(rowHost(normal.root))).toMatchObject({
      flexDirection: 'row',
    });
    expect(flattenedStyle(findByText(normal.root, 'Uploading'))).toMatchObject({
      flexShrink: 1,
      minWidth: 0,
    });
    // At the stacking threshold (1.6, as Switch and FormLayout) and beyond: the value under the label at the start edge.
    for (const textScale of [1.6, 3.1]) {
      const large = at(textScale);
      const row = rowHost(large.root);
      expect(flattenedStyle(row)).toMatchObject({
        flexDirection: 'column',
        alignItems: 'stretch',
      });
      const children = row.children.filter(
        (child): child is ReactTestInstance => typeof child !== 'string',
      );
      expect(
        children.map(
          child =>
            (
              child.findAll(
                node => typeof node.props.children === 'string',
              )[0] ?? child
            ).props.children,
        ),
      ).toEqual(['Uploading', '64%']);
      expect(flattenedStyle(findByText(large.root, '64%')).alignSelf).toBe(
        'flex-start',
      );
      // The words keep growing (no cap) and the bar keeps its name and value words.
      expect(
        findByText(large.root, 'Uploading').props.numberOfLines,
      ).toBeUndefined();
      const bar = findByTestID(large.root, 'p');
      expect(bar.props.accessibilityLabel).toBe('Uploading');
      expect(bar.props.accessibilityValue).toMatchObject({now: 64});
      // A hidden label leaves no empty spacer above the value when stacked.
      const hidden = at(textScale, {isLabelHidden: true});
      const hiddenRow = rowHost(hidden.root);
      expect(
        hiddenRow.children.filter(child => typeof child !== 'string'),
      ).toHaveLength(1);
    }
  });

  it('contract defaults: value 0 of 100, accent, label shown, no value words', () => {
    const core = PROGRESS_BAR_CONTRACT.core;
    expect([
      core.value?.default,
      core.max?.default,
      core.variant?.default,
      core.isLabelHidden?.default,
      core.hasValueLabel?.default,
    ]).toEqual([0, 100, 'accent', false, false]);
    const {root, a} = render(<ProgressBar id="p" label="Uploading" />);
    expect(findByText(root, 'Uploading')).toBeTruthy();
    const [fill] = inTrack(root);
    expect(flattenedStyle(fill!)).toMatchObject({
      width: '0%',
      backgroundColor: a.tokens.color.accent,
    });
    // Neutral's theme component override (DECISIONS I13): the track is `color.borderEmphasized` (core `--color-background-muted`).
    expect(flattenedStyle(track(root))).toMatchObject({
      backgroundColor: a.tokens.color.borderEmphasized,
      borderRadius: a.tokens.radius.full,
      height: TRACK_HEIGHT,
    });
  });

  it('value/max set the fill, clamped; each variant fills with its colour', () => {
    expect(progressFraction(3, 5)).toBe(0.6);
    expect(progressFraction(150, 100)).toBe(1);
    expect(progressFraction(-5, 100)).toBe(0);
    expect(progressFraction(5, 0)).toBe(0);
    const {root, a} = render(
      <ProgressBar id="p" label="x" value={3} max={5} />,
    );
    expect(flattenedStyle(inTrack(root)[0]!).width).toBe('60%');
    const c = a.tokens.color;
    // Core ProgressBar `variantStyles`: neutral fills with `textDisabled` (web-parity fix).
    const fills = {
      accent: c.accent,
      success: c.success,
      warning: c.warning,
      error: c.error,
      neutral: c.textDisabled,
    } as const;
    for (const [variant, fill] of Object.entries(fills)) {
      expect(
        flattenedStyle(
          inTrack(
            render(
              <ProgressBar
                id="p"
                label="x"
                value={50}
                variant={variant as keyof typeof fills}
              />,
            ).root,
          )[0]!,
        ).backgroundColor,
      ).toBe(fill);
    }
  });

  it('hasValueLabel shows the locale percentage; isLabelHidden keeps the name', () => {
    expect(formatPercent(0.65, 'en-US')).toBe('65%');
    const shown = render(
      <ProgressBar id="p" label="Upload" value={65} hasValueLabel />,
    );
    expect(findByText(shown.root, '65%')).toBeTruthy();
    const hidden = render(
      <ProgressBar id="p" label="Upload" value={65} isLabelHidden />,
    );
    expect(
      hidden.root.findAll(node => (node.type as unknown) === 'Text', {
        deep: true,
      }),
    ).toHaveLength(0);
    expectAccessible(hidden.root, {label: 'Upload'});
  });

  it('isIndeterminate: no value words, a sliding segment; pulses in place under Reduce Motion', () => {
    const loop = jest.spyOn(Animated, 'loop');
    const {root, a} = render(
      <ProgressBar
        id="p"
        label="Loading"
        value={50}
        hasValueLabel
        isIndeterminate
        marks={[{value: 20, label: 'x'}]}
      />,
    );
    expect(
      root
        .findAll(node => (node.type as unknown) === 'Text', {deep: true})
        .map(node => node.props.children),
    ).toEqual(['Loading']);
    expect(inTrack(root)).toHaveLength(1);
    expect(flattenedStyle(inTrack(root)[0]!).width).toBe('40%');
    expect(loop).toHaveBeenCalledTimes(1);
    expectAccessible(root, {
      role: 'progressbar',
      state: {busy: true},
      value: {text: 'loading'},
    });
    expect(root.props.accessibilityValue.now).toBeUndefined();
    act(() => fakeAccessibilityInfo.set('reduceMotion', true));
    const pulse = inTrack(root)[0]!;
    expect(flattenedStyle(pulse)).toMatchObject({
      start: 0,
      end: 0,
      backgroundColor: a.tokens.color.accent,
    });
    loop.mockRestore();
  });

  it('marks: on-colour inside the fill, primary text colour on the track, secondary on a disabled bar', () => {
    const marks = [
      {value: 25, label: 'Quarter'},
      {value: 75, label: 'Goal'},
    ];
    const {root, a} = render(
      <ProgressBar
        id="p"
        label="x"
        value={50}
        variant="warning"
        marks={marks}
      />,
    );
    const c = a.tokens.color;
    const [, inside, outside] = inTrack(root);
    expect(flattenedStyle(inside!)).toMatchObject({
      start: '25%',
      backgroundColor: c.onWarning,
    });
    expect(flattenedStyle(outside!)).toMatchObject({
      start: '75%',
      backgroundColor: c.textPrimary,
    });
    const disabled = inTrack(
      render(
        <ProgressBar id="p" label="x" value={50} isDisabled marks={marks} />,
      ).root,
    );
    expect(flattenedStyle(disabled[2]!).backgroundColor).toBe(c.textSecondary);
    expect(root.props.accessibilityValue.text).toBe('50%, Quarter, Goal');
    // Labels drawn under the track (no hover tooltip on a phone), hidden from screen readers: the value words read them.
    const quarter = findByText(root, 'Quarter');
    expect(flattenedStyle(quarter)).toMatchObject({
      position: 'absolute',
      color: c.textSecondary,
    });
    expect(findByText(root, 'Goal')).toBeTruthy();
  });

  it('mark labels: centred on the tick, kept inside the track, a crowded label moves to the next row', () => {
    // 300 dp track: Halfway (60 wide) at 150 and Stretch goal (90 wide) at 200 would overlap on one row (AX1 widths).
    expect(placeMarkLabels([150, 200], [60, 90], 300, 8)).toEqual([
      {left: 120, row: 0},
      {left: 155, row: 1},
    ]);
    expect(placeMarkLabels([150, 240], [60, 90], 300, 8)).toEqual([
      {left: 120, row: 0},
      {left: 195, row: 0},
    ]);
    // Far enough apart: one row; an edge label is kept inside the track.
    expect(placeMarkLabels([0, 300], [40, 40], 300, 8)).toEqual([
      {left: 0, row: 0},
      {left: 260, row: 0},
    ]);
    // Not measured yet: placed at the start, row 0.
    expect(placeMarkLabels([150], [undefined], 300, 8)).toEqual([
      {left: 0, row: 0},
    ]);
  });

  it('isDisabled greys the fill and the words, never with opacity', () => {
    const {root, a} = render(
      <ProgressBar
        id="p"
        label="Canceled"
        value={40}
        hasValueLabel
        isDisabled
      />,
    );
    expect(flattenedStyle(inTrack(root)[0]!).backgroundColor).toBe(
      a.tokens.color.textDisabled,
    );
    expect(flattenedStyle(findByText(root, 'Canceled')).color).toBe(
      a.tokens.color.textDisabled,
    );
    expect(flattenedStyle(findByText(root, '40%')).color).toBe(
      a.tokens.color.textDisabled,
    );
    expect(flattenedStyle(root).opacity).toBeUndefined();
    expectAccessible(root, {state: {disabled: true}});
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(render(<ProgressBar id="p" label="x" />).root.props.nativeID).toBe(
      'p',
    );
    const hidden = render(<ProgressBar id="p" label="x" isHidden />).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('accessibility: one progressbar element with min/max/now and the value words', () => {
    const {tree, root} = render(
      <ProgressBar id="p" label="Uploading files" value={3} max={5} />,
    );
    expectAccessible(root, {
      role: 'progressbar',
      label: 'Uploading files',
      value: {min: 0, max: 5, now: 3, text: '60%'},
      accessible: true,
      state: {busy: false},
    });
    expectSingleFocusable(tree.root);
  });

  it('announces nothing as the value changes', () => {
    const tree = renderWithTheme(<ProgressBar label="Upload" value={10} />);
    act(() =>
      tree.update(themedElement(<ProgressBar label="Upload" value={90} />)),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <ProgressBar id="p" label="Upload" value={50} />,
      root => [track(root), inTrack(root)[0]!, findByText(root, 'Upload')],
      {allowEqual: ['width']},
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<ProgressBar id="p" label="x" />);
    });
    expect(queryByTestID(tree!.root, 'p')).not.toBeNull();
  });
});
