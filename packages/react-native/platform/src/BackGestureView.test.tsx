// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BackGestureView's JS side: a plain View where the native gesture-owner view is not registered (Jest, web, an older
 * build); the native `AstryxGestureOwnerView` owning nothing and declaring `backGesture` (default `atLeadingEdge`) where
 * it is. What the iOS stack's back-swipe gate does with the declaration is simulator evidence.
 */
import React from 'react';
import {Text, UIManager, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {BackGestureView} from './index';
import {
  GESTURE_OWNER_VIEW_NAME,
  resetPlatformRegistryForTesting,
} from './testing';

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

describe('BackGestureView', () => {
  it('is a plain View around its children where the native view is not registered', () => {
    const tree = mount(
      <BackGestureView backGesture="never" testID="frame">
        <Text>Canvas</Text>
      </BackGestureView>,
    );
    const frame = tree.root.findAll(
      node => node.props.testID === 'frame' && node.type === View,
    )[0]!;
    expect(frame.props.backGesture).toBeUndefined();
    expect(
      frame.findAll(node => node.props.children === 'Canvas').length,
    ).toBeGreaterThan(0);
    act(() => tree.unmount());
  });

  it('declares its backGesture on the native frame, owning no drag itself; atLeadingEdge by default', () => {
    jest
      .spyOn(UIManager, 'hasViewManagerConfig')
      .mockImplementation(name => name === GESTURE_OWNER_VIEW_NAME);
    resetPlatformRegistryForTesting();
    const tree = mount(
      <BackGestureView testID="frame">
        <Text>Strip</Text>
      </BackGestureView>,
    );
    const native = () =>
      tree.root.findAll(
        node => String(node.type) === GESTURE_OWNER_VIEW_NAME,
      )[0]!;
    expect(native().props).toMatchObject({
      testID: 'frame',
      backGesture: 'atLeadingEdge',
      ownsLeft: false,
      ownsRight: false,
      ownsUp: false,
      ownsDown: false,
      releasesScroll: false,
    });
    for (const value of ['always', 'never'] as const) {
      act(() =>
        tree.update(
          <BackGestureView testID="frame" backGesture={value}>
            <Text>Strip</Text>
          </BackGestureView>,
        ),
      );
      expect(native().props.backGesture).toBe(value);
    }
    act(() => tree.unmount());
  });
});
