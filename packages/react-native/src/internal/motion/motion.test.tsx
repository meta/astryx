// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The internal motion values (src/internal/motion): the derived graph, release cascading, the live count (mount and
 * unmount return it to zero, under StrictMode and across a source swap too), the native sources and the style binding.
 * The type rules (no read, no listener, no layout slot, no write to a derived value) are in motion.typecheck.ts.
 */
import React from 'react';
import {Animated, Platform, ScrollView, View} from 'react-native';
import {act, create} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {ASTRYX_SPRINGS, springConfig} from '../../theme/springs';
import {
  add,
  animate,
  attachMotionEvent,
  clamp,
  createMotionValue,
  createMotionValueXY,
  diffClamp,
  interpolate,
  interpolateAngle,
  interpolateColor,
  motionKindOf,
  motionLiveCountForTesting,
  motionParentsOf,
  motionStateOf,
  motionStyle,
  motionAsAnimated,
  motionFromAnimated,
  multiply,
  release,
  resolveMotionTransitions,
  stopMotion,
  useDerivedMotion,
  useMotionEvent,
  useMotionGestureView,
  useMotionScroll,
  useMotionStyle,
  useMotionTarget,
  useMotionTransitions,
  useMotionValue,
} from './motion';
import type {
  MotionGestureCommands,
  MotionRoot,
  MotionStyle,
  MotionTransition,
  MotionTransitions,
  MotionValue,
} from './motion';
import {animatedNodeOf} from './motionValue';
import {gestureViewNodesOf} from './sources';
import * as nativeAnimatedFlush from '../../platform/internal/nativeAnimatedFlush';

type Detach = jest.Mock<void, []>;
let attachSpy: jest.SpyInstance;
let detaches: Detach[];

beforeEach(() => {
  detaches = [];
  attachSpy = jest
    .spyOn(Animated, 'attachNativeEvent')
    .mockImplementation(() => {
      const detach: Detach = jest.fn();
      detaches.push(detach);
      return {detach};
    });
});

afterEach(() => {
  attachSpy.mockRestore();
  // Every test leaves nothing live.
  expect(motionLiveCountForTesting()).toEqual({
    values: 0,
    mappings: 0,
    animations: 0,
  });
});

const transitions = (reduced = false): MotionTransitions =>
  resolveMotionTransitions({
    durations: {fast: 175, medium: 410, slow: 975, exit: 175},
    easeStandard: [0.24, 1, 0.4, 1],
    reduced,
  });

const isNative = (value: MotionValue<'number' | 'angle' | 'color'>) =>
  (animatedNodeOf(value) as unknown as {__isNative: boolean}).__isNative;

/**
 * A bound style's consumer for StrictMode renders: Animated.View connects native nodes through findNodeHandle under the
 * test renderer (no native tags), which StrictMode logs; the count logic is the same either way.
 */
function Bound(_props: {style: unknown}) {
  return <View />;
}

/** A host view stand-in with a native tag (Fabric's public instance field). */
const hostView = (tag: number) => ({__nativeTag: tag});

describe('derived graph', () => {
  it('derives natively, with the kind and a typed link to the parents', () => {
    const root = createMotionValue(0);
    const other = createMotionValue(2);
    const fade = interpolate(root, {inputRange: [0, 100], outputRange: [1, 0]});
    const turn = interpolateAngle(root, {
      inputRange: [0, 1],
      outputRange: ['0deg', '180deg'],
    });
    const tint = interpolateColor(root, {
      inputRange: [0, 1],
      outputRange: ['#000000', '#ffffff'],
    });
    const sum = add(root, other);
    const offset = add(4, root);
    const scaled = multiply(sum, 0.5);
    const bar = diffClamp(root, 0, 56);
    const held = clamp(root, 0, 1);
    expect(motionKindOf(root)).toBe('number');
    expect(motionKindOf(fade)).toBe('number');
    expect(motionKindOf(turn)).toBe('angle');
    expect(motionKindOf(tint)).toBe('color');
    expect(motionParentsOf(root)).toEqual([]);
    expect(motionParentsOf(fade)).toEqual([root]);
    expect(motionParentsOf(sum)).toEqual([root, other]);
    expect(motionParentsOf(offset)).toEqual([root]);
    expect(motionParentsOf(scaled)).toEqual([sum]);
    // Roots are native from creation; a derived node becomes native when bound (a native parent makes it native).
    expect(isNative(root)).toBe(true);
    expect(isNative(other)).toBe(true);
    for (const value of [fade, turn, tint, sum, offset, scaled, bar, held]) {
      expect(motionStateOf(value)).toBe('live');
    }
    expect(motionLiveCountForTesting().values).toBe(10);
    release(root);
    release(other);
  });

  it('clamps an interpolation at both ends by default, and extends when asked', () => {
    const root = createMotionValue(0);
    const clamped = animatedNodeOf(
      interpolate(root, {inputRange: [0, 1], outputRange: [0, 10]}),
    ) as unknown as {
      _config: {extrapolateLeft: string; extrapolateRight: string};
    };
    const extended = animatedNodeOf(
      interpolate(root, {
        inputRange: [0, 1],
        outputRange: [0, 10],
        extrapolate: 'extend',
        extrapolateRight: 'clamp',
      }),
    ) as unknown as {
      _config: {extrapolateLeft: string; extrapolateRight: string};
    };
    expect(clamped._config.extrapolateLeft).toBe('clamp');
    expect(clamped._config.extrapolateRight).toBe('clamp');
    expect(extended._config.extrapolateLeft).toBe('extend');
    expect(extended._config.extrapolateRight).toBe('clamp');
    release(root);
  });

  it('gives JavaScript no read, listener or write on a handle', () => {
    const root = createMotionValue(3);
    const handle = root as unknown as Record<string, unknown>;
    expect(Object.isFrozen(root)).toBe(true);
    expect(handle.value).toBeUndefined();
    expect(handle.addListener).toBeUndefined();
    expect(handle.setValue).toBeUndefined();
    expect(Object.prototype.toString.call(root)).toBe('[object MotionValue]');
    release(root);
  });
});

describe('release cascade', () => {
  it('releasing a root releases every derived value, transitively', () => {
    const root = createMotionValue();
    const a = interpolate(root, {inputRange: [0, 1], outputRange: [0, 1]});
    const b = multiply(a, 2);
    const c = diffClamp(b, 0, 10);
    expect(motionLiveCountForTesting().values).toBe(4);
    release(root);
    for (const value of [root, a, b, c]) {
      expect(motionStateOf(value)).toBe('released');
    }
    expect(motionLiveCountForTesting().values).toBe(0);
    // Idempotent.
    release(root);
    release(c);
  });

  it('releasing a derived value releases its own subtree only', () => {
    const root = createMotionValue();
    const a = interpolate(root, {inputRange: [0, 1], outputRange: [0, 1]});
    const b = multiply(a, 2);
    const sibling = add(root, 1);
    release(a);
    expect(motionStateOf(a)).toBe('released');
    expect(motionStateOf(b)).toBe('released');
    expect(motionStateOf(root)).toBe('live');
    expect(motionStateOf(sibling)).toBe('live');
    expect(motionLiveCountForTesting().values).toBe(2);
    release(root);
  });

  it('a value over two roots is released with either of them', () => {
    const x = createMotionValue();
    const y = createMotionValue();
    const sum = add(x, y);
    release(y);
    expect(motionStateOf(sum)).toBe('released');
    expect(motionStateOf(x)).toBe('live');
    release(x);
  });

  it('releases an x/y pair together', () => {
    const xy = createMotionValueXY({x: 1, y: 2});
    const angle = interpolateAngle(xy.x, {
      inputRange: [0, 1],
      outputRange: ['0rad', '1rad'],
    });
    expect(motionLiveCountForTesting().values).toBe(3);
    release(xy);
    expect(motionStateOf(xy.x)).toBe('released');
    expect(motionStateOf(xy.y)).toBe('released');
    expect(motionStateOf(angle)).toBe('released');
  });

  it('detaches native event mappings and stops animations on release', () => {
    const root = createMotionValue();
    const other = createMotionValue();
    const mapping = attachMotionEvent(hostView(11), 'onDragFrame', {
      x: root,
      y: other,
    });
    const settled = jest.fn();
    animate(root, 1, transitions().timing('medium'), settled);
    expect(motionLiveCountForTesting()).toEqual({
      values: 2,
      mappings: 1,
      animations: 1,
    });
    expect(attachSpy).toHaveBeenCalledWith(
      11,
      'onDragFrame',
      [{nativeEvent: {x: animatedNodeOf(root), y: animatedNodeOf(other)}}],
      undefined,
    );
    release(root);
    expect(mapping?.isAttached()).toBe(false);
    expect(detaches[0]).toHaveBeenCalledTimes(1);
    expect(settled).toHaveBeenCalledWith(false, expect.any(Number));
    expect(motionLiveCountForTesting()).toEqual({
      values: 1,
      mappings: 0,
      animations: 0,
    });
    // A detached mapping detaches once.
    mapping?.detach();
    expect(detaches[0]).toHaveBeenCalledTimes(1);
    release(other);
  });

  it('a derived value is never a source target', () => {
    const root = createMotionValue();
    const derived = interpolate(root, {
      inputRange: [0, 1],
      outputRange: [0, 1],
    });
    expect(() =>
      attachMotionEvent(hostView(1), 'onScroll', {
        y: derived as unknown as MotionRoot,
      }),
    ).toThrow(/cannot be written/);
    expect(motionLiveCountForTesting().mappings).toBe(0);
    release(root);
  });
});

describe('sources', () => {
  it('maps a nested native event (a scroll offset)', () => {
    const y = createMotionValue();
    const attachment = attachMotionEvent(hostView(7), 'onScroll', {
      contentOffset: {y},
    });
    expect(attachSpy).toHaveBeenCalledWith(
      7,
      'onScroll',
      [{nativeEvent: {contentOffset: {y: animatedNodeOf(y)}}}],
      undefined,
    );
    attachment?.detach();
    expect(detaches[0]).toHaveBeenCalledTimes(1);
    expect(motionLiveCountForTesting().mappings).toBe(0);
    release(y);
  });

  it('attaches nothing for no target, no root, or a host that refuses', () => {
    const y = createMotionValue();
    expect(attachMotionEvent(null, 'onScroll', {y})).toBeNull();
    expect(
      attachMotionEvent(hostView(1), 'onScroll', {contentOffset: {}}),
    ).toBeNull();
    attachSpy.mockImplementationOnce(() => {
      throw new Error('no such event');
    });
    expect(attachMotionEvent(hostView(1), 'onScroll', {y})).toBeNull();
    expect(motionLiveCountForTesting().mappings).toBe(0);
    release(y);
  });

  it('animates with a theme spring on the native driver, settling with its end value', () => {
    const spring = jest.spyOn(Animated, 'spring');
    const root = createMotionValue();
    const settled = jest.fn();
    animate(root, 1, transitions().spring('snappy', {velocity: 400}), settled);
    expect(spring.mock.calls[0]?.[1]).toEqual({
      ...springConfig(ASTRYX_SPRINGS.snappy, {velocity: 400}),
      toValue: 1,
      useNativeDriver: true,
    });
    expect(motionLiveCountForTesting().animations).toBe(1);
    act(() => jest.runAllTimers());
    expect(settled).toHaveBeenCalledWith(true, 1);
    expect(motionLiveCountForTesting().animations).toBe(0);
    spring.mockRestore();
    release(root);
  });

  it('a new animation replaces the running one, which settles unfinished', () => {
    const root = createMotionValue();
    const first = jest.fn();
    const second = jest.fn();
    animate(root, 1, transitions().timing('slow'), first);
    const running = animate(root, 0, transitions().timing('fast'), second);
    expect(first).toHaveBeenCalledWith(false, expect.any(Number));
    expect(motionLiveCountForTesting().animations).toBe(1);
    running.stop();
    running.stop();
    expect(second).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledWith(false, expect.any(Number));
    expect(motionLiveCountForTesting().animations).toBe(0);
    release(root);
  });

  it('a jump lands in one native step (no JavaScript write) and a decay keeps its momentum', () => {
    const timing = jest.spyOn(Animated, 'timing');
    const decay = jest.spyOn(Animated, 'decay');
    const root = createMotionValue();
    const reduced = transitions(true);
    animate(root, 1, reduced.spring('smooth'));
    expect(timing.mock.calls[0]?.[1]).toEqual({
      toValue: 1,
      duration: 0,
      useNativeDriver: true,
    });
    animate(root, 0, reduced.decay({velocity: -900}));
    expect(decay.mock.calls[0]?.[1]).toEqual({
      velocity: -900,
      deceleration: 0.998,
      useNativeDriver: true,
    });
    act(() => jest.runAllTimers());
    timing.mockRestore();
    decay.mockRestore();
    release(root);
  });

  it('stopMotion stops the running animation and reads where it stopped', () => {
    const root = createMotionValue(3);
    const settled = jest.fn();
    animate(root, 10, transitions().timing('medium'), settled);
    // The native side answers the read asynchronously; the test double answers this read at once.
    const node = animatedNodeOf(root) as Animated.Value;
    const original = node.stopAnimation.bind(node);
    const stopped = jest.fn();
    const read = jest
      .spyOn(node, 'stopAnimation')
      .mockImplementation(callback =>
        callback === stopped ? callback(6.5) : original(callback),
      );
    stopMotion(root, stopped);
    expect(read).toHaveBeenLastCalledWith(stopped);
    read.mockRestore();
    expect(settled).toHaveBeenCalledWith(false, expect.any(Number));
    expect(stopped).toHaveBeenCalledWith(6.5);
    expect(motionLiveCountForTesting().animations).toBe(0);
    release(root);
  });
});

describe('native read flush', () => {
  it('stopMotion sends the queued native read at once (a flush after the read)', () => {
    const order: string[] = [];
    const flush = jest
      .spyOn(nativeAnimatedFlush, 'flushNativeAnimatedOps')
      .mockImplementation(() => {
        order.push('flush');
      });
    const root = createMotionValue(2);
    const node = animatedNodeOf(root) as Animated.Value;
    const read = jest.spyOn(node, 'stopAnimation').mockImplementation(() => {
      order.push('read');
    });
    stopMotion(root, () => undefined);
    expect(order).toEqual(['read', 'flush']);
    // No callback, no read to send.
    stopMotion(root);
    expect(flush).toHaveBeenCalledTimes(1);
    read.mockRestore();
    flush.mockRestore();
    release(root);
  });

  it.each(['android', 'ios'] as const)(
    '%s: a scroll source sends its queued mapping right after it attaches (Android only), and nothing when nothing attached',
    platform => {
      const os = jest.replaceProperty(Platform, 'OS', platform);
      const flush = jest
        .spyOn(nativeAnimatedFlush, 'flushNativeAnimatedOps')
        .mockImplementation(() => undefined);
      const scrolls: Array<ReturnType<typeof useMotionScroll>> = [];
      function Source() {
        const y = useMotionValue(0);
        scrolls.push(useMotionScroll({y}));
        return null;
      }
      let tree!: ReactTestRenderer;
      act(() => {
        tree = create(<Source />);
      });
      const scroll = scrolls.at(-1)!;
      const order: string[] = [];
      attachSpy.mockImplementation(() => {
        order.push('attach');
        return {detach: jest.fn()};
      });
      flush.mockImplementation(() => {
        order.push('flush');
      });
      const detach = scroll.ref({getNativeScrollRef: () => hostView(31)});
      expect(order).toEqual(
        platform === 'android' ? ['attach', 'flush'] : ['attach'],
      );
      detach();
      // No host: nothing attached, nothing to send.
      order.length = 0;
      scroll.ref({notAHost: true})();
      expect(order).toEqual([]);
      act(() => tree.unmount());
      flush.mockRestore();
      os.restore();
    },
  );

  it('nothing else in the module flushes: animations start and stop at their own boundary', () => {
    const flush = jest
      .spyOn(nativeAnimatedFlush, 'flushNativeAnimatedOps')
      .mockImplementation(() => undefined);
    const root = createMotionValue();
    const settled = jest.fn();
    const running = animate(root, 1, transitions().timing('fast'), settled);
    running.stop();
    animate(root, 0, transitions(true).spring('smooth'));
    act(() => jest.runAllTimers());
    release(root);
    expect(flush).not.toHaveBeenCalled();
    flush.mockRestore();
  });
});

describe('transitions', () => {
  it('resolves theme springs, durations and the standard easing', () => {
    const plain = transitions();
    expect(plain.reduced).toBe(false);
    expect(plain.spring('smooth')).toEqual({
      type: 'spring',
      ...springConfig(ASTRYX_SPRINGS.smooth),
    });
    expect(plain.spring({duration: 0.4, bounce: 0.2})).toEqual({
      type: 'spring',
      ...springConfig({duration: 0.4, bounce: 0.2}),
    });
    const timing = plain.timing('fast');
    expect(timing).toMatchObject({type: 'timing', duration: 175});
    expect(plain.timing(80, {easing: 'linear'})).toMatchObject({
      type: 'timing',
      duration: 80,
    });
    const tuned = resolveMotionTransitions({
      springs: {snappy: {duration: 0.3, bounce: 0.1}},
      durations: {fast: 100, medium: 200, slow: 300, exit: 90},
      easeStandard: [0.2, 0, 0, 1],
      reduced: false,
    });
    expect(tuned.spring('snappy')).toEqual({
      type: 'spring',
      ...springConfig({duration: 0.3, bounce: 0.1}),
    });
    expect(tuned.timing('exit')).toMatchObject({duration: 90});
  });

  it('under Reduce Motion: jumps by default, cross-fades or keeps the motion when asked, never reduces a decay', () => {
    const reduced = transitions(true);
    expect(reduced.reduced).toBe(true);
    expect(reduced.spring('bouncy')).toEqual({type: 'jump'});
    expect(reduced.timing('medium')).toEqual({type: 'jump'});
    expect(reduced.timing('medium', {reduceMotion: 'crossfade'})).toMatchObject(
      {type: 'timing', duration: 175},
    );
    expect(reduced.spring('smooth', {reduceMotion: 'ignore'})).toEqual({
      type: 'spring',
      ...springConfig(ASTRYX_SPRINGS.smooth),
    });
    expect(reduced.decay({velocity: 300})).toEqual({
      type: 'decay',
      velocity: 300,
      deceleration: 0.998,
    });
  });

  it('useMotionTransitions reads the current theme', () => {
    let seen: MotionTransitions | null = null;
    function Probe() {
      seen = useMotionTransitions();
      return null;
    }
    let probe: ReactTestRenderer | null = null;
    act(() => {
      probe = create(<Probe />);
    });
    act(() => (probe as unknown as ReactTestRenderer).unmount());
    const read = seen as unknown as MotionTransitions;
    expect(read.reduced).toBe(false);
    expect(read.timing('medium')).toMatchObject({duration: 410});
  });
});

describe('adapters', () => {
  it('hands a motion value to an Animated-only consumer as the same node', () => {
    const root = createMotionValue();
    const fade = interpolate(root, {inputRange: [0, 1], outputRange: [1, 0]});
    expect(motionAsAnimated(fade)).toBe(animatedNodeOf(fade));
    expect(motionAsAnimated(root)).toBe(animatedNodeOf(root));
    release(root);
  });

  it('wraps an Animated value another owner keeps, without holding or dropping it', () => {
    const owned = new Animated.Value(0, {useNativeDriver: true});
    const attach = jest.spyOn(
      owned as unknown as {__addChild: (child: unknown) => void},
      '__addChild',
    );
    const scroll = motionFromAnimated(owned);
    const fade = interpolate(scroll, {
      inputRange: [0, 40],
      outputRange: [0, 1],
    });
    // Not held: no keep-alive child on the wrapped value.
    expect(attach).not.toHaveBeenCalled();
    expect(motionParentsOf(fade)).toEqual([scroll]);
    expect(() =>
      attachMotionEvent(hostView(1), 'onScroll', {
        y: scroll as unknown as MotionRoot,
      }),
    ).toThrow(/cannot be written/);
    release(scroll);
    expect(motionStateOf(fade)).toBe('released');
    expect((owned as unknown as {__isNative: boolean}).__isNative).toBe(true);
    attach.mockRestore();
  });
});

describe('motionStyle', () => {
  it('binds motion values to animatable slots and keeps constants', () => {
    const root = createMotionValue();
    const turn = interpolateAngle(root, {
      inputRange: [0, 1],
      outputRange: ['0deg', '90deg'],
    });
    const tint = interpolateColor(root, {
      inputRange: [0, 1],
      outputRange: ['red', 'blue'],
    });
    const style = motionStyle({
      opacity: root,
      backgroundColor: tint,
      borderRadius: 8,
      transform: [{translateY: root}, {rotate: turn}, {scale: 1}],
    });
    expect(style).toEqual({
      opacity: animatedNodeOf(root),
      backgroundColor: animatedNodeOf(tint),
      borderRadius: 8,
      transform: [
        {translateY: animatedNodeOf(root)},
        {rotate: animatedNodeOf(turn)},
        {scale: 1},
      ],
    });
    release(root);
  });

  it('refuses a motion value in a slot the native driver cannot move', () => {
    const root = createMotionValue();
    expect(() => motionStyle({width: root} as unknown as MotionStyle)).toThrow(
      /"width"/,
    );
    expect(() =>
      motionStyle({
        transform: [{matrix: root}],
      } as unknown as MotionStyle),
    ).toThrow(/"transform.matrix"/);
    release(root);
  });

  it('logs a dev error for a released value (it moves nothing)', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const root = createMotionValue();
    release(root);
    motionStyle({opacity: root});
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('released motion value'),
    );
    error.mockRestore();
  });
});

describe('hooks and the live count', () => {
  let tree: ReactTestRenderer | null = null;
  const render = (element: React.ReactElement) => {
    act(() => {
      tree = create(element);
    });
  };
  const update = (element: React.ReactElement) =>
    act(() => tree?.update(element));
  const unmount = () => {
    act(() => tree?.unmount());
    tree = null;
  };

  function Fader({
    host,
    eventName = 'onDragFrame',
    strict = false,
  }: {
    host: number;
    eventName?: string;
    strict?: boolean;
  }) {
    const progress = useMotionValue(0);
    const opacity = useDerivedMotion(
      () => interpolate(progress, {inputRange: [0, 1], outputRange: [1, 0]}),
      [progress],
    );
    const lift = useDerivedMotion(() => multiply(progress, -8), [progress]);
    const ref = React.useRef<unknown>(hostView(host));
    const mapping = React.useMemo(() => ({progress}), [progress]);
    useMotionEvent(ref, eventName, mapping);
    const style = motionStyle({opacity, transform: [{translateY: lift}]});
    return strict ? (
      <Bound style={style} />
    ) : (
      <Animated.View testID="fader" style={style} />
    );
  }

  it('a bound derived value is native: the whole graph runs on the native driver', () => {
    const root = createMotionValue(0);
    const fade = interpolate(root, {inputRange: [0, 1], outputRange: [1, 0]});
    const lift = multiply(add(root, 2), -4);
    expect(isNative(fade)).toBe(false);
    render(
      <Animated.View
        style={motionStyle({opacity: fade, transform: [{translateY: lift}]})}
      />,
    );
    expect(isNative(fade)).toBe(true);
    expect(isNative(lift)).toBe(true);
    // A JavaScript-driven animation of a root is refused by React Native itself.
    expect(() =>
      Animated.timing(animatedNodeOf(root) as Animated.Value, {
        toValue: 1,
        duration: 10,
        useNativeDriver: false,
      }).start(),
    ).toThrow();
    unmount();
    release(root);
  });

  it('mount holds, unmount releases everything (back to 0)', () => {
    render(<Fader host={5} />);
    expect(motionLiveCountForTesting()).toEqual({
      values: 3,
      mappings: 1,
      animations: 0,
    });
    unmount();
    expect(detaches).toHaveLength(1);
    expect(detaches[0]).toHaveBeenCalledTimes(1);
  });

  it('StrictMode double render and effect replay count the same, and return to 0', () => {
    render(
      <React.StrictMode>
        <Fader host={5} strict />
      </React.StrictMode>,
    );
    expect(motionLiveCountForTesting()).toEqual({
      values: 3,
      mappings: 1,
      animations: 0,
    });
    // The replayed mount attached again after detaching the first.
    expect(detaches.length).toBeGreaterThanOrEqual(1);
    expect(detaches.slice(0, -1).every(d => d.mock.calls.length === 1)).toBe(
      true,
    );
    unmount();
    expect(detaches.every(d => d.mock.calls.length === 1)).toBe(true);
  });

  it('a mapping change swaps the attachment (old detached, count kept)', () => {
    render(<Fader host={5} />);
    update(<Fader host={5} eventName="onSwipeFrame" />);
    expect(motionLiveCountForTesting().mappings).toBe(1);
    expect(attachSpy).toHaveBeenLastCalledWith(
      5,
      'onSwipeFrame',
      expect.anything(),
      undefined,
    );
    expect(detaches[0]).toHaveBeenCalledTimes(1);
    unmount();
  });

  it('remaking a derived value releases the old one', () => {
    function Remade({to}: {to: number}) {
      const root = useMotionValue(0);
      const derived = useDerivedMotion(
        () => interpolate(root, {inputRange: [0, 1], outputRange: [0, to]}),
        [root, to],
      );
      return <Animated.View style={motionStyle({opacity: derived})} />;
    }
    render(<Remade to={1} />);
    expect(motionLiveCountForTesting().values).toBe(2);
    update(<Remade to={2} />);
    expect(motionLiveCountForTesting().values).toBe(2);
    unmount();
  });

  it('a child may hold a value derived from its parent before the parent’s effect runs', () => {
    function Child({root}: {root: MotionRoot}) {
      const fade = useDerivedMotion(
        () => interpolate(root, {inputRange: [0, 1], outputRange: [0, 1]}),
        [root],
      );
      return <Bound style={motionStyle({opacity: fade})} />;
    }
    function Parent() {
      const root = useMotionValue(0);
      return <Child root={root} />;
    }
    render(
      <React.StrictMode>
        <Parent />
      </React.StrictMode>,
    );
    expect(motionLiveCountForTesting().values).toBe(2);
    unmount();
  });

  it('a scroll source follows a replaced scroll view (source swap) and returns to 0', () => {
    const tags = new Map<string, number>([
      ['a', 21],
      ['b', 22],
    ]);
    function List({id}: {id: string}) {
      const y = useMotionValue(0);
      const fade = useDerivedMotion(
        () => interpolate(y, {inputRange: [0, 40], outputRange: [0, 1]}),
        [y],
      );
      const scroll = useMotionScroll({y});
      const ref = React.useCallback(
        (node: unknown) =>
          scroll.ref(
            node === null
              ? null
              : {getNativeScrollRef: () => hostView(tags.get(id) ?? 0)},
          ),
        [scroll, id],
      );
      return (
        <View>
          <Bound style={motionStyle({opacity: fade})} />
          <ScrollView
            key={id}
            ref={ref as never}
            scrollEventThrottle={scroll.scrollEventThrottle}
          />
        </View>
      );
    }
    render(
      <React.StrictMode>
        <List id="a" />
      </React.StrictMode>,
    );
    expect(motionLiveCountForTesting()).toEqual({
      values: 2,
      mappings: 1,
      animations: 0,
    });
    expect(attachSpy).toHaveBeenLastCalledWith(
      21,
      'onScroll',
      expect.anything(),
      undefined,
    );
    update(
      <React.StrictMode>
        <List id="b" />
      </React.StrictMode>,
    );
    expect(motionLiveCountForTesting().mappings).toBe(1);
    expect(attachSpy).toHaveBeenLastCalledWith(
      22,
      'onScroll',
      expect.anything(),
      undefined,
    );
    expect(detaches.slice(0, -1).every(d => d.mock.calls.length === 1)).toBe(
      true,
    );
    unmount();
    expect(detaches.every(d => d.mock.calls.length === 1)).toBe(true);
  });

  it('useMotionTarget animates to each new target natively, with no extra render', () => {
    const timing = jest.spyOn(Animated, 'timing');
    let renders = 0;
    let followed: MotionValue<'number'> | null = null;
    const fadeIn: MotionTransition = transitions().timing('fast');
    function Thumb({on}: {on: boolean}) {
      renders += 1;
      const position = useMotionTarget(on ? 1 : 0, fadeIn);
      followed = position;
      const style = useMotionStyle(
        () => ({transform: [{translateX: position}]}),
        [position],
      );
      return <Bound style={style} />;
    }
    render(<Thumb on={false} />);
    expect(timing).not.toHaveBeenCalled();
    expect(renders).toBe(1);
    update(<Thumb on />);
    expect(renders).toBe(2);
    expect(timing).toHaveBeenCalledTimes(1);
    expect(timing.mock.calls[0]?.[0]).toBe(
      animatedNodeOf(followed as unknown as MotionValue<'number'>),
    );
    expect(timing.mock.calls[0]?.[1]).toMatchObject({
      toValue: 1,
      duration: 175,
      useNativeDriver: true,
    });
    act(() => jest.runAllTimers());
    // The animation and its end rendered nothing.
    expect(renders).toBe(2);
    expect(motionLiveCountForTesting()).toEqual({
      values: 1,
      mappings: 0,
      animations: 0,
    });
    update(<Thumb on={false} />);
    expect(timing).toHaveBeenCalledTimes(2);
    unmount();
    timing.mockRestore();
  });

  it('useMotionStyle keeps one style object across renders', () => {
    const styles: unknown[] = [];
    function Card({label}: {label: string}) {
      const progress = useMotionValue(0);
      const style = useMotionStyle(() => ({opacity: progress}), [progress]);
      styles.push(style);
      return <Bound style={[style, label]} />;
    }
    render(<Card label="a" />);
    update(<Card label="b" />);
    expect(styles).toHaveLength(2);
    expect(styles[1]).toBe(styles[0]);
    unmount();
  });

  it('a gesture view’s commands are the only writes, and stop with a release', () => {
    const commands: MotionGestureCommands = {
      snapTo: jest.fn(),
      placeAt: jest.fn(),
    };
    let source: ReturnType<typeof useMotionGestureView> | null = null;
    let driven: MotionRoot | null = null;
    function Sheet() {
      const y = useMotionValue(0);
      driven = y;
      source = useMotionGestureView({y});
      React.useImperativeHandle(source.ref, () => commands, []);
      return <View />;
    }
    render(
      <React.StrictMode>
        <Sheet />
      </React.StrictMode>,
    );
    expect(motionLiveCountForTesting()).toEqual({
      values: 1,
      mappings: 1,
      animations: 0,
    });
    const view = source as unknown as ReturnType<typeof useMotionGestureView>;
    // Read-only values back; the view's props get the Animated values through the internal accessor only.
    expect(view.values.y).toBe(driven);
    expect(Object.isFrozen(view.values.y)).toBe(true);
    expect(gestureViewNodesOf(view).y).toBe(
      animatedNodeOf(driven as unknown as MotionRoot),
    );
    view.snapTo({index: 1});
    view.placeAt({position: 120, index: 0});
    expect(commands.snapTo).toHaveBeenCalledWith({index: 1});
    expect(commands.placeAt).toHaveBeenCalledWith({position: 120, index: 0});
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    act(() => release(driven as unknown as MotionRoot));
    expect(motionLiveCountForTesting().mappings).toBe(0);
    view.snapTo({index: 0});
    expect(commands.snapTo).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('gesture view command'),
    );
    warn.mockRestore();
    unmount();
  });
});
