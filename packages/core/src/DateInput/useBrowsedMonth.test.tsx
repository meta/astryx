// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useBrowsedMonth.test.tsx
 * @input useBrowsedMonth rendered with an opening month that arrives after the
 *   first render, as a hydrated sheet learns it, and a range that narrows and
 *   widens
 * @output Proves the clamped month is stored in the render that learns the
 *   opening month, so a later widening keeps it
 * @position Unit test for the touch sheets' shared browsed-month hook
 */

import {renderHook} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {useBrowsedMonth} from './useBrowsedMonth';

type Props = {anchored: number | null; min: number; max: number};

function useMonth({anchored, min, max}: Props): number {
  return useBrowsedMonth(anchored, anchored ?? 0, min, max)[0];
}

describe('useBrowsedMonth', () => {
  it('keeps the in-range month when the opening month arrives out of range and the range then widens', () => {
    const {result, rerender} = renderHook(useMonth, {
      initialProps: {anchored: null as number | null, min: 0, max: 9},
    });
    // The opening month (11) arrives after the first render, past `max`.
    rerender({anchored: 11, min: 0, max: 9});
    expect(result.current).toBe(9);
    // The range widens with no render in between.
    rerender({anchored: 11, min: 0, max: 20});
    expect(result.current).toBe(9);
  });

  it('keeps a month the person moved to when the range narrows and widens again', () => {
    const {result, rerender} = renderHook(
      (props: Props) =>
        useBrowsedMonth(props.anchored, 5, props.min, props.max),
      {initialProps: {anchored: 5, min: 0, max: 20}},
    );
    rerender({anchored: 5, min: 0, max: 3});
    expect(result.current[0]).toBe(3);
    rerender({anchored: 5, min: 0, max: 20});
    expect(result.current[0]).toBe(3);
  });
});
