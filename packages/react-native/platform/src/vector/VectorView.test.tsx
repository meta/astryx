// Copyright (c) Meta Platforms, Inc. and affiliates.

/** NativeVectorView: the native view with the serialised scene; the absent-view contract; errors as one object; AstryxVectorInfo. */
import React from 'react';
import {View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {
  mockPlatform,
  resetPlatformForTesting,
  setVectorInfoModuleForTesting,
  VECTOR_VIEW_NAME,
} from '../testing';
import type {VectorScene} from './types';
import {AstryxVectorInfo} from './vectorInfo';
import {isNativeVectorViewAvailable, NativeVectorView} from './VectorView';

const SCENE: VectorScene = {
  version: 1,
  viewBox: [0, 0, 10, 10],
  fit: 'meet',
  alignX: 0.5,
  alignY: 0.5,
  shapes: [{path: [0, 0, 0, 1, 10, 10], stroke: '#000000ff', strokeWidth: 2}],
};

afterEach(() => {
  resetPlatformForTesting();
});

const hostOf = (tree: renderer.ReactTestRenderer) =>
  tree.root.findAll(node => typeof node.props.scene === 'string')[0]!;

function render(element: React.ReactElement): renderer.ReactTestRenderer {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(element);
  });
  return tree;
}

it('is available where the view is registered and its handle is linked', () => {
  expect(VECTOR_VIEW_NAME).toBe('AstryxVectorView');
  expect(isNativeVectorViewAvailable()).toBe(false);
  mockPlatform({views: {NativeVectorView: true}});
  expect(isNativeVectorViewAvailable()).toBe(true);
  mockPlatform({native: {VectorView: null}});
  expect(isNativeVectorViewAvailable()).toBe(false);
});

it('serialises the scene once per scene object and takes no touches', () => {
  mockPlatform({views: {NativeVectorView: true}});
  const tree = render(<NativeVectorView scene={SCENE} />);
  const host = hostOf(tree);
  expect(JSON.parse(host.props.scene as string)).toEqual(SCENE);
  expect(host.props.pointerEvents).toBe('none');
  expect(host.props.accessible).toBe(false);
  expect(host.props.accessibilityElementsHidden).toBe(true);
  expect(host.props.importantForAccessibility).toBe('no-hide-descendants');
  const first = host.props.scene;
  act(() => tree.update(<NativeVectorView scene={SCENE} testID="same" />));
  expect(hostOf(tree).props.scene).toBe(first);
});

it('is one image for screen readers when it has a label, and the accessibility props given win', () => {
  mockPlatform({views: {NativeVectorView: true}});
  const labelled = hostOf(
    render(<NativeVectorView scene={SCENE} accessibilityLabel="Sales" />),
  );
  expect(labelled.props.accessible).toBe(true);
  expect(labelled.props.accessibilityRole).toBe('image');
  expect(labelled.props.accessibilityLabel).toBe('Sales');
  const overridden = hostOf(
    render(
      <NativeVectorView
        scene={SCENE}
        accessibilityLabel="Sales"
        accessibilityHint="Monthly"
        accessibilityRole="none"
        accessible={false}
        importantForAccessibility="no"
      />,
    ),
  );
  expect(overridden.props.accessibilityHint).toBe('Monthly');
  expect(overridden.props.accessibilityRole).toBe('none');
  expect(overridden.props.accessible).toBe(false);
  expect(overridden.props.importantForAccessibility).toBe('no');
});

it('reports a native read error as one object', () => {
  mockPlatform({views: {NativeVectorView: true}});
  const onError = jest.fn();
  const tree = render(<NativeVectorView scene={SCENE} onError={onError} />);
  act(() =>
    hostOf(tree).props.onVectorError({
      nativeEvent: {reason: 'too-deep', message: 'nested past 100'},
    }),
  );
  act(() =>
    hostOf(tree).props.onVectorError({
      nativeEvent: {reason: 'something-new', message: 'x'},
    }),
  );
  expect(onError.mock.calls).toEqual([
    [{ok: false, reason: 'too-deep', message: 'nested past 100'}],
    [{ok: false, reason: 'error', message: 'x'}],
  ]);
});

it('renders the fallback (default: a View with the style, accessibility props and ref) and reports no-native-view once without the view', () => {
  const onError = jest.fn();
  const ref = React.createRef<React.ComponentRef<typeof View>>();
  const tree = render(
    <NativeVectorView
      ref={ref}
      scene={SCENE}
      style={{width: 40, height: 20}}
      onError={onError}
      testID="v"
      accessibilityLabel="Sales"
    />,
  );
  expect(
    tree.root.findAll(node => typeof node.props.scene === 'string'),
  ).toHaveLength(0);
  const fallback = tree.root.findByType(View);
  expect(fallback.props.style).toEqual({width: 40, height: 20});
  expect(fallback.props.testID).toBe('v');
  expect(fallback.props.accessibilityLabel).toBe('Sales');
  expect(fallback.props.accessibilityRole).toBe('image');
  expect(fallback.props.pointerEvents).toBe('none');
  expect(ref.current).not.toBeNull();
  act(() =>
    tree.update(
      <NativeVectorView
        scene={{...SCENE}}
        style={{width: 40, height: 20}}
        onError={onError}
        testID="v"
      />,
    ),
  );
  expect(onError).toHaveBeenCalledTimes(1);
  expect(onError).toHaveBeenCalledWith({
    ok: false,
    reason: 'no-native-view',
    message: 'This build has no native vector view',
  });
  act(() => tree.update(<NativeVectorView scene={SCENE} fallback={null} />));
  expect(tree.toJSON()).toBeNull();
});

it('forwards the ref to the native view', () => {
  mockPlatform({views: {NativeVectorView: true}});
  const ref = React.createRef<any>();
  render(<NativeVectorView ref={ref} scene={SCENE} />);
  // The host component instance (the mocked native view), not the wrapper.
  expect(ref.current).not.toBeNull();
  expect(ref.current._nativeTag).toBeDefined();
});

it('draws through the linked handle', () => {
  const seen: string[] = [];
  function FakeHost(props: {scene?: string}) {
    seen.push(props.scene ?? '');
    return null;
  }
  mockPlatform({
    views: {NativeVectorView: true},
    native: {VectorView: FakeHost as never},
  });
  render(<NativeVectorView scene={SCENE} />);
  expect(seen).toHaveLength(1);
  expect(JSON.parse(seen[0]!)).toEqual(SCENE);
});

it("AstryxVectorInfo reports the binary's highest scene version, and null without the module", () => {
  expect(AstryxVectorInfo.isAvailable()).toBe(false);
  expect(AstryxVectorInfo.version()).toBeNull();
  mockPlatform({vectorInfo: 'current'});
  expect(AstryxVectorInfo.isAvailable()).toBe(true);
  expect(AstryxVectorInfo.version()).toBe(2);
  mockPlatform({vectorInfo: {getConstants: () => ({version: 1})}});
  expect(AstryxVectorInfo.version()).toBe(1);
  setVectorInfoModuleForTesting({
    getConstants: () => ({version: 'two'}),
  } as never);
  expect(AstryxVectorInfo.version()).toBeNull();
  mockPlatform({vectorInfo: 'absent'});
  expect(AstryxVectorInfo.isAvailable()).toBe(false);
});
