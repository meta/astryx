// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TouchShieldView's JS side: a plain View where the native shield is not registered (Jest, web, an older build), the
 * native `AstryxTouchShieldView` with `isShielding` where it is. What the shield does to touches is simulator and
 * emulator evidence (docs/showcase/inspector.md).
 */
import React from 'react';
import {Text, UIManager, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {isTouchShieldAvailable, TouchShieldView} from './index';
import {resetPlatformRegistryForTesting, TOUCH_SHIELD_NAME} from './testing';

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

describe('TouchShieldView', () => {
  it('is a plain View around its children where the native shield is not registered', () => {
    expect(isTouchShieldAvailable()).toBe(false);
    const tree = mount(
      <TouchShieldView isShielding testID="shield">
        <Text>App</Text>
      </TouchShieldView>,
    );
    const shield = tree.root.findAll(
      node => node.props.testID === 'shield' && node.type === View,
    )[0]!;
    expect(shield.props.isShielding).toBeUndefined();
    expect(
      shield.findAll(node => node.props.children === 'App').length,
    ).toBeGreaterThan(0);
    act(() => tree.unmount());
  });

  it('renders the native shield with isShielding where it is registered, on and off without a remount', () => {
    jest
      .spyOn(UIManager, 'hasViewManagerConfig')
      .mockImplementation(name => name === TOUCH_SHIELD_NAME);
    resetPlatformRegistryForTesting();
    const tree = mount(
      <TouchShieldView isShielding={false} testID="shield">
        <Text>App</Text>
      </TouchShieldView>,
    );
    const native = () =>
      tree.root.findAll(node => String(node.type) === TOUCH_SHIELD_NAME)[0]!;
    expect(native().props).toMatchObject({
      isShielding: false,
      collapsable: false,
      testID: 'shield',
    });
    const app = tree.root.findAll(node => node.props.children === 'App')[0]!
      .instance;
    act(() =>
      tree.update(
        <TouchShieldView isShielding testID="shield">
          <Text>App</Text>
        </TouchShieldView>,
      ),
    );
    expect(native().props.isShielding).toBe(true);
    expect(
      tree.root.findAll(node => node.props.children === 'App')[0]!.instance,
    ).toBe(app);
    act(() => tree.unmount());
  });
});
