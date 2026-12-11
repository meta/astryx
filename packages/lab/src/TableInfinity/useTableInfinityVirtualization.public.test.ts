// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTableInfinityVirtualization.public.test.ts
 * @input The Lab package entry
 * @output Guards that the entry exports TableInfinityOptions, the type the
 *   hook's doc names for its options
 * @position Public API test guarding @astryxdesign/lab
 */

import {describe, expect, expectTypeOf, it} from 'vitest';
import * as lab from '../index';
import type {TableInfinityOptions} from '../index';

type Row = {id: string};

describe('useTableInfinityVirtualization public types', () => {
  it('exports the options type that the hook takes', () => {
    expect(typeof lab.useTableInfinityVirtualization).toBe('function');
    // The type checker fails this file when the entry has no such export.
    expectTypeOf<TableInfinityOptions<Row>>().toEqualTypeOf<
      Parameters<typeof lab.useTableInfinityVirtualization<Row>>[0]
    >();
  });
});
