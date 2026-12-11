// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Test double for the platform's gesture views (`SwipeRowView`, `DragSnapView`, `ZoomPagerView` of the controls package,
 * read through `AstryxPlatform.capability('controls')` in src/platform/gestures/native.ts; core's drag-and-drop views
 * through src/platform/gestures/dragDrop.ts' test seam): hosts that render a plain
 * View carrying the props the library hands them and record every command. Render-model facts only; the native views
 * are the platform package's. Scripted through test/nativeControls' controls-package double, so a test may install the
 * recording controls beside it.
 */
import React from 'react';
import {View} from 'react-native';
import type {ControlsCapabilityModule} from '../platform/src/index';
import {setNativeDragDropForTesting} from '../src/platform/gestures/dragDrop';
import type {
  NativeDragItemProps,
  NativeDropZoneProps,
} from '../src/platform/gestures/dragDrop';
import type {
  NativeDragSnapHandle,
  NativeDragSnapProps,
} from '../src/platform/gestures/dragSnap';
import type {
  NativeSwipeRowHandle,
  NativeSwipeRowProps,
  SwipeRowSnap,
} from '../src/platform/gestures/swipeRow';
import type {
  NativeZoomPagerHandle,
  NativeZoomPagerProps,
} from '../src/platform/gestures/zoomPager';
import {restoreControlsPackage, scriptControlsPackage} from './nativeControls';

export const RECORDED_SWIPE_ROW = 'RecordedNativeSwipeRow';
export const RECORDED_DRAG_SNAP = 'RecordedNativeDragSnap';
export const RECORDED_ZOOM_PAGER = 'RecordedNativeZoomPager';
export const RECORDED_DRAG_ITEM = 'RecordedNativeDragItem';
export const RECORDED_DROP_ZONE = 'RecordedNativeDropZone';

export interface RecordingGestures {
  /** Flip every view's probe. */
  readonly state: {available: boolean};
  /** Every snapTo the library sent, in order. */
  readonly snaps: SwipeRowSnap[];
  /** Every drag-and-snap command the library sent, in order. */
  readonly dragCommands: Array<
    | {command: 'snapTo'; index: number; animated: boolean}
    | {command: 'placeAt'; position: number; index: number}
  >;
  /** Every zoom-pager command the library sent, in order (name and arguments). */
  readonly pagerCommands: Array<{command: string; args: unknown[]}>;
  /** Puts the real controls loader and drag-and-drop views back. */
  restore(): void;
}

export function createRecordingGestures(): RecordingGestures {
  const state = {available: true};
  const snaps: SwipeRowSnap[] = [];
  function RecordedNativeSwipeRow({
    style,
    testID,
    onLayout,
    onTouchStart,
    ref,
    handleRef,
    children,
    ...props
  }: NativeSwipeRowProps): React.JSX.Element {
    // The handle takes `{index}` (D7) or, until 0.8.0, the bare index; both record the same snap.
    React.useImperativeHandle<NativeSwipeRowHandle, NativeSwipeRowHandle>(
      ref ?? handleRef,
      () => ({
        snapTo: (
          indexOrOptions: SwipeRowSnap | {readonly index: SwipeRowSnap},
        ) => {
          snaps.push(
            typeof indexOrOptions === 'number'
              ? indexOrOptions
              : indexOrOptions.index,
          );
        },
      }),
    );
    return (
      <View
        style={style}
        {...(testID !== undefined ? {testID} : null)}
        {...(onLayout !== undefined ? {onLayout} : null)}
        {...(onTouchStart !== undefined ? {onTouchStart} : null)}
        {...({hostProps: props} as object)}>
        {children}
      </View>
    );
  }
  RecordedNativeSwipeRow.displayName = RECORDED_SWIPE_ROW;
  const dragCommands: RecordingGestures['dragCommands'] = [];
  function RecordedNativeDragSnap({
    style,
    testID,
    onLayout,
    ref,
    handleRef,
    children,
    accessibilityActions,
    onAccessibilityAction,
    onAccessibilityEscape,
    ...props
  }: NativeDragSnapProps): React.JSX.Element {
    // The commands take one options object (D7) or, until 0.8.0, the positional form; both record the same command.
    React.useImperativeHandle<NativeDragSnapHandle, NativeDragSnapHandle>(
      ref ?? handleRef,
      () => ({
        snapTo: (
          indexOrOptions:
            number | {readonly index: number; readonly isAnimated?: boolean},
          positionalIsAnimated: boolean = true,
        ) => {
          const index =
            typeof indexOrOptions === 'number'
              ? indexOrOptions
              : indexOrOptions.index;
          const animated =
            typeof indexOrOptions === 'number'
              ? positionalIsAnimated
              : (indexOrOptions.isAnimated ?? true);
          dragCommands.push({command: 'snapTo', index, animated});
        },
        placeAt: (
          positionOrOptions:
            number | {readonly position: number; readonly index: number},
          positionalIndex?: number,
        ) => {
          const position =
            typeof positionOrOptions === 'number'
              ? positionOrOptions
              : positionOrOptions.position;
          const index =
            typeof positionOrOptions === 'number'
              ? (positionalIndex ?? 0)
              : positionOrOptions.index;
          dragCommands.push({command: 'placeAt', position, index});
        },
      }),
    );
    return (
      <View
        style={style as never}
        {...(testID !== undefined ? {testID} : null)}
        {...(onLayout !== undefined ? {onLayout} : null)}
        {...(accessibilityActions !== undefined
          ? {accessibilityActions}
          : null)}
        {...(onAccessibilityAction !== undefined
          ? {onAccessibilityAction}
          : null)}
        {...(onAccessibilityEscape !== undefined
          ? {onAccessibilityEscape}
          : null)}
        {...({hostProps: props} as object)}>
        {children}
      </View>
    );
  }
  RecordedNativeDragSnap.displayName = RECORDED_DRAG_SNAP;
  const pagerCommands: RecordingGestures['pagerCommands'] = [];
  function RecordedNativeZoomPager({
    style,
    testID,
    ref,
    handleRef,
    children,
    accessibilityLabel,
    accessibilityHint,
    accessibilityActions,
    onAccessibilityAction,
    onAccessibilityEscape,
    ...props
  }: NativeZoomPagerProps): React.JSX.Element {
    // Each command records its arguments as sent (the D7 options object, or the positional form until 0.8.0).
    React.useImperativeHandle<NativeZoomPagerHandle, NativeZoomPagerHandle>(
      ref ?? handleRef,
      () => ({
        setIndex: (...args: unknown[]) => {
          pagerCommands.push({command: 'setIndex', args});
        },
        resetZoom: (...args: unknown[]) => {
          pagerCommands.push({command: 'resetZoom', args});
        },
        toggleZoom: (...args: unknown[]) => {
          pagerCommands.push({command: 'toggleZoom', args});
        },
        zoomTo: (...args: unknown[]) => {
          pagerCommands.push({command: 'zoomTo', args});
        },
      }),
    );
    return (
      <View
        style={style as never}
        {...(testID !== undefined ? {testID} : null)}
        accessible
        accessibilityRole="adjustable"
        {...(accessibilityLabel !== undefined ? {accessibilityLabel} : null)}
        {...(accessibilityHint !== undefined ? {accessibilityHint} : null)}
        {...(accessibilityActions !== undefined
          ? {accessibilityActions}
          : null)}
        {...(onAccessibilityAction !== undefined
          ? {onAccessibilityAction}
          : null)}
        {...(onAccessibilityEscape !== undefined
          ? {onAccessibilityEscape}
          : null)}
        {...({hostProps: props} as object)}>
        {children}
      </View>
    );
  }
  RecordedNativeZoomPager.displayName = RECORDED_ZOOM_PAGER;
  // Drag and drop: plain Views carrying the props (`hostProps`); a test calls the callbacks as the platform would.
  function RecordedNativeDragItem({
    style,
    testID,
    onLayout,
    accessible,
    accessibilityLabel,
    accessibilityActions,
    onAccessibilityAction,
    children,
    ...props
  }: NativeDragItemProps): React.JSX.Element {
    return (
      <View
        style={style}
        {...(testID !== undefined ? {testID} : null)}
        {...(onLayout !== undefined ? {onLayout} : null)}
        {...(accessible !== undefined ? {accessible} : null)}
        {...(accessibilityLabel !== undefined ? {accessibilityLabel} : null)}
        {...(accessibilityActions !== undefined
          ? {accessibilityActions}
          : null)}
        {...(onAccessibilityAction !== undefined
          ? {onAccessibilityAction}
          : null)}
        {...({hostProps: props} as object)}>
        {children}
      </View>
    );
  }
  RecordedNativeDragItem.displayName = RECORDED_DRAG_ITEM;
  function RecordedNativeDropZone({
    style,
    testID,
    onLayout,
    accessibilityLabel,
    children,
    ...props
  }: NativeDropZoneProps): React.JSX.Element {
    return (
      <View
        style={style}
        {...(testID !== undefined ? {testID} : null)}
        {...(onLayout !== undefined ? {onLayout} : null)}
        {...(accessibilityLabel !== undefined ? {accessibilityLabel} : null)}
        {...({hostProps: props} as object)}>
        {children}
      </View>
    );
  }
  RecordedNativeDropZone.displayName = RECORDED_DROP_ZONE;
  setNativeDragDropForTesting({
    views: {DragItem: RecordedNativeDragItem, DropZone: RecordedNativeDropZone},
    isAvailable: () => state.available,
  });
  scriptControlsPackage({
    SwipeRowView:
      RecordedNativeSwipeRow as ControlsCapabilityModule['SwipeRowView'],
    isSwipeRowViewAvailable: () => state.available,
    DragSnapView:
      RecordedNativeDragSnap as ControlsCapabilityModule['DragSnapView'],
    isDragSnapViewAvailable: () => state.available,
    ZoomPagerView:
      RecordedNativeZoomPager as ControlsCapabilityModule['ZoomPagerView'],
    isZoomPagerViewAvailable: () => state.available,
  });
  const restore = (): void => {
    restoreControlsPackage();
    setNativeDragDropForTesting(undefined);
  };
  return {state, snaps, dragCommands, pagerCommands, restore};
}
