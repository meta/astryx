// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * GestureOwnerView: the touch frame of an Astryx component that owns some drag directions. Where the native component
 * is registered it renders `AstryxGestureOwnerView`, so what encloses the frame leaves it a drag in an owned direction:
 * - iOS (ios/AstryxGestureOwnerView.mm): the navigation controller's content-wide back swipe (iOS 26+) and every
 *   enclosing pan (a scroll view's, UIKit's sheet drag, the native drag-and-snap view, swipe row and zoomable pager)
 *   wait for its recognizer, which begins only for an owned direction; the screen-edge back swipe waits only for an
 *   `ownsEdge` frame (UIKit's rule: the edge swipe wins over content).
 * - Android (gestures/AstryxGestureOwnerView.kt): the native drag-and-snap view, swipe row and zoomable pager leave it
 *   the drag (they ask whether the touch went down on an owner of that direction), and enclosing scroll views are stopped
 *   from intercepting (requestDisallowInterceptTouchEvent); an `ownsEdge` frame owning a horizontal direction excludes
 *   its bounds from the system back gesture (View.setSystemGestureExclusionRects, at most 200 dp per edge).
 * Everywhere else — web, Jest, an app without the platform package — it is a plain View. React's own touch handling is
 * unchanged in every case. Simulator and emulator evidence only; not a device or support claim.
 */
import React from 'react';
import {View} from 'react-native';
import type {OwnerViewProps} from './gestureOwner/types';
import {AstryxPlatform} from './platform';
import NativeGestureOwnerView from './specs/AstryxGestureOwnerViewNativeComponent';

export const NATIVE_COMPONENT_NAME = 'AstryxGestureOwnerView';

/**
 * Retired probe switch for how the native view made the pop recognizers wait. Native code now ignores it: the pops
 * always wait through the delegate. On the `/host` entry only; not part of the public API.
 */
export type GestureOwnerStrategy = 'delegate' | 'requireToFail';

/** Whether the native component is registered (iOS or Android with the platform package linked). Read once. */
export function isGestureOwnerAvailable(): boolean {
  return AstryxPlatform.isRegistered(NATIVE_COMPONENT_NAME);
}

/** @deprecated Use `isGestureOwnerAvailable()`. Removed in 0.2.0. */
export const isNativeGestureOwnerAvailable = isGestureOwnerAvailable;

/** @deprecated The strategy is ignored (see `GestureOwnerStrategy`). Removed in 0.2.0. */
export const GestureOwnerStrategyContext =
  React.createContext<GestureOwnerStrategy>('delegate');

export interface GestureOwnerViewProps extends OwnerViewProps {
  /**
   * @deprecated Ignored: every binary makes the pop recognizers wait through the native view's delegate (a fixed
   * failure requirement on a pop recognizer cannot be undone); it was a measurement knob. Removed in 0.2.0.
   */
  readonly unstable_gestureOwnerStrategy?: GestureOwnerStrategy;
}

export function GestureOwnerView({
  owns,
  releasesScroll,
  ownsEdge,
  backGesture,
  depth: _depth,
  ref,
  children,
  unstable_gestureOwnerStrategy: _strategy,
  ...props
}: GestureOwnerViewProps): React.JSX.Element {
  if (!isGestureOwnerAvailable()) {
    return (
      <View ref={ref} {...props}>
        {children}
      </View>
    );
  }
  return (
    <NativeGestureOwnerView
      ref={ref}
      {...props}
      ownsLeft={owns.left === true}
      ownsRight={owns.right === true}
      ownsUp={owns.up === true}
      ownsDown={owns.down === true}
      releasesScroll={releasesScroll === true}
      {...(ownsEdge === true ? {ownsEdge: true} : null)}
      {...(backGesture !== undefined ? {backGesture} : null)}>
      {children}
    </NativeGestureOwnerView>
  );
}
