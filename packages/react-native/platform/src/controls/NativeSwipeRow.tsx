// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native swipe row behind the library's `gestures` engine (platform/gestures `NativeSwipeRowProps`): the
 * AstryxSwipeRow host, its frame event mapped into the component's offset by Animated's native driver, its milestone
 * events turned into the seam's callbacks and `snapTo` forwarded to the native command.
 */
import React from 'react';
import {Animated, View} from 'react-native';
import type {HostComponent, HostInstance} from 'react-native';
import type {
  NativeSwipeRowHandle,
  NativeSwipeRowProps,
  SwipeRowSide,
  SwipeRowSnap,
} from '../index';
import type {
  NativeProps as SwipeRowHostProps,
  SwipeSettleEvent,
  SwipeSideEvent,
  SwipeThresholdEvent,
} from '../specs/controls/AstryxSwipeRowNativeComponent';
import {AstryxPlatform} from '../index';
import {NATIVE_SWIPE_ROW_NAME, registerTestingReset} from '../host';
import {accessibilityOf} from '../accessibilityForward';
import {controlsHandles} from './handles';
import {useNativeFrameEvent} from './nativeFrameEvent';
import {
  reportUnsupportedNames,
  reportUnsupportedCall,
} from '../unsupportedNames';

export interface NativeSwipeRowCommands {
  snapTo(view: HostInstance, index: number): void;
}

const sideOf = (side: string): SwipeRowSide =>
  side === 'trailing' ? 'trailing' : 'leading';

export function createNativeSwipeRow(
  Host: HostComponent<SwipeRowHostProps>,
  commands: NativeSwipeRowCommands,
): React.ComponentType<NativeSwipeRowProps> {
  const AnimatedHost = Animated.createAnimatedComponent(Host);
  function NativeSwipeRow({
    leadingWidth,
    trailingWidth,
    behavior,
    isRTL,
    isReduceMotion,
    isEnabled,
    leadingDrag = 'panel',
    trailingDrag = 'panel',
    metrics,
    offset,
    onBegin,
    onThreshold,
    onSettle,
    onCommit,
    ref,
    onLayout,
    onTouchStart,
    style,
    testID,
    children,
    ...rest
  }: NativeSwipeRowProps): React.JSX.Element {
    const host = React.useRef<HostInstance>(null);
    // The handle comes through `ref` (React 19: a prop).
    let handle = ref;
    React.useImperativeHandle<NativeSwipeRowHandle, NativeSwipeRowHandle>(
      handle,
      () => ({
        // One options object: `{index}`.
        snapTo: (
          indexOrOptions: SwipeRowSnap | {readonly index: SwipeRowSnap},
        ) => {
          if (typeof indexOrOptions !== 'object') {
            reportUnsupportedCall(
              'NativeSwipeRowHandle.snapTo',
              'Pass one options object: `snapTo({index})`.',
            );
          }
          if (host.current) {
            commands.snapTo(
              host.current,
              typeof indexOrOptions === 'number'
                ? indexOrOptions
                : indexOrOptions.index,
            );
          }
        },
      }),
      [],
    );
    // Every frame of the native offset drives `offset` on the UI thread: no frame needs JavaScript (attached natively,
    // never an `Animated.event` prop, which would add a JavaScript listener to `offset`: nativeFrameEvent).
    const frameMapping = React.useMemo(() => ({offset}), [offset]);
    useNativeFrameEvent(host, 'onSwipeFrame', frameMapping);
    return (
      <AnimatedHost
        ref={host}
        style={style}
        {...(testID !== undefined ? {testID} : null)}
        {...(onLayout !== undefined ? {onLayout} : null)}
        {...(onTouchStart !== undefined ? {onTouchStart} : null)}
        {...accessibilityOf(rest)}
        leadingWidth={leadingWidth}
        trailingWidth={trailingWidth}
        swipeBehavior={behavior}
        rtl={isRTL}
        reduceMotion={isReduceMotion}
        swipeEnabled={isEnabled}
        leadingDrag={leadingDrag}
        trailingDrag={trailingDrag}
        axisLock={metrics.axisLock}
        commitPastPanel={metrics.commitPastPanel}
        commitFraction={metrics.commitFraction}
        restFraction={metrics.restFraction}
        overshootResistance={metrics.overshootResistance}
        flingVelocity={metrics.flingVelocity}
        flingMin={metrics.flingMin}
        slideOutOvershoot={metrics.slideOutOvershoot}
        slideOutMs={metrics.slideOutMs}
        springStiffness={metrics.spring.stiffness}
        springDamping={metrics.spring.damping}
        springMass={metrics.spring.mass}
        // One object per event (principle 9); the spec's `armed` crosses as `isArmed`.
        onSwipeBegin={(event: {nativeEvent: SwipeSideEvent}) =>
          onBegin({side: sideOf(event.nativeEvent.side)})
        }
        onSwipeThreshold={(event: {nativeEvent: SwipeThresholdEvent}) =>
          onThreshold({isArmed: event.nativeEvent.armed})
        }
        onSwipeSettle={(event: {nativeEvent: SwipeSettleEvent}) =>
          onSettle({index: event.nativeEvent.index as SwipeRowSnap})
        }
        onSwipeCommit={(event: {nativeEvent: SwipeSideEvent}) =>
          onCommit({side: sideOf(event.nativeEvent.side)})
        }>
        {children}
      </AnimatedHost>
    );
  }
  NativeSwipeRow.displayName = 'AstryxNativeSwipeRow';
  return NativeSwipeRow;
}

let ready: React.ComponentType<NativeSwipeRowProps> | null | undefined;

/** Whether the native swipe row is linked here. */
export function isSwipeRowViewAvailable(): boolean {
  return (
    controlsHandles().SwipeRow != null &&
    controlsHandles().SwipeRowCommands != null &&
    AstryxPlatform.isRegistered(NATIVE_SWIPE_ROW_NAME)
  );
}

/**
 * The native swipe row over this binary's host view: it moves its children (the row and its panels) and reports the
 * drag; it draws nothing. Where the view is absent (the web, Jest, an app without the package) the children render in a
 * plain `View` with the same layout and accessibility props (the row's custom actions among them) and no gesture — never
 * dropped (the absent-view contract, core's result.ts); `isSwipeRowViewAvailable()` says which, so the caller runs its
 * drawn swipe instead.
 */
export function SwipeRowView(props: NativeSwipeRowProps): React.JSX.Element {
  reportUnsupportedNames('NativeSwipeRowProps', props);
  if (ready === undefined) {
    const Host = controlsHandles().SwipeRow ?? null;
    const commands = controlsHandles().SwipeRowCommands ?? null;
    ready =
      Host === null || commands === null
        ? null
        : createNativeSwipeRow(Host, commands);
  }
  const Component = ready;
  if (Component === null || !isSwipeRowViewAvailable()) {
    const {style, testID, onLayout, onTouchStart, children} = props;
    return (
      <View
        style={style}
        {...(testID !== undefined ? {testID} : null)}
        {...(onLayout !== undefined ? {onLayout} : null)}
        {...(onTouchStart !== undefined ? {onTouchStart} : null)}
        {...accessibilityOf(props)}>
        {children}
      </View>
    );
  }
  return <Component {...props} />;
}

/** @internal Forgets the built component (tests swap the host). */
export function resetSwipeRowViewForTesting(): void {
  ready = undefined;
}
registerTestingReset('SwipeRow', resetSwipeRowViewForTesting);
