// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PageDots. These tests check what the view tree sets (dot colours and widths from tokens, the press and adjust wiring,
 * accessibility properties), not what VoiceOver or TalkBack say or what a device animates.
 */
import React from 'react';
import {act} from 'react-test-renderer';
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
import {findByTestID, findByText} from '../../test/tree';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {tapStep} from '../Carousel/internal/tapStep';
import {PageDots} from './PageDots';
import {capsuleGeometry, middleSpansCaps} from '../../test/capsule';
import {InternationalizationProvider} from '../i18n/InternationalizationProvider';

// The test renderer has no native animation driver (nativeAnimations.test.tsx checks the library asks for it).
jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));
import {PAGE_DOTS_CONTRACT} from './PageDots.contract';
import {examples} from './PageDots.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderDots(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, root: findByTestID(tree.root, 'dots'), a: a as Astryx};
}

// Each dot is a native capsule (src/internal/nativeCapsule.tsx): its box, holding round caps and a middle bar.
const dots = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      typeof node.type === 'string' &&
      node.props.accessibilityElementsHidden === true &&
      node.children.length === 3,
  );
const dotWidth = (dot: ReactTestInstance) =>
  Math.round(
    capsuleGeometry(dot, flattenedStyle(dot).height as number).length * 1000,
  ) / 1000;
const dotOffset = (dot: ReactTestInstance, isRTL = false) =>
  Math.round(
    capsuleGeometry(dot, flattenedStyle(dot).height as number, isRTL).offset *
      1000,
  ) / 1000;
// The colour a dot draws: its pieces' RGB with the box's alpha (a translucent token's alpha sits once on the box).
const dotColor = (dot: ReactTestInstance) => {
  const rgb = flattenedStyle(dot.children[0] as ReactTestInstance)
    .backgroundColor as string;
  const opacity = flattenedStyle(dot).opacity as number | undefined;
  if (opacity === undefined) return rgb;
  return `${rgb}${Math.round(opacity * 255)
    .toString(16)
    .padStart(2, '0')}`;
};

describe('PageDots', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: Pagination’s names and defaults (md, enabled), dots by default', () => {
    expect(PAGE_DOTS_CONTRACT.core.size?.default).toBe('md');
    expect(PAGE_DOTS_CONTRACT.core.isDisabled?.default).toBe(false);
    expect(PAGE_DOTS_CONTRACT.core.variant?.default).toBe('dots');
    expect(PAGE_DOTS_CONTRACT.core.page?.required).toBe(true);
    expect(PAGE_DOTS_CONTRACT.core.totalPages?.required).toBe(true);
  });

  it('draws one dot per page: border colour at rest, accent and long for the current page (tokens)', () => {
    const {root, a} = renderDots(
      <PageDots id="dots" page={2} totalPages={4} />,
    );
    const all = dots(root);
    expect(all).toHaveLength(4);
    expect(all.map(dotColor)).toEqual([
      a.tokens.color.border,
      a.tokens.color.accent,
      a.tokens.color.border,
      a.tokens.color.border,
    ]);
    expect(all.map(dotWidth)).toEqual([
      a.tokens.space.s2,
      a.tokens.space.s5,
      a.tokens.space.s2,
      a.tokens.space.s2,
    ]);
    expect(flattenedStyle(all[0]!).height).toBe(a.tokens.space.s2);
    const small = dots(
      renderDots(<PageDots id="dots" page={1} totalPages={2} size="sm" />).root,
    );
    expect(small.map(dotWidth)).toEqual([
      a.tokens.space.s4,
      a.tokens.space.s1_5,
    ]);
  });

  it('each dot sits after the ones before it (widths plus the gap); the round ends never stretch; the dots between slide as the page changes', () => {
    const tree = renderWithTheme(
      <PageDots id="dots" page={1} totalPages={3} />,
    );
    let a: Astryx | undefined;
    renderWithTheme(<Probe onValue={value => (a = value)} />);
    const {s2: rest, s5: long, s1: gap} = a!.tokens.space;
    const at = () => dots(findByTestID(tree.root, 'dots'));
    expect(at().map(dot => dotOffset(dot))).toEqual([
      0,
      long + gap,
      long + gap + rest + gap,
    ]);
    for (const dot of at())
      expect(
        middleSpansCaps(
          capsuleGeometry(dot, flattenedStyle(dot).height as number),
          flattenedStyle(dot).height as number,
        ),
      ).toBe(true);
    act(() =>
      tree.update(
        themedElement(<PageDots id="dots" page={3} totalPages={3} />),
      ),
    );
    act(() => jest.advanceTimersByTime(1000));
    expect(at().map(dot => dotOffset(dot))).toEqual([
      0,
      rest + gap,
      rest + gap + rest + gap,
    ]);
    expect(at().map(dotWidth)).toEqual([rest, rest, long]);
  });

  it('right to left: the first dot at the right edge (the offsets run from the logical start)', () => {
    const tree = renderWithTheme(
      <InternationalizationProvider locale="en-US" dir="rtl">
        <PageDots id="dots" page={1} totalPages={2} />
      </InternationalizationProvider>,
    );
    let a: Astryx | undefined;
    renderWithTheme(<Probe onValue={value => (a = value)} />);
    const all = dots(findByTestID(tree.root, 'dots'));
    expect(all.map(dot => dotOffset(dot, true))).toEqual([
      0,
      a!.tokens.space.s5 + a!.tokens.space.s1,
    ]);
  });

  it('the long dot grows over motion.fast; at once under Reduce Motion', () => {
    const tree = renderWithTheme(
      <PageDots id="dots" page={1} totalPages={3} />,
    );
    let a: Astryx | undefined;
    renderWithTheme(<Probe onValue={value => (a = value)} />);
    act(() =>
      tree.update(
        themedElement(<PageDots id="dots" page={2} totalPages={3} />),
      ),
    );
    const mid = dots(findByTestID(tree.root, 'dots')).map(dotWidth);
    expect(mid[1]).toBe(a!.tokens.space.s2); // not yet grown
    act(() => jest.advanceTimersByTime(a!.tokens.motion.fast + 50));
    expect(dots(findByTestID(tree.root, 'dots')).map(dotWidth)).toEqual([
      a!.tokens.space.s2,
      a!.tokens.space.s5,
      a!.tokens.space.s2,
    ]);
    const reduced = renderWithTheme(
      <PageDots id="dots" page={1} totalPages={3} />,
    );
    fakeAccessibilityInfo.set('reduceMotion', true);
    act(() =>
      reduced.update(
        themedElement(<PageDots id="dots" page={3} totalPages={3} />),
      ),
    );
    expect(dots(findByTestID(reduced.root, 'dots')).map(dotWidth)[2]).toBe(
      a!.tokens.space.s5,
    );
  });

  it('read-only: one text element named by label (default "Pages") with "Page n of N"', () => {
    const {root} = renderDots(<PageDots id="dots" page={2} totalPages={5} />);
    expectAccessible(root, {role: 'text', label: 'Pages'});
    expect(root.props.accessibilityValue).toEqual({text: 'Page 2 of 5'});
  });

  it('interactive: adjustable, at least the touch floor tall, increment/decrement within the pages', () => {
    const onChange = jest.fn();
    const {root} = renderDots(
      <PageDots
        id="dots"
        page={1}
        totalPages={3}
        onChange={onChange}
        label="Onboarding"
      />,
    );
    expectAccessible(root, {role: 'adjustable', label: 'Onboarding'});
    expect(root.props.accessibilityValue).toMatchObject({
      min: 1,
      max: 3,
      now: 1,
      text: 'Page 1 of 3',
    });
    expect(flattenedStyle(root).minHeight).toBe(MIN_TOUCH_TARGET);
    act(() =>
      root.props.onAccessibilityAction({
        nativeEvent: {actionName: 'decrement'},
      }),
    );
    expect(onChange).not.toHaveBeenCalled();
    act(() =>
      root.props.onAccessibilityAction({
        nativeEvent: {actionName: 'increment'},
      }),
    );
    expect(onChange).toHaveBeenLastCalledWith(2);
  });

  it('a tap on the trailing half moves forward, on the leading half back (mirrored under RTL)', () => {
    const onChange = jest.fn();
    const {root} = renderDots(
      <PageDots id="dots" page={2} totalPages={3} onChange={onChange} />,
    );
    act(() =>
      root.props.onLayout({
        nativeEvent: {layout: {width: 100, height: 44, x: 0, y: 0}},
      }),
    );
    let pressable: ReactTestInstance | null = root;
    while (pressable && typeof pressable.props.onPress !== 'function')
      pressable = pressable.parent;
    if (!pressable) throw new Error('no press handler');
    act(() => pressable?.props.onPress({nativeEvent: {locationX: 80}}));
    expect(onChange).toHaveBeenLastCalledWith(3);
    act(() => pressable?.props.onPress({nativeEvent: {locationX: 10}}));
    expect(onChange).toHaveBeenLastCalledWith(1);
    expect(tapStep(80, 100, false)).toBe(1);
    expect(tapStep(80, 100, true)).toBe(-1); // RTL: the right half is the leading one
    expect(tapStep(10, 100, true)).toBe(1);
  });

  it('disabled: iconDisabled dots (no opacity), disabled state, no change', () => {
    const onChange = jest.fn();
    const {root, a} = renderDots(
      <PageDots
        id="dots"
        page={1}
        totalPages={2}
        onChange={onChange}
        isDisabled
      />,
    );
    expect(dots(root).map(dotColor)).toEqual([
      a.tokens.color.iconDisabled,
      a.tokens.color.iconDisabled,
    ]);
    expect(flattenedStyle(root).opacity).toBeUndefined();
    expect(root.props.accessibilityState).toMatchObject({disabled: true});
    act(() =>
      root.props.onAccessibilityAction({
        nativeEvent: {actionName: 'increment'},
      }),
    );
    expect(onChange).not.toHaveBeenCalled();
  });

  it('numeric: a "2 / 5" pill in muted fill with secondary words; same spoken value', () => {
    const {root, a} = renderDots(
      <PageDots id="dots" page={2} totalPages={5} variant="numeric" />,
    );
    const words = findByText(root, '2 / 5');
    expect(flattenedStyle(words).color).toBe(a.tokens.color.textSecondary);
    let pill = words.parent;
    while (
      pill &&
      (typeof pill.type !== 'string' ||
        flattenedStyle(pill).backgroundColor === undefined)
    )
      pill = pill.parent;
    expect(flattenedStyle(pill as ReactTestInstance).backgroundColor).toBe(
      a.tokens.color.backgroundMuted,
    );
    expect(root.props.accessibilityValue).toEqual({text: 'Page 2 of 5'});
  });

  it('clamps page and totalPages; base props on the row', () => {
    const {root} = renderDots(<PageDots id="dots" page={9} totalPages={3} />);
    expect(root.props.accessibilityValue).toEqual({text: 'Page 3 of 3'});
    expect(root.props.nativeID).toBe('dots');
    expect(
      flattenedStyle(
        renderDots(<PageDots id="dots" page={1} totalPages={3} isHidden />)
          .root,
      ).display,
    ).toBe('none');
  });

  it('two themes: dots and readout read the theme', () => {
    expectTwoThemes(<PageDots id="dots" page={2} totalPages={3} />, root =>
      dots(findByTestID(root, 'dots')),
    );
  });
});
