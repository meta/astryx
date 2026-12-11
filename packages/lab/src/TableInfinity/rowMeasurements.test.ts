// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {INACTIVE_ROW_LIMIT, RowMeasurements} from './rowMeasurements';

describe('RowMeasurements', () => {
  it('reads a height by index through the key last seen there, and reports changes', () => {
    const cache = new RowMeasurements();
    expect(cache.heightAt('a', 7)).toBeUndefined();
    expect(cache.set('a', 7, 'row-7', 48)).toBe(true);
    expect(cache.set('a', 7, 'row-7', 48)).toBe(false);
    expect(cache.heightAt('a', 7)).toBe(48);
    expect(cache.set('a', 7, 'row-7', 52)).toBe(true);
    expect(cache.heightAt('a', 7)).toBe(52);
    // Another row now shows at index 7, so the index reads that row's height.
    expect(cache.set('a', 7, 'row-9', 52)).toBe(false);
    expect(cache.set('a', 8, 'row-7', 52)).toBe(true);
    expect(cache.heightAt('a', 8)).toBe(52);
    expect(cache.keyAt('a', 7)).toBe('row-9');
  });

  it('keeps the height of a row that moves to another index, which stops answering at the old one', () => {
    const cache = new RowMeasurements();
    cache.set('a', 3, 'k', 70);
    cache.set('a', 4, 'other', 70);
    // Index 4 reads 70 before and after; only index 3 changes, and that counts.
    expect(cache.set('a', 4, 'k', 70)).toBe(true);
    expect(cache.heightAt('a', 4)).toBe(70);
    expect(cache.heightAt('a', 3)).toBeUndefined();
    expect(cache.size).toBe(2);
  });

  it('moves a row that moved index to the back of the trim order', () => {
    const cache = new RowMeasurements();
    cache.set('a', 0, 'moved', 40);
    cache.set('a', 1, 'still', 40);
    // A move at the same height is a change, so 'moved' is now the most recent.
    expect(cache.set('a', 5, 'moved', 40)).toBe(true);
    cache.trim('a', new Set(), 1);
    expect(cache.heightAt('a', 5)).toBe(40);
    expect(cache.heightAt('a', 1)).toBeUndefined();
  });

  it('reads each index through the row last measured there after a sort', () => {
    const cache = new RowMeasurements();
    cache.set('a', 0, 'r0', 10);
    cache.set('a', 1, 'r1', 20);
    cache.set('a', 2, 'r2', 30);
    // Reverse the rows: r2 is measured at index 0 first.
    cache.set('a', 0, 'r2', 30);
    expect([0, 1, 2].map(index => cache.heightAt('a', index))).toEqual([
      30,
      20,
      undefined,
    ]);
    cache.set('a', 2, 'r0', 10);
    expect([0, 1, 2].map(index => cache.heightAt('a', index))).toEqual([
      30, 20, 10,
    ]);
  });

  it('starts empty for a new source and ignores reads and trims of another source', () => {
    const cache = new RowMeasurements();
    cache.set('a', 1, 'x', 30);
    expect(cache.heightAt('b', 1)).toBeUndefined();
    cache.trim('b', new Set(), 0);
    expect(cache.heightAt('a', 1)).toBe(30);
    cache.set('b', 2, 'y', 40);
    expect(cache.heightAt('a', 1)).toBeUndefined();
    expect(cache.heightAt('b', 2)).toBe(40);
    expect(cache.size).toBe(1);
  });

  it('keeps every mounted row plus at most `limit` others, least recently changed out first', () => {
    const cache = new RowMeasurements();
    for (let index = 0; index < 10; index++) {
      cache.set('a', index, `r${index}`, 20 + index);
    }
    // Changing r1 makes it the most recent measurement.
    cache.set('a', 1, 'r1', 99);
    cache.trim('a', new Set(['r0', 'r2']), 3);
    expect(cache.size).toBe(5);
    expect(cache.heightAt('a', 0)).toBe(20);
    expect(cache.heightAt('a', 2)).toBe(22);
    expect(cache.heightAt('a', 1)).toBe(99);
    expect(cache.heightAt('a', 9)).toBe(29);
    expect(cache.heightAt('a', 8)).toBe(28);
    expect(cache.heightAt('a', 3)).toBeUndefined();
    expect(cache.heightAt('a', 7)).toBeUndefined();
  });

  it('keeps 512 rows that are not mounted by default', () => {
    const cache = new RowMeasurements();
    for (let index = 0; index < 600; index++) {
      cache.set('a', index, index, 24);
    }
    cache.trim('a', new Set([0, 1]));
    expect(INACTIVE_ROW_LIMIT).toBe(512);
    expect(cache.size).toBe(514);
    expect(cache.heightAt('a', 0)).toBe(24);
    expect(cache.heightAt('a', 2)).toBeUndefined();
    expect(cache.heightAt('a', 599)).toBe(24);
  });

  it('bounds the index-to-key map', () => {
    const cache = new RowMeasurements(4);
    for (let index = 0; index < 6; index++) {
      cache.set('a', index, `r${index}`, 30);
    }
    expect(cache.keyAt('a', 0)).toBeUndefined();
    expect(cache.keyAt('a', 1)).toBeUndefined();
    expect(cache.keyAt('a', 2)).toBe('r2');
    expect(cache.keyAt('a', 5)).toBe('r5');
  });
});
