// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native drag-and-snap view's JavaScript side (the controls package's DragSnapView as BottomSheet reads it through
 * `useNativeDragSnap`): per-primitive availability, the host props a drawn BottomSheet hands AstryxDragSnap (detents,
 * edges with dismiss lines as ±1e9 for none, the numbers, scroll hand-off), the frame mapped by Animated's native
 * driver, the milestone events turned into the sheet's state, and the commands. The native views (iOS, Android) are
 * not run here; the platform's handles are mocked.
 */
import React from 'react';
import {Animated, Text, UIManager} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {BottomSheet} from '../../BottomSheet/BottomSheet';
import {AstryxProvider} from '../../theme/AstryxProvider';
import {isNativeGestureAvailable} from '../gestures/native';
import type {PlatformNative} from '../../../platform/src/nativeTypes';
import {
  resetPlatformForTesting,
  resetPlatformRegistryForTesting,
} from '../../../platform/src/testing/index';
import {setNativeForTesting} from '../../../platform/src/nativeHandles';

/** Lays mocked handles over the platform's (its objects and the controls package read them at each call). */
function withNative(native: Partial<PlatformNative>) {
  setNativeForTesting(native);
  resetPlatformRegistryForTesting();
}
afterEach(() => resetPlatformForTesting());

const DRAG_SNAP = 'AstryxDragSnap';
const mounted: renderer.ReactTestRenderer[] = [];
function mount(node: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node, {createNodeMock: () => ({})});
  });
  mounted.push(tree);
  return tree;
}
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.restoreAllMocks();
});

const commands = {snapTo: jest.fn(), placeAt: jest.fn()};
const native = {
  haptics: null,
  clipboard: null,
  SymbolView: null,
  MaterialView: null,
  NativeButton: null,
  NativeTextField: null,
  NativeTextFieldCommands: null,
  DragSnap: DRAG_SNAP,
  DragSnapCommands: commands,
} as unknown as PlatformNative;
const registerViews = (names: string[]) =>
  jest
    .spyOn(UIManager, 'hasViewManagerConfig')
    .mockImplementation(name => names.includes(name));
const hosts = (tree: renderer.ReactTestRenderer) =>
  tree.root.findAll(node => String(node.type) === DRAG_SNAP);

function sheet(onOpenChange = jest.fn(), onDetentChange = jest.fn()) {
  withNative(native);
  return (
    <AstryxProvider mode="light">
      <BottomSheet
        id="s"
        label="Route"
        isOpen
        onOpenChange={onOpenChange}
        onDetentChange={onDetentChange}
        height="tall"
        snapPoints={[0.5]}
        detentIndex={0}>
        <Text>Body</Text>
      </BottomSheet>
    </AstryxProvider>
  );
}

describe('native drag-and-snap', () => {
  beforeEach(() => {
    commands.snapTo.mockClear();
    jest.spyOn(Animated, 'event').mockImplementation(() => jest.fn() as never);
    jest
      .spyOn(Animated, 'attachNativeEvent')
      .mockImplementation(() => ({detach: jest.fn()}) as never);
  });

  it('is available per primitive: unregistered, the sheet keeps its drawn drag', () => {
    registerViews([]);
    withNative(native);
    expect(isNativeGestureAvailable('DragSnap')).toBe(false);
    expect(hosts(mount(sheet()))).toHaveLength(0);
  });

  it('hands AstryxDragSnap the sheet’s detents, edges, numbers and hand-off, and maps the frame into its offset', () => {
    registerViews([DRAG_SNAP]);
    withNative(native);
    expect(isNativeGestureAvailable('DragSnap')).toBe(true);
    expect(isNativeGestureAvailable('SwipeRow')).toBe(false);
    const tree = mount(sheet());
    const [host] = hosts(tree);
    expect(host).toBeDefined();
    const props = host!.props;
    expect(props).toMatchObject({
      dragAxis: 'vertical',
      restIndex: 0,
      canDismiss: true,
      scrollHandoff: true,
      dragEnabled: true,
      stepPerFling: true,
      verticalAfter: -1,
      verticalDismissBefore: -1e9,
      horizontalDismissAfter: 1e9,
    });
    expect(props.detents).toHaveLength(2);
    expect(props.detents[0]).toBe(0);
    expect(props.verticalDismissAfter).toBeGreaterThan(props.detents[1]);
    expect(props.verticalBefore).toBeGreaterThan(0);
    expect(props.projectionFactor).toBeCloseTo(0.998 / 0.002, 3);
    // The frame is mapped natively on the host (no Animated.event prop: no JavaScript listener on the offset).
    expect(Animated.attachNativeEvent).toHaveBeenCalledWith(
      expect.anything(),
      'onDragFrame',
      [{nativeEvent: {y: expect.any(Animated.Value)}}],
      undefined,
    );
    expect(props.onDragFrame).toBeUndefined();
    for (const name of [
      'onDragStateChange',
      'onDragSnap',
      'onDragDismiss',
      'onDragDismissAttempt',
    ]) {
      expect(typeof props[name]).toBe('function');
    }
  });

  it('maps the events into the sheet: a chosen stop reports onDetentChange, a dismissal closes; height steps are snapTo', () => {
    registerViews([DRAG_SNAP]);
    const onOpenChange = jest.fn();
    const onDetentChange = jest.fn();
    const tree = mount(sheet(onOpenChange, onDetentChange));
    act(() =>
      hosts(tree)[0]!.props.onDragSnap({nativeEvent: {index: 1, chosen: true}}),
    );
    expect(onDetentChange).toHaveBeenCalledWith(1);
    expect(hosts(tree)[0]!.props.restIndex).toBe(1);
    const adjustable = tree.root.find(
      node =>
        node.props.accessibilityRole === 'adjustable' &&
        typeof node.props.onAccessibilityAction === 'function',
    );
    act(() =>
      adjustable.props.onAccessibilityAction({
        nativeEvent: {actionName: 'increment'},
      }),
    );
    expect(commands.snapTo).toHaveBeenCalledWith(expect.anything(), 0, true);
    act(() =>
      hosts(tree)[0]!.props.onDragDismiss({
        nativeEvent: {axis: 'y', direction: 1},
      }),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('the native views port the library rules and post the frame on the swipe row’s route (source check)', () => {
    const fs = jest.requireActual<typeof import('fs')>('fs');
    const path = jest.requireActual<typeof import('path')>('path');
    const ios = fs.readFileSync(
      path.join(__dirname, '../../../platform/ios/controls/AstryxDragSnap.mm'),
      'utf8',
    );
    const android = fs.readFileSync(
      path.join(
        __dirname,
        '../../../platform/android/src/controls/java/org/astryx/platform/gestures/AstryxDragSnap.kt',
      ),
      'utf8',
    );
    expect(ios).toContain(
      'RCTNotifyEventDispatcherObserversOfEvent_DEPRECATED',
    );
    expect(ios).toContain('cxxNativeAnimatedEnabled');
    expect(ios).toContain('shouldRecognizeSimultaneouslyWithGestureRecognizer');
    expect(ios).toContain('UIAccessibilityIsReduceMotionEnabled');
    expect(android).toContain('onNestedScroll');
    expect(android).toContain('onNestedPreFling');
    expect(android).toContain('NativeGestureUtil.notifyNativeGestureStarted');
    for (const source of [ios, android]) {
      expect(source).toMatch(/stepPerFling/);
      expect(source).toMatch(/projectionFactor/);
      expect(source).toMatch(/flickVelocity/);
    }
  });
});
