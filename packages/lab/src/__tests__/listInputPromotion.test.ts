// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file listInputPromotion.test.ts
 * @input The `@astryxdesign/lab` entry
 * @output Tests that Lab exports no ListInput value, and, through the type
 *   check, none of the five ListInput types Lab exported before the promotion
 * @position Testing; checks packages/lab/src/index.ts after the promotion
 */

import {describe, expect, it} from 'vitest';
import * as lab from '../index';
// @ts-expect-error Lab exports no ListInput types.
import type {ListInputChange} from '../index';
// @ts-expect-error Lab exports no ListInput types.
import type {ListInputColumn} from '../index';
// @ts-expect-error Lab exports no ListInput types.
import type {ListInputProps} from '../index';
// @ts-expect-error Lab exports no ListInput types.
import type {ListInputRenderContext} from '../index';
// @ts-expect-error Lab exports no ListInput types.
import type {ListInputValueContext} from '../index';

// Keeps the type imports above in the type check.
export type NoListInputTypes = [
  ListInputChange,
  ListInputColumn,
  ListInputProps,
  ListInputRenderContext,
  ListInputValueContext,
];

describe('@astryxdesign/lab after the ListInput promotion', () => {
  it('exports no ListInput: callers import it from @astryxdesign/core', () => {
    expect(
      Object.keys(lab).filter(name => name.startsWith('ListInput')),
    ).toEqual([]);
  });
});
