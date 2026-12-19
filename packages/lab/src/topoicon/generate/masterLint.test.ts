// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file masterLint.test.ts
 * @input Small hand-drawn masters, one per defect, and clean masters
 * @output Tests one failing case per lint rule, and that a clean master
 *   raises nothing
 * @position Internal to Lab; colocated test for masterLint.ts
 */

import {describe, expect, it} from 'vitest';

import * as L from './masterLint';
import type {ExactPath, Point} from '../format/types';

const rules = (fs: L.Finding[]): string[] => fs.map(f => f.rule).sort();
const has = (fs: L.Finding[], rule: L.LintRule): boolean =>
  fs.some(f => f.rule === rule);
const RING: ExactPath = {rule: 'evenodd', d: 'M4 4h16v16H4zM8 8v8h8V8z'};

describe('master lint', () => {
  it('every threshold is a declared, typed parameter', () => {
    for (const [k, spec] of Object.entries(L.PARAMS)) {
      expect(spec.type, k).toBe('number');
      expect(spec.min <= spec.default && spec.default <= spec.max, k).toBe(
        true,
      );
      expect(spec.doc, k).toBeTruthy();
    }
    expect(() => L.resolveParams({nope: 1})).toThrow(/unknown lint parameter/);
  });

  it('a clean master raises nothing', () => {
    expect(rules(L.lintFilled([RING]))).toEqual([]);
    expect(
      rules(L.lintStroked([{d: 'M4 12h16'}, {d: 'M12 4v4'}], {}, 2)),
    ).toEqual([]);
  });

  it('sliver: a tiny loop back to its start point', () => {
    const fs = L.lintFilled([
      {rule: 'evenodd', d: 'M6 4s.42.43.44 1c.01-.31-.09-.65-.44-1H18v16H6z'},
    ]);
    expect(has(fs, 'sliver'), JSON.stringify(fs)).toBe(true);
    const whole = L.lintFilled([
      RING,
      {rule: 'nonzero', d: 'M12 2.5c.1.2.2.5.25.8-.05-.3-.15-.6-.25-.8z'},
    ]);
    expect(has(whole, 'sliver'), 'a whole contour that is a sliver').toBe(true);
  });

  it('spike: an out-and-back corner', () => {
    expect(
      has(
        L.lintFilled([{rule: 'nonzero', d: 'M4 4h8l.5 0-.5 0h8v16H4z'}]),
        'spike',
      ),
    ).toBe(true);
  });

  it('zeroLength: a segment of almost no length', () => {
    expect(
      has(
        L.lintFilled([{rule: 'nonzero', d: 'M4 4h16l.002 0v16H4z'}]),
        'zeroLength',
      ),
    ).toBe(true);
  });

  it('coincident: the outline passes through the same point twice', () => {
    expect(
      has(
        L.lintFilled([{rule: 'nonzero', d: 'M4 4H12V12H4V20H12V12H20V4z'}]),
        'coincident',
      ),
    ).toBe(true);
  });

  it('selfIntersection: the contour crosses itself', () => {
    expect(
      has(
        L.lintFilled([{rule: 'nonzero', d: 'M4 4L20 20H4L20 4z'}]),
        'selfIntersection',
      ),
    ).toBe(true);
  });

  it('tinyContour: a hole or island too small to see', () => {
    expect(
      has(
        L.lintFilled([RING, {rule: 'nonzero', d: 'M2 2h.4v.4H2z'}]),
        'tinyContour',
      ),
    ).toBe(true);
  });

  it('nearTouch: two separate contours almost touching', () => {
    expect(
      has(
        L.lintFilled([{rule: 'nonzero', d: 'M4 4h7.97v16H4zM12 4h8v16h-8z'}]),
        'nearTouch',
      ),
    ).toBe(true);
  });

  it('openPath: a contour that does not close', () => {
    expect(
      has(L.lintFilled([{rule: 'nonzero', d: 'M4 4h16v16H5'}]), 'openPath'),
    ).toBe(true);
  });

  it('wrongWinding: under nonzero, a hole wound like its outer edge is filled in', () => {
    expect(
      has(
        L.lintFilled([{rule: 'nonzero', d: 'M4 4h16v16H4zM8 8h8v8H8z'}]),
        'wrongWinding',
      ),
    ).toBe(true);
    expect(
      has(
        L.lintFilled([{rule: 'nonzero', d: 'M4 4h16v16H4zM8 8v8h8V8z'}]),
        'wrongWinding',
      ),
      'a hole wound the other way is fine',
    ).toBe(false);
  });

  it('arcRadius: an arc radius below half its chord', () => {
    expect(
      has(
        L.lintFilled([{rule: 'nonzero', d: 'M4 12a3 3 0 0 1 16 0z'}]),
        'arcRadius',
      ),
    ).toBe(true);
  });

  it('offGrid: a point off the grid the set uses', () => {
    const pts: Point[] = [
      [1, 1],
      [2, 3],
      [4, 5],
      [6, 7],
      [8, 9],
      [10, 11],
      [12, 13],
      [14, 15],
      [16, 17],
      [18.13, 19],
    ];
    expect(L.detectGrid(pts)).toBe(1);
    const fs = L.offGrid(pts, 1);
    expect(fs.length).toBe(1);
    expect(fs[0].rule).toBe('offGrid');
    expect(
      L.detectGrid([
        [0.13, 0.27],
        [1.41, 2.93],
        [3.3, 4.7],
      ]),
      'no grid: nothing to flag',
    ).toBeNull();
  });

  it('strokeGap and duplicate: stroked masters', () => {
    // Centrelines 2.3u apart with a 2u stroke: 0.3u of white space.
    expect(
      has(
        L.lintStroked([{d: 'M4 10h16'}, {d: 'M4 12.3h16'}], {}, 2),
        'strokeGap',
      ),
    ).toBe(true);
    expect(
      has(
        L.lintStroked([{d: 'M4 10h16'}, {d: 'M4 10h16'}], {}, 2),
        'duplicate',
      ),
    ).toBe(true);
    // A dot drawn by a round cap (h.008v.008) is not a zero-length defect.
    expect(
      rules(
        L.lintStroked([{d: 'M4 10h16'}, {d: 'M12 4h.008v.008H12V4Z'}], {}, 1.5),
      ),
    ).toEqual([]);
    expect(
      has(L.lintStroked([{d: 'M4 10h8l.004 0h8'}], {}, 2), 'zeroLength'),
      'a tiny segment inside a real stroke still is',
    ).toBe(true);
  });

  it('elementsOf reads stroked and filled SVGs', () => {
    const s = L.elementsOf(
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><line x1="1" y1="2" x2="3" y2="4"/></svg>',
    );
    expect(s.kind).toBe('stroked');
    expect(s.kind === 'stroked' && s.elements.length).toBe(2);
    expect(s.kind === 'stroked' && s.strokeWidth).toBe(2);
    const f = L.elementsOf(
      '<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="M4 4h16v16H4z"/></svg>',
    );
    expect(f.kind).toBe('filled');
    expect(f.kind === 'filled' && f.paths[0].rule).toBe('evenodd');
  });
});
