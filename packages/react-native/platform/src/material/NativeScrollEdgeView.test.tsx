// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * NativeScrollEdgeView's JS side: a plain View around the bar where the native view is not registered (Jest, Android, an
 * older build), the native `AstryxScrollEdgeView` with `edge`, `effect` and `scrollViewNativeID` where it is. What the
 * edge effect looks like is simulator evidence (the example app's Scroll edge lab).
 */
import React from 'react';
import {Platform, Text, UIManager, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {
  isNativeScrollEdgeViewAvailable,
  NativeScrollEdgeView,
  supportsScrollEdgeEffects,
} from '../index';
import {
  resetPlatformRegistryForTesting,
  SCROLL_EDGE_VIEW_NAME,
} from '../testing';
import {native as androidNative} from '../native.android';

const version = Platform.Version;

afterEach(() => {
  jest.restoreAllMocks();
  resetPlatformRegistryForTesting();
  Object.defineProperty(Platform, 'Version', {
    value: version,
    configurable: true,
  });
});

function mount(node: React.ReactElement): renderer.ReactTestRenderer {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node);
  });
  return tree;
}

function register(): void {
  jest
    .spyOn(UIManager, 'hasViewManagerConfig')
    .mockImplementation(name => name === SCROLL_EDGE_VIEW_NAME);
  resetPlatformRegistryForTesting();
}

const native = (tree: renderer.ReactTestRenderer) =>
  tree.root.findAll(node => String(node.type) === SCROLL_EDGE_VIEW_NAME);

describe('NativeScrollEdgeView', () => {
  it('is a plain View around the bar where the native view is not registered', () => {
    expect(isNativeScrollEdgeViewAvailable()).toBe(false);
    expect(supportsScrollEdgeEffects()).toBe(false);
    const tree = mount(
      <NativeScrollEdgeView
        edge="bottom"
        effect="hard"
        scrollViewNativeID="list"
        testID="bar">
        <Text>Bar</Text>
      </NativeScrollEdgeView>,
    );
    expect(native(tree)).toHaveLength(0);
    const bar = tree.root.findAll(
      node => node.props.testID === 'bar' && node.type === View,
    )[0]!;
    expect(bar.props.edge).toBeUndefined();
    expect(bar.props.scrollViewNativeID).toBeUndefined();
    expect(
      bar.findAll(node => node.props.children === 'Bar').length,
    ).toBeGreaterThan(0);
    act(() => tree.unmount());
  });

  it('renders the native view with its edge, effect and target where it is registered, keeping the bar mounted across changes', () => {
    register();
    expect(isNativeScrollEdgeViewAvailable()).toBe(true);
    const tree = mount(
      <NativeScrollEdgeView
        effect="soft"
        scrollViewNativeID="list"
        testID="bar">
        <Text>Bar</Text>
      </NativeScrollEdgeView>,
    );
    expect(native(tree)[0]!.props).toMatchObject({
      edge: 'top',
      effect: 'soft',
      scrollViewNativeID: 'list',
      collapsable: false,
      testID: 'bar',
    });
    const text = tree.root.findAll(node => node.props.children === 'Bar')[0]!
      .instance;
    act(() =>
      tree.update(
        <NativeScrollEdgeView
          edge="bottom"
          effect="hidden"
          scrollViewNativeID="list"
          testID="bar">
          <Text>Bar</Text>
        </NativeScrollEdgeView>,
      ),
    );
    expect(native(tree)[0]!.props).toMatchObject({
      edge: 'bottom',
      effect: 'hidden',
    });
    expect(
      tree.root.findAll(node => node.props.children === 'Bar')[0]!.instance,
    ).toBe(text);
    act(() => tree.unmount());
  });

  it('defaults to the top edge, the automatic effect and the nearest scroll view (no nativeID sent)', () => {
    register();
    const tree = mount(<NativeScrollEdgeView testID="bar" />);
    const props = native(tree)[0]!.props;
    expect(props).toMatchObject({edge: 'top', effect: 'automatic'});
    expect('scrollViewNativeID' in props).toBe(false);
    act(() => tree.unmount());
  });

  it('draws the effect only on iOS 26 or later', () => {
    register();
    Object.defineProperty(Platform, 'Version', {
      value: '18.6',
      configurable: true,
    });
    expect(supportsScrollEdgeEffects()).toBe(false);
    Object.defineProperty(Platform, 'Version', {
      value: '26.2',
      configurable: true,
    });
    expect(supportsScrollEdgeEffects()).toBe(true);
  });

  it("passes the bar's accessibility props, nativeID and onLayout through to the native view", () => {
    register();
    const onLayout = jest.fn();
    const tree = mount(
      <NativeScrollEdgeView
        testID="bar"
        nativeID="header"
        accessibilityRole="header"
        accessibilityLabel="Inbox"
        onLayout={onLayout}
      />,
    );
    expect(native(tree)[0]!.props).toMatchObject({
      nativeID: 'header',
      accessibilityRole: 'header',
      accessibilityLabel: 'Inbox',
      onLayout,
    });
    act(() => tree.unmount());
  });

  it("is a plain View on Android even where a view of that name is registered, keeping the bar's props", () => {
    register();
    jest.replaceProperty(Platform, 'OS', 'android');
    expect(androidNative.ScrollEdge).toBeNull();
    expect(isNativeScrollEdgeViewAvailable()).toBe(false);
    expect(supportsScrollEdgeEffects()).toBe(false);
    const tree = mount(
      <NativeScrollEdgeView
        edge="bottom"
        effect="hard"
        testID="bar"
        accessibilityLabel="Toolbar">
        <Text>Bar</Text>
      </NativeScrollEdgeView>,
    );
    expect(native(tree)).toHaveLength(0);
    const bar = tree.root.findAll(
      node => node.props.testID === 'bar' && node.type === View,
    )[0]!;
    expect(bar.props).toMatchObject({accessibilityLabel: 'Toolbar'});
    expect(bar.props.effect).toBeUndefined();
    act(() => tree.unmount());
  });
});
