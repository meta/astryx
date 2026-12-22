// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BottomSheet snap points (internal/detents and the panel's responder). The drags go through a model of React Native's
 * responder negotiation (test/responder.ts); the sheet reads page coordinates and recent velocity from the events. These tests check what the
 * views claim and set (the responder, the panel's offset, scroll enabling, the adjustable control, the keyboard lift),
 * not what VoiceOver or TalkBack do, how the drag feels, or what a device draws.
 */
import React from 'react';
import {
  Animated,
  Dimensions,
  Keyboard,
  LayoutAnimation,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type {KeyboardEvent} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {finger} from '../../test/responder';
import {nativeScrollView} from '../../test/scrollModel';
import {findByTestID, findByText, queryByTestID} from '../../test/tree';
import {GestureOwnerProvider} from '../platform/gestureOwner';
import {Slider} from '../Slider/Slider';
import {BottomSheet, type BottomSheetProps} from './BottomSheet';
import {
  SHEET_DETENTS,
  SHEET_HEIGHT_FRACTION,
  SHEET_SWIPE,
} from './BottomSheet.styles';
import {
  detentOffsets,
  dismissOffset,
  peekOffset,
  rubberBand,
  scrimInterpolation,
  sheetRelease,
} from './internal/detents';

// The test renderer has no native animation driver: a natively driven value never re-renders the view it moves.
jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const H = Dimensions.get('window').height;
const TALL = H * SHEET_HEIGHT_FRACTION.tall;
/** A tall sheet with a half-window stop rests fully open (0) or TALL − H/2 below it. */
const HALF = TALL - H / 2;

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.restoreAllMocks();
});
function mount(props: Partial<BottomSheetProps> = {}) {
  const onOpenChange = jest.fn();
  const tree = renderWithTheme(
    <BottomSheet
      id="s"
      label="Route"
      isOpen
      onOpenChange={onOpenChange}
      height="tall"
      snapPoints={[0.5]}
      detentIndex={0}
      {...props}>
      {props.children ?? <Text>Body</Text>}
    </BottomSheet>,
  );
  mounted.push(tree);
  act(() => jest.runAllTimers()); // the entrance
  return {tree, onOpenChange};
}
const offsetOf = (tree: ReactTestRenderer) =>
  (
    flattenedStyle(findByTestID(tree.root, 's')).transform as Array<{
      translateY: number;
    }>
  )[0]!.translateY;
const scroller = (tree: ReactTestRenderer) =>
  tree.root.findAll(
    node =>
      typeof node.props.scrollEnabled === 'boolean' &&
      typeof node.props.onScroll === 'function',
  )[0]!;
const settle = () => act(() => jest.runAllTimers());
/**
 * The content scrolls to [y] and settles there: the scroll events keep the offset for the drag, and the content-at-top
 * flag the scroll view's `scrollEnabled` follows is set when the scroll ends (the end of the drag, or of its momentum).
 */
const scrollSettles = (
  tree: ReactTestRenderer,
  y: number,
  end: 'onScrollEndDrag' | 'onMomentumScrollEnd' = 'onScrollEndDrag',
) => {
  const event = {nativeEvent: {contentOffset: {x: 0, y}}};
  act(() => scroller(tree).props.onScroll(event));
  act(() => scroller(tree).props[end](event));
};
const handle = (tree: ReactTestRenderer) => findByTestID(tree.root, 's-handle');
const body = (tree: ReactTestRenderer) => findByText(tree.root, 'Body');
/**
 * A body touch the sheet does not take: nobody holds it, or the panel holds it (it claims a touch nothing inside claimed
 * on start, before React Native's Modal host would) without having started a drag, so it still yields the touch.
 */
const notTaken = (touch: ReturnType<typeof finger>) => {
  const holder = touch.responder();
  return (
    holder === null ||
    (holder.props.testID === 's' &&
      holder.props.onResponderTerminationRequest?.() === true)
  );
};

describe('BottomSheet detents (core snapOffsets numbers)', () => {
  it('resolves fractions to stops below fully open; ignores values outside (0, 1]; merges stops closer than 48 dp', () => {
    expect(detentOffsets(800, [0.5], 1000)).toEqual([0, 300]);
    expect(detentOffsets(800, [0.5, 0.2, 2, -1, 0, Number.NaN], 1000)).toEqual([
      0, 300, 600,
    ]);
    expect(detentOffsets(800, [0.9], 1000)).toEqual([0]); // as tall as the sheet: its own stop
    expect(detentOffsets(800, [0.5, 0.47], 1000)).toEqual([0, 300]); // 30 dp apart: one stop
    expect(detentOffsets(800, undefined, 1000)).toEqual([0]);
  });

  it('a stop showing a quarter of the sheet or less is a peek; the scrim thins onto it, else toward the dismiss line', () => {
    expect(peekOffset([0, 600], 800)).toBe(600);
    expect(peekOffset([0, 300], 800)).toBeNull();
    expect(dismissOffset([0, 300], 800)).toBe(
      300 + 500 * SHEET_DETENTS.dismissOvershoot,
    );
    expect(scrimInterpolation([0, 300, 600], 800)).toEqual({
      inputRange: [300, 600],
      outputRange: [1, SHEET_DETENTS.peekScrim],
    });
    expect(scrimInterpolation([0, 300], 800)).toEqual({
      inputRange: [300, 500],
      outputRange: [1, 0],
    });
  });

  it('releases: a slow drag settles at the nearest stop ahead; a fling moves one stop; a throw dismisses only from the lowest stop', () => {
    const stops = [0, 300, 600];
    const release = (
      offset: number,
      velocity: number,
      travel: number,
      base: number,
      canDismiss = true,
    ) =>
      sheetRelease({
        offset,
        velocity,
        travel,
        base,
        offsets: stops,
        sheetHeight: 800,
        canDismiss,
      });
    expect(release(320, 0, 320, 0)).toEqual({kind: 'settle', offset: 300});
    expect(release(140, 0, 140, 0)).toEqual({kind: 'settle', offset: 0}); // nearer the start
    expect(release(60, 2, 60, 0)).toEqual({kind: 'settle', offset: 300}); // one stop only (iOS judges 238: UIKit's sheet coast)
    expect(release(40, 1, 40, 0)).toEqual({kind: 'settle', offset: 0}); // under 48 dp of travel nothing is projected (iOS: 119)
    expect(release(100, 3, 100, 0)).toEqual({kind: 'settle', offset: 300}); // a throw from the top steps down one stop
    expect(release(660, 3, 60, 600)).toEqual({kind: 'dismiss'});
    expect(release(660, 3, 60, 600, false)).toEqual({
      kind: 'settle',
      offset: 600,
    });
    expect(release(540, -2, -60, 600)).toEqual({kind: 'settle', offset: 300}); // a fling up: one stop
    expect(release(760, 0, 160, 600)).toEqual({kind: 'dismiss'}); // past the dismiss line (680) slowly
    expect(release(670, 0, 70, 600)).toEqual({kind: 'settle', offset: 600});
  });
});

describe('BottomSheet snap points', () => {
  it('without detentIndex it opens at its first snap point (as the native sheet does); full height without snap points (M2)', () => {
    const first = mount({detentIndex: Number.NaN});
    expect(offsetOf(first.tree)).toBeCloseTo(HALF);
    const none = mount({snapPoints: [], detentIndex: Number.NaN});
    expect(offsetOf(none.tree)).toBe(0);
  });

  it('opens fully; a drag on the handle moves the sheet and a slow release settles at the half stop, where the body stops scrolling', () => {
    const {tree, onOpenChange} = mount();
    expect(offsetOf(tree)).toBe(0);
    // Fully open with the content at its top, the sheet owns body drags (G2): the content's own scroll view is off.
    expect(scroller(tree).props.scrollEnabled).toBe(false);
    scrollSettles(tree, 40);
    expect(scroller(tree).props.scrollEnabled).toBe(true); // scrolled content scrolls natively
    scrollSettles(tree, 0);
    const drag = finger(handle(tree), 200, 100);
    expect(drag.responder()?.props.testID).toBe('s-handle'); // the handle takes the touch at its start
    drag.move(200, 110);
    drag.drag(200, 100 + HALF - 20, 1200);
    expect(offsetOf(tree)).toBeCloseTo(HALF - 20);
    expect(scroller(tree).props.scrollEnabled).toBe(false); // never while the sheet is dragged
    drag.release();
    settle();
    expect(offsetOf(tree)).toBeCloseTo(HALF);
    expect(scroller(tree).props.scrollEnabled).toBe(false); // content scrolls only at the top stop
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('below the top stop a drag on the body moves the sheet; at the top stop the body scrolls, and pulling down hands over only at its top', () => {
    const {tree} = mount();
    // At the top with the content at its top the sheet owns body drags (G2): an upward one scrolls the content through
    // the sheet (here the content does not overflow, so nothing moves). A downward one is the content's while it is
    // scrolled.
    expect(
      finger(body(tree), 200, 400).drag(200, 300).release()?.props.testID,
    ).toBe('s');
    settle();
    expect(offsetOf(tree)).toBe(0);
    act(() =>
      scroller(tree).props.onScroll({
        nativeEvent: {contentOffset: {x: 0, y: 40}},
      }),
    );
    expect(notTaken(finger(body(tree), 200, 300).drag(200, 400))).toBe(true);
    act(() =>
      scroller(tree).props.onScroll({
        nativeEvent: {contentOffset: {x: 0, y: 0}},
      }),
    );
    const pull = finger(body(tree), 200, 300).drag(200, 300 + HALF, 1200);
    expect(pull.responder()?.props.testID).toBe('s');
    pull.release();
    settle();
    expect(offsetOf(tree)).toBeCloseTo(HALF);
    // At the half stop an upward drag on the body raises the sheet.
    const raise = finger(body(tree), 200, 500).drag(200, 500 - HALF + 10, 1200);
    expect(raise.responder()?.props.testID).toBe('s');
    raise.release();
    settle();
    expect(offsetOf(tree)).toBe(0);
    expect(scroller(tree).props.scrollEnabled).toBe(false); // back at the top stop, content at its top: still the sheet's
  });

  it('a horizontal drag never moves the sheet, on the handle or the body', () => {
    const {tree} = mount();
    finger(handle(tree), 200, 100).drag(320, 110).release();
    settle();
    expect(offsetOf(tree)).toBe(0);
    expect(notTaken(finger(body(tree), 200, 300).drag(320, 310))).toBe(true);
    settle();
    expect(offsetOf(tree)).toBe(0);
  });

  it('G1: the handle takes the touch at its start — no move claim, no flag from a touch start, nothing deeper to win first', () => {
    const {tree} = mount();
    const touch = finger(handle(tree), 200, 100);
    expect(touch.responder()?.props.testID).toBe('s-handle');
    touch.drag(200, 100 + HALF + 10, 1200).release();
    settle();
    expect(offsetOf(tree)).toBeCloseTo(HALF);
  });

  it('G1: below the top stop the panel claims a vertical body drag in the capture phase, before a claimer in the content', () => {
    const {tree} = mount({
      children: (
        <View
          testID="content-pan"
          onMoveShouldSetResponder={(event: {nativeEvent: {pageY: number}}) =>
            Math.abs(event.nativeEvent.pageY - 500) > SHEET_SWIPE.claim
          }
          onResponderTerminationRequest={() => false}>
          <Text>Body</Text>
        </View>
      ),
    });
    act(() =>
      findByTestID(tree.root, 's-height').props.onAccessibilityAction({
        nativeEvent: {actionName: 'decrement'},
      }),
    );
    settle();
    // A pan in the content claims a vertical move past the same distance in the bubble phase, deeper than the panel,
    // and keeps it: it would win a bubble-phase race.
    const raise = finger(body(tree), 200, 500);
    raise.drag(200, 500 - HALF + 10, 1200);
    expect(raise.responder()?.props.testID).toBe('s');
    raise.release();
    settle();
    expect(offsetOf(tree)).toBe(0);
  });

  it('G1: a gesture owner in the content that takes the drag (a vertical Slider) keeps it at a lower stop', () => {
    // Under a registry (the app's LayerProvider provides one).
    const onOpenChange = jest.fn();
    const tree = renderWithTheme(
      <GestureOwnerProvider>
        <BottomSheet
          id="s"
          label="Route"
          isOpen
          onOpenChange={onOpenChange}
          height="tall"
          snapPoints={[0.5]}
          detentIndex={0}>
          <Slider
            label="Level"
            orientation="vertical"
            value={3}
            onChange={() => undefined}
            id="level"
          />
        </BottomSheet>
      </GestureOwnerProvider>,
    );
    mounted.push(tree);
    act(() => jest.runAllTimers());
    act(() =>
      findByTestID(tree.root, 's-height').props.onAccessibilityAction({
        nativeEvent: {actionName: 'decrement'},
      }),
    );
    settle();
    const area = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.accessibilityRole === 'adjustable' &&
        node.props.testID === 'level',
    )[0]!;
    const drag = finger(area, 200, 500).drag(200, 400, 400);
    expect(drag.responder()?.props.testID).toBe('level');
    drag.release();
    settle();
    expect(offsetOf(tree)).toBeCloseTo(HALF);
  });

  it('G1: a scroll event from the sheet’s content while pulling down at its top is the sheet’s; scrolled content keeps it', () => {
    const {tree} = mount();
    const panel = findByTestID(tree.root, 's');
    const pull = finger(body(tree), 200, 300).move(200, 303);
    expect(
      panel.props.onScrollShouldSetResponderCapture({
        nativeEvent: {contentOffset: {x: 0, y: 0}},
      }),
    ).toBe(false); // no axis yet
    pull.move(200, 312);
    expect(
      panel.props.onScrollShouldSetResponderCapture({
        nativeEvent: {contentOffset: {x: 0, y: 0}},
      }),
    ).toBe(true);
    expect(
      panel.props.onScrollShouldSetResponderCapture({
        nativeEvent: {contentOffset: {x: 0, y: 30}},
      }),
    ).toBe(false);
    pull.release();
  });

  it('a fling moves one stop; a throw from the lowest stop dismisses an info sheet', () => {
    const {tree, onOpenChange} = mount();
    // 80 dp in 30 ms (~2.7 dp/ms): a fling for UIKit's sheet too (on iOS the settle coasts 99 ms of velocity less a 20 dp
    // return margin, so an 80 dp drag at ~1.3 dp/ms would go back to the top stop, as UIKit's sheet does).
    finger(handle(tree), 200, 100).drag(200, 180, 30, 4).release();
    settle();
    expect(offsetOf(tree)).toBeCloseTo(HALF);
    expect(onOpenChange).not.toHaveBeenCalled();
    finger(handle(tree), 200, 100).drag(200, 180, 30, 4).release();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("a form sheet rubber-bands below its lowest stop (UIScrollView's curve) and settles there instead of dismissing", () => {
    const {tree, onOpenChange} = mount({purpose: 'form'});
    finger(handle(tree), 200, 100)
      .drag(200, 100 + HALF, 1200)
      .release();
    settle();
    const drag = finger(handle(tree), 200, 100).drag(200, 300, 1200);
    expect(offsetOf(tree)).toBeCloseTo(HALF + rubberBand(200, TALL));
    expect(offsetOf(tree) - HALF).toBeLessThan(200 * 0.55);
    drag.release();
    settle();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(offsetOf(tree)).toBeCloseTo(HALF);
  });

  it('accessibility: the grab bar is an adjustable “Sheet height” control; increment and decrement step between stops; Close and escape stay', () => {
    const {tree, onOpenChange} = mount();
    const control = () => findByTestID(tree.root, 's-height');
    expectAccessible(control(), {role: 'adjustable', label: 'Sheet height'});
    expect(control().props.accessibilityValue).toEqual({
      min: 1,
      max: 2,
      now: 2,
      text: '2 of 2',
    });
    expect(control().props.accessibilityActions).toEqual([
      {name: 'increment', label: 'Expand'},
      {name: 'decrement', label: 'Collapse'},
    ]);
    act(() =>
      control().props.onAccessibilityAction({
        nativeEvent: {actionName: 'decrement'},
      }),
    );
    settle();
    expect(offsetOf(tree)).toBeCloseTo(HALF);
    expect(control().props.accessibilityValue).toMatchObject({
      now: 1,
      text: '1 of 2',
    });
    act(() =>
      control().props.onAccessibilityAction({
        nativeEvent: {actionName: 'decrement'},
      }),
    ); // already lowest
    act(() =>
      control().props.onAccessibilityAction({
        nativeEvent: {actionName: 'increment'},
      }),
    );
    settle();
    expect(offsetOf(tree)).toBe(0);
    expect(findByTestID(tree.root, 's-close')).toBeTruthy();
    act(() => findByTestID(tree.root, 's').props.onAccessibilityEscape());
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('a sheet without snap points has no height control (a hidden grab bar)', () => {
    const {tree} = mount({snapPoints: []});
    expect(queryByTestID(tree.root, 's-height')).toBeNull();
    expect(handle(tree).props.importantForAccessibility).not.toBe(
      'no-hide-descendants',
    ); // iOS heading
  });

  it('a peek stop thins the scrim to 0.3', () => {
    const {tree} = mount({snapPoints: [0.1]});
    act(() =>
      findByTestID(tree.root, 's-height').props.onAccessibilityAction({
        nativeEvent: {actionName: 'decrement'},
      }),
    );
    settle();
    expect(
      flattenedStyle(findByTestID(tree.root, 's-scrim')).opacity,
    ).toBeCloseTo(SHEET_DETENTS.peekScrim);
  });

  it('Reduce Motion: a settle jumps, with no spring', () => {
    const spring = jest.spyOn(Animated, 'spring');
    const {tree} = mount();
    fakeAccessibilityInfo.set('reduceMotion', true);
    spring.mockClear(); // the entrance spring ran before Reduce Motion was on
    finger(handle(tree), 200, 100)
      .drag(200, 100 + HALF - 30, 1200)
      .release();
    expect(offsetOf(tree)).toBeCloseTo(HALF);
    expect(spring).not.toHaveBeenCalled();
  });

  it('warns in development about snap points outside (0, 1]', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    mount({snapPoints: [0.5, 320]});
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('outside (0, 1]'),
    );
  });
});

describe('BottomSheet body drag (G2: the content’s scroll view takes the touch first)', () => {
  // The native scroll view's side is `nativeScrollView` (test/scrollModel): on Android an enabled scroll view intercepts
  // a drag past its slop and JavaScript gets a touch cancel; on iOS its pan scrolls alongside the JS touch. Only a
  // scroll view whose `scrollEnabled` is false stays out. These are responder- and source-model facts, not device feel.
  const contentMetrics = (
    tree: ReactTestRenderer,
    viewport = 500,
    content = 1500,
  ) => {
    act(() =>
      scroller(tree).props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 400, height: viewport}},
      }),
    );
    act(() => scroller(tree).props.onContentSizeChange(400, content));
  };
  const scrollTo = (tree: ReactTestRenderer) =>
    tree.root.find(
      node =>
        typeof node.type !== 'string' &&
        typeof (node.instance as {scrollTo?: unknown} | null)?.scrollTo ===
          'function',
    ).instance.scrollTo as jest.Mock;
  const scrolled = (tree: ReactTestRenderer, y: number) =>
    scrollSettles(tree, y, 'onMomentumScrollEnd');

  it.each(['android', 'ios'] as const)(
    '%s order: at the top stop with the content at its top, a downward pull on the body moves the sheet — the content’s scroll view is off before the touch',
    platform => {
      const {tree} = mount();
      const native = nativeScrollView(scroller(tree)); // as the touch starts
      const pull = finger(body(tree), 200, 300, 0).drag(200, 310, 60, 3); // past the native slop
      expect(native.pan(pull, platform)).toBe(false);
      pull.drag(200, 300 + HALF, 1200);
      expect(pull.responder()?.props.testID).toBe('s');
      pull.release();
      settle();
      expect(offsetOf(tree)).toBeCloseTo(HALF);
    },
  );

  it('at the top stop with the content at its top, an upward drag scrolls the content through the sheet, then a fling coasts on; once scrolled the content scrolls natively', () => {
    const {tree} = mount();
    contentMetrics(tree);
    expect(scroller(tree).props.scrollEnabled).toBe(false);
    const native = nativeScrollView(scroller(tree)); // as the touch starts
    const up = finger(body(tree), 200, 600, 0).drag(200, 590, 60, 3);
    expect(native.pan(up, 'android')).toBe(false);
    up.drag(200, 500, 600, 10);
    expect(up.responder()?.props.testID).toBe('s');
    expect(scrollTo(tree)).toHaveBeenLastCalledWith({y: 100, animated: false});
    expect(offsetOf(tree)).toBe(0); // the sheet stays fully open
    up.drag(200, 300, 40, 4).release(); // a flick: 200 dp more in 40 ms
    settle();
    const coast = scrollTo(tree).mock.calls.at(-1)![0] as {
      y: number;
      animated: boolean;
    };
    expect(coast.animated).toBe(true);
    expect(coast.y).toBe(1000); // projected past the end: clamped to the content's end (1500 − 500)
    // The scroll settles with the content away from its top: from now on the content's own scroll view scrolls it.
    scrolled(tree, 160);
    expect(scroller(tree).props.scrollEnabled).toBe(true);
    const nativeDown = nativeScrollView(scroller(tree)); // as the touch starts
    const down = finger(body(tree), 200, 300, 2000).drag(200, 310, 60, 3);
    expect(nativeDown.pan(down, 'android')).toBe(true);
    down.drag(200, 500, 400);
    settle();
    expect(offsetOf(tree)).toBe(0);
    // Scrolled back to its top, the content hands body drags to the sheet again.
    scrolled(tree, 0);
    expect(scroller(tree).props.scrollEnabled).toBe(false);
  });

  it('a pull that scrolls the content back to its top goes on into the sheet in the same drag', () => {
    const {tree} = mount();
    contentMetrics(tree);
    const touch = finger(body(tree), 200, 600, 0).drag(200, 520, 400, 8); // 80 into the content
    expect(scrollTo(tree)).toHaveBeenLastCalledWith({y: 80, animated: false});
    touch.drag(200, 600 + HALF + 20, 3000, 30); // slowly back down past where it started
    expect(scrollTo(tree)).toHaveBeenLastCalledWith({y: 0, animated: false});
    expect(offsetOf(tree)).toBeCloseTo(HALF + 20);
    touch.release();
    settle();
    expect(offsetOf(tree)).toBeCloseTo(HALF);
  });

  it('android order: at the working stop the content cannot scroll, so a body drag either way moves the sheet; raised past full open it goes on into the content', () => {
    const {tree} = mount();
    contentMetrics(tree);
    act(() =>
      findByTestID(tree.root, 's-height').props.onAccessibilityAction({
        nativeEvent: {actionName: 'decrement'},
      }),
    );
    settle();
    expect(scroller(tree).props.scrollEnabled).toBe(false);
    const native = nativeScrollView(scroller(tree)); // as the touch starts
    const raise = finger(body(tree), 200, 700, 0).drag(200, 690, 60, 3);
    expect(native.pan(raise, 'android')).toBe(false);
    raise.drag(200, 700 - HALF - 80, 1600, 20);
    expect(offsetOf(tree)).toBe(0);
    expect(scrollTo(tree)).toHaveBeenLastCalledWith({y: 80, animated: false});
    raise.release();
    settle();
    expect(offsetOf(tree)).toBe(0);
  });

  it('a sheet that cannot drag its body (purpose form, no snap points) keeps its content’s own scrolling', () => {
    const {tree} = mount({purpose: 'form', snapPoints: []});
    expect(scroller(tree).props.scrollEnabled).toBe(true);
    expect(notTaken(finger(body(tree), 200, 300).drag(200, 400))).toBe(true);
  });
});

describe('BottomSheet keyboard', () => {
  it('lifts the panel by the part of the window the keyboard covers and fits the budget above it', () => {
    // Every listener per event (the sheet and its window's own LayerProvider both listen).
    const registered = new Map<string, Set<(event: KeyboardEvent) => void>>();
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((
      name: string,
      listener: (event: KeyboardEvent) => void,
    ) => {
      const set = registered.get(name) ?? new Set();
      set.add(listener);
      registered.set(name, set);
      return {remove: () => set.delete(listener)};
    }) as never);
    const listeners = {
      get: (name: string) => (event: KeyboardEvent) =>
        registered.get(name)?.forEach(listener => listener(event)),
    };
    const {tree} = mount({snapPoints: []});
    expect(
      flattenedStyle(findByTestID(tree.root, 's-modal')).paddingBottom,
    ).toBeUndefined();
    const keyboard = 300;
    act(() =>
      listeners.get('keyboardWillShow')?.({
        endCoordinates: {
          screenX: 0,
          screenY: H - keyboard,
          width: 400,
          height: keyboard,
        },
      } as KeyboardEvent),
    );
    expect(
      flattenedStyle(findByTestID(tree.root, 's-modal')).paddingBottom,
    ).toBe(keyboard);
    expect(flattenedStyle(findByTestID(tree.root, 's')).height).toBeCloseTo(
      Math.min(H - keyboard, TALL),
    );
    // A window that already shrank above the keyboard (Android adjustResize) gets no second lift.
    act(() =>
      listeners.get('keyboardDidShow')?.({
        endCoordinates: {screenX: 0, screenY: H, width: 400, height: keyboard},
      } as KeyboardEvent),
    );
    expect(
      flattenedStyle(findByTestID(tree.root, 's-modal')).paddingBottom,
    ).toBeUndefined();
    act(() => listeners.get('keyboardWillHide')?.({} as KeyboardEvent));
    expect(flattenedStyle(findByTestID(tree.root, 's')).height).toBeCloseTo(
      TALL,
    );
  });

  /** Every Keyboard listener per event (the shared frame, the curve, the sheet's window). */
  function keyboardEvents() {
    const registered = new Map<string, Set<(event: KeyboardEvent) => void>>();
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((
      name: string,
      listener: (event: KeyboardEvent) => void,
    ) => {
      const set = registered.get(name) ?? new Set();
      set.add(listener);
      registered.set(name, set);
      return {remove: () => set.delete(listener)};
    }) as never);
    return (name: string, event: Partial<KeyboardEvent>) =>
      act(() =>
        registered
          .get(name)
          ?.forEach(listener => listener(event as KeyboardEvent)),
      );
  }

  it('a tall sheet with a footer keeps its place (top under the bars) and its footer rides the keyboard; the body shrinks above it', () => {
    const emit = keyboardEvents();
    const {tree} = mount({
      snapPoints: [],
      footer: <Text testID="composer">Reply</Text>,
    });
    const heightAtRest = flattenedStyle(findByTestID(tree.root, 's')).height;
    // The footer dock: the accessory's frame (its overlap is computed from the sheet's place, never measured).
    const dock = tree.root.findAll(
      node =>
        node.props.testID === 's-footer-dock' &&
        node.instance != null &&
        typeof (node.instance as {measureInWindow?: unknown})
          .measureInWindow === 'function',
    )[0]!;
    expect(dock).toBeTruthy();
    const measured = jest.spyOn(
      dock.instance as {
        measureInWindow: (
          cb: (x: number, y: number, w: number, h: number) => void,
        ) => void;
      },
      'measureInWindow',
    );
    const keyboard = 300;
    emit('keyboardWillShow', {
      endCoordinates: {
        screenX: 0,
        screenY: H - keyboard,
        width: 400,
        height: keyboard,
      },
      duration: 250,
    });
    act(() => jest.advanceTimersByTime(400));
    // The panel does not rise or shrink: no host padding, the same height.
    expect(
      flattenedStyle(findByTestID(tree.root, 's-modal')).paddingBottom,
    ).toBeUndefined();
    expect(flattenedStyle(findByTestID(tree.root, 's')).height).toBe(
      heightAtRest,
    );
    // The footer pads by the keyboard's overlap with it, so its content sits on the keyboard's top.
    expect(flattenedStyle(dock).paddingBottom).toBe(keyboard);
    expect(measured).not.toHaveBeenCalled();
    emit('keyboardWillHide', {duration: 250});
    act(() => jest.advanceTimersByTime(400));
    expect(flattenedStyle(dock).paddingBottom).not.toBe(keyboard);
    expect(findByTestID(tree.root, 'composer')).toBeTruthy();
  });

  it("the footer overlap is computed, not measured; a footer sheet at a lower stop goes to its top stop while the keyboard shows (as UIKit's sheet does) and returns on hide; right even when the keyboard lands during the open slide", () => {
    const emit = keyboardEvents();
    const keyboard = 300;
    // Open at the half stop with the keyboard rising during the entrance (an autoFocus field): no timers run first.
    const tree = renderWithTheme(
      <BottomSheet
        id="s"
        label="Route"
        isOpen
        onOpenChange={jest.fn()}
        height="tall"
        snapPoints={[0.5]}
        detentIndex={1}
        footer={<Text>Reply</Text>}>
        <Text>Body</Text>
      </BottomSheet>,
    );
    mounted.push(tree);
    const partial = detentOffsets(TALL, [0.5], H)[1]!;
    expect(partial).toBeGreaterThan(0);
    emit('keyboardWillShow', {
      endCoordinates: {
        screenX: 0,
        screenY: H - keyboard,
        width: 400,
        height: keyboard,
      },
      duration: 250,
    });
    const dock = () => findByTestID(tree.root, 's-footer-dock');
    // At once: the sheet is headed for its top stop, so the footer pads by the keyboard alone (never measured mid-slide).
    expect(flattenedStyle(dock()).paddingBottom).toBe(keyboard);
    act(() => jest.runAllTimers());
    expect(offsetOf(tree)).toBeCloseTo(0);
    expect(flattenedStyle(dock()).paddingBottom).toBe(keyboard);
    // The keyboard hides: back to the half stop it came from.
    emit('keyboardWillHide', {duration: 250});
    act(() => jest.runAllTimers());
    expect(offsetOf(tree)).toBeCloseTo(partial);
  });

  it('a keyboard change during a drag waits for the release (no snap under the finger); a stop the person chooses while raised is kept on hide', () => {
    const emit = keyboardEvents();
    const keyboard = 300;
    const {tree} = mount({
      snapPoints: [0.5],
      detentIndex: 1,
      footer: <Text>Reply</Text>,
    });
    const half = detentOffsets(TALL, [0.5], H)[1]!;
    expect(offsetOf(tree)).toBeCloseTo(half);
    // Keyboard up: raised to the top stop.
    emit('keyboardWillShow', {
      endCoordinates: {
        screenX: 0,
        screenY: H - keyboard,
        width: 400,
        height: keyboard,
      },
      duration: 250,
    });
    settle();
    expect(offsetOf(tree)).toBeCloseTo(0);
    // The person drags (the drawn responder) and the keyboard hides mid-drag: nothing moves under the finger.
    const touch = finger(handle(tree), 200, 120);
    touch.move(200, 140);
    emit('keyboardWillHide', {duration: 250});
    act(() => jest.advanceTimersByTime(50));
    const during = offsetOf(tree);
    touch.move(200, 150);
    expect(Math.abs(offsetOf(tree) - during)).toBeLessThan(40); // still the finger's, no spring to the half stop
    // Released near the top: the drag chose the top stop, so the hide restores nothing.
    touch.release();
    settle();
    expect(offsetOf(tree)).toBeCloseTo(0);
  });

  it("a screen reader's adjust while raised is a chosen stop: the keyboard hiding keeps it", () => {
    const emit = keyboardEvents();
    const keyboard = 300;
    const {tree} = mount({
      snapPoints: [0.5],
      detentIndex: 1,
      footer: <Text>Reply</Text>,
    });
    emit('keyboardWillShow', {
      endCoordinates: {
        screenX: 0,
        screenY: H - keyboard,
        width: 400,
        height: keyboard,
      },
      duration: 250,
    });
    settle();
    expect(offsetOf(tree)).toBeCloseTo(0);
    act(() =>
      findByTestID(tree.root, 's-height').props.onAccessibilityAction({
        nativeEvent: {actionName: 'decrement'},
      }),
    );
    act(() =>
      findByTestID(tree.root, 's-height').props.onAccessibilityAction({
        nativeEvent: {actionName: 'increment'},
      }),
    );
    settle();
    expect(offsetOf(tree)).toBeCloseTo(0);
    emit('keyboardWillHide', {duration: 250});
    settle();
    // The person chose the top stop after the raise: no restore to the half stop.
    expect(offsetOf(tree)).toBeCloseTo(0);
  });

  it("Android: a tall sheet with a footer does not lift either; its footer's overlap is computed the same way (no measurement)", () => {
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    const emit = keyboardEvents();
    const {tree} = mount({snapPoints: [], footer: <Text>Reply</Text>});
    const keyboard = 280;
    emit('keyboardDidShow', {
      endCoordinates: {
        screenX: 0,
        screenY: H - keyboard,
        width: 400,
        height: keyboard,
      },
    });
    expect(
      flattenedStyle(findByTestID(tree.root, 's-modal')).paddingBottom,
    ).toBeUndefined();
    expect(
      flattenedStyle(findByTestID(tree.root, 's-footer-dock')).paddingBottom,
    ).toBe(keyboard);
    os.restore();
  });

  it.each([
    ['gesture navigation', 24],
    ['3-button navigation', 48],
  ])(
    'Android edge-to-edge (%s): the drawn footer and a lifted sheet clear the IME top, the navigation bar under the IME included',
    (_name, bar) => {
      // React Native reports the IME inset less the navigation bar (ime - systemBars) with screenY at the IME's top, and the
      // edge-to-edge window is the whole screen: what the keyboard covers of the window is H - screenY, not the reported height.
      const os = jest.replaceProperty(Platform, 'OS', 'android');
      const emit = keyboardEvents();
      const imeTop = H - 312;
      const {tree} = mount({snapPoints: [], footer: <Text>Reply</Text>});
      emit('keyboardDidShow', {
        endCoordinates: {
          screenX: 0,
          screenY: imeTop,
          width: 400,
          height: H - imeTop - bar,
        },
      });
      // The footer sits at the window's bottom at the top stop; its content ends `paddingBottom` above it.
      const footerBottom =
        H -
        (flattenedStyle(findByTestID(tree.root, 's-footer-dock'))
          .paddingBottom as number);
      expect(footerBottom).toBeLessThanOrEqual(imeTop + 0.5);
      expect(footerBottom).toBeCloseTo(imeTop, 3);
      // A hug sheet rises as a whole by the same frame: its bottom rests on the IME's top.
      const hug = mount({
        id: 'h',
        height: 'hug',
        snapPoints: [],
        footer: <Text>Reply</Text>,
      }).tree;
      expect(
        H -
          (flattenedStyle(findByTestID(hug.root, 'h-modal'))
            .paddingBottom as number),
      ).toBeCloseTo(imeTop, 3);
      os.restore();
    },
  );

  it('Android: a back press while the keyboard is up hides only the keyboard (its release does not also close the sheet); a later one closes it', () => {
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    // The Android path (a Modal per sheet, not iOS's shared window): Platform.select answers for Android too.
    jest
      .spyOn(Platform, 'select')
      .mockImplementation(((spec: Record<string, unknown>) =>
        'android' in spec ? spec.android : spec.default) as never);
    const emit = keyboardEvents();
    const {tree, onOpenChange} = mount({snapPoints: []});
    const modal = () =>
      tree.root.findAll(node => (node.type as unknown) === 'Modal')[0]!;
    emit('keyboardDidShow', {
      endCoordinates: {screenX: 0, screenY: H - 280, width: 400, height: 280},
    });
    act(() => modal().props.onRequestClose());
    expect(onOpenChange).not.toHaveBeenCalled();
    // The keyboard's did-hide may land before the Modal's close request for that same press.
    emit('keyboardDidHide', {});
    act(() => modal().props.onRequestClose());
    expect(onOpenChange).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(500));
    act(() => modal().props.onRequestClose());
    expect(onOpenChange).toHaveBeenCalledWith(false);
    os.restore();
  });

  it("a hug sheet (or one with no footer) rises as a whole, on the keyboard's own curve (iOS: one layout animation per keyboard event)", () => {
    const emit = keyboardEvents();
    const configure = jest
      .spyOn(LayoutAnimation, 'configureNext')
      .mockImplementation(() => undefined);
    const {tree} = mount({
      height: 'hug',
      snapPoints: [],
      footer: <Text>Reply</Text>,
    });
    const keyboard = 300;
    emit('keyboardWillShow', {
      endCoordinates: {
        screenX: 0,
        screenY: H - keyboard,
        width: 400,
        height: keyboard,
      },
      duration: 250,
      easing: 'keyboard',
    });
    expect(
      flattenedStyle(findByTestID(tree.root, 's-modal')).paddingBottom,
    ).toBe(keyboard);
    expect(configure).toHaveBeenCalled();
    expect(
      (
        configure.mock.calls[configure.mock.calls.length - 1]![0] as {
          duration: number;
        }
      ).duration,
    ).toBe(250);
    expect(queryByTestID(tree.root, 's-footer-dock')).toBeNull();
  });
});

describe('BottomSheet at a lower stop (Android drawn sheet): the footer and the body end lay out in what shows', () => {
  // A lower stop moves the whole panel (its full height laid out) down by the stop's offset, so the panel's laid-out
  // bottom sits `offset` below the window's bottom. What ends at the panel's bottom (the footer, the scroll content's end)
  // shows only when it pads by that offset: its bottom = window bottom + offset − its bottom padding.
  const asAndroid = () => {
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    jest
      .spyOn(Platform, 'select')
      .mockImplementation(((spec: Record<string, unknown>) =>
        'android' in spec ? spec.android : spec.default) as never);
    return os;
  };
  const pad = (node: Parameters<typeof flattenedStyle>[0]) =>
    Number(flattenedStyle(node).paddingBottom ?? 0);
  /** The footer's content bottom in window coordinates: the panel's laid-out bottom less every padding below the content. */
  const footerBottom = (tree: ReactTestRenderer) => {
    const docks = tree.root.findAll(
      node =>
        node.props.testID === 's-footer-dock' && typeof node.type === 'string',
    );
    const footer = tree.root.findAll(
      node => node.props.testID === 's-footer' && typeof node.type === 'string',
    )[0]!;
    return (
      H +
      offsetOf(tree) -
      pad(footer) -
      (docks[0] !== undefined ? pad(docks[0]) : 0)
    );
  };
  const half = detentOffsets(TALL, [0.5], H)[1]!;

  it('a tall sheet: the footer (the keyboard-riding dock) sits inside the window at the half stop, and at the full stop pads nothing extra', () => {
    const os = asAndroid();
    const {tree} = mount({
      snapPoints: [0.5],
      detentIndex: 1,
      footer: <Text>X</Text>,
    });
    expect(half).toBeGreaterThan(0);
    expect(offsetOf(tree)).toBeCloseTo(half);
    expect(footerBottom(tree)).toBeLessThanOrEqual(H + 0.5);
    // To the full stop (the settled stop changes; the padding follows it, never a drag frame).
    act(() =>
      findByTestID(tree.root, 's-height').props.onAccessibilityAction({
        nativeEvent: {actionName: 'increment'},
      }),
    );
    settle();
    expect(offsetOf(tree)).toBeCloseTo(0);
    expect(footerBottom(tree)).toBeLessThanOrEqual(H + 0.5);
    expect(
      pad(
        tree.root.findAll(
          node =>
            node.props.testID === 's-footer' && typeof node.type === 'string',
        )[0]!,
      ),
    ).toBeLessThan(half);
    os.restore();
  });

  it('a tall sheet without a footer: the scroll content ends inside the window at the half stop', () => {
    const os = asAndroid();
    const {tree} = mount({snapPoints: [0.5], detentIndex: 1});
    expect(offsetOf(tree)).toBeCloseTo(half);
    const container = (StyleSheet.flatten(
      scroller(tree).props.contentContainerStyle,
    ) ?? {}) as Record<string, unknown>;
    expect(
      H + offsetOf(tree) - Number(container.paddingBottom ?? 0),
    ).toBeLessThanOrEqual(H + 0.5);
    os.restore();
  });

  it('a hug sheet at its height cap: the footer (the plain footer) sits inside the window at the half stop; below the cap it adds nothing (no growth loop)', () => {
    const os = asAndroid();
    const {tree} = mount({
      height: 'hug',
      snapPoints: [0.5],
      detentIndex: 1,
      footer: <Text>X</Text>,
    });
    expect(queryByTestID(tree.root, 's-footer-dock')).toBeNull();
    const panel = tree.root.findAll(
      node =>
        node.props.testID === 's' && typeof node.props.onLayout === 'function',
    )[0]!;
    // Content that fills the budget: the panel lays out at the cap.
    act(() =>
      panel.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 400, height: TALL}},
      }),
    );
    settle();
    expect(offsetOf(tree)).toBeCloseTo(half);
    expect(footerBottom(tree)).toBeLessThanOrEqual(H + 0.5);
    // Short content (below the cap): its height is its content's; no stop padding, so the panel does not grow.
    const footer = () =>
      tree.root.findAll(
        node =>
          node.props.testID === 's-footer' && typeof node.type === 'string',
      )[0]!;
    act(() =>
      panel.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 400, height: H * 0.7}},
      }),
    );
    settle();
    expect(pad(footer())).toBeLessThan(H * 0.7 - H / 2);
    os.restore();
  });
});
