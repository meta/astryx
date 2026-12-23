// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A test stand-in for React Native's ScrollView in the responder model (test/responder.ts). The jest preset mocks
 * ScrollView as a plain host view without its responder handlers, so this one restates what ScrollView.js (React Native
 * 0.88) does with the gesture responder system:
 * - it notes that a finger is down (`onTouchStart`; `onTouchEnd` / `onTouchCancel` clear it), then calls the caller's
 *   handler of the same name (as ScrollView.js does for its touch handlers and `onScroll`);
 * - a user-driven scroll event claims the touch while a finger is down (`onScrollShouldSetResponder` → `_isTouching`),
 *   in the bubble phase, after every capture handler above it — unless `disableScrollViewPanResponder` is set;
 * - once it holds the touch it hands it over only if it has seen no scroll since it became the responder
 *   (`onResponderTerminationRequest` → `!_observedScrollSinceBecomingResponder`), and every scroll event it receives
 *   counts (`onScroll`).
 * - `decelerating`: the scroll view is still moving from an earlier fling, so it takes the next touch start in the capture
 *   phase (`_handleStartShouldSetResponderCapture` → `_isAnimating()`), before any view under the finger.
 * Otherwise it never claims a touch start, and never a move. These are responder-model facts, not native scrolling.
 */
import React from 'react';
import {View} from 'react-native';
import type {GestureResponderEvent, ViewProps} from 'react-native';
import type {ReactTestInstance} from 'react-test-renderer';

export function ModelScrollView({
  children,
  testID,
  decelerating = false,
  disableScrollViewPanResponder = false,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
  onTouchCancel,
  onScroll,
  ...props
}: ViewProps & {
  children?: React.ReactNode;
  decelerating?: boolean;
  disableScrollViewPanResponder?: boolean;
  horizontal?: boolean;
  scrollEnabled?: boolean;
  onScroll?: (event: never) => void;
  onContentSizeChange?: (width: number, height: number) => void;
}): React.JSX.Element {
  const state = React.useRef({touching: false, observed: false}).current;
  // As ScrollView.js does, its own bookkeeping runs and then the caller's handler of the same name.
  const handlers = {
    onTouchStart: (event: GestureResponderEvent) => {
      state.touching = true;
      onTouchStart?.(event);
    },
    onTouchMove: (event: GestureResponderEvent) => onTouchMove?.(event),
    onTouchEnd: (event: GestureResponderEvent) => {
      state.touching = (event.nativeEvent.touches?.length ?? 0) !== 0;
      onTouchEnd?.(event);
    },
    onTouchCancel: (event: GestureResponderEvent) => {
      state.touching = false;
      onTouchCancel?.(event);
    },
    onStartShouldSetResponderCapture: () => decelerating,
    // `disableScrollViewPanResponder`: ScrollView.js's _handleScrollShouldSetResponder returns false.
    onScrollShouldSetResponder: () =>
      !disableScrollViewPanResponder && state.touching,
    onResponderGrant: () => {
      state.observed = false;
    },
    onResponderTerminationRequest: () => !state.observed,
    onScroll: (event: never) => {
      state.observed = true;
      onScroll?.(event);
    },
  };
  return (
    <View {...props} {...(handlers as object)} testID={testID}>
      {children}
    </View>
  );
}

/**
 * The native side of a scroll view once a drag on it passes its touch slop, restated from React Native 0.88's sources
 * (not measured on a device). It happens only while the scroll view may scroll — its `scrollEnabled` prop is not false
 * (a disabled UIScrollView's pan recognizer is off; a disabled ReactScrollView returns false from onInterceptTouchEvent
 * before anything else):
 * - `android`: ReactScrollView / ReactHorizontalScrollView intercept the touch (onInterceptTouchEvent →
 *   handleInterceptedTouchEvent → NativeGestureUtil.notifyNativeGestureStarted) and JavaScript gets a touch cancel: the
 *   responder is terminated and the touch is over for JavaScript (`finger().cancel()`).
 * - `ios`: the UIScrollView's pan scrolls it alongside React Native's touch handler (which keeps delivering the touch),
 *   and each user-driven scroll event (`responderIgnoreScroll: false`) negotiates the responder (`finger().scroll()`);
 *   `nativeEvent` carries its metrics. A pan that cannot move the content (no bounce at its top) sends none: pass no
 *   `nativeEvent` then.
 * `nativeScrollView(scroller)` reads `scrollEnabled` when it is called — call it once the touch has started. A prop
 * set before the touch, or by a touch-start handler, has the whole travel to the slop to reach the native view; one
 * that a JS handler changes later in the touch (a claim at about the slop's travel that re-renders the scroll view
 * disabled) reaches it only after a JS-to-UI round trip, and the model takes the native slop to come first. Equally, a
 * JS responder set on an ancestor would make that ancestor intercept on Android (JSResponderHandler), but only once
 * that round trip is over. `pan` returns whether the native scroll view took the drag.
 */
export function nativeScrollView(scroller: ReactTestInstance) {
  const enabled = scroller.props.scrollEnabled !== false;
  return {
    enabled,
    pan(
      touch: {
        cancel(): unknown;
        scroll(scroller: ReactTestInstance, nativeEvent?: object): unknown;
      },
      platform: 'ios' | 'android',
      nativeEvent?: object,
    ): boolean {
      if (!enabled) {
        return false;
      }
      if (platform === 'android') {
        touch.cancel();
      } else if (nativeEvent) {
        touch.scroll(scroller, nativeEvent);
      }
      return true;
    },
  };
}
