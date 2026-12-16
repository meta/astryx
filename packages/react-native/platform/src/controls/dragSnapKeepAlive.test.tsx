// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DragSnapView maps its frame event into the caller's Animated.Values once, by each value's native node. React Native
 * drops a value's native node when its last consumer detaches, and gives a consumer mounted later a new node: a caller
 * that unmounts its only consumer (a mini player's panel closing) would leave the event — and a snap's spring started
 * before the consumer is back — driving the dropped node. The view keeps the values attached itself. Render-model facts
 * on React Native's Animated with its native module mocked (the preset's); the native view is not run here.
 */
import React from 'react';
import {Animated} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {DragSnapMetrics} from '../index';
import {DragSnapView, KEEP_ALIVE_TEST_ID} from './NativeDragSnap';
import {
  resetPlatformForTesting,
  setViewRegisteredForTesting,
} from '../testing/index';
import {setNativeForTesting} from '../nativeHandles';

const DRAG_SNAP = 'AstryxDragSnap';
const spring = {stiffness: 300, damping: 30, mass: 1};
const metrics: DragSnapMetrics = {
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

// The test renderer's host nodes carry no native tag; hand the frame event's attach one (the native module is the
// preset's mock, so nothing is sent anywhere).
jest.mock('react-native/Libraries/ReactNative/RendererProxy', () => ({
  ...jest.requireActual('react-native/Libraries/ReactNative/RendererProxy'),
  findNodeHandle: () => 7,
}));

type Internal = Animated.Value & {
  __isNative: boolean;
  __getNativeTag(): number;
  __getChildren(): ReadonlyArray<unknown>;
};

afterEach(() => {
  resetPlatformForTesting();
});

function Player({
  y,
  panelY,
  isPanelShown,
}: {
  y: Animated.Value;
  panelY: Animated.Value;
  isPanelShown: boolean;
}): React.JSX.Element {
  return (
    <>
      <DragSnapView
        axis="vertical"
        detents={[0, 300]}
        index={1}
        canDismiss={false}
        isReduceMotion={false}
        isEnabled
        isRTL={false}
        isScrollHandoff={false}
        metrics={metrics}
        y={y}
      />
      {isPanelShown ? (
        <Animated.View
          testID="panel"
          style={{transform: [{translateY: Animated.add(y, panelY)}]}}
        />
      ) : null}
    </>
  );
}

test("the driven value keeps its native node while the caller's only consumer unmounts and mounts again", async () => {
  setNativeForTesting({
    DragSnap: DRAG_SNAP as never,
    DragSnapCommands: {snapTo: jest.fn(), placeAt: jest.fn()},
  });
  setViewRegisteredForTesting(DRAG_SNAP, true);
  const y = new Animated.Value(300) as Internal;
  const panelY = new Animated.Value(0);
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<Player y={y} panelY={panelY} isPanelShown />, {
      createNodeMock: () => ({}),
    });
  });
  // The frame event (native driver) made the value native.
  expect(y.__isNative).toBe(true);
  const tag = y.__getNativeTag();
  // The panel closes: before the fix its unmount was the value's last consumer and dropped the node.
  // React Native detaches an unmounted component's Animated nodes in a microtask: the async act flushes it.
  await act(async () =>
    tree.update(<Player y={y} panelY={panelY} isPanelShown={false} />),
  );
  expect(y.__getChildren().length).toBeGreaterThan(0);
  expect(y.__getNativeTag()).toBe(tag);
  // A snap's spring starts before the panel is back: it drives the node the event targets.
  act(() => Animated.spring(y, {toValue: 0, useNativeDriver: true}).start());
  await act(async () =>
    tree.update(<Player y={y} panelY={panelY} isPanelShown />),
  );
  expect(y.__getNativeTag()).toBe(tag);
  await act(async () => tree.unmount());
});

test('the keep-alive view is hidden, untouchable and out of the layout, and absent when no value is driven', () => {
  setNativeForTesting({
    DragSnap: DRAG_SNAP as never,
    DragSnapCommands: {snapTo: jest.fn(), placeAt: jest.fn()},
  });
  setViewRegisteredForTesting(DRAG_SNAP, true);
  const x = new Animated.Value(0);
  const y = new Animated.Value(0);
  const progress = new Animated.Value(0);
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <DragSnapView
        axis="either"
        detents={[0, 300]}
        index={0}
        canDismiss={false}
        isReduceMotion={false}
        isEnabled
        isRTL={false}
        isScrollHandoff={false}
        metrics={metrics}
        x={x}
        y={y}
        progress={progress}
      />,
      {createNodeMock: () => ({})},
    );
  });
  const keep = tree.root.findAll(
    node =>
      node.props.testID === KEEP_ALIVE_TEST_ID && typeof node.type === 'string',
  );
  expect(keep).toHaveLength(1);
  const props = keep[0]!.props;
  expect(props.accessibilityElementsHidden).toBe(true);
  expect(props.importantForAccessibility).toBe('no-hide-descendants');
  const style = Object.assign(
    {},
    ...[props.style].flat(Infinity).filter(Boolean),
  );
  expect(style).toMatchObject({
    position: 'absolute',
    width: 0,
    height: 0,
    opacity: 0,
    pointerEvents: 'none',
  });
  // Each driven value has the library's own consumer.
  for (const value of [x, y, progress]) {
    expect((value as Internal).__getChildren().length).toBeGreaterThan(0);
  }
  act(() => tree.unmount());
  act(() => {
    tree = renderer.create(
      <DragSnapView
        axis="vertical"
        detents={[0, 300]}
        index={0}
        canDismiss={false}
        isReduceMotion={false}
        isEnabled
        isRTL={false}
        isScrollHandoff={false}
        metrics={metrics}
      />,
      {createNodeMock: () => ({})},
    );
  });
  expect(
    tree.root.findAll(node => node.props.testID === KEEP_ALIVE_TEST_ID),
  ).toHaveLength(0);
  act(() => tree.unmount());
});

test('the frame event is attached natively and adds no JavaScript listener to the driven values (no per-frame JavaScript)', () => {
  // An `Animated.event` prop on an animated component would add a no-op listener to each mapped value
  // (createAnimatedPropsHook), and the native driver would then send every frame's value to JavaScript
  // (measured on Android during a sheet drag). The view maps its frame event with
  // Animated.attachNativeEvent instead, and the host gets no onDragFrame handler.
  setNativeForTesting({
    DragSnap: DRAG_SNAP as never,
    DragSnapCommands: {snapTo: jest.fn(), placeAt: jest.fn()},
  });
  setViewRegisteredForTesting(DRAG_SNAP, true);
  const attach = jest.spyOn(Animated, 'attachNativeEvent');
  const event = jest.spyOn(Animated, 'event');
  const x = new Animated.Value(0) as Internal & {hasListeners(): boolean};
  const y = new Animated.Value(0) as Internal & {hasListeners(): boolean};
  const progress = new Animated.Value(0) as Internal & {
    hasListeners(): boolean;
  };
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <DragSnapView
        axis="either"
        detents={[0, 300]}
        index={0}
        canDismiss={false}
        isReduceMotion={false}
        isEnabled
        isRTL={false}
        isScrollHandoff={false}
        metrics={metrics}
        x={x}
        y={y}
        progress={progress}
      />,
      {createNodeMock: () => ({})},
    );
  });
  expect(event).not.toHaveBeenCalled();
  expect(attach).toHaveBeenCalledTimes(1);
  expect(attach.mock.calls[0]![1]).toBe('onDragFrame');
  expect(attach.mock.calls[0]![2]).toEqual([{nativeEvent: {x, y, progress}}]);
  for (const value of [x, y, progress]) {
    expect(value.__isNative).toBe(true);
    expect(value.hasListeners()).toBe(false);
  }
  const host = tree.root.findAll(node => node.type === (DRAG_SNAP as never));
  expect(host.length).toBe(1);
  expect(host[0]!.props.onDragFrame).toBeUndefined();
  // New values re-attach (the old mapping detached first); unmount detaches.
  const detach = jest.fn();
  attach.mockImplementation(() => ({detach}) as never);
  const y2 = new Animated.Value(0);
  act(() =>
    tree.update(
      <DragSnapView
        axis="vertical"
        detents={[0, 300]}
        index={0}
        canDismiss={false}
        isReduceMotion={false}
        isEnabled
        isRTL={false}
        isScrollHandoff={false}
        metrics={metrics}
        y={y2}
      />,
    ),
  );
  expect(attach).toHaveBeenCalledTimes(2);
  act(() => tree.unmount());
  expect(detach).toHaveBeenCalledTimes(1);
  attach.mockRestore();
  event.mockRestore();
});
