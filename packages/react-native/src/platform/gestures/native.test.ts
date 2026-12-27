// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The platform's gesture views as the library reads them (gestures/native.ts): each primitive is reported by its own
 * registered view, through the controls package (loaded for real; its handles mocked), so a package that keeps one
 * primitive's view and drops another's is seen as such. Guards the per-primitive probes.
 */
import {UIManager} from 'react-native';
import type {PlatformNative} from '../../../platform/src/nativeTypes';
import {
  resetPlatformForTesting,
  resetPlatformRegistryForTesting,
} from '../../../platform/src/testing/index';
import {setNativeForTesting} from '../../../platform/src/nativeHandles';
import {
  isNativeGestureAvailable,
  nativeDragSnapView,
  nativeSwipeRowView,
  nativeZoomPagerView,
} from './native';

const VIEWS = ['AstryxSwipeRow', 'AstryxDragSnap', 'AstryxZoomPager'] as const;
const PRIMITIVES = ['SwipeRow', 'DragSnap', 'ZoomPager'] as const;
const native = {
  SwipeRow: 'AstryxSwipeRow',
  SwipeRowCommands: {snapTo: jest.fn()},
  DragSnap: 'AstryxDragSnap',
  DragSnapCommands: {snapTo: jest.fn(), placeAt: jest.fn()},
  ZoomPager: 'AstryxZoomPager',
  ZoomPagerCommands: {
    setIndex: jest.fn(),
    resetZoom: jest.fn(),
    toggleZoom: jest.fn(),
    zoomTo: jest.fn(),
  },
} as unknown as PlatformNative;

// The preset's `hasViewManagerConfig` is itself a jest.fn (spyOn hands it back as is), so its implementation is set
// and put back by hand: the preset registers AndroidDrawerLayout only.
const hasViewManagerConfig = UIManager.hasViewManagerConfig as jest.Mock<
  boolean,
  [string]
>;
const registerViews = (names: readonly string[]) => {
  hasViewManagerConfig.mockImplementation(name => names.includes(name));
  resetPlatformRegistryForTesting();
};

beforeEach(() => {
  setNativeForTesting(native);
  resetPlatformRegistryForTesting();
});
afterEach(() => {
  resetPlatformForTesting();
  registerViews(['AndroidDrawerLayout']);
});

describe('the platform gesture views, every primitive together', () => {
  it('reports and provides SwipeRow, DragSnap and ZoomPager when all three views are registered', () => {
    registerViews(VIEWS);
    for (const primitive of PRIMITIVES) {
      expect(isNativeGestureAvailable(primitive)).toBe(true);
    }
    expect(nativeSwipeRowView()).not.toBeNull();
    expect(nativeDragSnapView()).not.toBeNull();
    expect(nativeZoomPagerView()).not.toBeNull();
  });

  it('reports each primitive by its own view, and provides no view for an unregistered one', () => {
    for (const only of VIEWS) {
      registerViews([only]);
      expect(
        PRIMITIVES.map(primitive => isNativeGestureAvailable(primitive)),
      ).toEqual(VIEWS.map(view => view === only));
      expect(
        [nativeSwipeRowView(), nativeDragSnapView(), nativeZoomPagerView()].map(
          view => view !== null,
        ),
      ).toEqual(VIEWS.map(view => view === only));
    }
  });

  it('nothing is registered in Jest by default: every primitive unavailable, every view null', () => {
    setNativeForTesting(undefined);
    registerViews(['AndroidDrawerLayout']);
    for (const primitive of PRIMITIVES) {
      expect(isNativeGestureAvailable(primitive)).toBe(false);
    }
    expect([
      nativeSwipeRowView(),
      nativeDragSnapView(),
      nativeZoomPagerView(),
    ]).toEqual([null, null, null]);
  });
});
