// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The gesture hosts' per-frame events reach Animated's native driver only (native-driven motion never runs
 * JavaScript per frame). An `Animated.event` prop on an animated component adds a no-op JavaScript
 * listener to each value it maps (React Native's createAnimatedPropsHook, addListenersToPropsValue), and the native
 * driver then sends every frame's value to JavaScript (onAnimatedValueUpdate) and re-renders the host through a 48 ms
 * timer. The swipe row and the zoom pager (like the drag snap and pan-zoom, tested beside them) attach their frame
 * event natively instead: the driven values turn native with no listener, the host gets no frame handler, the
 * milestone handlers stay, and new values re-attach (the old mapping detached). Render-model facts on React Native's
 * Animated with its native module mocked (the preset's); the native views are not run here.
 */
import React from 'react';
import {Animated} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {SwipeRowMetrics, ZoomPagerMetrics} from '../index';
import {SwipeRowView} from './NativeSwipeRow';
import {ZoomPagerView} from './NativeZoomPager';
import {
  resetPlatformForTesting,
  setViewRegisteredForTesting,
} from '../testing/index';
import {setNativeForTesting} from '../nativeHandles';

// The test renderer's host nodes carry no native tag; hand the frame event's attach one (the native module is the
// preset's mock, so nothing is sent anywhere).
jest.mock('react-native/Libraries/ReactNative/RendererProxy', () => ({
  ...jest.requireActual('react-native/Libraries/ReactNative/RendererProxy'),
  findNodeHandle: () => 7,
}));

type Internal = Animated.Value & {__isNative: boolean; hasListeners(): boolean};

const SWIPE_ROW = 'AstryxSwipeRow';
const ZOOM_PAGER = 'AstryxZoomPager';
const spring = {stiffness: 300, damping: 30, mass: 1};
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
const pagerMetrics: ZoomPagerMetrics = {
  zoomMax: 4,
  doubleTapZoom: 2.5,
  pinchSlack: 0.6,
  rubber: 0.35,
  pageShare: 0.18,
  pageFling: 0.45,
  dismissDistance: 96,
  dismissFling: 0.6,
  panPageShare: 0.22,
  dragMinScale: 0.55,
  slop: 8,
  doubleTapMs: 260,
  pageMs: 300,
  zoomMs: 250,
};
const ACTIONS = [{name: 'increment'}, {name: 'decrement'}];

afterEach(() => {
  jest.restoreAllMocks();
  resetPlatformForTesting();
});

const value = (at = 0) => new Animated.Value(at) as Internal;
const hostOf = (tree: renderer.ReactTestRenderer, name: string) =>
  tree.root.findAll(node => String(node.type) === name)[0]!;

test('the swipe row maps its frame natively: no Animated.event, no listener on the offset, no host frame handler', () => {
  setNativeForTesting({
    SwipeRow: SWIPE_ROW as never,
    SwipeRowCommands: {snapTo: jest.fn()},
  });
  setViewRegisteredForTesting(SWIPE_ROW, true);
  const attach = jest.spyOn(Animated, 'attachNativeEvent');
  const event = jest.spyOn(Animated, 'event');
  const offset = value();
  const row = (o: Animated.Value) => (
    <SwipeRowView
      leadingWidth={80}
      trailingWidth={80}
      behavior="reveal"
      isRTL={false}
      isReduceMotion={false}
      isEnabled
      metrics={swipeMetrics}
      offset={o}
      onBegin={jest.fn()}
      onThreshold={jest.fn()}
      onSettle={jest.fn()}
      onCommit={jest.fn()}
    />
  );
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(row(offset), {createNodeMock: () => ({})});
  });
  expect(event).not.toHaveBeenCalled();
  expect(attach).toHaveBeenCalledTimes(1);
  expect(attach.mock.calls[0]![1]).toBe('onSwipeFrame');
  expect(attach.mock.calls[0]![2]).toEqual([{nativeEvent: {offset}}]);
  expect(offset.__isNative).toBe(true);
  expect(offset.hasListeners()).toBe(false);
  const props = hostOf(tree, SWIPE_ROW).props;
  expect(props.onSwipeFrame).toBeUndefined();
  for (const name of [
    'onSwipeBegin',
    'onSwipeThreshold',
    'onSwipeSettle',
    'onSwipeCommit',
  ]) {
    expect(typeof props[name]).toBe('function');
  }
  // A new offset re-attaches (the old mapping detached first); unmount detaches.
  const detach = jest.fn();
  attach.mockImplementation(() => ({detach}) as never);
  act(() => tree.update(row(value())));
  expect(attach).toHaveBeenCalledTimes(2);
  act(() => tree.unmount());
  expect(detach).toHaveBeenCalledTimes(1);
});

test('the zoom pager maps its frame natively: no Animated.event, no listener on its values, no host frame handler', () => {
  setNativeForTesting({
    ZoomPager: ZOOM_PAGER as never,
    ZoomPagerCommands: {
      setIndex: jest.fn(),
      resetZoom: jest.fn(),
      toggleZoom: jest.fn(),
      zoomTo: jest.fn(),
    },
  });
  setViewRegisteredForTesting(ZOOM_PAGER, true);
  const attach = jest.spyOn(Animated, 'attachNativeEvent');
  const event = jest.spyOn(Animated, 'event');
  const values = {
    strip: value(),
    zoomScale: value(1),
    zoomX: value(),
    zoomY: value(),
    dragX: value(),
    dragY: value(),
  };
  const progress = value();
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <ZoomPagerView
        count={3}
        index={0}
        viewport={{width: 400, height: 800}}
        contentSize={{width: 400, height: 300}}
        isRTL={false}
        isReduceMotion={false}
        isEnabled
        metrics={pagerMetrics}
        dismissProgress={progress}
        {...values}
        onIndexChange={jest.fn()}
        onDismiss={jest.fn()}
        accessibilityActions={ACTIONS}
      />,
      {createNodeMock: () => ({})},
    );
  });
  expect(event).not.toHaveBeenCalled();
  expect(attach).toHaveBeenCalledTimes(1);
  expect(attach.mock.calls[0]![1]).toBe('onPagerFrame');
  expect(attach.mock.calls[0]![2]).toEqual([
    {
      nativeEvent: {
        strip: values.strip,
        scale: values.zoomScale,
        x: values.zoomX,
        y: values.zoomY,
        dragX: values.dragX,
        dragY: values.dragY,
        progress,
      },
    },
  ]);
  for (const v of [...Object.values(values), progress]) {
    expect(v.__isNative).toBe(true);
    expect(v.hasListeners()).toBe(false);
  }
  const props = hostOf(tree, ZOOM_PAGER).props;
  expect(props.onPagerFrame).toBeUndefined();
  for (const name of [
    'onPagerIndexChange',
    'onPagerZoom',
    'onPagerDismiss',
    'onPagerTap',
    'onPagerSwipeUp',
  ]) {
    expect(typeof props[name]).toBe('function');
  }
  act(() => tree.unmount());
});
