// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * HeaderInterpolations: one node per range kept across renders (so React Native's animated-props memo keeps each part's
 * native graph), the same values as fresh nodes, and only the ranges a committed render used.
 */
import {Animated} from 'react-native';
import {HeaderInterpolations} from './interpolations';

/** The value a node holds at an offset (the interpolation runs in JavaScript here). */
const at = (scrollY: Animated.Value, offset: number, node: unknown) => {
  scrollY.setValue(offset);
  return (node as {__getValue: () => number}).__getValue();
};

describe('HeaderInterpolations', () => {
  it('hands back the same node for the same range, and a new one for another range', () => {
    const scrollY = new Animated.Value(0);
    const cache = new HeaderInterpolations(scrollY, 100, false);
    cache.begin();
    const a = cache.placed(0, 10);
    expect(cache.placed(0, 10)).toBe(a);
    expect(cache.placed(0, 11)).not.toBe(a);
    expect(cache.leaving(0.4)).toBe(cache.leaving(0.4));
    expect(cache.leaving(0.4)).not.toBe(cache.leaving(0.5));
  });

  it('draws what fresh nodes draw: placed and leaving over the travel, clamped; the Reduce Motion swap at halfway and its dip', () => {
    const scrollY = new Animated.Value(0);
    const cache = new HeaderInterpolations(scrollY, 100, false);
    const placed = cache.placed(4, 24);
    expect([
      at(scrollY, -20, placed),
      at(scrollY, 0, placed),
      at(scrollY, 50, placed),
      at(scrollY, 100, placed),
      at(scrollY, 300, placed),
    ]).toEqual([4, 4, 14, 24, 24]);
    const leaving = cache.leaving(0.4);
    expect([
      at(scrollY, 0, leaving),
      at(scrollY, 20, leaving),
      at(scrollY, 40, leaving),
      at(scrollY, 90, leaving),
    ]).toEqual([1, 0.5, 0, 0]);
    expect(cache.fade).toBeNull();
    expect(cache.faded(0.7)).toBe(0.7);

    const reduced = new HeaderInterpolations(scrollY, 100, true);
    const swap = reduced.placed(4, 24);
    expect([
      at(scrollY, 0, swap),
      at(scrollY, 49, swap),
      at(scrollY, 51, swap),
      at(scrollY, 100, swap),
    ]).toEqual([4, 4, 24, 24]);
    expect([
      at(scrollY, 0, reduced.fade!),
      at(scrollY, 50, reduced.fade!),
      at(scrollY, 100, reduced.fade!),
    ]).toEqual([1, 0, 1]);
    const dipped = reduced.faded(swap);
    expect(reduced.faded(swap)).toBe(dipped);
    expect(reduced.faded(1)).toBe(reduced.faded(1));
    expect(at(scrollY, 100, dipped)).toBe(24);
    expect(at(scrollY, 50, dipped)).toBe(0);
  });

  it('a commit keeps only the ranges its render used', () => {
    const scrollY = new Animated.Value(0);
    const cache = new HeaderInterpolations(scrollY, 100, false);
    cache.begin();
    const kept = cache.placed(0, 10);
    const dropped = cache.placed(0, 20);
    cache.sweep();
    cache.begin();
    expect(cache.placed(0, 10)).toBe(kept);
    cache.sweep();
    cache.begin();
    expect(cache.placed(0, 10)).toBe(kept);
    expect(cache.placed(0, 20)).not.toBe(dropped);
  });
});
