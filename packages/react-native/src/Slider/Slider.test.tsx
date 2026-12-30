// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Slider. These tests check what the view tree sets and what the responder handlers do with synthetic touches
 * (positions, values, callbacks, accessibility value and actions), not what VoiceOver or TalkBack read or how a
 * finger feels on a device.
 */
import React from 'react';
import {I18nManager} from 'react-native';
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
import {FormInteractionContext} from '../internal/interaction';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {fractionOf, snap, valueAt} from './internal/value';
import {Slider, type SliderRangeProps, type SliderSingleProps} from './Slider';
import {SLIDER_CONTRACT} from './Slider.contract';
import {examples} from './Slider.examples';
import {SLIDER_MARK_DP, SLIDER_THUMB_DP, sliderMetrics} from './Slider.styles';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

const LENGTH = 200;

type Apply = (update: () => void) => void;

/** When an owner that answers late updates its value. */
const LATER: Array<[string, Apply]> = [
  ['in a transition', update => React.startTransition(update)],
  [
    'after a promise',
    update => {
      Promise.resolve().then(update);
    },
  ],
];

/** An owner that keeps the value it answers `onChange` with (`answer`: accept, clamp or reject; `apply`: when). */
function Owned({
  start,
  answer = next => next,
  apply = update => update(),
  onChange,
  ...props
}: Omit<SliderSingleProps, 'value' | 'label'> & {
  start: number;
  answer?: (next: number, kept: number) => number;
  apply?: Apply;
}) {
  const [value, setValue] = React.useState(start);
  return (
    <Slider
      id="s"
      label="Volume"
      {...props}
      value={value}
      onChange={next => {
        onChange?.(next);
        apply(() => setValue(kept => answer(next, kept)));
      }}
    />
  );
}

/** Lays the track of the slider `s` out LENGTH dp long; returns a touch at a fraction of it. */
function layOut(root: ReactTestInstance) {
  const control = findByTestID(root, 's');
  act(() =>
    control
      .find(
        node =>
          typeof node.type === 'string' &&
          typeof node.props.onLayout === 'function',
      )
      .props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: LENGTH, height: LENGTH}},
      }),
  );
  return (fraction: number, page = fraction * LENGTH) => ({
    nativeEvent: {
      locationX: SLIDER_THUMB_DP / 2 + fraction * LENGTH,
      locationY: 0,
      pageX: page,
      pageY: 0,
    },
  });
}

/** Renders a slider and lays its track out LENGTH dp long. */
function renderSlider(
  props: Partial<SliderSingleProps> & {value: number},
  options: Parameters<typeof renderWithTheme>[1] = {},
) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      <Slider id="s" label="Volume" onChange={() => undefined} {...props} />
      <Probe onValue={value => (a = value)} />
    </>,
    options,
  );
  const control = () => findByTestID(tree.root, 's');
  const track = control().find(
    node =>
      typeof node.type === 'string' &&
      typeof node.props.onLayout === 'function',
  );
  act(() =>
    track.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: LENGTH, height: LENGTH}},
    }),
  );
  const m = sliderMetrics(a!);
  /** A touch at `fraction` of the track (horizontal, LTR). */
  const at = (fraction: number, page = fraction * LENGTH) => ({
    nativeEvent: {
      locationX: m.thumb / 2 + fraction * LENGTH,
      locationY: m.thumb / 2 + (1 - fraction) * LENGTH,
      pageX: page,
      pageY: -page,
    },
  });
  const touch = (name: string, event?: unknown) =>
    act(() => control().props[name](event));
  return {tree, control, a: a!, at, touch, thumbOf: () => thumb(control())};
}

function thumb(control: ReactTestInstance): ReactTestInstance {
  const nodes = control.findAll(
    node =>
      typeof node.type === 'string' &&
      flattenedStyle(node).position === 'absolute' &&
      typeof flattenedStyle(node).width === 'number' &&
      flattenedStyle(node).width === flattenedStyle(node).height,
  );
  return nodes[nodes.length - 1]!;
}

describe('Slider', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: 0–100 step 1, horizontal, tooltip display; value/onChange/onChangeEnd in the web single and range forms', () => {
    expect(SLIDER_CONTRACT.core.min?.default).toBe(0);
    expect(SLIDER_CONTRACT.core.max?.default).toBe(100);
    expect(SLIDER_CONTRACT.core.step?.default).toBe(1);
    expect(SLIDER_CONTRACT.core.orientation?.default).toBe('horizontal');
    expect(SLIDER_CONTRACT.core.valueDisplay?.default).toBe('tooltip');
    expect(SLIDER_CONTRACT.typeOverrides).toEqual([
      'value',
      'onChange',
      'onChangeEnd',
    ]);
    expect(SLIDER_CONTRACT.core.minStepsBetweenThumbs?.default).toBe(0);
    expect(SLIDER_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['formatValue']),
    );
  });

  it("valueText (library addition): the caller's words are read and shown in place of the number (QA-9)", () => {
    const {control, tree} = renderSlider({
      value: 21000,
      min: 0,
      max: 225000,
      step: 1000,
      valueText: '0:21 of 3:45',
      valueDisplay: 'text',
    });
    expect(control().props.accessibilityValue).toEqual({
      min: 0,
      max: 225000,
      now: 21000,
      text: '0:21 of 3:45',
    });
    expect(
      tree.root.findAll(node => node.props.children === '0:21 of 3:45').length,
    ).toBeGreaterThan(0);
    const plain = renderSlider({value: 40});
    expect(plain.control().props.accessibilityValue.text).toBe('40');
  });

  it('value math: snaps to the step grid from min, clamps, keeps precision', () => {
    const range = {min: 0, max: 1, step: 0.1};
    expect(snap(0.34, range)).toBe(0.3);
    expect(snap(2, range)).toBe(1);
    expect(valueAt(0.55, {min: 10, max: 20, step: 5})).toBe(15);
    expect(fractionOf(25, {min: 0, max: 100, step: 1})).toBe(0.25);
  });

  it('the thumb and fill sit at the value; the touch area meets the floor', () => {
    const {control, thumbOf, a} = renderSlider({value: 25});
    const m = sliderMetrics(a);
    expect(flattenedStyle(thumbOf()).start).toBe(0.25 * LENGTH - m.thumb / 2);
    expect(flattenedStyle(control()).minHeight).toBe(MIN_TOUCH_TARGET);
  });

  it('a drag that starts on the thumb follows the finger past the slop; onChangeEnd on release', () => {
    const onChange = jest.fn();
    const onChangeEnd = jest.fn();
    const markInteracted = jest.fn();
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <FormInteractionContext.Provider value={{markInteracted}}>
        <Slider
          id="s"
          label="Volume"
          value={50}
          onChange={onChange}
          onChangeEnd={onChangeEnd}
        />
        <Probe onValue={value => (a = value)} />
      </FormInteractionContext.Provider>,
    );
    const control = findByTestID(tree.root, 's');
    act(() =>
      control
        .find(
          node =>
            typeof node.type === 'string' &&
            typeof node.props.onLayout === 'function',
        )
        .props.onLayout({nativeEvent: {layout: {width: LENGTH, height: 4}}}),
    );
    const m = sliderMetrics(a!);
    const touch = (page: number) => ({
      nativeEvent: {
        locationX: m.thumb / 2 + 0.5 * LENGTH,
        locationY: 0,
        pageX: page,
        pageY: 0,
      },
    });
    act(() => findByTestID(tree.root, 's').props.onResponderGrant(touch(100)));
    act(() => findByTestID(tree.root, 's').props.onResponderMove(touch(105)));
    expect(onChange).not.toHaveBeenCalled();
    act(() => findByTestID(tree.root, 's').props.onResponderMove(touch(150)));
    expect(onChange).toHaveBeenLastCalledWith(75);
    expect(
      findByTestID(tree.root, 's').props.onResponderTerminationRequest(),
    ).toBe(false);
    act(() =>
      findByTestID(tree.root, 's').props.onResponderRelease(touch(150)),
    );
    // This owner keeps 50, so the end reports 50.
    expect(onChangeEnd.mock.calls).toEqual([[50]]);
    expect(markInteracted).toHaveBeenCalled();
  });

  it('a tap on the track sets the value on release; a swipe from the track changes nothing and yields to a scroller', () => {
    const onChange = jest.fn();
    const onChangeEnd = jest.fn();
    const {touch, at, control} = renderSlider({
      value: 10,
      onChange,
      onChangeEnd,
    });
    touch('onResponderGrant', at(0.8));
    expect(onChange).not.toHaveBeenCalled();
    touch('onResponderRelease', at(0.8));
    expect(onChange).toHaveBeenCalledWith(80);
    expect(onChangeEnd.mock.calls).toEqual([[10]]);
    onChange.mockClear();
    touch('onResponderGrant', at(0.8));
    expect(control().props.onResponderTerminationRequest()).toBe(true);
    touch('onResponderMove', at(0.8, 0.8 * LENGTH + 40));
    touch('onResponderRelease', at(0.8, 0.8 * LENGTH + 40));
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each([
    ['accepts', (next: number) => next, 75],
    ['clamps', (next: number) => Math.min(next, 60), 60],
    ['rejects', (_next: number, kept: number) => kept, 50],
  ])(
    'onChangeEnd reports once, after onChange, the value the owner renders: an owner that %s it',
    (_name, answer, kept) => {
      const calls: string[] = [];
      const tree = renderWithTheme(
        <Owned
          start={50}
          answer={answer}
          step={5}
          accessibilityStep={25}
          onChange={next => calls.push(`change ${next}`)}
          onChangeEnd={next => calls.push(`end ${next}`)}
        />,
      );
      const at = layOut(tree.root);
      const send = (name: string, event?: unknown) =>
        act(() => findByTestID(tree.root, 's').props[name](event));
      // A drag from the thumb.
      send('onResponderGrant', at(0.5));
      send('onResponderMove', at(0.5, 0.75 * LENGTH));
      expect(calls).toEqual(['change 75']);
      send('onResponderRelease', at(0.5, 0.75 * LENGTH));
      expect(calls).toEqual(['change 75', `end ${kept}`]);
      // Later renders report nothing more.
      send('onResponderGrant', at(0.5));
      send('onResponderTerminate');
      expect(calls).toHaveLength(2);
    },
  );

  it.each(['a tap on the track', 'a screen-reader step'])(
    'onChangeEnd reports the clamped value after %s',
    kind => {
      const onChangeEnd = jest.fn();
      const tree = renderWithTheme(
        <Owned
          start={50}
          answer={next => Math.min(next, 60)}
          accessibilityStep={25}
          onChangeEnd={onChangeEnd}
        />,
      );
      const at = layOut(tree.root);
      const control = () => findByTestID(tree.root, 's').props;
      if (kind === 'a tap on the track') {
        act(() => control().onResponderGrant(at(0.9)));
        act(() => control().onResponderRelease(at(0.9)));
      } else {
        act(() =>
          control().onAccessibilityAction({
            nativeEvent: {actionName: 'increment'},
          }),
        );
      }
      expect(onChangeEnd.mock.calls).toEqual([[60]]);
    },
  );

  it.each(LATER)(
    'onChangeEnd reports the value a screen-reader step sent when the owner updates it %s; a drag and a tap report the value shown',
    async (_name, apply) => {
      const onChangeEnd = jest.fn();
      const tree = renderWithTheme(
        <Owned
          start={50}
          apply={apply}
          accessibilityStep={25}
          onChangeEnd={onChangeEnd}
        />,
      );
      const at = layOut(tree.root);
      const control = () => findByTestID(tree.root, 's').props;
      const settle = () => act(async () => {});
      act(() =>
        control().onAccessibilityAction({
          nativeEvent: {actionName: 'increment'},
        }),
      );
      await settle();
      expect(control().accessibilityValue.now).toBe(75);
      expect(onChangeEnd.mock.calls).toEqual([[75]]);
      onChangeEnd.mockClear();
      act(() => control().onResponderGrant(at(0.2)));
      act(() => control().onResponderRelease(at(0.2)));
      await settle();
      expect(control().accessibilityValue.now).toBe(20);
      expect(onChangeEnd.mock.calls).toEqual([[75]]);
      onChangeEnd.mockClear();
      act(() => control().onResponderGrant(at(0.2)));
      act(() => {
        control().onResponderMove(at(0.2, 0.4 * LENGTH));
        control().onResponderRelease(at(0.2, 0.4 * LENGTH));
      });
      await settle();
      expect(control().accessibilityValue.now).toBe(40);
      expect(onChangeEnd.mock.calls).toEqual([[20]]);
    },
  );

  it('onChangeEnd reports the value a screen-reader step sent when the owner rejects it', () => {
    const onChangeEnd = jest.fn();
    const tree = renderWithTheme(
      <Owned
        start={50}
        answer={(_next, kept) => kept}
        onChangeEnd={onChangeEnd}
      />,
    );
    const control = () => findByTestID(tree.root, 's').props;
    act(() =>
      control().onAccessibilityAction({nativeEvent: {actionName: 'decrement'}}),
    );
    expect(control().accessibilityValue.now).toBe(50);
    expect(onChangeEnd.mock.calls).toEqual([[49]]);
  });

  it('a tap anywhere on the thumb changes nothing; one past it sets the value', () => {
    const onChange = jest.fn();
    const onChangeEnd = jest.fn();
    const {touch, at} = renderSlider({value: 50, onChange, onChangeEnd});
    for (const off of [-0.04, 0.04]) {
      touch('onResponderGrant', at(0.5 + off));
      touch('onResponderRelease', at(0.5 + off));
    }
    expect(onChange).not.toHaveBeenCalled();
    expect(onChangeEnd).not.toHaveBeenCalled();
    const past = (MIN_TOUCH_TARGET / 2 + 2) / LENGTH;
    touch('onResponderGrant', at(0.5 + past));
    touch('onResponderRelease', at(0.5 + past));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('a tap at the value it already has reports nothing', () => {
    const onChange = jest.fn();
    const onChangeEnd = jest.fn();
    const {touch, at} = renderSlider({value: 50, onChange, onChangeEnd});
    touch('onResponderGrant', at(0.5));
    touch('onResponderRelease', at(0.5));
    expect(onChange).not.toHaveBeenCalled();
    expect(onChangeEnd).not.toHaveBeenCalled();
  });

  it('accessibility: one adjustable element with min/max/now; increment/decrement step and commit', () => {
    const onChange = jest.fn();
    const onChangeEnd = jest.fn();
    const {control, tree} = renderSlider({
      value: 40,
      min: 0,
      max: 50,
      step: 10,
      onChange,
      onChangeEnd,
      isRequired: true,
      description: 'Media only',
    });
    expectAccessible(control(), {
      role: 'adjustable',
      label: 'Volume, required',
      hint: 'Media only',
      value: {min: 0, max: 50, now: 40, text: '40'},
      accessible: true,
    });
    act(() =>
      control().props.onAccessibilityAction({
        nativeEvent: {actionName: 'increment'},
      }),
    );
    expect(onChange).toHaveBeenLastCalledWith(50);
    expect(onChangeEnd).toHaveBeenLastCalledWith(50);
    act(() =>
      control().props.onAccessibilityAction({
        nativeEvent: {actionName: 'decrement'},
      }),
    );
    expect(onChange).toHaveBeenLastCalledWith(30);
    expect(
      findByText(tree.root, 'Volume').props.accessibilityElementsHidden,
    ).toBe(true);
    expectSingleFocusable(tree.root);
  });

  it('accessibilityStep (library addition): a screen-reader adjustment moves by it, snapped to step and clamped', () => {
    const onChange = jest.fn();
    const onChangeEnd = jest.fn();
    const {control} = renderSlider({
      value: 61,
      min: 0,
      max: 125,
      step: 1,
      accessibilityStep: 15,
      onChange,
      onChangeEnd,
    });
    act(() =>
      control().props.onAccessibilityAction({
        nativeEvent: {actionName: 'increment'},
      }),
    );
    expect(onChange).toHaveBeenLastCalledWith(76);
    expect(onChangeEnd).toHaveBeenLastCalledWith(76);
    act(() =>
      control().props.onAccessibilityAction({
        nativeEvent: {actionName: 'decrement'},
      }),
    );
    expect(onChange).toHaveBeenLastCalledWith(46);
    const near = renderSlider({
      value: 118,
      min: 0,
      max: 125,
      step: 1,
      accessibilityStep: 15,
      onChange,
    });
    act(() =>
      near
        .control()
        .props.onAccessibilityAction({nativeEvent: {actionName: 'increment'}}),
    );
    expect(onChange).toHaveBeenLastCalledWith(125);
    expect(SLIDER_CONTRACT.divergesFromUpstream).toEqual([
      'accessibilityStep',
      'valueText',
      'backGesture',
    ]);
  });

  it('isDisabled: no changes, no actions, muted colours (never opacity); the reason is the hint and opens on a long press', () => {
    const onChange = jest.fn();
    const {control, touch, at, a, thumbOf} = renderSlider({
      value: 40,
      onChange,
      isDisabled: true,
      disabledMessage: 'Muted',
    });
    expect(control().props.accessibilityActions).toEqual([]);
    expectAccessible(control(), {state: {disabled: true}, hint: 'Muted'});
    touch('onResponderGrant', at(0.9));
    act(() => jest.advanceTimersByTime(600));
    touch('onResponderRelease', at(0.9));
    act(() =>
      control().props.onAccessibilityAction({
        nativeEvent: {actionName: 'increment'},
      }),
    );
    expect(onChange).not.toHaveBeenCalled();
    expect(flattenedStyle(thumbOf()).backgroundColor).toBe(
      a.tokens.color.backgroundMuted,
    );
    expect(flattenedStyle(thumbOf()).opacity).toBeUndefined();
  });

  it('valueDisplay: text shows the value beside the label; tooltip shows a bubble while dragging; none shows neither', () => {
    expect(
      findByText(
        renderSlider({value: 30, valueDisplay: 'text'}).tree.root,
        '30',
      ),
    ).toBeTruthy();
    const none = renderSlider({value: 30, valueDisplay: 'none'});
    expect(() => findByText(none.tree.root, '30')).toThrow();
    const tooltip = renderSlider({value: 50, onChange: () => undefined});
    expect(() => findByText(tooltip.tree.root, '50')).toThrow();
    const thumbAt = tooltip.at(0.5);
    tooltip.touch('onResponderGrant', thumbAt);
    tooltip.touch('onResponderMove', tooltip.at(0.5, 0.5 * LENGTH + 20));
    expect(findByText(tooltip.tree.root, '50')).toBeTruthy();
  });

  it('the value bubble keeps a 2- or 3-digit value on one line: it sits in a lane wider than the thumb, not bounded by it', () => {
    const tooltip = renderSlider({value: 100, onChange: () => undefined});
    tooltip.touch('onResponderGrant', tooltip.at(1));
    tooltip.touch('onResponderMove', tooltip.at(1, LENGTH + 20));
    const words = findByText(tooltip.tree.root, '100');
    expect(words.props.numberOfLines).toBe(1);
    expect(flattenedStyle(words).fontVariant).toEqual(['tabular-nums']);
    const bubble = findByTestID(tooltip.tree.root, 's-bubble');
    let lane = bubble.parent!;
    while (typeof lane.type !== 'string') {
      lane = lane.parent!;
    }
    const thumbSize = sliderMetrics(tooltip.a).thumb;
    expect(flattenedStyle(lane).position).toBe('absolute');
    expect(flattenedStyle(lane).width).toBeGreaterThan(thumbSize * 4);
    // Centred on the thumb.
    expect(flattenedStyle(lane).left).toBe(
      (thumbSize - (flattenedStyle(lane).width as number)) / 2,
    );
    expect(flattenedStyle(lane).alignItems).toBe('center');
    // The bubble itself is not stretched or given a width: it sizes to its words.
    expect(flattenedStyle(bubble).width).toBeUndefined();
    expect(flattenedStyle(bubble).position).toBeUndefined();
  });

  it('marks: filled marks take the fill colour; labels are drawn below', () => {
    const {tree, a, control} = renderSlider({
      value: 50,
      marks: [
        {value: 0, label: 'Low'},
        {value: 100, label: 'High'},
      ],
    });
    // Core's tick: 2 px along the track, 8 px across it.
    const marks = control().findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).width === SLIDER_MARK_DP.along &&
        flattenedStyle(node).position === 'absolute',
    );
    expect(marks.map(mark => flattenedStyle(mark).backgroundColor)).toEqual([
      a.tokens.color.accent,
      a.tokens.color.track,
    ]);
    expect(marks.map(mark => flattenedStyle(mark).height)).toEqual([8, 8]);
    expect(findByText(tree.root, 'Low')).toBeTruthy();
    expect(findByText(tree.root, 'High')).toBeTruthy();
  });

  it('core tokens: an accent 20 dp thumb with no border or shadow; the text value in the label type and primary ink', () => {
    const {thumbOf, a} = renderSlider({value: 50});
    const style = flattenedStyle(thumbOf());
    expect(style).toMatchObject({
      width: SLIDER_THUMB_DP,
      height: 20,
      backgroundColor: a.tokens.color.accent,
      borderRadius: a.tokens.radius.full,
    });
    expect(style.borderWidth).toBeUndefined();
    expect(style.boxShadow).toBeUndefined();
    const text = renderSlider({value: 40, valueDisplay: 'text'});
    expect(flattenedStyle(findByText(text.tree.root, '40'))).toMatchObject({
      fontSize: text.a.tokens.font.label.size,
      color: text.a.tokens.color.textPrimary,
    });
  });

  it('vertical: the value runs bottom to top', () => {
    const {thumbOf, a} = renderSlider({value: 75, orientation: 'vertical'});
    expect(flattenedStyle(thumbOf()).bottom).toBe(
      0.75 * LENGTH - sliderMetrics(a).thumb / 2,
    );
  });

  it('base props: id → testID + nativeID on the control; isHidden hides it and the field', () => {
    expect(renderSlider({value: 1}).control().props.nativeID).toBe('s');
    const hidden = renderSlider({value: 1, isHidden: true}).control();
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces a status once when it appears', () => {
    const tree = renderWithTheme(
      <Slider label="x" value={1} onChange={() => undefined} />,
    );
    act(() =>
      tree.update(
        themedElement(
          <Slider
            label="x"
            value={1}
            onChange={() => undefined}
            status={{type: 'warning', message: 'Loud'}}
          />,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual(['Loud']);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    // The thumb's box and offsets are core's px literals (SLIDER_THUMB_DP, SLIDER_TRACK_DP), the same in every theme.
    expectTwoThemes(
      <Slider id="s" label="x" value={50} onChange={() => undefined} />,
      root => [thumb(findByTestID(root, 's'))],
      {allowEqual: ['width', 'height', 'top', 'start']},
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <Slider id="s" label="x" value={1} onChange={() => undefined} />,
      );
    });
    expect(queryByTestID(tree!.root, 's')).toBeTruthy();
  });
});

/** An owner of a range; `answer` clamps or rejects, `apply` says when. */
function OwnedRange({
  start,
  answer = next => next,
  apply = update => update(),
  onChange,
  ...props
}: Omit<SliderRangeProps, 'value' | 'label'> & {
  start: [number, number];
  answer?: (next: [number, number], kept: [number, number]) => [number, number];
  apply?: Apply;
}) {
  const [value, setValue] = React.useState(start);
  return (
    <Slider
      id="s"
      label="Price"
      {...props}
      value={value}
      onChange={next => {
        onChange?.(next);
        apply(() => setValue(kept => answer(next, kept)));
      }}
    />
  );
}

function renderRange(props: React.ComponentProps<typeof OwnedRange>) {
  const onChange = jest.fn();
  const onChangeEnd = jest.fn();
  const tree = renderWithTheme(
    <OwnedRange {...props} onChange={onChange} onChangeEnd={onChangeEnd} />,
  );
  const at = layOut(tree.root);
  const send = (name: string, event?: unknown) =>
    act(() => findByTestID(tree.root, 's').props[name](event));
  const thumbOf = (which: 'minimum' | 'maximum') =>
    findByTestID(tree.root, `s-${which}`);
  const values = () =>
    (['minimum', 'maximum'] as const).map(
      which => thumbOf(which).props.accessibilityValue.now,
    );
  /** A press at `from`, then the finger through each of `to` (fractions). */
  const press = (from: number, ...to: number[]) => {
    send('onResponderGrant', at(from));
    to.forEach(each => send('onResponderMove', at(from, each * LENGTH)));
  };
  const lift = () => send('onResponderRelease');
  const step = (which: 'minimum' | 'maximum', actionName: string) =>
    act(() =>
      thumbOf(which).props.onAccessibilityAction({nativeEvent: {actionName}}),
    );
  return {
    tree,
    at,
    send,
    thumbOf,
    values,
    press,
    lift,
    step,
    onChange,
    onChangeEnd,
  };
}

describe('Slider range', () => {
  it('draws two thumbs with the fill between them', () => {
    const {tree} = renderRange({start: [25, 75]});
    const boxes = findByTestID(tree.root, 's').findAll(
      node => typeof node.type === 'string',
    );
    expect(
      boxes
        .map(flattenedStyle)
        .filter(
          style =>
            style.width === SLIDER_THUMB_DP && style.height === SLIDER_THUMB_DP,
        )
        .map(style => style.start),
    ).toEqual([
      0.25 * LENGTH - SLIDER_THUMB_DP / 2,
      0.75 * LENGTH - SLIDER_THUMB_DP / 2,
    ]);
    expect(
      boxes
        .map(flattenedStyle)
        .some(
          style =>
            style.start === 0.25 * LENGTH && style.width === 0.5 * LENGTH,
        ),
    ).toBe(true);
  });

  it('a drag moves the thumb it starts on and reports both values; the end reports what the owner renders', () => {
    const accepted = renderRange({start: [20, 80]});
    accepted.press(0.8, 0.6);
    expect(accepted.onChange).toHaveBeenLastCalledWith([20, 60]);
    accepted.lift();
    expect(accepted.onChangeEnd.mock.calls).toEqual([[[20, 60]]]);
    const clamped = renderRange({
      start: [20, 80],
      answer: ([low, high]) => [Math.max(low, 10), high],
    });
    clamped.press(0.2, 0);
    clamped.lift();
    expect(clamped.onChange).toHaveBeenLastCalledWith([0, 80]);
    expect(clamped.onChangeEnd.mock.calls).toEqual([[[10, 80]]]);
  });

  it('a thumb stops against the other, minStepsBetweenThumbs steps away', () => {
    const touching = renderRange({start: [20, 60]});
    touching.press(0.2, 0.9);
    expect(touching.values()).toEqual([60, 60]);
    const apart = renderRange({
      start: [20, 60],
      step: 5,
      minStepsBetweenThumbs: 2,
    });
    apart.press(0.2, 0.9);
    expect(apart.values()).toEqual([50, 60]);
    apart.lift();
    apart.press(0.6, 0.1);
    expect(apart.values()).toEqual([50, 60]);
    // Fractional steps carry no floating-point error.
    const fine = renderRange({
      start: [0.1, 0.8],
      max: 1,
      step: 0.1,
      minStepsBetweenThumbs: 1,
    });
    fine.press(0.1, 0.95);
    expect(fine.values()).toEqual([0.7, 0.8]);
  });

  it('a tap on the track moves the nearest thumb; a tap on a thumb moves nothing', () => {
    const {press, lift, values, onChange} = renderRange({start: [20, 80]});
    press(0.35);
    lift();
    expect(values()).toEqual([35, 80]);
    press(0.6);
    lift();
    expect(values()).toEqual([35, 60]);
    onChange.mockClear();
    press(0.62);
    lift();
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each([
    [0.95, [80, 95]],
    [0.5, [50, 80]],
  ])(
    'thumbs on one value: a press moves neither, and the first movement, to %s, picks the thumb',
    (to, expected) => {
      const {press, lift, values, onChange} = renderRange({start: [80, 80]});
      press(0.8);
      lift();
      expect(onChange).not.toHaveBeenCalled();
      press(0.8, to);
      expect(values()).toEqual(expected);
    },
  );

  it('a drag from thumbs on one value that comes back past it moves the other thumb', () => {
    const {press, lift, values, onChangeEnd} = renderRange({start: [80, 80]});
    press(0.8, 0.95, 0.5);
    expect(values()).toEqual([50, 80]);
    lift();
    expect(onChangeEnd.mock.calls).toEqual([[[50, 80]]]);
  });

  it.each([
    ['left to right', {}, false],
    ['right to left', {}, true],
    ['vertically', {orientation: 'vertical'}, false],
  ] as const)(
    'a touch on a thumb drags it by its travel, and one past it sets the value: %s',
    (_name, props, isRTL) => {
      const direction = jest.replaceProperty(I18nManager, 'isRTL', isRTL);
      const {send, lift, values, onChange} = renderRange({
        start: [20, 60],
        ...props,
      });
      /** A touch where the track draws `fraction`, in the coordinates of the view that takes it. */
      const touch = (fraction: number) => {
        const isReversed = isRTL || 'orientation' in props;
        const along =
          SLIDER_THUMB_DP / 2 + (isReversed ? 1 - fraction : fraction) * LENGTH;
        const nativeEvent =
          'orientation' in props
            ? {locationX: 0, locationY: along, pageX: 0, pageY: along}
            : {locationX: along, locationY: 0, pageX: along, pageY: 0};
        return {nativeEvent};
      };
      for (const off of [-0.09, 0, 0.09]) {
        send('onResponderGrant', touch(0.6 + off));
        lift();
      }
      expect(onChange).not.toHaveBeenCalled();
      send('onResponderGrant', touch(0.55));
      send('onResponderMove', touch(0.75));
      lift();
      expect(values()).toEqual([20, 80]);
      send('onResponderGrant', touch(0.25));
      send('onResponderMove', touch(0.35));
      lift();
      expect(values()).toEqual([30, 80]);
      send('onResponderGrant', touch(0.95));
      lift();
      expect(values()).toEqual([30, 95]);
      send('onResponderGrant', touch(0.1));
      lift();
      expect(values()).toEqual([10, 95]);
      direction.restore();
    },
  );

  it.each(LATER)(
    'onChangeEnd reports both values a screen-reader step sent when the owner updates them %s',
    async (_name, apply) => {
      const {step, values, onChangeEnd} = renderRange({
        start: [20, 80],
        apply,
      });
      step('minimum', 'increment');
      await act(async () => {});
      expect(values()).toEqual([21, 80]);
      expect(onChangeEnd.mock.calls).toEqual([[[21, 80]]]);
      step('maximum', 'decrement');
      await act(async () => {});
      expect(values()).toEqual([21, 79]);
      expect(onChangeEnd.mock.calls).toEqual([[[21, 80]], [[21, 79]]]);
    },
  );

  it('onChangeEnd after a screen-reader step reports the clamped values, or the values sent when the owner rejects them', () => {
    const clamped = renderRange({
      start: [20, 80],
      accessibilityStep: 10,
      answer: ([low, high]) => [Math.min(low, 25), high],
    });
    clamped.step('minimum', 'increment');
    expect(clamped.onChange.mock.calls).toEqual([[[30, 80]]]);
    expect(clamped.onChangeEnd.mock.calls).toEqual([[[25, 80]]]);
    const rejected = renderRange({
      start: [20, 80],
      answer: (_next, kept) => kept,
    });
    rejected.step('maximum', 'increment');
    expect(rejected.values()).toEqual([20, 80]);
    expect(rejected.onChangeEnd.mock.calls).toEqual([[[20, 81]]]);
  });

  it('accessibility: two adjustable elements, each named, with the other thumb as its limit', () => {
    const {tree, thumbOf, step, values, onChangeEnd} = renderRange({
      start: [20, 60],
      step: 10,
      minStepsBetweenThumbs: 1,
      accessibilityStep: 50,
      isRequired: true,
      description: 'Per night',
      valueText: ['$20', '$60'],
    });
    expect(findByTestID(tree.root, 's').props.accessible).not.toBe(true);
    expectAccessible(thumbOf('minimum'), {
      role: 'adjustable',
      label: 'Price, Minimum value, required',
      hint: 'Per night',
      value: {min: 0, max: 50, now: 20, text: '$20'},
      accessible: true,
    });
    expectAccessible(thumbOf('maximum'), {
      role: 'adjustable',
      label: 'Price, Maximum value, required',
      value: {min: 30, max: 100, now: 60, text: '$60'},
      accessible: true,
    });
    step('minimum', 'increment');
    expect(values()).toEqual([50, 60]);
    expect(onChangeEnd.mock.calls).toEqual([[[50, 60]]]);
    step('minimum', 'increment');
    expect(onChangeEnd).toHaveBeenCalledTimes(1);
    step('maximum', 'increment');
    expect(values()).toEqual([50, 100]);
  });

  it('thumb targets meet the floor and give way where the thumbs are close', () => {
    const width = (start: [number, number]) =>
      flattenedStyle(renderRange({start}).thumbOf('minimum')).width;
    expect(width([20, 80])).toBe(MIN_TOUCH_TARGET);
    expect(width([50, 65])).toBeCloseTo(0.15 * LENGTH);
    expect(width([50, 50])).toBe(SLIDER_THUMB_DP);
  });

  it('isDisabled: no actions and no changes', () => {
    const {press, lift, thumbOf, onChange} = renderRange({
      start: [20, 60],
      isDisabled: true,
    });
    press(0.9);
    lift();
    expect(onChange).not.toHaveBeenCalled();
    expectAccessible(thumbOf('minimum'), {state: {disabled: true}});
    expect(thumbOf('minimum').props.accessibilityActions).toEqual([]);
  });

  it('shows both values as text, and the dragged value in the bubble', () => {
    const text = renderRange({start: [20, 60], valueDisplay: 'text'});
    expect(findByText(text.tree.root, '20 – 60')).toBeTruthy();
    const bubble = renderRange({start: [20, 60]});
    bubble.press(0.6, 0.7);
    expect(findByText(bubble.tree.root, '70')).toBeTruthy();
    expect(() => findByText(bubble.tree.root, '20')).toThrow();
  });
});
