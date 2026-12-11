// Copyright (c) Meta Platforms, Inc. and affiliates.

import {afterEach, describe, expect, it} from 'vitest';

import {realmValue} from './realm';

const KEY = Symbol.for('@astryxdesign/lab/topoicon/realm-test/v1');
const isBox = (value: unknown): value is {n: number} =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as {n?: unknown}).n === 'number';

afterEach(() => {
  delete (globalThis as Record<symbol, unknown>)[KEY];
});

describe('realmValue', () => {
  it('gives every caller of one key the same value', () => {
    const a = realmValue(KEY, () => ({n: 1}), isBox);
    const b = realmValue(KEY, () => ({n: 2}), isBox);
    expect(b).toBe(a);
    expect(b.n).toBe(1);
  });

  it('keeps a value of its own when the stored value has another shape', () => {
    (globalThis as Record<symbol, unknown>)[KEY] = 'not a box';
    const own = realmValue(KEY, () => ({n: 3}), isBox);
    expect(own.n).toBe(3);
    expect((globalThis as Record<symbol, unknown>)[KEY]).toBe('not a box');
  });
});
