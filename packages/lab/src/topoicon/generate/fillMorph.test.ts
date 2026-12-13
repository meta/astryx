// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file fillMorph.test.ts
 * @input A frame with a window and an inner square; a ring with a thin slot
 * @output Tests the hole list, the fill strategy mask, the default fill
 *   rule and the fill morph in the variant build
 * @position Internal to Lab; colocated test for fillMorph.ts
 */

import {describe, expect, it} from 'vitest';

import * as F from './fillMorph';
import * as TV from './variantBuild';
import type {ExactPath} from '../format/types';

// A frame with a window, and a small square inside the window.
const FRAME: ExactPath[] = [
  {rule: 'nonzero', d: 'M2 2h20v20H2zM6 6v12h12V6zm4 4h4v4h-4z'},
];
// A ring with a thin slot (a knockout line) and a wide window.
const SLOT: ExactPath[] = [
  {rule: 'nonzero', d: 'M2 2h20v20H2zM6 6v6h12V6zM6 15v1h12v-1z'},
];

describe('fill morph', () => {
  it('lists holes with stable ids, area, width and what sits inside them', () => {
    const hs = F.holes(FRAME);
    expect(hs.length).toBe(1);
    expect([hs[0].id, hs[0].area, hs[0].width, hs[0].inner]).toEqual([
      1,
      144,
      6,
      [2],
    ]);
  });

  it('filling a hole removes its contour; a part inside it becomes a knockout; numbers stay in place', () => {
    const out = F.fill(FRAME, {mask: 2});
    expect(out[0].rule).toBe('evenodd');
    expect(out[0].d).toBe('M2 2h20v20H2zM6 6m4 4h4v4h-4z');
    expect(
      F.fill(FRAME, {mask: 0}),
      'mask 0 leaves the drawing as it is',
    ).toEqual(FRAME);
  });

  it('default rule: wide holes fill, thin slots (knockout lines) stay open; the width is a parameter', () => {
    const hs = F.holes(SLOT);
    const wide = hs.find(h => h.area > 50)!.id;
    const thin = hs.find(h => h.area < 50)!.id;
    expect(F.defaultFill(hs)).toEqual([wide]);
    expect(F.defaultFill(hs, {fillMinWidth: 0.1}).sort()).toEqual(
      [wide, thin].sort(),
    );
    expect(F.PARAMS.fillMinWidth.default).toBe(1.6);
  });

  it('materialize builds a filled anchor from the outline anchor with the fill morph', () => {
    const icon = {
      variants: {
        outline: {exact: FRAME},
        filled: {
          morphs: [['fill', {mask: 2}]] as Array<
            [string, Record<string, number>]
          >,
        },
      },
    };
    const f = TV.materialize(icon, {style: 'filled', weight: 500});
    expect(f.paths[0].d).toBe('M2 2h20v20H2zM6 6m4 4h4v4h-4z');
    // Heavier filled weights start from the filled anchor.
    const f7 = TV.materialize(icon, {style: 'filled', weight: 700});
    expect(f7.source).toBe('generated-default');
  });
});
