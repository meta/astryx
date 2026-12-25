// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * FloatingHeader's scroll interpolations, kept across renders: one node per range for one offset, travel and Reduce
 * Motion setting. A re-render (the app's store moving, the header's own measurements) then hands each animated part the
 * same nodes, so React Native's animated-props memo (keyed by node identity) keeps the part's native animated graph
 * instead of building a new one per part per render; new nodes every render also cost each part a JavaScript node graph
 * and its native create, connect and drop calls. The values are the same as freshly made ones: a node is a pure
 * function of its range. Nodes a committed render did not use are dropped (`sweep`), so a header whose layout moves
 * keeps only the current ranges.
 */
import {Animated} from 'react-native';

export type HeaderProgress =
  Animated.AnimatedInterpolation<number> | ReturnType<typeof Animated.multiply>;

export class HeaderInterpolations {
  private readonly nodes = new Map<string, HeaderProgress>();
  private readonly keys = new WeakMap<HeaderProgress, string>();
  private readonly used = new Set<string>();
  private readonly half: number;
  /** Under Reduce Motion: a moving part dips out and back (null otherwise). */
  readonly fade: Animated.AnimatedInterpolation<number> | null;

  constructor(
    private readonly scrollY: Animated.Value,
    private readonly travel: number,
    private readonly reduced: boolean,
  ) {
    this.half = travel / 2;
    this.fade = reduced
      ? scrollY.interpolate({
          inputRange: [0, this.half, travel],
          outputRange: [1, 0, 1],
          extrapolate: 'clamp',
        })
      : null;
  }

  /** A render starts: what it uses is what the commit keeps. */
  begin(): void {
    this.used.clear();
  }

  /** After a commit: forget the nodes the committed render did not use. */
  sweep(): void {
    if (this.used.size === 0) {
      return;
    }
    for (const key of this.nodes.keys()) {
      if (!this.used.has(key)) {
        this.nodes.delete(key);
      }
    }
  }

  private node<T extends HeaderProgress>(key: string, make: () => T): T {
    this.used.add(key);
    const known = this.nodes.get(key);
    if (known !== undefined) {
      return known as T;
    }
    const made = make();
    this.nodes.set(key, made);
    this.keys.set(made, key);
    return made;
  }

  /** From `from` at rest to `to` collapsed (under Reduce Motion it swaps halfway). */
  placed(from: number, to: number): Animated.AnimatedInterpolation<number> {
    const {scrollY, half, travel: T} = this;
    return this.node(`p ${from} ${to}`, () =>
      this.reduced
        ? scrollY.interpolate({
            inputRange: [0, half, half, T],
            outputRange: [from, from, to, to],
            extrapolate: 'clamp',
          })
        : scrollY.interpolate({
            inputRange: [0, T],
            outputRange: [from, to],
            extrapolate: 'clamp',
          }),
    );
  }

  /** Fades a part out over `by` of the travel. */
  leaving(by: number): Animated.AnimatedInterpolation<number> {
    return this.node(`l ${by}`, () =>
      this.scrollY.interpolate({
        inputRange: [0, by * this.travel],
        outputRange: [1, 0],
        extrapolate: 'clamp',
      }),
    );
  }

  /** An opacity, dipped by `fade` under Reduce Motion. */
  faded(
    opacity: Animated.AnimatedInterpolation<number> | number,
  ): HeaderProgress | number {
    const {fade} = this;
    if (fade === null) {
      return opacity;
    }
    if (typeof opacity === 'number') {
      return this.node(`f ${opacity}`, () => Animated.multiply(fade, opacity));
    }
    // An interpolation from this cache is multiplied once per its key; any other node is multiplied fresh.
    const key = this.keys.get(opacity);
    return key === undefined
      ? Animated.multiply(fade, opacity)
      : this.node(`f ${key}`, () => Animated.multiply(fade, opacity));
  }
}
