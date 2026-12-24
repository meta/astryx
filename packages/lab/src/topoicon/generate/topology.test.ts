// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file topology.test.ts
 * @input Every drawing of the Lucide and Heroicons fixtures, and small
 *   hand-made paths
 * @output Tests the count of parts and holes
 * @position Internal to Lab; colocated test for topology.ts
 */

import {describe, expect, it} from 'vitest';

import {countParts} from './topology';
import {exactPathsOf} from '../__tests__/harness';

describe('countParts', () => {
  it.each([
    ['lucide-tests.bin', []],
    // Its tassel hangs on the cap by a pinch without width.
    ['heroicons-tests.bin', ['filled academic-cap']],
  ])('%s: agrees with the contours of the model', (file, pinched) => {
    const wrong = ['outline', 'filled'].flatMap(variant =>
      exactPathsOf(file, variant).flatMap(({name, paths, parts, holes}) => {
        const n = countParts(paths);
        return n.parts === parts && n.holes === holes
          ? []
          : [`${variant} ${name}`];
      }),
    );
    expect(wrong).toEqual(pinched);
  });

  it('follows the fill rule of each path and joins paths that overlap', () => {
    const nested = 'M2 2H22V22H2zM8 8H16V16H8z';
    expect(countParts([{rule: 'evenodd', d: nested}])).toEqual({
      parts: 1,
      holes: 1,
    });
    expect(countParts([{rule: 'nonzero', d: nested}])).toEqual({
      parts: 1,
      holes: 0,
    });
    expect(
      countParts([
        {rule: 'nonzero', d: 'M2 2H12V12H2z'},
        {rule: 'nonzero', d: 'M10 10H20V20H10z'},
        {rule: 'nonzero', d: 'M2 18H6V22H2z'},
      ]),
    ).toEqual({parts: 2, holes: 0});
    expect(countParts([])).toEqual({parts: 0, holes: 0});
  });
});
