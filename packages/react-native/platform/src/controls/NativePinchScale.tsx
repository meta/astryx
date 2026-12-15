// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native pinch source around a scroll view (`PinchScaleView`) over the AstryxPinchScaleView host: the caller's
 * `values` (scale, focalX, focalY) driven every move of a pinch by the view's `onPinchFrame` through Animated's native
 * driver (no move reaches JavaScript), a hidden consumer of the view's own keeping each driven value attached for the
 * view's life, and the begin / end events turned into one object each. The scroll view inside stops dragging while two
 * fingers are down, natively, and its content scales natively about the fingers (`isContentScaled`): the view holds that
 * scale after the end until its reset token changes, and the token moves on with every end (a state update batched with
 * whatever the caller's `onPinchEnd` sets, so the held scale goes back to 1 in the commit that carries the new layout).
 *
 * Where the view is absent (the web, Jest, an app built without the controls capability, a binary from before the view)
 * the children render in a plain `View` with the same layout and accessibility props and the pinch does nothing; on iOS
 * and Android a caller that asked for the pinch hears one development warning.
 */
import React from 'react';
import {Animated, Platform, View} from 'react-native';
import type {HostComponent, HostInstance} from 'react-native';
import type {PinchScaleValues, PinchScaleViewProps} from '../index';
import type {
  NativeProps as PinchScaleHostProps,
  PinchBeginEvent,
  PinchEndEvent,
} from '../specs/controls/AstryxPinchScaleViewNativeComponent';
import {AstryxPlatform} from '../index';
import {NATIVE_PINCH_SCALE_VIEW_NAME, registerTestingReset} from '../host';
import {accessibilityOf} from '../accessibilityForward';
import {warnOnce} from '../warnings';
import {controlsHandles} from './handles';
import {useNativeFrameEvent} from './nativeFrameEvent';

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
export const PINCH_SCALE_KEEP_ALIVE_TEST_ID = 'astryx-pinch-scale-keep-alive';

const NO_VALUES: PinchScaleValues = {};

export function createNativePinchScaleView(
  Host: HostComponent<PinchScaleHostProps>,
): React.ComponentType<PinchScaleViewProps> {
  const AnimatedHost = Animated.createAnimatedComponent(Host);
  function NativePinchScaleView(props: PinchScaleViewProps): React.JSX.Element {
    const {
      values,
      isEnabled = true,
      isContentScaled = true,
      style,
      testID,
      children,
    } = props;
    // Moves on with every pinch end, in the same React update as the caller's own (see the header).
    const [resetToken, setResetToken] = React.useState(0);
    const host = React.useRef<HostInstance>(null);
    const latest = React.useRef(props);
    latest.current = props;
    const {scale, focalX, focalY} = values ?? NO_VALUES;
    // Every move drives the given values on the UI thread: no move needs JavaScript (attached natively, never an
    // `Animated.event` prop, which would add a JavaScript listener to each value: nativeFrameEvent).
    const frameMapping = React.useMemo(() => {
      const mapping: Record<string, Animated.Value> = {};
      if (scale) {
        mapping.scale = scale;
      }
      if (focalX) {
        mapping.focalX = focalX;
      }
      if (focalY) {
        mapping.focalY = focalY;
      }
      return Object.keys(mapping).length === 0 ? null : mapping;
    }, [scale, focalX, focalY]);
    useNativeFrameEvent(host, 'onPinchFrame', frameMapping);
    // The frame event targets each value's native node by the tag it had when the event attached; React Native drops a
    // value's node when its last consumer detaches (a grid's cells remounting at a new column count), and a later
    // consumer gets a new one. This view keeps one consumer of each driven value for its life, so the node stays put.
    const keepAlive = React.useMemo(() => {
      const transform: Array<{translateX: Animated.Value}> = [];
      for (const value of [scale, focalX, focalY]) {
        if (value) {
          transform.push({translateX: value});
        }
      }
      return transform.length === 0 ? null : [KEEP_ALIVE, {transform}];
    }, [scale, focalX, focalY]);
    const onPinchBegin = React.useCallback(
      (event: {nativeEvent: PinchBeginEvent}) => {
        const e = event.nativeEvent;
        latest.current.onPinchBegin?.({focalX: e.focalX, focalY: e.focalY});
      },
      [],
    );
    const onPinchEnd = React.useCallback(
      (event: {nativeEvent: PinchEndEvent}) => {
        const e = event.nativeEvent;
        latest.current.onPinchEnd?.({
          scale: e.scale,
          focalX: e.focalX,
          focalY: e.focalY,
          velocity: e.velocity,
          isCancelled: e.cancelled,
        });
        setResetToken(token => (token + 1) % 0x7fffffff);
      },
      [],
    );
    return (
      <AnimatedHost
        ref={host as never}
        style={style}
        {...(testID !== undefined ? {testID} : null)}
        {...accessibilityOf(props)}
        pinchEnabled={isEnabled}
        framesEnabled={frameMapping !== null}
        contentScaleEnabled={isContentScaled}
        contentResetToken={resetToken}
        onPinchBegin={onPinchBegin}
        onPinchEnd={onPinchEnd}>
        {keepAlive !== null ? (
          <Animated.View
            style={keepAlive}
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            testID={PINCH_SCALE_KEEP_ALIVE_TEST_ID}
          />
        ) : null}
        {children}
      </AnimatedHost>
    );
  }
  NativePinchScaleView.displayName = 'AstryxNativePinchScaleView';
  return NativePinchScaleView;
}

/** The absent-view stand-in: the children in a plain View; the pinch does nothing (one development warning on a device). */
function PlainPinchScaleView(props: PinchScaleViewProps): React.JSX.Element {
  const {values, onPinchBegin, onPinchEnd, style, testID, children} = props;
  const asked =
    values !== undefined ||
    onPinchBegin !== undefined ||
    onPinchEnd !== undefined;
  if (asked && (Platform.OS === 'ios' || Platform.OS === 'android')) {
    warnOnce(
      'absent:AstryxPinchScaleView',
      'PinchScaleView: this app binary has no AstryxPinchScaleView (the controls capability, or a build before it), so the pinch does nothing. Rebuild the app with the current package.',
    );
  }
  return (
    <View
      style={style}
      {...(testID !== undefined ? {testID} : null)}
      {...accessibilityOf(props)}>
      {children}
    </View>
  );
}

let ready: React.ComponentType<PinchScaleViewProps> | null | undefined;

/** Whether the native pinch source is linked here. */
export function isPinchScaleViewAvailable(): boolean {
  return (
    controlsHandles().PinchScaleView != null &&
    AstryxPlatform.isRegistered(NATIVE_PINCH_SCALE_VIEW_NAME)
  );
}

/**
 * A native two-finger pinch source around a scroll view (see `PinchScaleViewProps`): a pinch-to-resize grid with no
 * JavaScript per move. Where the view is absent the children render in a plain `View` and the pinch does nothing
 * (`isPinchScaleViewAvailable()` says which).
 */
export function PinchScaleView(props: PinchScaleViewProps): React.JSX.Element {
  if (ready === undefined) {
    const Host = controlsHandles().PinchScaleView ?? null;
    ready = Host === null ? null : createNativePinchScaleView(Host);
  }
  const Component = ready;
  if (Component === null || !isPinchScaleViewAvailable()) {
    return <PlainPinchScaleView {...props} />;
  }
  return <Component {...props} />;
}

/** @internal Forgets the built component (tests swap the host). */
export function resetPinchScaleViewForTesting(): void {
  ready = undefined;
}
registerTestingReset('PinchScaleView', resetPinchScaleViewForTesting);
