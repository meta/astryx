// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {alignItemWithAnchor} from './alignItemWithAnchor';

describe('alignItemWithAnchor', () => {
  it("puts the item's block centre on the anchor's centre, plus the optical offset", () => {
    const item = document.createElement('div');
    const {getTarget, adjust} = alignItemWithAnchor(() => item, {
      opticalOffset: 1,
    });
    expect(getTarget()).toBe(item);
    expect(
      adjust({layerBlockSize: 300, targetBlockStart: 36, targetBlockSize: 32}),
    ).toBe(53);
  });

  it('aligns the centre exactly with no optical offset', () => {
    const {adjust} = alignItemWithAnchor(() => null);
    expect(
      adjust({layerBlockSize: 120, targetBlockStart: 10, targetBlockSize: 20}),
    ).toBe(20);
  });
});
