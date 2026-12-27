// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The per-frame event of a native gesture host (drag snap `onDragFrame`, swipe row `onSwipeFrame`, pan-zoom
 * `onCameraFrame`, zoom pager `onPagerFrame`), mapped into Animated values by the native driver with no JavaScript per
 * frame (native-driven motion never runs JavaScript per frame).
 *
 * The mapping is attached with Animated.attachNativeEvent on the host view, never passed as an `Animated.event` prop: an
 * animated component adds a no-op JavaScript listener to every value an event prop maps (React Native's
 * createAnimatedPropsHook, addListenersToPropsValue), which makes the native driver send each value's every change to
 * JavaScript (onAnimatedValueUpdate) and re-render the host through a 48 ms timer: about one JavaScript wake per frame
 * of a gesture and its settle (measured on Android during a sheet drag). The values' JavaScript
 * copies keep the last value JavaScript gave them (or a native animation's end value); a caller that needs every frame
 * in JavaScript adds its own listener, which still works.
 */
import React from 'react';
import type {Animated, HostInstance} from 'react-native';
import {attachNativeEventMapping} from '../nativeEvent';

export {nativeTagOf} from '../nativeEvent';
export type {NativeEventMapping} from '../nativeEvent';

/** A frame event's mapping: the event's field → the value it drives (null: no value given, nothing attached). */
export type FrameMapping = Readonly<Record<string, Animated.Value>> | null;

/**
 * Attaches [mapping] to the host's [eventName] (`on…Frame`) natively for as long as both stay the same; detaches on
 * change and unmount. The caller memoizes [mapping] on its values.
 */
export function useNativeFrameEvent(
  host: React.RefObject<HostInstance | null>,
  eventName: string,
  mapping: FrameMapping,
): void {
  React.useLayoutEffect(() => {
    const target = host.current;
    if (target === null || mapping === null) {
      return undefined;
    }
    const attached = attachNativeEventMapping(target, eventName, mapping);
    return () => attached?.detach();
  }, [host, eventName, mapping]);
}
