// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PhotoThumbnail's JS side: nothing (and one `no-native-view` error) where the native view is not registered; with it,
 * the native `AstryxPhotoThumbnailView` with its props and typed events (unknown error reasons become `error`). The
 * decode and cache are simulator and emulator evidence (XCTest AstryxPhotoLibraryTests, the Android JVM suite).
 */
import React from 'react';
import {Text, UIManager} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {isPhotoThumbnailAvailable, PhotoThumbnail} from './index';
import {
  PHOTO_THUMBNAIL_VIEW_COMPONENT_NAME,
  resetPlatformRegistryForTesting,
} from '../testing/index';

const manager = UIManager as {hasViewManagerConfig: (name: string) => boolean};
const original = manager.hasViewManagerConfig;
const mounted: renderer.ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  manager.hasViewManagerConfig = original;
  resetPlatformRegistryForTesting();
});

function mount(node: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node);
  });
  mounted.push(tree);
  return tree;
}

const ASSET = 'seeded-photo-1/L0/001';

test('without the native view: renders its fallback (nothing by default) and reports no-native-view once', () => {
  manager.hasViewManagerConfig = () => false;
  resetPlatformRegistryForTesting();
  expect(isPhotoThumbnailAvailable()).toBe(false);
  const onError = jest.fn();
  const tree = mount(<PhotoThumbnail assetId={ASSET} onError={onError} />);
  expect(tree.toJSON()).toBeNull();
  expect(onError).toHaveBeenCalledTimes(1);
  expect(onError).toHaveBeenCalledWith({
    ok: false,
    reason: 'no-native-view',
    message: expect.any(String),
  });
  act(() =>
    tree.update(
      <PhotoThumbnail
        assetId={ASSET}
        onError={onError}
        fallback={<Text>No photo</Text>}
      />,
    ),
  );
  expect(tree.root.findByType(Text).props.children).toBe('No photo');
  expect(onError).toHaveBeenCalledTimes(1);
});

test('with the native view: props cross with their defaults; events arrive typed', () => {
  manager.hasViewManagerConfig = name =>
    name === PHOTO_THUMBNAIL_VIEW_COMPONENT_NAME;
  resetPlatformRegistryForTesting();
  expect(isPhotoThumbnailAvailable()).toBe(true);
  const onLoad = jest.fn();
  const onError = jest.fn();
  const tree = mount(
    <PhotoThumbnail
      assetId={ASSET}
      onLoad={onLoad}
      onError={onError}
      accessibilityLabel="Photo"
    />,
  );
  const host = tree.root.findAll(
    node =>
      node.props.assetId === ASSET &&
      typeof node.props.onThumbnailLoad === 'function',
  )[0]!;
  expect(host.props).toMatchObject({
    assetId: ASSET,
    contentMode: 'cover',
    accessibilityLabel: 'Photo',
  });
  act(() =>
    host.props.onThumbnailLoad({nativeEvent: {width: 360, height: 270}}),
  );
  act(() =>
    host.props.onThumbnailError({
      nativeEvent: {reason: 'missing', message: 'Gone'},
    }),
  );
  act(() =>
    host.props.onThumbnailError({
      nativeEvent: {reason: 'gremlins', message: ''},
    }),
  );
  act(() =>
    host.props.onThumbnailError({
      nativeEvent: {reason: 'not-allowed', message: 'blocked by the host'},
    }),
  );
  expect(onLoad).toHaveBeenCalledWith({width: 360, height: 270});
  expect(onError).toHaveBeenNthCalledWith(1, {
    ok: false,
    reason: 'missing',
    message: 'Gone',
  });
  expect(onError).toHaveBeenNthCalledWith(2, {ok: false, reason: 'error'});
  expect(onError).toHaveBeenNthCalledWith(3, {
    ok: false,
    reason: 'not-allowed',
    message: 'blocked by the host',
  });
  const contain = mount(
    <PhotoThumbnail assetId={ASSET} contentMode="contain" />,
  );
  expect(
    contain.root.findAll(
      node =>
        node.props.assetId === ASSET && node.props.contentMode === 'contain',
    ).length,
  ).toBeGreaterThan(0);
});
