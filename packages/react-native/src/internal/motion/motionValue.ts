// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The library's typed motion value: one way for a library component to declare a value in JavaScript, bind it to
 * animatable style slots and move it on the UI thread, with no JavaScript per frame. It is a handle over a React Native
 * Animated node that is native from creation (`useNativeDriver: true`): JavaScript never reads it (no `.value`, no
 * listener in the type), and the only writes are native ones (a native-driver animation, a native event mapping, or a
 * native gesture view's command; motion/sources.ts).
 *
 * The graph: a root (`MotionRoot`, writable) is made by `createMotionValue`; derived values (`interpolate`, `add`,
 * `multiply`, `diffClamp`, `clamp`) are native Animated nodes over their parents and keep a typed link to them. A value
 * is live from its creation (or, made inside a hook's render, from the hook's layout effect) until `release`; releasing
 * a value releases every value derived from it and detaches every native event mapping and animation attached to it.
 * `motionLiveCountForTesting` reads the live counts.
 *
 * Internal: nothing here is exported from a public entry (src/index.ts, src/platform/index.ts, `./internal`).
 */
import {Animated} from 'react-native';
import {keepAlive} from '../nativeDriver';

/** What a motion value carries: a plain number, an angle (`'12deg'`, `'0.5rad'`) or a colour. */
export type MotionKind = 'number' | 'angle' | 'color';

/** An angle as the native driver's interpolation outputs it. */
export type MotionAngle = `${number}deg` | `${number}rad`;

declare const motionKind: unique symbol;
declare const motionWritable: unique symbol;

/**
 * A UI-thread value of kind [K]. A handle only: JavaScript cannot read it, listen to it or write it. Bind it with
 * `motionStyle`, derive from it with the functions below, drive it with the sources in motion/sources.ts.
 */
export interface MotionValue<K extends MotionKind = 'number'> {
  readonly [motionKind]: K;
}

/** A root motion value: a number that native sources (an animation, an event mapping, a gesture view) may write. */
export interface MotionRoot extends MotionValue<'number'> {
  readonly [motionWritable]: true;
}

/** Two roots made and released together (a drag's x and y). */
export interface MotionValueXY {
  readonly x: MotionRoot;
  readonly y: MotionRoot;
}

/** A number operand of a derived value: a motion number or a constant. */
export type MotionOperand = MotionValue<'number'> | number;

/** How an interpolation reads input outside its range (default `'clamp'`). */
export type MotionExtrapolate = 'clamp' | 'extend' | 'identity';

/** An interpolation's ranges; `extrapolate` applies to both ends unless an end names its own. */
export interface MotionInterpolation<O> {
  readonly inputRange: readonly number[];
  readonly outputRange: readonly O[];
  readonly extrapolate?: MotionExtrapolate;
  readonly extrapolateLeft?: MotionExtrapolate;
  readonly extrapolateRight?: MotionExtrapolate;
}

/** A native Animated node a motion value stands for (a value, an interpolation or an operator node). */
export type MotionAnimatedNode =
  | Animated.Value
  | Animated.AnimatedInterpolation<number>
  | Animated.AnimatedInterpolation<string>
  | ReturnType<typeof Animated.add>
  | ReturnType<typeof Animated.multiply>
  | ReturnType<typeof Animated.diffClamp>;

/** `idle`: made in a render, not yet held; `live`: held; `released`: let go (a hook's next mount holds it again). */
export type MotionState = 'idle' | 'live' | 'released';

/** Something attached to a value that its release detaches: a native event mapping or a running animation. */
export interface MotionAttachment {
  readonly kind: 'mapping' | 'animation';
  /** Whether it is still attached (not detached, its values not released). */
  isAttached(): boolean;
  /** Detaches it (idempotent). */
  detach(): void;
}

interface MotionNode {
  readonly animated: MotionAnimatedNode;
  readonly kind: MotionKind;
  readonly parents: readonly MotionNode[];
  readonly writable: boolean;
  /** Wraps an Animated value another owner keeps (motionFromAnimated): never written, held or dropped here. */
  readonly foreign: boolean;
  readonly children: Set<MotionNode>;
  readonly attachments: Set<MotionAttachment>;
  state: MotionState;
  hold: {release: () => void} | null;
}

const nodes = new WeakMap<object, MotionNode>();
const handles = new WeakMap<MotionNode, MotionValue<MotionKind>>();
const counts = {values: 0, mappings: 0, animations: 0};
/** While a hook makes values in its render: the nodes made (held later by the hook's effect), else null. */
let deferred: MotionNode[] | null = null;

const handleProto: object = Object.freeze(
  Object.create(null, {
    [Symbol.toStringTag]: {value: 'MotionValue'},
  }) as object,
);

function nodeOf(value: MotionValue<MotionKind>): MotionNode {
  const node = nodes.get(value as object);
  if (node === undefined) {
    throw new Error(
      'Astryx: not a motion value (make one with createMotionValue or a derived-value function).',
    );
  }
  return node;
}

function make(
  animated: MotionAnimatedNode,
  kind: MotionKind,
  parents: readonly MotionNode[],
  writable: boolean,
  foreign: boolean = false,
): object {
  const node: MotionNode = {
    animated,
    kind,
    parents,
    writable,
    foreign,
    children: new Set(),
    attachments: new Set(),
    state: 'idle',
    hold: null,
  };
  const handle = Object.freeze(Object.create(handleProto) as object);
  nodes.set(handle, node);
  handles.set(node, handle as MotionValue<MotionKind>);
  if (deferred !== null) {
    deferred.push(node);
  } else {
    retainNode(node);
  }
  return handle;
}

function retainNode(node: MotionNode): void {
  if (node.state === 'live') {
    return;
  }
  // A value lives only while its parents do: holding it holds them (a child component's effect can run before the
  // effect of the component that made the parent).
  for (const parent of node.parents) {
    retainNode(parent);
    parent.children.add(node);
  }
  node.state = 'live';
  counts.values += 1;
  if (node.writable) {
    // Keeps the root's native node (and the mappings on it) while no view uses it.
    node.hold = keepAlive(node.animated as Animated.Value);
  }
}

function releaseNode(node: MotionNode): void {
  if (node.state !== 'live') {
    return;
  }
  node.state = 'released';
  counts.values -= 1;
  for (const attachment of [...node.attachments]) {
    attachment.detach();
  }
  for (const child of [...node.children]) {
    releaseNode(child);
  }
  for (const parent of node.parents) {
    parent.children.delete(node);
  }
  node.hold?.release();
  node.hold = null;
}

function isXY(value: unknown): value is MotionValueXY {
  return (
    typeof value === 'object' &&
    value !== null &&
    !nodes.has(value) &&
    'x' in value &&
    'y' in value
  );
}

/** A root number value, native from creation, starting at [initial]. */
export function createMotionValue(initial: number = 0): MotionRoot {
  return make(
    new Animated.Value(initial, {useNativeDriver: true}),
    'number',
    [],
    true,
  ) as MotionRoot;
}

/** Two root values (x and y), native from creation. */
export function createMotionValueXY(
  initial: {readonly x: number; readonly y: number} = {x: 0, y: 0},
): MotionValueXY {
  return {x: createMotionValue(initial.x), y: createMotionValue(initial.y)};
}

/**
 * Releases [value] and, with it, every value derived from it, every native event mapping and every animation attached to
 * any of them (idempotent). A released value binds nothing new; a hook's next mount holds it again (StrictMode).
 */
export function release(value: MotionValue<MotionKind> | MotionValueXY): void {
  if (isXY(value)) {
    releaseNode(nodeOf(value.x));
    releaseNode(nodeOf(value.y));
    return;
  }
  releaseNode(nodeOf(value));
}

/** Whether [value] is a motion value handle. */
export function isMotionValue(
  value: unknown,
): value is MotionValue<MotionKind> {
  return typeof value === 'object' && value !== null && nodes.has(value);
}

/** The value's state (tests and dev checks). */
export function motionStateOf(value: MotionValue<MotionKind>): MotionState {
  return nodeOf(value).state;
}

/** The value's kind. */
export function motionKindOf<K extends MotionKind>(value: MotionValue<K>): K {
  return nodeOf(value).kind as K;
}

/** The values [value] is derived from (empty for a root). */
export function motionParentsOf(
  value: MotionValue<MotionKind>,
): readonly MotionValue<MotionKind>[] {
  return nodeOf(value).parents.map(handleOf);
}

function handleOf(node: MotionNode): MotionValue<MotionKind> {
  const handle = handles.get(node);
  if (handle === undefined) {
    throw new Error('Astryx: motion value without a handle.');
  }
  return handle;
}

function derived<K extends MotionKind>(
  animated: MotionAnimatedNode,
  kind: K,
  parents: readonly MotionValue<MotionKind>[],
): MotionValue<K> {
  const parentNodes = parents.map(nodeOf);
  if (__DEV__) {
    for (const parent of parentNodes) {
      if (parent.state === 'released' && deferred === null) {
        console.error(
          'Astryx: a value was derived from a released motion value; it moves with nothing until that value is held again.',
        );
      }
    }
  }
  return make(animated, kind, parentNodes, false) as MotionValue<K>;
}

function interpolationConfig<O extends number | string>(
  config: MotionInterpolation<O>,
): Animated.InterpolationConfig<O> {
  const extrapolate = config.extrapolate ?? 'clamp';
  return {
    inputRange: [...config.inputRange],
    outputRange: [...config.outputRange],
    extrapolateLeft: config.extrapolateLeft ?? extrapolate,
    extrapolateRight: config.extrapolateRight ?? extrapolate,
  };
}

type Interpolable = {
  interpolate<O extends number | string>(
    config: Animated.InterpolationConfig<O>,
  ): Animated.AnimatedInterpolation<O>;
};

/** A number mapped through [config]'s ranges, natively (clamped at both ends unless `extrapolate` says otherwise). */
export function interpolate(
  value: MotionValue<'number'>,
  config: MotionInterpolation<number>,
): MotionValue<'number'> {
  const source = nodeOf(value).animated as unknown as Interpolable;
  return derived(source.interpolate(interpolationConfig(config)), 'number', [
    value,
  ]);
}

/** A number mapped to an angle (`'0deg'`…`'180deg'`) for a rotate or skew transform. */
export function interpolateAngle(
  value: MotionValue<'number'>,
  config: MotionInterpolation<MotionAngle>,
): MotionValue<'angle'> {
  const source = nodeOf(value).animated as unknown as Interpolable;
  return derived(
    source.interpolate<string>(interpolationConfig<string>(config)),
    'angle',
    [value],
  );
}

/** A number mapped to a colour (any colour string React Native parses) for a colour slot. */
export function interpolateColor(
  value: MotionValue<'number'>,
  config: MotionInterpolation<string>,
): MotionValue<'color'> {
  const source = nodeOf(value).animated as unknown as Interpolable;
  return derived(
    source.interpolate<string>(interpolationConfig<string>(config)),
    'color',
    [value],
  );
}

function operand(value: MotionOperand): number | MotionAnimatedNode {
  return typeof value === 'number' ? value : nodeOf(value).animated;
}

function motionOperands(
  ...values: readonly MotionOperand[]
): MotionValue<'number'>[] {
  return values.filter(
    (value): value is MotionValue<'number'> => typeof value !== 'number',
  );
}

type AnimatedOperand = Parameters<typeof Animated.add>[0];

/** [a] + [b], natively (one side may be a constant). */
export function add(
  a: MotionValue<'number'>,
  b: MotionOperand,
): MotionValue<'number'>;
export function add(a: number, b: MotionValue<'number'>): MotionValue<'number'>;
export function add(a: MotionOperand, b: MotionOperand): MotionValue<'number'> {
  return derived(
    Animated.add(operand(a) as AnimatedOperand, operand(b) as AnimatedOperand),
    'number',
    motionOperands(a, b),
  );
}

/** [a] × [b], natively (one side may be a constant). */
export function multiply(
  a: MotionValue<'number'>,
  b: MotionOperand,
): MotionValue<'number'>;
export function multiply(
  a: number,
  b: MotionValue<'number'>,
): MotionValue<'number'>;
export function multiply(
  a: MotionOperand,
  b: MotionOperand,
): MotionValue<'number'> {
  return derived(
    Animated.multiply(
      operand(a) as AnimatedOperand,
      operand(b) as AnimatedOperand,
    ),
    'number',
    motionOperands(a, b),
  );
}

/**
 * [value]'s changes accumulated and held within [min, max], natively: a collapsing bar that hides as content scrolls
 * up and returns as soon as it scrolls down.
 */
export function diffClamp(
  value: MotionValue<'number'>,
  min: number,
  max: number,
): MotionValue<'number'> {
  return derived(
    Animated.diffClamp(
      nodeOf(value).animated as Parameters<typeof Animated.diffClamp>[0],
      min,
      max,
    ),
    'number',
    [value],
  );
}

/** [value] held within [min, max], natively. */
export function clamp(
  value: MotionValue<'number'>,
  min: number,
  max: number,
): MotionValue<'number'> {
  return interpolate(value, {
    inputRange: [min, max],
    outputRange: [min, max],
    extrapolate: 'clamp',
  });
}

/** The read-only Animated node of a motion value, for an Animated-only consumer (see `motionAsAnimated`). */
export type MotionAnimatedRead<K extends MotionKind> = K extends 'number'
  ? Animated.AnimatedInterpolation<number>
  : Animated.AnimatedInterpolation<string>;

/**
 * [value]'s native node for an existing Animated-only consumer (an Animated style built by hand, a library API that
 * takes an Animated node to read), so a site migrates part by part. Typed as a read-only node: nothing may write it,
 * and it stays the same node, so the consumer moves with the motion value. Writers take a root through the sources.
 */
export function motionAsAnimated<K extends MotionKind>(
  value: MotionValue<K>,
): MotionAnimatedRead<K> {
  return nodeOf(value).animated as unknown as MotionAnimatedRead<K>;
}

/**
 * A read-only motion value over an Animated number another owner already keeps native and alive (chromeScroll's
 * `scrollY`, a gesture host's value): values derived from it are motion values (released with it), while the wrapped
 * value itself is never written, held or dropped here. Use it instead of a second native mapping of the same event.
 */
export function motionFromAnimated(
  value: Animated.Value | Animated.AnimatedInterpolation<number>,
): MotionValue<'number'> {
  return make(value, 'number', [], false, true) as MotionValue<'number'>;
}

// The motion module's own seam (motion/style.ts, motion/sources.ts, motion/hooks.ts): nothing outside src/internal/motion
// imports these.

/** @internal The Animated node [value] stands for (a released value logs a dev error: it moves nothing). */
export function animatedNodeOf(
  value: MotionValue<MotionKind>,
): MotionAnimatedNode {
  const node = nodeOf(value);
  if (__DEV__ && node.state === 'released') {
    console.error(
      'Astryx: a released motion value was bound; it moves nothing until it is held again.',
    );
  }
  return node.animated;
}

/** @internal Stops (detaches) every animation running on [value]; their settle callbacks hear false. */
export function stopAnimations(value: MotionRoot): void {
  for (const attachment of [...nodeOf(value).attachments]) {
    if (attachment.kind === 'animation') {
      attachment.detach();
    }
  }
}

/** @internal Throws unless [value] is a root (the only value a native source writes). */
export function assertMotionRoot(value: MotionRoot): void {
  if (!nodeOf(value).writable) {
    throw new Error(
      'Astryx: a derived motion value cannot be written; drive its root.',
    );
  }
}

/** @internal The Animated.Value of a root. */
export function animatedValueOf(value: MotionRoot): Animated.Value {
  assertMotionRoot(value);
  return animatedNodeOf(value) as Animated.Value;
}

/**
 * @internal Registers [attachment] on every value of [targets] (holding them first): releasing any of them detaches it.
 * Returns the registered attachment, whose `detach` unregisters it and then runs [detach].
 */
export function registerAttachment(
  kind: MotionAttachment['kind'],
  targets: readonly MotionValue<MotionKind>[],
  detach: () => void,
): MotionAttachment {
  const targetNodes = targets.map(nodeOf);
  for (const node of targetNodes) {
    retainNode(node);
  }
  let attached = true;
  const attachment: MotionAttachment = {
    kind,
    isAttached: () => attached,
    detach: () => {
      if (!attached) {
        return;
      }
      attached = false;
      for (const node of targetNodes) {
        node.attachments.delete(attachment);
      }
      counts[kind === 'mapping' ? 'mappings' : 'animations'] -= 1;
      detach();
    },
  };
  for (const node of targetNodes) {
    node.attachments.add(attachment);
  }
  counts[kind === 'mapping' ? 'mappings' : 'animations'] += 1;
  return attachment;
}

/**
 * @internal Runs [create] with value creation deferred (a hook's render): the values it makes start idle and are
 * returned with it for the hook's effect to hold (`holdMade`) and release (`releaseMade`).
 */
export function makeDeferred<T>(create: () => T): {
  readonly value: T;
  readonly made: readonly object[];
} {
  const outer = deferred;
  const made: MotionNode[] = [];
  deferred = made;
  try {
    return {value: create(), made};
  } finally {
    deferred = outer;
  }
}

/** @internal Holds the values a deferred creation made (in creation order: parents first). */
export function holdMade(made: readonly object[]): void {
  for (const node of made as readonly MotionNode[]) {
    retainNode(node);
  }
}

/** @internal Releases the values a deferred creation made (and everything derived from them). */
export function releaseMade(made: readonly object[]): void {
  for (const node of made as readonly MotionNode[]) {
    releaseNode(node);
  }
}

/** Test only: the live values, native event mappings and running animations right now. */
export function motionLiveCountForTesting(): {
  readonly values: number;
  readonly mappings: number;
  readonly animations: number;
} {
  return {...counts};
}
