// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file listInputPromotion.test.ts
 * @input The `@astryxdesign/lab` entry
 * @output Tests that Lab exports no ListInput value, and, through the type
 *   check, no ListInput type
 * @position Testing; checks packages/lab/src/index.ts after the promotion
 */

import {describe, expect, it} from 'vitest';
import * as lab from '../index';
// @ts-expect-error Lab exports no ListInput types.
import type {ListInputProps} from '../index';

// Keeps the type import above in the type check.
export type NoListInputProps = ListInputProps;

describe('@astryxdesign/lab after the ListInput promotion', () => {
  it('exports no ListInput: callers import it from @astryxdesign/core', () => {
    expect(
      Object.keys(lab).filter(name => name.startsWith('ListInput')),
    ).toEqual([]);
  });
});
