// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native zoomable pager behind the library's `gestures` engine (platform/gestures `NativeZoomPagerProps`): the
 * AstryxZoomPager host, its frame event mapped into the component's Animated values (strip, zoom, drag, progress) by
 * Animated's native driver, its milestone events turned into the seam's callbacks, and the commands forwarded.
 */
import React from 'react';
import {Animated, View} from 'react-native';
import type {HostComponent, HostInstance} from 'react-native';
import type {
  NativeZoomPagerHandle,
  NativeZoomPagerProps,
  ZoomPoint,
  ZoomState,
} from '../index';
import type {
  NativeProps as ZoomPagerHostProps,
  PagerIndexEvent,
  PagerZoomEvent,
} from '../specs/controls/AstryxZoomPagerNativeComponent';
import {AstryxPlatform} from '../index';
import {NATIVE_ZOOM_PAGER_NAME, registerTestingReset, warnOnce} from '../host';
import {accessibilityOf} from '../accessibilityForward';
import {controlsHandles} from './handles';
import {useNativeFrameEvent} from './nativeFrameEvent';
import {
  reportUnsupportedNames,
  reportUnsupportedCall,
} from '../unsupportedNames';

export interface NativeZoomPagerCommands {
  setIndex(view: HostInstance, index: number, animated: boolean): void;
  resetZoom(view: HostInstance, animated: boolean): void;
  toggleZoom(view: HostInstance, x: number, y: number): void;
  zoomTo(
    view: HostInstance,
    scale: number,
    x: number,
    y: number,
    animated: boolean,
  ): void;
}

export function createNativeZoomPager(
  Host: HostComponent<ZoomPagerHostProps>,
  commands: NativeZoomPagerCommands,
): React.ComponentType<NativeZoomPagerProps> {
  const AnimatedHost = Animated.createAnimatedComponent(Host);
  function NativeZoomPager({
    count,
    index,
    viewport,
    contentSize,
    isRTL,
    isReduceMotion,
    isEnabled,
    metrics,
    strip,
    zoomScale,
    zoomX,
    zoomY,
    dragX,
    dragY,
    dismissProgress,
    dismissDirections,
    panRequiresTwoFingers,
    doubleTapCenters,
    decelerationRate,
    onIndexChange,
    onZoom,
    onDismiss,
    onTap,
    onSwipeUp,
    ref,
    style,
    testID,
    children,
    ...rest
  }: NativeZoomPagerProps): React.JSX.Element {
    const host = React.useRef<HostInstance>(null);
    // The handle comes through `ref` (React 19: a prop).
    let handle = ref;
    React.useImperativeHandle<NativeZoomPagerHandle, NativeZoomPagerHandle>(
      handle,
      () => ({
        // One options object per command.
        setIndex: (
          toOrOptions:
            number | {readonly index: number; readonly isAnimated?: boolean},
          positionalIsAnimated: boolean = true,
        ) => {
          if (typeof toOrOptions === 'number') {
            reportUnsupportedCall(
              'NativeZoomPagerHandle.setIndex',
              'Pass one options object: `setIndex({index, isAnimated})`.',
            );
          }
          const to =
            typeof toOrOptions === 'number' ? toOrOptions : toOrOptions.index;
          const isAnimated =
            typeof toOrOptions === 'number'
              ? positionalIsAnimated
              : (toOrOptions.isAnimated ?? true);
          if (host.current) {
            commands.setIndex(host.current, to, isAnimated);
          }
        },
        resetZoom: (options?: boolean | {readonly isAnimated?: boolean}) => {
          if (typeof options === 'boolean') {
            reportUnsupportedCall(
              'NativeZoomPagerHandle.resetZoom',
              'Pass one options object: `resetZoom({isAnimated})`.',
            );
          }
          const isAnimated =
            typeof options === 'boolean'
              ? options
              : (options?.isAnimated ?? true);
          if (host.current) {
            commands.resetZoom(host.current, isAnimated);
          }
        },
        toggleZoom: (point: ZoomPoint) => {
          if (host.current) {
            commands.toggleZoom(host.current, point.x, point.y);
          }
        },
        zoomTo: (
          zoomOrOptions:
            | ZoomState
            | {readonly zoom: ZoomState; readonly isAnimated?: boolean},
          positionalIsAnimated: boolean = true,
        ) => {
          if (!('zoom' in zoomOrOptions)) {
            reportUnsupportedCall(
              'NativeZoomPagerHandle.zoomTo',
              'Pass one options object: `zoomTo({zoom, isAnimated})`.',
            );
          }
          const zoom =
            'zoom' in zoomOrOptions ? zoomOrOptions.zoom : zoomOrOptions;
          const isAnimated =
            'zoom' in zoomOrOptions
              ? (zoomOrOptions.isAnimated ?? true)
              : positionalIsAnimated;
          if (host.current) {
            commands.zoomTo(host.current, zoom.s, zoom.x, zoom.y, isAnimated);
          }
        },
      }),
      [],
    );
    // Every frame drives the component's values on the UI thread: no frame needs JavaScript (attached natively, never an
    // `Animated.event` prop, which would add a JavaScript listener to each value: nativeFrameEvent).
    const frameMapping = React.useMemo(() => {
      const mapping: Record<string, Animated.Value> = {
        strip,
        scale: zoomScale,
        x: zoomX,
        y: zoomY,
        dragX,
        dragY,
      };
      if (dismissProgress) {
        mapping.progress = dismissProgress;
      }
      return mapping;
    }, [strip, zoomScale, zoomX, zoomY, dragX, dragY, dismissProgress]);
    useNativeFrameEvent(host, 'onPagerFrame', frameMapping);
    // The pager's gestures (page swipe, pinch, double tap, dismiss drag) need a screen-reader path: the caller's
    // `accessibilityActions` (next / previous as increment / decrement, zoom in / out, escape). Without any, the element
    // is announced adjustable and adjusts nothing — a development warning, once per pager
    // (docs/architecture/gesture-accessibility.md).
    if (
      rest.accessibilityActions === undefined ||
      rest.accessibilityActions.length === 0
    ) {
      warnOnce(
        `zoom-pager:gesture-only:${testID ?? rest.accessibilityLabel ?? ''}`,
        `NativeZoomPager${testID !== undefined ? ` "${testID}"` : ''}: no accessibilityActions, so paging and zoom are gesture-only. Pass increment/decrement (next/previous) and zoom actions with onAccessibilityAction.`,
      );
    }
    return (
      <AnimatedHost
        ref={host}
        style={style as never}
        {...(testID !== undefined ? {testID} : null)}
        // One adjustable element by default; the caller's accessibility props override and extend it.
        accessible
        accessibilityRole="adjustable"
        {...accessibilityOf(rest)}
        count={count}
        pagerIndex={index}
        viewportWidth={viewport.width}
        viewportHeight={viewport.height}
        contentWidth={contentSize.width}
        contentHeight={contentSize.height}
        rtl={isRTL}
        reduceMotion={isReduceMotion}
        pagerEnabled={isEnabled}
        zoomMax={metrics.zoomMax}
        doubleTapZoom={metrics.doubleTapZoom}
        pinchSlack={metrics.pinchSlack}
        rubber={metrics.rubber}
        pageShare={metrics.pageShare}
        pageFling={metrics.pageFling}
        dismissDistance={metrics.dismissDistance}
        dismissFling={metrics.dismissFling}
        dismissRight={dismissDirections === 'downOrRight'}
        panRequiresTwoFingers={panRequiresTwoFingers === true}
        doubleTapCenters={doubleTapCenters === true}
        decelerationRate={decelerationRate === 'normal' ? 'normal' : 'fast'}
        dismissDistanceRight={metrics.dismissDistanceRight ?? 0}
        dismissFlingRight={metrics.dismissFlingRight ?? 0}
        panPageShare={metrics.panPageShare}
        slop={metrics.slop}
        doubleTapMs={metrics.doubleTapMs}
        pageMs={metrics.pageMs}
        zoomMs={metrics.zoomMs}
        // One object per event (principle 9).
        onPagerIndexChange={(event: {nativeEvent: PagerIndexEvent}) =>
          onIndexChange({index: event.nativeEvent.index})
        }
        onPagerZoom={(event: {nativeEvent: PagerZoomEvent}) =>
          onZoom?.({scale: event.nativeEvent.scale})
        }
        onPagerDismiss={() => onDismiss({})}
        onPagerTap={() => onTap?.({})}
        onPagerSwipeUp={() => onSwipeUp?.({})}>
        {children}
      </AnimatedHost>
    );
  }
  NativeZoomPager.displayName = 'AstryxNativeZoomPager';
  return NativeZoomPager;
}

let ready: React.ComponentType<NativeZoomPagerProps> | null | undefined;

/** Whether the native zoomable pager is linked here. */
export function isZoomPagerViewAvailable(): boolean {
  return (
    controlsHandles().ZoomPager != null &&
    controlsHandles().ZoomPagerCommands != null &&
    AstryxPlatform.isRegistered(NATIVE_ZOOM_PAGER_NAME)
  );
}

/**
 * The native zoomable pager over this binary's host view: it pages, zooms and dismisses its children and reports each;
 * it draws nothing. Where the view is absent (the web, Jest, an app without the package) the children render in a plain
 * `View` with the same layout and accessibility props and no gesture — never dropped (the absent-view contract, core's
 * result.ts); `isZoomPagerViewAvailable()` says which, so the caller runs its drawn pager instead.
 */
export function ZoomPagerView(props: NativeZoomPagerProps): React.JSX.Element {
  reportUnsupportedNames('NativeZoomPagerProps', props);
  if (ready === undefined) {
    const Host = controlsHandles().ZoomPager ?? null;
    const commands = controlsHandles().ZoomPagerCommands ?? null;
    ready =
      Host === null || commands === null
        ? null
        : createNativeZoomPager(Host, commands);
  }
  const Component = ready;
  if (Component === null || !isZoomPagerViewAvailable()) {
    const {style, testID, children} = props;
    return (
      <View
        style={style as never}
        {...(testID !== undefined ? {testID} : null)}
        accessible
        accessibilityRole="adjustable"
        {...accessibilityOf(props)}>
        {children}
      </View>
    );
  }
  return <Component {...props} />;
}

/** @internal Forgets the built component (tests swap the host). */
export function resetZoomPagerViewForTesting(): void {
  ready = undefined;
}
registerTestingReset('ZoomPager', resetZoomPagerViewForTesting);
