// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native sources that may write a motion root (the only writes a motion value has): a native event mapped onto it
 * (a gesture host's frame event, a scroll view's offset) through Animated.attachNativeEvent, a native-driver animation
 * towards a target, and a native gesture view's commands (`snapTo` / `placeAt`). None runs JavaScript per frame. Each
 * registers on the roots it writes, so releasing a root detaches it (motion/motionValue.ts).
 */
import React from 'react';
import {Animated} from 'react-native';
import {
  attachNativeEventMapping,
  scrollHostOf,
} from '../../../platform/src/nativeEvent';
import type {NativeEventMapping} from '../../../platform/src/nativeEvent';
import {isAndroid} from '../../platform/constants';
import {flushNativeAnimatedOps} from '../../platform/internal/nativeAnimatedFlush';
import {
  animatedValueOf,
  assertMotionRoot,
  isMotionValue,
  registerAttachment,
  stopAnimations,
} from './motionValue';
import type {MotionAttachment, MotionRoot, MotionValue} from './motionValue';
import type {MotionTransition} from './transitions';

/** A native event's fields below `nativeEvent` → the roots they write (nested like the event: `{contentOffset: {y}}`). */
export interface MotionEventMapping {
  readonly [field: string]: MotionRoot | MotionEventMapping;
}

function rootsOf(mapping: MotionEventMapping, into: MotionRoot[]): void {
  for (const value of Object.values(mapping)) {
    if (isRootLike(value)) {
      assertMotionRoot(value);
      into.push(value);
    } else {
      rootsOf(value, into);
    }
  }
}

function nativeMapping(mapping: MotionEventMapping): NativeEventMapping {
  const out: Record<string, Animated.Value | NativeEventMapping> = {};
  for (const [field, value] of Object.entries(mapping)) {
    out[field] = isRootLike(value)
      ? animatedValueOf(value)
      : nativeMapping(value);
  }
  return out;
}

function isRootLike(
  value: MotionRoot | MotionEventMapping,
): value is MotionRoot {
  return isMotionValue(value);
}

/**
 * Maps [target]'s native [eventName] onto the roots of [mapping] with the native driver (no JavaScript per event).
 * Returns the attachment (released with any of its roots), or null when nothing was attached (no target, no root in the
 * mapping, or a host that refused it).
 */
export function attachMotionEvent(
  target: unknown,
  eventName: string,
  mapping: MotionEventMapping,
): MotionAttachment | null {
  if (target === null || target === undefined) {
    return null;
  }
  const targets: MotionRoot[] = [];
  rootsOf(mapping, targets);
  if (targets.length === 0) {
    return null;
  }
  let attached: {detach: () => void} | null = null;
  // Registering holds the roots first: a child view's ref can attach before the owner's effect holds them.
  const attachment = registerAttachment('mapping', targets, () =>
    attached?.detach(),
  );
  attached = attachNativeEventMapping(
    target,
    eventName,
    nativeMapping(mapping),
  );
  if (attached === null) {
    attachment.detach();
    return null;
  }
  return attachment;
}

/**
 * Maps the host's native [eventName] (a gesture host's `on…Frame`) onto [mapping]'s roots while the host, the name and
 * the mapping stay the same; detaches on change and unmount. The caller memoizes [mapping].
 */
export function useMotionEvent(
  host: React.RefObject<unknown>,
  eventName: string,
  mapping: MotionEventMapping | null,
): void {
  React.useLayoutEffect(() => {
    if (mapping === null) {
      return undefined;
    }
    const attachment = attachMotionEvent(host.current, eventName, mapping);
    return () => attachment?.detach();
  }, [host, eventName, mapping]);
}

/** A scroll view's offset axes → the roots they write. */
export interface MotionScrollOffset {
  readonly x?: MotionRoot;
  readonly y?: MotionRoot;
}

/** Maps [node]'s (a scroll view instance) native scroll offset onto [offset]'s roots; null when nothing was attached. */
export function attachMotionScroll(
  node: unknown,
  offset: MotionScrollOffset,
): MotionAttachment | null {
  const contentOffset: Record<string, MotionRoot> = {};
  if (offset.x) {
    contentOffset.x = offset.x;
  }
  if (offset.y) {
    contentOffset.y = offset.y;
  }
  return attachMotionEvent(scrollHostOf(node), 'onScroll', {contentOffset});
}

/** Props for the scroll view whose offset a scroll source maps: its `ref` and an every-frame scroll event. */
export interface MotionScrollSource {
  readonly ref: (node: unknown) => () => void;
  readonly scrollEventThrottle: 16;
}

/**
 * A scroll-bound source: spread onto a ScrollView (FlatList, SectionList) and its offset writes [offset]'s roots
 * natively. A replaced scroll view (re-keyed, remounted) is followed: the old mapping is detached, the new one attached.
 * It makes its own mapping: for a scroll view that already feeds a chrome scroll source (`useChromeScroll`), derive from
 * that source's value with `motionFromAnimated(chrome.scrollY)` instead, so one scroll view never carries two native
 * scroll mappings. On Android without the C++ animated backend the mapping is a queued native operation, sent only at
 * the next animation boundary, so an attach is followed by one (flushNativeAnimatedOps): the first scroll already moves
 * the values. Elsewhere React Native sends it at once.
 */
export function useMotionScroll(
  offset: MotionScrollOffset,
): MotionScrollSource {
  const {x, y} = offset;
  const ref = React.useCallback(
    (node: unknown) => {
      const axes: {x?: MotionRoot; y?: MotionRoot} = {};
      if (x) {
        axes.x = x;
      }
      if (y) {
        axes.y = y;
      }
      const attachment = node === null ? null : attachMotionScroll(node, axes);
      if (attachment !== null && isAndroid()) {
        flushNativeAnimatedOps();
      }
      return () => attachment?.detach();
    },
    [x, y],
  );
  return React.useMemo(() => ({ref, scrollEventThrottle: 16}), [ref]);
}

/** A running native-driver animation of a root. */
export interface MotionAnimation {
  /** Stops it where it is (its settle callback hears false); idempotent. */
  stop(): void;
}

/**
 * Called once when the animation ends: `finished` is true when it reached its end, false when it was stopped, replaced
 * or released; `value` is where it ended (read from the native side).
 */
export type MotionSettled = (finished: boolean, value: number) => void;

function nativeAnimation(
  value: Animated.Value,
  to: number,
  transition: MotionTransition,
): Animated.CompositeAnimation {
  switch (transition.type) {
    case 'spring':
      return Animated.spring(value, {
        stiffness: transition.stiffness,
        damping: transition.damping,
        mass: transition.mass,
        velocity: transition.velocity,
        overshootClamping: transition.overshootClamping,
        restDisplacementThreshold: transition.restDisplacementThreshold,
        restSpeedThreshold: transition.restSpeedThreshold,
        toValue: to,
        useNativeDriver: true,
      });
    case 'timing':
      return Animated.timing(value, {
        toValue: to,
        duration: transition.duration,
        easing: transition.easing,
        useNativeDriver: true,
      });
    case 'decay':
      return Animated.decay(value, {
        velocity: transition.velocity,
        deceleration: transition.deceleration,
        useNativeDriver: true,
      });
    case 'jump':
      // One native step, never a JavaScript write (setValue).
      return Animated.timing(value, {
        toValue: to,
        duration: 0,
        useNativeDriver: true,
      });
  }
}

/**
 * Moves [value] to [to] with [transition] (from `useMotionTransitions`) on the native driver. A running animation of the
 * value is replaced (its settle callback hears false). A decay ignores [to] (it ends where its momentum does). Nothing
 * here renders: the bound views do not re-render when an animation starts.
 */
export function animate(
  value: MotionRoot,
  to: number,
  transition: MotionTransition,
  onSettled?: MotionSettled,
): MotionAnimation {
  const animated = animatedValueOf(value);
  stopAnimations(value);
  const animation = nativeAnimation(animated, to, transition);
  let running = true;
  const attachment = registerAttachment('animation', [value], () => {
    if (running) {
      running = false;
      animation.stop();
    }
  });
  animation.start(result => {
    running = false;
    attachment.detach();
    onSettled?.(
      result.finished,
      result.value ?? (transition.type === 'decay' ? Number.NaN : to),
    );
  });
  return {stop: () => attachment.detach()};
}

/**
 * Stops every animation of [value] where it is and reads the value it stopped at from the native side (asynchronously:
 * a motion value has no synchronous read). The read is a queued native operation on Android without the C++ animated
 * backend, sent only at a native animation boundary, so the read is followed by one (flushNativeAnimatedOps).
 */
export function stopMotion(
  value: MotionRoot,
  onStopped?: (value: number) => void,
): void {
  stopAnimations(value);
  animatedValueOf(value).stopAnimation(onStopped);
  if (onStopped !== undefined) {
    flushNativeAnimatedOps();
  }
}

/** A native gesture view's commands (the drag snap view's handle; a swipe row's `snapTo` takes its own index type). */
export interface MotionGestureCommands {
  snapTo(options: {
    readonly index: number;
    readonly isAnimated?: boolean;
  }): void;
  placeAt?(options: {readonly position: number; readonly index: number}): void;
}

/** The roots a native gesture view's frame writes. */
export interface MotionGestureDrives {
  readonly x?: MotionRoot;
  readonly y?: MotionRoot;
  readonly progress?: MotionRoot;
}

/** A native gesture view as a source: its values, its handle and its commands. */
export interface MotionGestureSource<H extends MotionGestureCommands> {
  /** Give to the gesture view's `ref`. */
  readonly ref: React.RefObject<H | null>;
  /**
   * The driven values, read-only (no read or write in the type): bind them with `motionStyle` or derive from them. The
   * view's own frame event writes them natively.
   */
  readonly values: {
    readonly x?: MotionValue<'number'>;
    readonly y?: MotionValue<'number'>;
    readonly progress?: MotionValue<'number'>;
  };
  /** Moves the view (and its values) to detent `index`: with `placeAt`, the only JavaScript write of the values. */
  snapTo(options: {
    readonly index: number;
    readonly isAnimated?: boolean;
  }): void;
  /** Places the view at `position` resting on `index` (no event). */
  placeAt(options: {readonly position: number; readonly index: number}): void;
}

/** The Animated values a native gesture view's `x` / `y` / `progress` props take. */
export interface MotionGestureViewNodes {
  readonly x?: Animated.Value;
  readonly y?: Animated.Value;
  readonly progress?: Animated.Value;
}

const gestureViewNodes = new WeakMap<object, MotionGestureViewNodes>();

/**
 * @internal The Animated values for the native gesture view's `x` / `y` / `progress` props: only the code that renders
 * the view calls it (the view's frame event writes them). Not on the source object, so the values a component gets back
 * have no write.
 */
export function gestureViewNodesOf(
  source: MotionGestureSource<MotionGestureCommands>,
): MotionGestureViewNodes {
  return gestureViewNodes.get(source) ?? {};
}

/**
 * A native gesture view (drag snap, swipe row) as the source of [drives]. The hook maps nothing itself: the code that
 * renders the view gives it the roots' Animated values (`gestureViewNodesOf`), whose own frame event writes them
 * natively; the hook returns the values read-only and forwards the view's commands, the only JavaScript writes. It
 * counts as an attachment of the roots while mounted. After a driven root is released, the commands do nothing (with a
 * dev warning); the view still writes the values it was given until it is unmounted or given others.
 */
export function useMotionGestureView<
  H extends MotionGestureCommands = MotionGestureCommands,
>(drives: MotionGestureDrives): MotionGestureSource<H> {
  const {x, y, progress} = drives;
  const ref = React.useRef<H | null>(null);
  const live = React.useRef<MotionAttachment | null>(null);
  React.useLayoutEffect(() => {
    const targets = [x, y, progress].filter(
      (value): value is MotionRoot => value !== undefined,
    );
    targets.forEach(assertMotionRoot);
    if (targets.length === 0) {
      return undefined;
    }
    // The view maps its own frame event onto the values; this registration only counts the source and lets a release
    // turn the commands off.
    const attachment = registerAttachment('mapping', targets, () => undefined);
    live.current = attachment;
    return () => {
      attachment.detach();
      if (live.current === attachment) {
        live.current = null;
      }
    };
  }, [x, y, progress]);
  return React.useMemo(() => {
    const values: {
      x?: MotionValue<'number'>;
      y?: MotionValue<'number'>;
      progress?: MotionValue<'number'>;
    } = {};
    const nodes: {
      x?: Animated.Value;
      y?: Animated.Value;
      progress?: Animated.Value;
    } = {};
    if (x) {
      values.x = x;
      nodes.x = animatedValueOf(x);
    }
    if (y) {
      values.y = y;
      nodes.y = animatedValueOf(y);
    }
    if (progress) {
      values.progress = progress;
      nodes.progress = animatedValueOf(progress);
    }
    const view = (): H | null => {
      const attachment = live.current;
      if (attachment === null || !attachment.isAttached()) {
        if (__DEV__) {
          console.warn(
            'Astryx: a gesture view command after its motion values were released (or before it mounted); it does nothing.',
          );
        }
        return null;
      }
      return ref.current;
    };
    const source: MotionGestureSource<H> = {
      ref,
      values,
      snapTo: options => view()?.snapTo(options),
      placeAt: options => view()?.placeAt?.(options),
    };
    gestureViewNodes.set(source, nodes);
    return source;
  }, [x, y, progress]);
}
