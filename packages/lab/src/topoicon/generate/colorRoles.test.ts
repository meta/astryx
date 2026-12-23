// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file colorRoles.test.ts
 * @input The Lucide test model fixture and small synthetic glyphs
 * @output Tests duotone colour roles, ambiguity, authored roles and knockouts
 * @position Internal to Lab; colocated test for colorRoles.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {describe, expect, it} from 'vitest';

import {assign} from './colorRoles';
import {decodeModel, parse} from '../format/decoder';
import type {Loop, Master} from '../format/types';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const M = decodeModel(
  parse(
    new Uint8Array(
      fs.readFileSync(
        path.join(HERE, '..', '__fixtures__', 'lucide-tests.bin'),
      ),
    ),
  ),
  {lazy: true},
);
const outline = (n: string): Master => M.icons[n].variants.outline as Master;
const roles = (n: string) => assign(outline(n), {stroke: 2});

// Former hand tags: the surface indexes that are secondary.
const HAND: Record<string, number[]> = {
  'circle-dot': [1],
  'bell-dot': [1],
  'user-plus': [2],
  'cloud-rain': [1, 2, 3],
  'battery-medium': [1, 2],
  'map-pin': [1],
  'message-circle-plus': [1],
  'calendar-plus': [1],
  'folder-check': [1],
  'mail-check': [1],
  'shield-check': [1],
  'lock-keyhole': [1],
};

const sq = (x0: number, y0: number, x1: number, y1: number): Loop => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

describe('colour roles', () => {
  it('the classifier reproduces the 12 hand-tagged glyphs', () => {
    for (const [n, idx] of Object.entries(HAND)) {
      const want = outline(n).surfaces.map((_, i) =>
        idx.includes(i) ? 'secondary' : 'primary',
      );
      expect(roles(n).roles, n).toEqual(want);
    }
  });

  it('modifiers and interior marks are secondary on glyphs it was not tuned on', () => {
    for (const n of [
      'bell-plus',
      'user-check',
      'folder-plus',
      'calendar-check',
      'mail-plus',
      'circle-check',
      'file-check',
      'heart-plus',
      'house-plus',
      'shield-alert',
      'badge-check',
      'message-square-plus',
    ]) {
      const r = roles(n);
      expect(
        r.roles[0] === 'primary' || r.roles.indexOf('primary') >= 0,
        n,
      ).toBe(true);
      expect(r.roles.includes('secondary'), `${n}: has a secondary part`).toBe(
        true,
      );
      expect(r.ambiguous, n).toBe(false);
    }
  });

  it('two parts of comparable mass stay one colour and are flagged', () => {
    const r = assign(
      {
        surfaces: [
          {outer: sq(2, 2, 11, 22), holes: []},
          {outer: sq(13, 2, 22, 22), holes: []},
        ],
      },
      {stroke: 2},
    );
    expect(r.roles).toEqual(['primary', 'primary']);
    expect(r.ambiguous).toBe(true);
  });

  it('an authored role always wins', () => {
    const r = assign(outline('circle-dot'), {
      stroke: 2,
      authored: ['secondary', 'primary'],
    });
    expect(r.roles).toEqual(['secondary', 'primary']);
  });

  it('a filled glyph whose mark is a knockout paints the knockout', () => {
    const check: Loop = [
      [7, 12],
      [10, 15],
      [17, 8],
      [18, 9],
      [10, 17],
      [6, 13],
    ];
    const disc = {surfaces: [{outer: sq(2, 2, 22, 22), holes: [check]}]};
    expect(assign(disc, {stroke: 2, filled: true}).knockouts).toEqual([
      {surface: 0, hole: 0},
    ]);
    expect(
      assign(disc, {stroke: 2}).knockouts,
      'outline glyphs have no knockout marks',
    ).toEqual([]);
  });
});
