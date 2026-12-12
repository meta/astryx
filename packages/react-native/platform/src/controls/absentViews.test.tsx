// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The absent-view contract (core's result.ts, "Views share one more reason") on the controls package's views: the
 * wrapping views (`SwipeRowView`, `DragSnapView`, `ZoomPagerView`) render their children in a plain `View` where the
 * native view is absent; the leaf controls (`NativeButton`, `NativeTextField`) render their `fallback` and report
 * `onError({reason: 'no-native-view'})` once per mount. Render-model facts with the handles scripted.
 */
import React from 'react';
import {Animated, Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {
  DragSnapMetrics,
  SwipeRowMetrics,
  ZoomPagerMetrics,
} from '../index';
import {resetPlatformForTesting} from '../testing/index';
import {setNativeForTesting} from '../nativeHandles';
import {DragSnapView} from './NativeDragSnap';
import {ZoomPagerView} from './NativeZoomPager';
import {SwipeRowView} from './NativeSwipeRow';
import {NativeButton} from './NativeButton';
import {NativeTextField} from './NativeTextInput';

const mounted: renderer.ReactTestRenderer[] = [];
beforeEach(() => {
  // No native views: every handle absent (what the web, Jest and an app without the package see).
  setNativeForTesting({
    SwipeRow: null,
    SwipeRowCommands: null,
    DragSnap: null,
    DragSnapCommands: null,
    ZoomPager: null,
    ZoomPagerCommands: null,
    NativeButton: null,
    NativeTextField: null,
    NativeTextFieldCommands: null,
  });
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  resetPlatformForTesting();
});

function mount(node: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node, {createNodeMock: () => ({})});
  });
  mounted.push(tree);
  return tree;
}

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

test('SwipeRowView without its native view renders its children in a plain View with the layout props', () => {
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
      onBegin={jest.fn()}
      onThreshold={jest.fn()}
      onSettle={jest.fn()}
      onCommit={jest.fn()}
      testID="row"
      style={{height: 44}}>
      <Text>row</Text>
    </SwipeRowView>,
  );
  const host = tree.root.findByType(View);
  expect(host.props).toMatchObject({testID: 'row', style: {height: 44}});
  expect(host.props.leadingWidth).toBeUndefined();
  expect(tree.root.findByType(Text).props.children).toBe('row');
});

test('DragSnapView without its native view renders its children in a plain View with the layout and accessibility props', () => {
  const onAccessibilityEscape = jest.fn();
  const tree = mount(
    <DragSnapView
      axis="vertical"
      detents={[0, 300]}
      index={0}
      canDismiss
      isReduceMotion={false}
      isEnabled
      isRTL={false}
      isScrollHandoff={false}
      metrics={dragMetrics}
      y={new Animated.Value(0)}
      testID="sheet"
      onAccessibilityEscape={onAccessibilityEscape}>
      <Text>panel</Text>
    </DragSnapView>,
  );
  const host = tree.root.findByType(View);
  expect(host.props.testID).toBe('sheet');
  expect(host.props.onAccessibilityEscape).toBe(onAccessibilityEscape);
  expect(host.props.detents).toBeUndefined();
  expect(tree.root.findByType(Text).props.children).toBe('panel');
});

test('ZoomPagerView without its native view renders its children in a plain, adjustable View', () => {
  const values = {
    strip: new Animated.Value(0),
    zoomScale: new Animated.Value(1),
    zoomX: new Animated.Value(0),
    zoomY: new Animated.Value(0),
    dragX: new Animated.Value(0),
    dragY: new Animated.Value(0),
  };
  const tree = mount(
    <ZoomPagerView
      count={3}
      index={0}
      viewport={{width: 400, height: 800}}
      contentSize={{width: 400, height: 300}}
      isRTL={false}
      isReduceMotion={false}
      isEnabled
      metrics={pagerMetrics}
      {...values}
      onIndexChange={jest.fn()}
      onDismiss={jest.fn()}
      accessibilityLabel="Photo 1 of 3"
      testID="pager">
      <Text>pages</Text>
    </ZoomPagerView>,
  );
  const host = tree.root.findByType(View);
  expect(host.props).toMatchObject({
    testID: 'pager',
    accessible: true,
    accessibilityRole: 'adjustable',
    accessibilityLabel: 'Photo 1 of 3',
  });
  expect(host.props.count).toBeUndefined();
  expect(tree.root.findByType(Text).props.children).toBe('pages');
});

test('NativeButton without its native view renders its fallback and reports no-native-view once', () => {
  const onError = jest.fn();
  const tree = mount(
    <NativeButton
      label="Save"
      variant="primary"
      size="md"
      buttonStyle="standard"
      isLoading={false}
      isDisabled={false}
      width="content"
      tint="blue"
      tintForeground="white"
      destructiveTint="red"
      colorScheme="light"
      onPress={jest.fn()}
      accessibilityLabel="Save"
      accessibilityRole="button"
      onError={onError}
      fallback={<Text>Save</Text>}
    />,
  );
  expect(tree.root.findByType(Text).props.children).toBe('Save');
  expect(onError).toHaveBeenCalledTimes(1);
  expect(onError).toHaveBeenCalledWith({
    ok: false,
    reason: 'no-native-view',
    message: expect.any(String),
  });
  act(() =>
    tree.update(
      <NativeButton
        label="Save"
        variant="primary"
        size="md"
        buttonStyle="standard"
        isLoading={false}
        isDisabled={false}
        width="content"
        tint="blue"
        tintForeground="white"
        destructiveTint="red"
        colorScheme="light"
        onPress={jest.fn()}
        accessibilityLabel="Save"
        accessibilityRole="button"
        onError={onError}
      />,
    ),
  );
  expect(onError).toHaveBeenCalledTimes(1);
  expect(tree.toJSON()).toBeNull();
});

test('NativeTextField without its native view renders its fallback and reports no-native-view once', () => {
  const onError = jest.fn();
  const props = {
    value: '',
    onChangeText: jest.fn(),
    size: 'md' as const,
    secureTextEntry: false,
    keyboardType: 'default' as const,
    textContentType: 'none' as const,
    autoCapitalize: 'none' as const,
    autoCorrect: false,
    hasClear: false,
    isLoading: false,
    editable: true,
    isDisabled: false,
    autoFocus: false,
    tint: 'blue',
    colorScheme: 'light' as const,
    onFocus: jest.fn(),
    onBlur: jest.fn(),
    onSubmit: jest.fn(),
    accessibilityLabel: 'Name',
  };
  const tree = mount(
    <NativeTextField
      {...props}
      onError={onError}
      fallback={<Text>field</Text>}
    />,
  );
  expect(tree.root.findByType(Text).props.children).toBe('field');
  expect(onError).toHaveBeenCalledTimes(1);
  expect(onError).toHaveBeenCalledWith({
    ok: false,
    reason: 'no-native-view',
    message: expect.any(String),
  });
  act(() => tree.update(<NativeTextField {...props} onError={onError} />));
  expect(onError).toHaveBeenCalledTimes(1);
  expect(tree.toJSON()).toBeNull();
});
