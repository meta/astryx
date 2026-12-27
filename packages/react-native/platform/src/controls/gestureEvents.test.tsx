// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The gesture views' events reach the seam as one object each (principle 9: `on<Event>(event)`), with the fields named
 * per D8 (`isChosen`, `isArmed`): the spec's direct events (`onDragSnap {index, chosen}`, `onSwipeThreshold {armed}`, …)
 * are mapped by `DragSnapView` and `SwipeRowView` (the zoom pager's mapping is in zoomPager.test.tsx). Render-model
 * facts with the handles scripted; the native views are not run here.
 */
import React from 'react';
import {Animated} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {DragSnapMetrics, SwipeRowMetrics} from '../index';
import {SWIPE_ROW_SNAP} from '../host';
import {DragSnapView} from './NativeDragSnap';
import {SwipeRowView} from './NativeSwipeRow';
import {
  resetPlatformForTesting,
  setViewRegisteredForTesting,
} from '../testing/index';
import {setNativeForTesting} from '../nativeHandles';

const DRAG_SNAP = 'AstryxDragSnap';
const SWIPE_ROW = 'AstryxSwipeRow';
const spring = {stiffness: 300, damping: 30, mass: 1};
const dragMetrics: DragSnapMetrics = {
  claim: 8,
  verticalIntent: 1.5,
  projectionFactor: 0.2,
  projectionMinTravel: 10,
  stepPerFling: true,
  flickVelocity: 0.5,
  flickMinTravel: 20,
  rubberDimension: 400,
  rubberCoefficient: 0.55,
  spring,
};
const swipeMetrics: SwipeRowMetrics = {
  axisLock: 8,
  commitPastPanel: 24,
  commitFraction: 0.5,
  restFraction: 0.3,
  overshootResistance: 0.3,
  flingVelocity: 0.5,
  flingMin: 12,
  slideOutOvershoot: 24,
  slideOutMs: 200,
  spring,
};

beforeEach(() => {
  jest.spyOn(Animated, 'event').mockImplementation(() => jest.fn() as never);
});
afterEach(() => {
  jest.restoreAllMocks();
  resetPlatformForTesting();
});

function mount(node: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node, {createNodeMock: () => ({})});
  });
  return tree;
}

test('DragSnapView maps the spec events to one object each: onDragStateChange {state, axis}, onSnap {index, isChosen}, onDismiss {axis, direction, velocity}, onDismissAttempt {}', () => {
  setNativeForTesting({
    DragSnap: DRAG_SNAP as never,
    DragSnapCommands: {snapTo: jest.fn(), placeAt: jest.fn()},
  });
  setViewRegisteredForTesting(DRAG_SNAP, true);
  const on = {
    onDragStateChange: jest.fn(),
    onSnap: jest.fn(),
    onDismiss: jest.fn(),
    onDismissAttempt: jest.fn(),
  };
  const tree = mount(
    <DragSnapView
      axis="either"
      detents={[0, 300]}
      index={0}
      canDismiss
      isReduceMotion={false}
      isEnabled
      isRTL={false}
      isScrollHandoff={false}
      metrics={dragMetrics}
      y={new Animated.Value(0)}
      {...on}
    />,
  );
  const host = tree.root.findAll(node => String(node.type) === DRAG_SNAP)[0]!;
  act(() =>
    host.props.onDragStateChange({nativeEvent: {state: 'dragging', axis: 'x'}}),
  );
  act(() =>
    host.props.onDragStateChange({
      nativeEvent: {state: 'something-new', axis: 'q'},
    }),
  );
  act(() => host.props.onDragSnap({nativeEvent: {index: 1, chosen: true}}));
  act(() =>
    host.props.onDragDismiss({
      nativeEvent: {axis: 'y', direction: -1, velocity: -1.75},
    }),
  );
  // A binary without the dismiss-velocity feature sends no velocity: it reads as 0.
  act(() => host.props.onDragDismiss({nativeEvent: {axis: 'x', direction: 1}}));
  act(() => host.props.onDragDismissAttempt({nativeEvent: {}}));
  expect(on.onDragStateChange).toHaveBeenNthCalledWith(1, {
    state: 'dragging',
    axis: 'x',
  });
  // An unknown native state or axis reads as idle on y (the defaults the drawn engine starts from).
  expect(on.onDragStateChange).toHaveBeenNthCalledWith(2, {
    state: 'idle',
    axis: 'y',
  });
  expect(on.onSnap).toHaveBeenCalledWith({index: 1, isChosen: true});
  expect(on.onDismiss).toHaveBeenNthCalledWith(1, {
    axis: 'y',
    direction: -1,
    velocity: -1.75,
  });
  expect(on.onDismiss).toHaveBeenNthCalledWith(2, {
    axis: 'x',
    direction: 1,
    velocity: 0,
  });
  expect(on.onDismissAttempt).toHaveBeenCalledWith({});
  act(() => tree.unmount());
});

test("DragSnapView (revision 2): onDragThreshold {target, axis} → onThresholdCross {target: index | 'dismiss', axis}", () => {
  setNativeForTesting({
    DragSnap: DRAG_SNAP as never,
    DragSnapCommands: {snapTo: jest.fn(), placeAt: jest.fn()},
  });
  setViewRegisteredForTesting(DRAG_SNAP, true);
  const onThresholdCross = jest.fn();
  const tree = mount(
    <DragSnapView
      axis="vertical"
      detents={[0, 300, 600]}
      index={2}
      canDismiss
      isReduceMotion={false}
      isEnabled
      isRTL={false}
      isScrollHandoff={false}
      metrics={dragMetrics}
      y={new Animated.Value(0)}
      onThresholdCross={onThresholdCross}
    />,
  );
  const host = tree.root.findAll(node => String(node.type) === DRAG_SNAP)[0]!;
  act(() => host.props.onDragThreshold({nativeEvent: {target: 1, axis: 'y'}}));
  act(() => host.props.onDragThreshold({nativeEvent: {target: -1, axis: 'y'}}));
  expect(onThresholdCross.mock.calls).toEqual([
    [{target: 1, axis: 'y'}],
    [{target: 'dismiss', axis: 'y'}],
  ]);
  act(() => tree.unmount());
});

test('SwipeRowView maps the spec events to one object each: onBegin {side}, onThreshold {isArmed}, onSettle {index}, onCommit {side}', () => {
  setNativeForTesting({
    SwipeRow: SWIPE_ROW as never,
    SwipeRowCommands: {snapTo: jest.fn()},
  });
  setViewRegisteredForTesting(SWIPE_ROW, true);
  const on = {
    onBegin: jest.fn(),
    onThreshold: jest.fn(),
    onSettle: jest.fn(),
    onCommit: jest.fn(),
  };
  const tree = mount(
    <SwipeRowView
      leadingWidth={80}
      trailingWidth={80}
      behavior="reveal"
      isRTL={false}
      isReduceMotion={false}
      isEnabled
      metrics={swipeMetrics}
      offset={new Animated.Value(0)}
      {...on}
    />,
  );
  const host = tree.root.findAll(node => String(node.type) === SWIPE_ROW)[0]!;
  act(() => host.props.onSwipeBegin({nativeEvent: {side: 'trailing'}}));
  act(() => host.props.onSwipeThreshold({nativeEvent: {armed: true}}));
  act(() => host.props.onSwipeThreshold({nativeEvent: {armed: false}}));
  act(() =>
    host.props.onSwipeSettle({nativeEvent: {index: SWIPE_ROW_SNAP.trailing}}),
  );
  act(() => host.props.onSwipeCommit({nativeEvent: {side: 'leading'}}));
  expect(on.onBegin).toHaveBeenCalledWith({side: 'trailing'});
  expect(on.onThreshold).toHaveBeenNthCalledWith(1, {isArmed: true});
  expect(on.onThreshold).toHaveBeenNthCalledWith(2, {isArmed: false});
  expect(on.onSettle).toHaveBeenCalledWith({index: SWIPE_ROW_SNAP.trailing});
  expect(on.onCommit).toHaveBeenCalledWith({side: 'leading'});
  act(() => tree.unmount());
});
