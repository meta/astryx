// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native drag-and-snap view behind the library's `gestures` engine (platform/gestures `NativeDragSnapProps`): the
 * AstryxDragSnap host, its frame event mapped into the component's Animated.Values by Animated's native driver, its
 * milestone events turned into the seam's callbacks, and `snapTo`/`placeAt` forwarded to the native commands.
 */
import React from 'react';
import {Animated, View} from 'react-native';
import type {HostComponent, HostInstance} from 'react-native';
import type {
  DragSnapEdges,
  DragSnapLockedAxis,
  DragSnapState,
  NativeDragSnapHandle,
  NativeDragSnapProps,
} from '../index';
import type {
  DragDismissEvent,
  DragSnapEvent,
  DragStateEvent,
  DragThresholdEvent,
  NativeProps as DragSnapHostProps,
} from '../specs/controls/AstryxDragSnapNativeComponent';
import {AstryxPlatform} from '../index';
import {NATIVE_DRAG_SNAP_NAME, registerTestingReset} from '../host';
import {accessibilityOf} from '../accessibilityForward';
import {controlsHandles} from './handles';
import {useNativeFrameEvent} from './nativeFrameEvent';
import {reportUnknownProps} from '../warnings';

export interface NativeDragSnapCommands {
  snapTo(view: HostInstance, index: number, animated: boolean): void;
  placeAt(view: HostInstance, position: number, index: number): void;
}

/** A dismiss line as the bridge carries it: NaN (none) becomes ±1e9, beyond any reach. */
const NONE = 1e9;
const line = (value: number, sign: 1 | -1) =>
  Number.isFinite(value) ? value : sign * NONE;
const HELD: DragSnapEdges = {
  before: 0,
  after: 0,
  dismissBefore: Number.NaN,
  dismissAfter: Number.NaN,
};
/** No timed-move easing (moveDuration 0 ignores it); one array so a re-render sends the same prop. */
const MOVE_EASING_NONE: readonly number[] = [];
const axisOf = (axis: string): DragSnapLockedAxis => (axis === 'x' ? 'x' : 'y');
const stateOf = (state: string): DragSnapState =>
  state === 'dragging' || state === 'settling' ? state : 'idle';
/** The driven values' own consumer: an empty, untouchable, hidden view out of the layout (it draws nothing). */
const KEEP_ALIVE = {
  position: 'absolute',
  left: 0,
  top: 0,
  width: 0,
  height: 0,
  opacity: 0,
  pointerEvents: 'none',
} as const;
/** @internal The keep-alive view's test id (tests find and skip it). */
export const KEEP_ALIVE_TEST_ID = 'astryx-drag-snap-keep-alive';

export function createNativeDragSnap(
  Host: HostComponent<DragSnapHostProps>,
  commands: NativeDragSnapCommands,
): React.ComponentType<NativeDragSnapProps> {
  const AnimatedHost = Animated.createAnimatedComponent(Host);
  function NativeDragSnap({
    axis,
    detents,
    index,
    vertical = HELD,
    horizontal = HELD,
    canDismiss,
    isReduceMotion,
    isEnabled,
    isRTL,
    isScrollHandoff,
    metrics,
    x,
    y,
    progress,
    onDragStateChange,
    onSnap,
    onDismiss,
    onDismissAttempt,
    onThresholdCross,
    ref,
    onLayout,
    style,
    testID,
    children,
    ...rest
  }: NativeDragSnapProps): React.JSX.Element {
    const host = React.useRef<HostInstance>(null);
    // The handle comes through `ref` (React 19: a prop).
    let handle = ref;
    React.useImperativeHandle<NativeDragSnapHandle, NativeDragSnapHandle>(
      handle,
      () => ({
        // One options object per command.
        snapTo: (
          toOrOptions:
            number | {readonly index: number; readonly isAnimated?: boolean},
          positionalIsAnimated: boolean = true,
        ) => {
          const to =
            typeof toOrOptions === 'number' ? toOrOptions : toOrOptions.index;
          const isAnimated =
            typeof toOrOptions === 'number'
              ? positionalIsAnimated
              : (toOrOptions.isAnimated ?? true);
          if (host.current) {
            commands.snapTo(host.current, to, isAnimated);
          }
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
          const at =
            typeof positionOrOptions === 'number'
              ? (positionalIndex ?? 0)
              : positionOrOptions.index;
          if (host.current) {
            commands.placeAt(host.current, position, at);
          }
        },
      }),
      [],
    );
    // Every frame drives the given values on the UI thread: no frame needs JavaScript (attached natively, never an
    // `Animated.event` prop: nativeFrameEvent). The
    // values' JavaScript copies keep the last value JavaScript gave them; nothing here reads them during a drag.
    const frameMapping = React.useMemo(() => {
      if (!x && !y && !progress) {
        return null;
      }
      const mapping: Record<string, Animated.Value> = {};
      if (x) {
        mapping.x = x;
      }
      if (y) {
        mapping.y = y;
      }
      if (progress) {
        mapping.progress = progress;
      }
      return mapping;
    }, [x, y, progress]);
    useNativeFrameEvent(host, 'onDragFrame', frameMapping);
    // The frame event targets each value's native node by the tag it had when the event attached. React Native drops
    // a value's native node when its last consumer detaches, and a consumer mounted later gets a new node: the event
    // (and any spring a snap starts before then) would drive the dropped one. This view keeps one consumer of each
    // driven value for the drag view's life, so the node and its tag stay put whatever the caller mounts.
    const keepAlive = React.useMemo(() => {
      const transform: Array<
        {translateX: Animated.Value} | {translateY: Animated.Value}
      > = [];
      if (x) {
        transform.push({translateX: x});
      }
      if (y) {
        transform.push({translateY: y});
      }
      if (progress) {
        transform.push({translateX: progress});
      }
      return transform.length === 0 ? null : [KEEP_ALIVE, {transform}];
    }, [x, y, progress]);
    return (
      <AnimatedHost
        ref={host}
        style={style as never}
        {...(testID !== undefined ? {testID} : null)}
        {...(onLayout !== undefined ? {onLayout} : null)}
        {...accessibilityOf(rest)}
        dragAxis={axis}
        detents={[...detents]}
        restIndex={index}
        verticalBefore={vertical.before}
        verticalAfter={vertical.after}
        verticalDismissBefore={line(vertical.dismissBefore, -1)}
        verticalDismissAfter={line(vertical.dismissAfter, 1)}
        horizontalBefore={horizontal.before}
        horizontalAfter={horizontal.after}
        horizontalDismissBefore={line(horizontal.dismissBefore, -1)}
        horizontalDismissAfter={line(horizontal.dismissAfter, 1)}
        canDismiss={canDismiss}
        reduceMotion={isReduceMotion}
        dragEnabled={isEnabled}
        rtl={isRTL}
        scrollHandoff={isScrollHandoff}
        claim={metrics.claim}
        verticalIntent={metrics.verticalIntent}
        projectionFactor={metrics.projectionFactor}
        projectionMinTravel={metrics.projectionMinTravel}
        stepPerFling={metrics.stepPerFling}
        flickVelocity={metrics.flickVelocity}
        flickMinTravel={metrics.flickMinTravel}
        rubberDimension={metrics.rubberDimension}
        rubberCoefficient={metrics.rubberCoefficient}
        springStiffness={metrics.spring.stiffness}
        springDamping={metrics.spring.damping}
        springMass={metrics.spring.mass}
        stepFlickVelocity={metrics.stepFlickVelocity ?? 0}
        stepFlickMinTravel={metrics.stepFlickMinTravel ?? 0}
        moveDuration={metrics.move?.durationMs ?? 0}
        moveEasing={metrics.move ? [...metrics.move.easing] : MOVE_EASING_NONE}
        moveSettles={metrics.move?.isSettle ?? false}
        nearestTieHigher={metrics.nearestTie === 'higher'}
        // One object per event (principle 9); the spec's `chosen` crosses as `isChosen`.
        onDragStateChange={(event: {nativeEvent: DragStateEvent}) =>
          onDragStateChange?.({
            state: stateOf(event.nativeEvent.state),
            axis: axisOf(event.nativeEvent.axis),
          })
        }
        onDragSnap={(event: {nativeEvent: DragSnapEvent}) =>
          onSnap?.({
            index: event.nativeEvent.index,
            isChosen: event.nativeEvent.chosen,
          })
        }
        onDragDismiss={(event: {nativeEvent: DragDismissEvent}) =>
          onDismiss?.({
            axis: axisOf(event.nativeEvent.axis),
            direction: event.nativeEvent.direction < 0 ? -1 : 1,
            // dp/ms; a binary without the dismiss-velocity feature sends none.
            velocity: Number.isFinite(event.nativeEvent.velocity)
              ? event.nativeEvent.velocity
              : 0,
          })
        }
        onDragDismissAttempt={() => onDismissAttempt?.({})}
        // Revision 2: the release target changed during a drag (−1 crosses as 'dismiss').
        onDragThreshold={(event: {nativeEvent: DragThresholdEvent}) =>
          onThresholdCross?.({
            target:
              event.nativeEvent.target < 0
                ? 'dismiss'
                : event.nativeEvent.target,
            axis: axisOf(event.nativeEvent.axis),
          })
        }>
        {keepAlive !== null ? (
          <Animated.View
            style={keepAlive}
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            testID={KEEP_ALIVE_TEST_ID}
          />
        ) : null}
        {children}
      </AnimatedHost>
    );
  }
  NativeDragSnap.displayName = 'AstryxNativeDragSnap';
  return NativeDragSnap;
}

let ready: React.ComponentType<NativeDragSnapProps> | null | undefined;

/** Whether the native drag-and-snap view is linked here. */
export function isDragSnapViewAvailable(): boolean {
  return (
    controlsHandles().DragSnap != null &&
    controlsHandles().DragSnapCommands != null &&
    AstryxPlatform.isRegistered(NATIVE_DRAG_SNAP_NAME)
  );
}

/**
 * The native drag-and-snap view over this binary's host view: it moves its children between detents and reports the
 * drag; it draws nothing. Where the view is absent (the web, Jest, an app without the package) the children render in a
 * plain `View` with the same layout and accessibility props and no gesture — never dropped (the absent-view contract,
 * core's result.ts); `isDragSnapViewAvailable()` says which, so the caller runs its drawn gesture instead.
 */
export function DragSnapView(props: NativeDragSnapProps): React.JSX.Element {
  if (__DEV__) {
    reportUnknownProps('DragSnapView', props);
  }
  if (ready === undefined) {
    const Host = controlsHandles().DragSnap ?? null;
    const commands = controlsHandles().DragSnapCommands ?? null;
    ready =
      Host === null || commands === null
        ? null
        : createNativeDragSnap(Host, commands);
  }
  const Component = ready;
  if (Component === null || !isDragSnapViewAvailable()) {
    const {style, testID, onLayout, children} = props;
    return (
      <View
        style={style as never}
        {...(testID !== undefined ? {testID} : null)}
        {...(onLayout !== undefined ? {onLayout} : null)}
        {...accessibilityOf(props)}>
        {children}
      </View>
    );
  }
  return <Component {...props} />;
}

/** @internal Forgets the built component (tests swap the host). */
export function resetDragSnapViewForTesting(): void {
  ready = undefined;
}
registerTestingReset('DragSnap', resetDragSnapViewForTesting);
