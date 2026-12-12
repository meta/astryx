// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * KeyboardDockView's JavaScript side: a plain View where the native dock is not registered (Jest, web, an older
 * build), the native `AstryxKeyboardDock` with `followsKeyboard` and the change event where it is. What the dock
 * does with the keyboard is simulator evidence (the README's keyboard dock section).
 */
import React from 'react';
import {Platform, Text, UIManager, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {isKeyboardDockAvailable, KeyboardDockView} from '../index';
import {
  InternalKeyboardDockView,
  isKeyboardDockFollowingAvailable,
} from './KeyboardDockView';
import {
  KEYBOARD_DOCK_NAME,
  mockPlatform,
  resetPlatformRegistryForTesting,
} from '../testing';

afterEach(() => {
  jest.restoreAllMocks();
  resetPlatformRegistryForTesting();
});

function mount(node: React.ReactElement): renderer.ReactTestRenderer {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node);
  });
  return tree;
}

describe('KeyboardDockView', () => {
  it('is a plain View around its children where the native dock is not registered', () => {
    expect(isKeyboardDockAvailable()).toBe(false);
    const onLayout = jest.fn();
    const tree = mount(
      <KeyboardDockView
        testID="dock"
        onLayout={onLayout}
        followsKeyboard={false}>
        <Text>Composer</Text>
      </KeyboardDockView>,
    );
    const dock = tree.root.findAll(
      node => node.props.testID === 'dock' && node.type === View,
    )[0]!;
    expect(dock.props.followsKeyboard).toBeUndefined();
    expect(dock.props.onLayout).toBe(onLayout);
    expect(dock.props.collapsable).toBe(false);
    expect(
      dock.findAll(node => node.props.children === 'Composer').length,
    ).toBeGreaterThan(0);
    act(() => tree.unmount());
  });

  it('renders the native dock with followsKeyboard (default true) where it is registered, and unwraps the change event', () => {
    jest
      .spyOn(UIManager, 'hasViewManagerConfig')
      .mockImplementation(name => name === KEYBOARD_DOCK_NAME);
    resetPlatformRegistryForTesting();
    expect(isKeyboardDockAvailable()).toBe(true);
    const onChange = jest.fn();
    const tree = mount(
      <KeyboardDockView testID="dock" onKeyboardDockChange={onChange}>
        <Text>Composer</Text>
      </KeyboardDockView>,
    );
    const native = () =>
      tree.root.findAll(node => String(node.type) === KEYBOARD_DOCK_NAME)[0]!;
    expect(native().props).toMatchObject({
      followsKeyboard: true,
      collapsable: false,
      testID: 'dock',
    });
    act(() =>
      native().props.onKeyboardDockChange({
        nativeEvent: {height: 336, overlap: 336, settled: false},
      }),
    );
    expect(onChange).toHaveBeenCalledWith({
      height: 336,
      overlap: 336,
      settled: false,
    });
    act(() =>
      tree.update(
        <KeyboardDockView testID="dock" followsKeyboard={false}>
          <Text>Composer</Text>
        </KeyboardDockView>,
      ),
    );
    expect(native().props.followsKeyboard).toBe(false);
    expect(native().props.onKeyboardDockChange).toBeUndefined();
    act(() => tree.unmount());
  });

  it('animatesSideInsets (revision 4) reaches the iOS native dock only through the library-internal InternalKeyboardDockView: never from the public KeyboardDockView, never on Android', () => {
    jest
      .spyOn(UIManager, 'hasViewManagerConfig')
      .mockImplementation(name => name === KEYBOARD_DOCK_NAME);
    resetPlatformRegistryForTesting();
    const native = (tree: renderer.ReactTestRenderer) =>
      tree.root.findAll(node => String(node.type) === KEYBOARD_DOCK_NAME)[0]!;
    const internal = mount(
      <InternalKeyboardDockView testID="dock" animatesSideInsets>
        <Text>Composer</Text>
      </InternalKeyboardDockView>,
    );
    expect(native(internal).props.animatesSideInsets).toBe(true);
    act(() =>
      internal.update(
        <InternalKeyboardDockView testID="dock">
          <Text>Composer</Text>
        </InternalKeyboardDockView>,
      ),
    );
    expect(native(internal).props.animatesSideInsets).toBeUndefined();
    act(() => internal.unmount());
    const smuggled = {
      testID: 'dock',
      animatesSideInsets: true,
    } as React.ComponentProps<typeof KeyboardDockView>;
    const pub = mount(
      <KeyboardDockView {...smuggled}>
        <Text>Composer</Text>
      </KeyboardDockView>,
    );
    expect(native(pub).props.animatesSideInsets).toBeUndefined();
    act(() => pub.unmount());
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    try {
      const android = mount(
        <InternalKeyboardDockView testID="dock" animatesSideInsets>
          <Text>Composer</Text>
        </InternalKeyboardDockView>,
      );
      expect(native(android).props.animatesSideInsets).toBeUndefined();
      act(() => android.unmount());
    } finally {
      os.restore();
    }
  });

  it('is scriptable by its exported name (`views: {KeyboardDockView: true}`) and iOS-only', () => {
    mockPlatform({views: {KeyboardDockView: true}});
    expect(isKeyboardDockAvailable()).toBe(true);
    mockPlatform({views: {KeyboardDockView: false}});
    expect(isKeyboardDockAvailable()).toBe(false);
    mockPlatform({views: {KeyboardDockView: true}});
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      expect(isKeyboardDockAvailable()).toBe(false);
      // Android's dock (revision 3) follows the IME but owns no transcript: following, not the full dock.
      expect(isKeyboardDockFollowingAvailable()).toBe(true);
    } finally {
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
    }
  });

  it('Android (revision 3): renders the native dock with the laid-out and resting insets, and the transcript its downward drag hides the IME for', () => {
    jest
      .spyOn(UIManager, 'hasViewManagerConfig')
      .mockImplementation(name => name === KEYBOARD_DOCK_NAME);
    resetPlatformRegistryForTesting();
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    try {
      expect(isKeyboardDockAvailable()).toBe(false);
      expect(isKeyboardDockFollowingAvailable()).toBe(true);
      const tree = mount(
        <KeyboardDockView
          testID="dock"
          bottomInset={336}
          restingInset={48}
          transcriptNativeID="list">
          <Text>Composer</Text>
        </KeyboardDockView>,
      );
      const native = tree.root.findAll(
        node => String(node.type) === KEYBOARD_DOCK_NAME,
      )[0]!;
      expect(native.props).toMatchObject({
        followsKeyboard: true,
        bottomInset: 336,
        restingInset: 48,
      });
      expect(native.props.transcriptNativeID).toBe('list');
      act(() => tree.unmount());
    } finally {
      os.restore();
    }
  });

  it('iOS: the native dock gets no Android inset props (an iOS binary is unchanged)', () => {
    jest
      .spyOn(UIManager, 'hasViewManagerConfig')
      .mockImplementation(name => name === KEYBOARD_DOCK_NAME);
    resetPlatformRegistryForTesting();
    const os = jest.replaceProperty(Platform, 'OS', 'ios');
    try {
      const tree = mount(
        <KeyboardDockView
          testID="dock"
          bottomInset={336}
          restingInset={48}
          transcriptNativeID="list">
          <Text>Composer</Text>
        </KeyboardDockView>,
      );
      const native = tree.root.findAll(
        node => String(node.type) === KEYBOARD_DOCK_NAME,
      )[0]!;
      expect(native.props.bottomInset).toBeUndefined();
      expect(native.props.restingInset).toBeUndefined();
      expect(native.props.transcriptNativeID).toBe('list');
      act(() => tree.unmount());
    } finally {
      os.restore();
    }
  });
});
