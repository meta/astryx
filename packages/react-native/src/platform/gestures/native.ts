// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native interaction primitives the library's components use for their gestures (the swipe row, drag-and-snap, the
 * zoomable pager), read straight from the controls capability (`@astryxdesign/react-native/controls`)
 * through core's guarded loader, `AstryxPlatform.capability('controls')`: an app that did not install the package
 * bundles nothing of it and every component keeps its drawn gesture. Availability is the platform's answer
 * (`isSwipeRowViewAvailable()`, …), read at call time so a test can script it.
 */
import type React from 'react';
import {AstryxPlatform} from '../../../platform/src/platform';
import type {
  ControlsCapabilityModule,
  NativeDragSnapProps,
  NativeSwipeRowProps,
  NativeZoomPagerProps,
} from '../../../platform/src/index';

/** The three primitives, by the platform's view names without the `View`. */
export type NativeGesturePrimitive = 'SwipeRow' | 'DragSnap' | 'ZoomPager';

function controls(): ControlsCapabilityModule | null {
  return AstryxPlatform.capability('controls');
}

function safe(isAvailable: () => boolean): boolean {
  try {
    return isAvailable();
  } catch {
    return false;
  }
}

/** Whether one primitive's view is registered in this binary. */
export function isNativeGestureAvailable(
  primitive: NativeGesturePrimitive,
): boolean {
  const pkg = controls();
  if (pkg === null) {
    return false;
  }
  if (primitive === 'SwipeRow') {
    return safe(() => pkg.isSwipeRowViewAvailable());
  }
  if (primitive === 'DragSnap') {
    return safe(() => pkg.isDragSnapViewAvailable());
  }
  return safe(() => pkg.isZoomPagerViewAvailable());
}

/** The swipe-row view, when the package is installed and the view registered; else null. */
export function nativeSwipeRowView(): React.ComponentType<NativeSwipeRowProps> | null {
  return isNativeGestureAvailable('SwipeRow')
    ? ((controls()?.SwipeRowView as
        React.ComponentType<NativeSwipeRowProps> | undefined) ?? null)
    : null;
}

/** The drag-and-snap view, when the package is installed and the view registered; else null. */
export function nativeDragSnapView(): React.ComponentType<NativeDragSnapProps> | null {
  return isNativeGestureAvailable('DragSnap')
    ? ((controls()?.DragSnapView as
        React.ComponentType<NativeDragSnapProps> | undefined) ?? null)
    : null;
}

/** The zoomable pager view, when the package is installed and the view registered; else null. */
export function nativeZoomPagerView(): React.ComponentType<NativeZoomPagerProps> | null {
  return isNativeGestureAvailable('ZoomPager')
    ? ((controls()?.ZoomPagerView as
        React.ComponentType<NativeZoomPagerProps> | undefined) ?? null)
    : null;
}
