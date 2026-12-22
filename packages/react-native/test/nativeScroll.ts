// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Native scroll mappings under Jest. A motion scroll source (src/internal/motion `useMotionScroll`) maps a scroll view's
 * offset onto motion values with Animated.attachNativeEvent, so on a device the values move with no JavaScript scroll
 * handler at all. The test renderer has no native views: `captureNativeScroll` gives each scroll view a native host
 * (React Native's ScrollView mock returns none) and records each mapping instead, and
 * `scrollTo` moves the mapped values the way the native driver would; `boundOpacity` reads the opacity a view's bound
 * motion style gives at the values' current offset (the same interpolation the native side evaluates).
 */
import {Animated, ScrollView, StyleSheet} from 'react-native';
import type {ReactTestInstance} from 'react-test-renderer';

export interface CapturedScrollMapping {
  readonly eventName: string;
  readonly x?: Animated.Value;
  readonly y?: Animated.Value;
  isAttached: boolean;
}

export interface NativeScrollCapture {
  /** Native reads (`stopAnimation` with a callback) answer at once with the value's current offset. */
  readonly reads: number[];
  /** Every scroll mapping attached since the capture started (detached ones included, marked). */
  readonly mappings: CapturedScrollMapping[];
  /** Moves the attached mappings' values to [offset], as a native scroll event would. */
  scrollTo(offset: {readonly x?: number; readonly y?: number}): void;
  restore(): void;
}

let nextTag = 9000;
const hosts = new WeakMap<object, {__nativeTag: number}>();

/** Records the native scroll mappings attached from now on (call in the test, restore after). */
export function captureNativeScroll(): NativeScrollCapture {
  const mappings: CapturedScrollMapping[] = [];
  const reads: number[] = [];
  const read = jest
    .spyOn(Animated.Value.prototype, 'stopAnimation')
    .mockImplementation(function (
      this: Animated.Value & {__getValue: () => number},
      callback?: ((value: number) => void) | null,
    ) {
      if (callback != null) {
        const value = this.__getValue();
        reads.push(value);
        callback(value);
      }
    });
  const host = jest
    .spyOn(
      ScrollView.prototype as unknown as {getNativeScrollRef: () => unknown},
      'getNativeScrollRef',
    )
    .mockImplementation(function (this: object) {
      let found = hosts.get(this);
      if (found === undefined) {
        found = {__nativeTag: nextTag++};
        hosts.set(this, found);
      }
      return found;
    });
  const spy = jest
    .spyOn(Animated, 'attachNativeEvent')
    .mockImplementation((_view, eventName, argMapping) => {
      const event = (
        argMapping as ReadonlyArray<{
          nativeEvent?: {
            contentOffset?: {x?: Animated.Value; y?: Animated.Value};
          };
        }>
      )[0];
      const offset = event?.nativeEvent?.contentOffset ?? {};
      const mapping: CapturedScrollMapping = {
        eventName,
        ...(offset.x ? {x: offset.x} : null),
        ...(offset.y ? {y: offset.y} : null),
        isAttached: true,
      };
      mappings.push(mapping);
      return {
        detach: () => {
          mapping.isAttached = false;
        },
      };
    });
  return {
    mappings,
    reads,
    scrollTo: offset => {
      for (const mapping of mappings) {
        if (!mapping.isAttached || mapping.eventName !== 'onScroll') {
          continue;
        }
        if (offset.x !== undefined) {
          mapping.x?.setValue(offset.x);
        }
        if (offset.y !== undefined) {
          mapping.y?.setValue(offset.y);
        }
      }
    },
    restore: () => {
      read.mockRestore();
      spy.mockRestore();
      host.mockRestore();
    },
  };
}

type Readable = {__getValue: () => unknown};

const isReadable = (value: unknown): value is Readable =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Partial<Readable>).__getValue === 'function';

/**
 * The opacity [host]'s bound motion style gives now: the host view's own animated component (an ancestor in the test
 * tree) carries the style with the opacity node. Null when no animated opacity is bound.
 */
export function boundOpacity(host: ReactTestInstance): number | null {
  for (
    let node: ReactTestInstance | null = host;
    node !== null;
    node = node.parent
  ) {
    const opacity = (
      StyleSheet.flatten(node.props.style) as {opacity?: unknown} | undefined
    )?.opacity;
    if (isReadable(opacity)) {
      return Number(opacity.__getValue());
    }
  }
  return null;
}
