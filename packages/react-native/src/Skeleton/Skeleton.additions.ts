// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Skeleton (rn-library.md section 4; authored by A §1.2: upstream has no components/Skeleton.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Skeleton',
  baseTarget: 'root',
  /**
   * core's `number | string` mixes kinds (pixels or a CSS length) and would be web-only, leaving no way to size the
   * placeholder. The number half is offered (density-independent pixels); omitted, the placeholder fills its parent
   * as core's `'100%'` default does. CSS strings stay on the web.
   */
  typeOverrides: {width: 'number', height: 'number'},
  /** core's `'none' | 0 | 1 | 2 | 3 | 4 | 'rounded'` mixes strings and numbers; each native value maps to one web value. */
  projections: {
    radius: {
      none: 'none',
      '0': '0',
      '1': '1',
      '2': '2',
      '3': '3',
      '4': '4',
      rounded: 'rounded',
    },
  },
};
