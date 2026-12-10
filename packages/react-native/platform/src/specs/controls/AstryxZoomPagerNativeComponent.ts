// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for AstryxZoomPager: the native zoomable pager (the gesture-view work, stage 3; the library's
 * platform/gestures/zoomPager seam). A view whose children are the component's strip and pages; it runs a full-screen
 * media pager's gestures on the UI thread — paging (interruptible, velocity snap, rubber band past the ends, RTL), pinch
 * about the fingers, double-tap zoom, a clamped and rubber-banded pan while zoomed that glides on when released (well past
 * an edge it pages),
 * drag-to-dismiss and swipe-up at 1×, taps after the double-tap window, Reduce Motion — porting the library's rules, and
 * emits every frame as `onPagerFrame` {strip, scale, x, y, dragX, dragY, progress}, which Animated's native driver maps,
 * so no frame needs JavaScript. iOS posts the frame through React Native's legacy event-dispatcher notification unless
 * the C++ Animated backend is on (as AstryxSwipeRow); Android dispatches an ordinary event. Milestones are direct events.
 * Distances dp; velocities dp/ms; durations ms.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-07. Stability:
 * exploration.
 * Version history: 1 — initial.
 */
import type * as React from 'react';
import {codegenNativeCommands, codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export type PagerFrameEvent = Readonly<{
  strip: CodegenTypes.Double;
  scale: CodegenTypes.Double;
  x: CodegenTypes.Double;
  y: CodegenTypes.Double;
  dragX: CodegenTypes.Double;
  dragY: CodegenTypes.Double;
  progress: CodegenTypes.Double;
}>;
export type PagerIndexEvent = Readonly<{index: CodegenTypes.Int32}>;
export type PagerZoomEvent = Readonly<{scale: CodegenTypes.Double}>;
export type PagerEmptyEvent = Readonly<{}>;

export interface NativeProps extends ViewProps {
  count?: CodegenTypes.WithDefault<CodegenTypes.Int32, 1>;
  pagerIndex?: CodegenTypes.WithDefault<CodegenTypes.Int32, 0>;
  viewportWidth?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  viewportHeight?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  contentWidth?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  contentHeight?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  rtl?: CodegenTypes.WithDefault<boolean, false>;
  reduceMotion?: CodegenTypes.WithDefault<boolean, false>;
  pagerEnabled?: CodegenTypes.WithDefault<boolean, true>;
  zoomMax?: CodegenTypes.WithDefault<CodegenTypes.Double, 4>;
  doubleTapZoom?: CodegenTypes.WithDefault<CodegenTypes.Double, 2.5>;
  pinchSlack?: CodegenTypes.WithDefault<CodegenTypes.Double, 0.6>;
  rubber?: CodegenTypes.WithDefault<CodegenTypes.Double, 0.35>;
  pageShare?: CodegenTypes.WithDefault<CodegenTypes.Double, 0.18>;
  pageFling?: CodegenTypes.WithDefault<CodegenTypes.Double, 0.45>;
  dismissDistance?: CodegenTypes.WithDefault<CodegenTypes.Double, 96>;
  dismissFling?: CodegenTypes.WithDefault<CodegenTypes.Double, 0.6>;
  /** A drag toward the trailing side (right; left under RTL) at 1× dismisses too, as a drag down does. */
  dismissRight?: CodegenTypes.WithDefault<boolean, false>;
  /**
   * A single-image viewer: one finger never pans or pages at any zoom; only a drag toward the
   * trailing side does anything (iOS 26+'s full-width back swipe where it can begin, else the dismissRight close, at any
   * zoom). Two fingers zoom and pan.
   */
  panRequiresTwoFingers?: CodegenTypes.WithDefault<boolean, false>;
  /**
   * A double-tap at 1× zooms into a box centred on the tap, so the tapped point moves to the centre (UIScrollView's
   * zoom(to:)), clamped at the page's edges. Default: the tapped point stays under
   * the finger.
   */
  doubleTapCenters?: CodegenTypes.WithDefault<boolean, false>;
  /** That drag's release line (dp); 0: dismissDistance. */
  dismissDistanceRight?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  /** That drag's fling (dp/ms); 0: dismissFling. Lets a viewer keep a down flick shut while a trailing-side flick closes. */
  dismissFlingRight?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  panPageShare?: CodegenTypes.WithDefault<CodegenTypes.Double, 0.22>;
  slop?: CodegenTypes.WithDefault<CodegenTypes.Double, 8>;
  doubleTapMs?: CodegenTypes.WithDefault<CodegenTypes.Double, 260>;
  pageMs?: CodegenTypes.WithDefault<CodegenTypes.Double, 300>;
  zoomMs?: CodegenTypes.WithDefault<CodegenTypes.Double, 250>;
  /**
   * A zoomed pan's release glide (revision 3): `fast` (the default, Photos') keeps 0.99 of its velocity per ms, `normal`
   * 0.998 — UIScrollView.DecelerationRate's values.
   */
  decelerationRate?: CodegenTypes.WithDefault<'normal' | 'fast', 'fast'>;
  /** Every frame (dp): for Animated's native driver, not for JavaScript. */
  onPagerFrame?: CodegenTypes.DirectEventHandler<PagerFrameEvent>;
  onPagerIndexChange?: CodegenTypes.DirectEventHandler<PagerIndexEvent>;
  onPagerZoom?: CodegenTypes.DirectEventHandler<PagerZoomEvent>;
  onPagerDismiss?: CodegenTypes.DirectEventHandler<PagerEmptyEvent>;
  onPagerTap?: CodegenTypes.DirectEventHandler<PagerEmptyEvent>;
  onPagerSwipeUp?: CodegenTypes.DirectEventHandler<PagerEmptyEvent>;
}

type NativeZoomPagerType = HostComponent<NativeProps>;

interface NativeCommands {
  setIndex: (
    viewRef: React.ElementRef<NativeZoomPagerType>,
    index: CodegenTypes.Int32,
    animated: boolean,
  ) => void;
  resetZoom: (
    viewRef: React.ElementRef<NativeZoomPagerType>,
    animated: boolean,
  ) => void;
  /** A double tap at (x, y) in viewport dp: zoom in there, or back out. */
  toggleZoom: (
    viewRef: React.ElementRef<NativeZoomPagerType>,
    x: CodegenTypes.Double,
    y: CodegenTypes.Double,
  ) => void;
  zoomTo: (
    viewRef: React.ElementRef<NativeZoomPagerType>,
    scale: CodegenTypes.Double,
    x: CodegenTypes.Double,
    y: CodegenTypes.Double,
    animated: boolean,
  ) => void;
}

export const Commands: NativeCommands = codegenNativeCommands<NativeCommands>({
  supportedCommands: ['setIndex', 'resetZoom', 'toggleZoom', 'zoomTo'],
});

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxZoomPager',
) as NativeZoomPagerType;
