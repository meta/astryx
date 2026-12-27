// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * NativeGlassView's JS side: a plain View where the native glass is not registered (Jest, web, an older build); the native
 * `AstryxGlassView` with the glass props where it is. Also two probes the native work rests on:
 * - grouping depth: a NativeGlassView nested under React Native wrapper Views inside a GlassContainerView stays a descendant
 *   of the container's host (nothing in JavaScript hoists or flattens it away). Whether UIKit groups a glass effect view
 *   that is not a direct subview of the container's contentView is Simulator evidence (README "Glass view"): every
 *   AstryxGlassView's effect view is at least one level down (container contentView → AstryxGlassView → effect view);
 * - native driver: `progress` driven by a native-driver Animated value becomes a native `props` node connected to the
 *   glass view, so the native side updates the prop on the UI thread with no React render per frame.
 */
import React from 'react';
import {Animated, Platform, Text, UIManager, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';

// A recording native animated module (Jest has none, which would make Animated fall back to the JavaScript driver).
const mockNativeAnimatedCalls: Array<[string, unknown[]]> = [];
jest.mock('react-native/Libraries/Animated/NativeAnimatedModule', () => {
  const module = new Proxy(
    {},
    {
      get: (_target, key) => {
        if (key === '__esModule') {
          return true;
        }
        if (key === 'default') {
          return module;
        }
        if (
          typeof key !== 'string' ||
          key === 'queueAndExecuteBatchedOperations' ||
          key === 'then'
        ) {
          return undefined;
        }
        return (...args: unknown[]) => {
          mockNativeAnimatedCalls.push([key, args]);
          return undefined;
        };
      },
    },
  );
  return module;
});

import {
  GlassContainerView,
  NativeGlassView,
  isNativeGlassViewAvailable,
  isLiquidGlassAvailable,
} from '../index';
import {
  GLASS_CONTAINER_VIEW_NAME,
  GLASS_VIEW_NAME,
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

function register(...names: string[]): void {
  jest
    .spyOn(UIManager, 'hasViewManagerConfig')
    .mockImplementation(name => names.includes(name));
  resetPlatformRegistryForTesting();
}

const nativeGlass = (tree: renderer.ReactTestRenderer) =>
  tree.root.findAll(node => String(node.type) === GLASS_VIEW_NAME);

describe('NativeGlassView', () => {
  it('is a plain View around its children where the native glass is not registered', () => {
    expect(isNativeGlassViewAvailable()).toBe(false);
    const tree = mount(
      <NativeGlassView
        testID="glass"
        interactive
        cornerRadius="capsule"
        tint="red"
        style={{height: 40}}>
        <Text>Inside</Text>
      </NativeGlassView>,
    );
    expect(nativeGlass(tree)).toHaveLength(0);
    const plain = tree.root.findAll(
      node => node.props.testID === 'glass' && node.type === View,
    )[0]!;
    expect(plain.props.interactive).toBeUndefined();
    expect(plain.props.glassTint).toBeUndefined();
    expect(plain.props.style).toEqual([{height: 40}, {borderRadius: 9999}]);
    expect(
      plain.findAll(node => node.props.children === 'Inside').length,
    ).toBeGreaterThan(0);
    act(() => tree.unmount());
  });

  it('renders the native glass with its children inside and the glass props mapped', () => {
    register(GLASS_VIEW_NAME);
    expect(isNativeGlassViewAvailable()).toBe(true);
    const tree = mount(
      <NativeGlassView
        testID="glass"
        variant="clear"
        tint="red"
        interactive
        cornerRadius="capsule"
        materialized={false}
        animatesLayout
        intensity="thin"
        colorScheme="dark">
        <Text>Inside</Text>
      </NativeGlassView>,
    );
    const glass = nativeGlass(tree)[0]!;
    expect(glass.props).toMatchObject({
      testID: 'glass',
      variant: 'clear',
      glassTint: 'red',
      interactive: true,
      shape: 'capsule',
      materialized: false,
      animatesLayout: true,
      intensity: 'thin',
      colorScheme: 'dark',
    });
    expect(glass.props.cornerRadius).toBeUndefined();
    expect(glass.props.tint).toBeUndefined();
    expect(
      glass.findAll(node => node.props.children === 'Inside').length,
    ).toBeGreaterThan(0);
    act(() => tree.unmount());
  });

  it('isLiquidGlassAvailable: iOS 26+ with the view registered (isLiquidGlassSupported); a blur below 26, never on Android', () => {
    const version = jest.spyOn(Platform, 'Version', 'get');
    version.mockReturnValue('26.2');
    register();
    expect(isLiquidGlassAvailable()).toBe(false);
    register(GLASS_VIEW_NAME);
    expect(isLiquidGlassAvailable()).toBe(true);
    version.mockReturnValue('18.6');
    expect(isLiquidGlassAvailable()).toBe(false);
    version.mockReturnValue('26.2');
    jest.replaceProperty(Platform, 'OS', 'android');
    expect(isLiquidGlassAvailable()).toBe(false);
    expect(isNativeGlassViewAvailable()).toBe(true);
  });

  it('colorScheme: light/dark pin the native view, system (or nothing, outside a provider) is unspecified (follows the trait collection)', () => {
    register(GLASS_VIEW_NAME);
    const tree = mount(<NativeGlassView colorScheme="light" />);
    expect(nativeGlass(tree)[0]!.props.colorScheme).toBe('light');
    act(() => tree.update(<NativeGlassView colorScheme="system" />));
    expect(nativeGlass(tree)[0]!.props.colorScheme).toBe('unspecified');
    act(() => tree.update(<NativeGlassView />));
    expect(nativeGlass(tree)[0]!.props.colorScheme).toBe('unspecified');
    expect(nativeGlass(tree)[0]!.props.appearance).toBeUndefined();
    act(() => tree.unmount());
  });

  it('sends a numeric corner radius as is and leaves unset props to the native defaults', () => {
    register(GLASS_VIEW_NAME);
    const tree = mount(<NativeGlassView cornerRadius={12} />);
    const props = nativeGlass(tree)[0]!.props;
    expect(props.cornerRadius).toBe(12);
    for (const key of [
      'shape',
      'variant',
      'glassTint',
      'interactive',
      'materialized',
      'animatesLayout',
      'morphFrom',
      'morphTo',
      'progress',
    ]) {
      expect(props[key]).toBeUndefined();
    }
    act(() => tree.unmount());
  });

  it('sends a morph only with both shapes; a capsule corner is a negative radius', () => {
    register(GLASS_VIEW_NAME);
    const from = {
      x: 0,
      y: 0,
      width: 44,
      height: 44,
      cornerRadius: 'capsule' as const,
    };
    const to = {x: 0, y: 0, width: 200, height: 44, cornerRadius: 22};
    const tree = mount(
      <NativeGlassView morphFrom={from} morphTo={to} progress={0.5} />,
    );
    expect(nativeGlass(tree)[0]!.props).toMatchObject({
      morphFrom: {x: 0, y: 0, width: 44, height: 44, cornerRadius: -1},
      morphTo: {x: 0, y: 0, width: 200, height: 44, cornerRadius: 22},
      progress: 0.5,
    });
    act(() => tree.update(<NativeGlassView morphFrom={from} progress={0.5} />));
    expect(nativeGlass(tree)[0]!.props.morphFrom).toBeUndefined();
    expect(nativeGlass(tree)[0]!.props.morphTo).toBeUndefined();
    act(() => tree.unmount());
  });

  it('keeps a NativeGlassView nested under wrapper Views a descendant of the GlassContainerView host (grouping depth)', () => {
    register(GLASS_VIEW_NAME, GLASS_CONTAINER_VIEW_NAME);
    const tree = mount(
      <GlassContainerView spacing={16} testID="group">
        <View collapsable={false} testID="wrapper-outer">
          <View collapsable={false} testID="wrapper-inner">
            <NativeGlassView testID="nested" cornerRadius="capsule" />
          </View>
        </View>
        <NativeGlassView testID="direct" cornerRadius="capsule" />
      </GlassContainerView>,
    );
    const container = tree.root.findAll(
      node => String(node.type) === GLASS_CONTAINER_VIEW_NAME,
    )[0]!;
    const inContainer = container
      .findAll(node => String(node.type) === GLASS_VIEW_NAME)
      .map(node => node.props.testID);
    expect(inContainer).toEqual(['nested', 'direct']);
    // The wrappers stay between the container and the nested glass (collapsable={false} keeps their native views).
    const outer = container.findAll(
      node => node.props.testID === 'wrapper-outer' && node.type === View,
    )[0]!;
    expect(
      outer
        .findAll(node => String(node.type) === GLASS_VIEW_NAME)
        .map(node => node.props.testID),
    ).toEqual(['nested']);
    act(() => tree.unmount());
  });

  it('takes a native-driver Animated progress as a native props node connected to the glass view', () => {
    register(GLASS_VIEW_NAME);
    mockNativeAnimatedCalls.length = 0;
    const AnimatedGlass = Animated.createAnimatedComponent(NativeGlassView);
    const progress = new Animated.Value(0);
    const tree = mount(
      <AnimatedGlass
        progress={progress}
        morphFrom={{x: 0, y: 0, width: 44, height: 44, cornerRadius: 'capsule'}}
        morphTo={{x: 0, y: 0, width: 200, height: 44, cornerRadius: 'capsule'}}
      />,
    );
    act(() => {
      Animated.timing(progress, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    });
    const created = mockNativeAnimatedCalls
      .filter(([name]) => name === 'createAnimatedNode')
      .map(
        ([, args]) =>
          args as [number, {type: string; props?: Record<string, number>}],
      );
    const valueNode = created.find(([, config]) => config.type === 'value');
    const propsNode = created.find(([, config]) => config.type === 'props');
    expect(valueNode).toBeDefined();
    expect(propsNode).toBeDefined();
    expect(propsNode![1].props).toEqual({progress: valueNode![0]});
    const connected = mockNativeAnimatedCalls
      .filter(([name]) => name === 'connectAnimatedNodeToView')
      .map(([, args]) => args);
    expect(connected.some(([nodeTag]) => nodeTag === propsNode![0])).toBe(true);
    const started = mockNativeAnimatedCalls
      .filter(([name]) => name === 'startAnimatingNode')
      .map(([, args]) => args);
    expect(started.some(([, nodeTag]) => nodeTag === valueNode![0])).toBe(true);
    // The host still renders the glass with the morph (the start value is the prop React Native mounts with).
    expect(nativeGlass(tree)[0]!.props).toMatchObject({
      progress: 0,
      morphTo: {width: 200, cornerRadius: -1},
    });
    act(() => tree.unmount());
  });
});
