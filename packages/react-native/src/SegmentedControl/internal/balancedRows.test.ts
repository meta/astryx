// Copyright (c) Meta Platforms, Inc. and affiliates.

import {balancedRowSizes, rowSizes} from './balancedRows';

describe('balancedRowSizes', () => {
  it('row sizes are balanced by count, the first rows taking the extra one', () => {
    expect(rowSizes(4, 2)).toEqual([2, 2]);
    expect(rowSizes(5, 2)).toEqual([3, 2]);
    expect(rowSizes(7, 3)).toEqual([3, 2, 2]);
    expect(rowSizes(3, 1)).toEqual([3]);
  });

  it('the fewest balanced rows that fit at one-line widths (gaps counted)', () => {
    expect(balancedRowSizes([90, 110, 130, 90], 362, 2)).toEqual([2, 2]);
    expect(balancedRowSizes([90, 100, 110], 362, 2)).toEqual([3]);
    expect(balancedRowSizes([100, 100, 100], 302, 2)).toEqual([2, 1]);
    expect(balancedRowSizes([100, 100, 100], 304, 2)).toEqual([3]);
    // Balanced by count even when widths differ: [300, 50] and [50, 50] each fit.
    expect(balancedRowSizes([300, 50, 50, 50], 362, 2)).toEqual([2, 2]);
    // [330, 50] does not fit, so three rows: [330, 50] still does not, so four (one per row).
    expect(balancedRowSizes([330, 50, 50, 50], 362, 2)).toEqual([1, 1, 1, 1]);
  });

  it('one per row when a segment is wider than the room; null while anything is unmeasured', () => {
    expect(balancedRowSizes([900, 100], 362, 2)).toEqual([1, 1]);
    expect(balancedRowSizes([90, undefined], 362, 2)).toBeNull();
    expect(balancedRowSizes([90, 90], null, 2)).toBeNull();
    expect(balancedRowSizes([], 362, 2)).toBeNull();
  });
});
