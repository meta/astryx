// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The absent-view contract (src/result.ts, "Views share one more reason") on core's own views: a wrapping view
 * (`MaterialView`, `GlassContainerView`, `NativeScrollEdgeView`, `NativeGlassView`) renders its children in a plain `View` where the native view is absent; a leaf view (`SymbolView`)
 * renders its `fallback` and reports `onError({reason: 'no-native-view'})` once per mount. Render-model facts with the
 * native registry scripted; the pod's views are simulator evidence.
 */
import React from 'react';
import {Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {
  GLASS_CONTAINER_VIEW_NAME,
  GlassContainerView,
} from './material/GlassContainerView';
import {GLASS_VIEW_NAME, NativeGlassView} from './material/NativeGlassView';
import {
  MaterialView,
  MATERIAL_VIEW_NAME,
  supportsMaterialVariant,
} from './material/MaterialView';
import {
  SCROLL_EDGE_VIEW_NAME,
  NativeScrollEdgeView,
} from './material/NativeScrollEdgeView';
import {SymbolView, SYMBOL_VIEW_NAME} from './symbols/SymbolView';
import {
  resetPlatformForTesting,
  setNativeForTesting,
  setViewRegisteredForTesting,
} from './testing';

const mounted: renderer.ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  resetPlatformForTesting();
});

function mount(node: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node);
  });
  mounted.push(tree);
  return tree;
}

test('MaterialView without its native view renders its children in a plain View (layout props kept, nothing dropped)', () => {
  setNativeForTesting({MaterialView: null});
  setViewRegisteredForTesting(MATERIAL_VIEW_NAME, false);
  const tree = mount(
    <MaterialView
      variant="glass"
      intensity="regular"
      appearance="light"
      cornerRadius={12}
      testID="glass"
      style={{padding: 4}}>
      <Text>content</Text>
    </MaterialView>,
  );
  const host = tree.root.findByType(View);
  expect(host.props.testID).toBe('glass');
  expect(host.props.style).toEqual([{padding: 4}, {borderRadius: 12}]);
  expect(host.props.variant).toBeUndefined();
  expect(tree.root.findByType(Text).props.children).toBe('content');
  // `MaterialView.supports(variant)` is the probe (false here); `supportsMaterialVariant` is its deprecated alias.
  expect(MaterialView.supports('glass')).toBe(false);
  expect(supportsMaterialVariant('blur')).toBe(false);
});

test('GlassContainerView without its native view renders its children in a plain View (layout props kept)', () => {
  setNativeForTesting({GlassContainer: null});
  setViewRegisteredForTesting(GLASS_CONTAINER_VIEW_NAME, false);
  const tree = mount(
    <GlassContainerView spacing={12} testID="group" style={{gap: 8}}>
      <Text>a</Text>
      <Text>b</Text>
    </GlassContainerView>,
  );
  const host = tree.root.findByType(View);
  expect(host.props).toMatchObject({testID: 'group', style: {gap: 8}});
  expect(host.props.spacing).toBeUndefined();
  expect(
    tree.root.findAllByType(Text).map(node => node.props.children),
  ).toEqual(['a', 'b']);
});

test('NativeScrollEdgeView without its native view renders the bar in a plain View (layout and accessibility props kept)', () => {
  setNativeForTesting({ScrollEdge: null});
  setViewRegisteredForTesting(SCROLL_EDGE_VIEW_NAME, false);
  const tree = mount(
    <NativeScrollEdgeView
      edge="bottom"
      effect="hard"
      scrollViewNativeID="list"
      testID="bar"
      accessibilityLabel="Toolbar"
      style={{padding: 4}}>
      <Text>bar</Text>
    </NativeScrollEdgeView>,
  );
  const host = tree.root.findByType(View);
  expect(host.props).toMatchObject({
    testID: 'bar',
    accessibilityLabel: 'Toolbar',
    style: {padding: 4},
  });
  expect(host.props.effect).toBeUndefined();
  expect(host.props.scrollViewNativeID).toBeUndefined();
  expect(tree.root.findByType(Text).props.children).toBe('bar');
});

test('NativeGlassView without its native view renders its children in a plain View (layout props kept, glass props dropped)', () => {
  setNativeForTesting({GlassView: null});
  setViewRegisteredForTesting(GLASS_VIEW_NAME, false);
  const tree = mount(
    <NativeGlassView
      interactive
      cornerRadius={14}
      tint="red"
      testID="glass"
      style={{padding: 4}}>
      <Text>content</Text>
    </NativeGlassView>,
  );
  const host = tree.root.findByType(View);
  expect(host.props.testID).toBe('glass');
  expect(host.props.style).toEqual([{padding: 4}, {borderRadius: 14}]);
  expect(host.props.interactive).toBeUndefined();
  expect(host.props.glassTint).toBeUndefined();
  expect(tree.root.findByType(Text).props.children).toBe('content');
});

test('SymbolView without its native view renders its fallback and reports no-native-view once', () => {
  setNativeForTesting({SymbolView: null});
  setViewRegisteredForTesting(SYMBOL_VIEW_NAME, false);
  const onError = jest.fn();
  const tree = mount(
    <SymbolView
      symbolName="star.fill"
      size={16}
      color="black"
      onError={onError}
      fallback={<Text>★</Text>}
    />,
  );
  expect(tree.root.findByType(Text).props.children).toBe('★');
  expect(onError).toHaveBeenCalledTimes(1);
  expect(onError).toHaveBeenCalledWith({
    ok: false,
    reason: 'no-native-view',
    message: expect.any(String),
  });
  // A re-render (a new onError identity too) does not report again; without a fallback it renders nothing.
  act(() =>
    tree.update(
      <SymbolView
        symbolName="star.fill"
        size={16}
        color="black"
        onError={jest.fn()}
      />,
    ),
  );
  expect(onError).toHaveBeenCalledTimes(1);
  expect(tree.toJSON()).toBeNull();
});
