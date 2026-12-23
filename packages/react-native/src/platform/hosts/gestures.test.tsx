// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native swipe row's JavaScript side (the controls package's SwipeRowView as Item reads it through
 * `useNativeSwipeRow`): the platform's probe, the host props an Item with swipe actions hands AstryxSwipeRow, the
 * milestone events turned into the library's callbacks, and snapTo forwarded to the native command. The native views
 * (iOS, Android) are not run here; the platform's handles are mocked.
 */
import React from 'react';
import {Animated, UIManager} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {Item} from '../../Item/Item';
import {AstryxProvider} from '../../theme/AstryxProvider';
import {ASTRYX_SPRINGS, springPhysics} from '../../theme/springs';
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

const SWIPE_ROW = 'AstryxSwipeRow';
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

const swipeRowCommands = {snapTo: jest.fn()};
const native = {
  haptics: null,
  clipboard: null,
  SymbolView: null,
  MaterialView: null,
  NativeButton: null,
  NativeTextField: null,
  NativeTextFieldCommands: null,
  SwipeRow: SWIPE_ROW,
  SwipeRowCommands: swipeRowCommands,
} as unknown as PlatformNative;
const registerViews = (names: string[]) =>
  jest
    .spyOn(UIManager, 'hasViewManagerConfig')
    .mockImplementation(name => names.includes(name));
const hosts = (tree: renderer.ReactTestRenderer) =>
  tree.root.findAll(node => String(node.type) === SWIPE_ROW);

function row(fired: string[] = []) {
  const entry = (label: string, hasRemoval = false) => ({
    label,
    hasRemoval,
    onActivate: () => {
      fired.push(label);
    },
  });
  withNative(native);
  return (
    <AstryxProvider mode="light">
      <Item
        id="mail"
        label="Ada"
        swipeActions={{
          leading: [entry('Unread')],
          trailing: [entry('Flag'), entry('Archive', true)],
        }}
      />
    </AstryxProvider>
  );
}

describe('native swipe row', () => {
  beforeEach(() => {
    swipeRowCommands.snapTo.mockClear();
    // The test renderer's node mocks are not native views, so Animated cannot attach a native-driver event to them: the
    // mapping itself is checked (below), not its attachment.
    jest.spyOn(Animated, 'event').mockImplementation(() => jest.fn() as never);
    jest
      .spyOn(Animated, 'attachNativeEvent')
      .mockImplementation(() => ({detach: jest.fn()}) as never);
  });

  it('is unavailable where the view is not registered, so Item keeps its drawn swipe', () => {
    registerViews([]);
    withNative(native);
    expect(isNativeGestureAvailable('SwipeRow')).toBe(false);
    expect(hosts(mount(row()))).toHaveLength(0);
  });

  it('hands AstryxSwipeRow the panels, behavior, metrics, RTL and Reduce Motion, and maps its events', () => {
    registerViews([SWIPE_ROW]);
    const tree = mount(row());
    const [host] = hosts(tree);
    expect(host).toBeDefined();
    act(() =>
      host!.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 320, height: 48}},
      }),
    );
    // The panels' entries report their widths (the native view snaps to them).
    const panelRows = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        String(node.type) !== SWIPE_ROW &&
        typeof node.props.onLayout === 'function',
    );
    for (const panel of panelRows) {
      act(() =>
        panel.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 150, height: 48}},
        }),
      );
    }
    const props = hosts(tree)[0]!.props;
    expect(props).toMatchObject({
      leadingWidth: 150,
      trailingWidth: 150,
      swipeBehavior: 'reveal',
      rtl: false,
      reduceMotion: false,
      swipeEnabled: true,
      commitPastPanel: 48,
      flingVelocity: 0.6,
      slideOutMs: 200,
      springStiffness: springPhysics(ASTRYX_SPRINGS.quick).stiffness,
      springDamping: springPhysics(ASTRYX_SPRINGS.quick).damping,
      springMass: 1,
    });
    expect(props.axisLock).toBeGreaterThan(0);
    // The frame is mapped into the row's offset natively on the host (no Animated.event prop: no JavaScript listener on
    // the offset, so no frame wakes JavaScript).
    expect(Animated.attachNativeEvent).toHaveBeenCalledWith(
      expect.anything(),
      'onSwipeFrame',
      [{nativeEvent: {offset: expect.any(Animated.Value)}}],
      undefined,
    );
    expect(props.onSwipeFrame).toBeUndefined();
    for (const name of [
      'onSwipeBegin',
      'onSwipeThreshold',
      'onSwipeSettle',
      'onSwipeCommit',
    ]) {
      expect(typeof props[name]).toBe('function');
    }
  });

  it('forwards snapTo to the native command: a commit whose entry does not hold the row out sends it back closed', () => {
    registerViews([SWIPE_ROW]);
    const fired: string[] = [];
    const tree = mount(row(fired));
    act(() =>
      hosts(tree)[0]!.props.onSwipeCommit({nativeEvent: {side: 'leading'}}),
    );
    expect(fired).toEqual(['Unread']);
    expect(swipeRowCommands.snapTo).toHaveBeenCalledWith(expect.anything(), 0);
  });

  it('an accessibility action whose entry holds the row out moves it out (snapTo 4: past the inline-start edge)', () => {
    registerViews([SWIPE_ROW]);
    const fired: string[] = [];
    const tree = mount(row(fired));
    const element = tree.root.find(
      node =>
        Array.isArray(node.props.accessibilityActions) &&
        typeof node.props.onAccessibilityAction === 'function',
    );
    act(() =>
      element.props.onAccessibilityAction({
        nativeEvent: {actionName: 'swipe-trailing-1'},
      }),
    );
    expect(fired).toEqual(['Archive']);
    expect(swipeRowCommands.snapTo).toHaveBeenCalledWith(expect.anything(), 4);
  });
});
