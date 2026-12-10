// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file roles.test.ts
 * @input The Lucide test model fixture
 * @output Tests keylines, dots, terminals, counters, apertures and the live area
 * @position Internal to Lab; colocated test for roles.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {describe, expect, it} from 'vitest';

import {decodeModel, parse} from '../format/decoder';
import {classify} from './roles';
import type {Master} from '../format/types';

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
const roles = (name: string) => classify(outline(name), {stroke: 2}).summary;

describe('roles', () => {
  it('keyline shapes (circle, square, portrait, landscape)', () => {
    expect(roles('circle').keyline).toBe('circle');
    expect(roles('square').keyline).toBe('square');
    expect(roles('smartphone').keyline).toBe('portrait');
    expect(roles('battery').keyline).toBe('landscape');
  });

  it('dots are small compact parts; a short stroke is not a dot', () => {
    expect(roles('ellipsis').dots).toBe(3);
    expect(roles('grip-vertical').dots).toBe(6);
    expect(roles('info').dots).toBe(1);
    expect(roles('minus').dots).toBe(0);
  });

  it('terminals are stroke ends, with their cap style', () => {
    expect(roles('minus').terminals).toBe(2);
    expect(roles('check').terminals).toBe(2);
    expect(roles('link').terminals).toBe(4);
    const caps = classify(outline('minus'), {
      stroke: 2,
    }).surfaces[0].terminals.map(t => t.cap);
    expect(caps).toEqual(['round', 'round']);
  });

  it('counters are enclosed holes; apertures are near-closed openings', () => {
    expect(roles('mail').counters).toBe(2);
    expect(roles('circle').counters).toBe(1);
    expect(roles('link').apertures).toBe(2);
    expect(roles('lock-open').apertures).toBe(1);
    expect(roles('square').apertures).toBe(0);
  });

  it('the live area is the ink bounds and its padding to the frame', () => {
    const p = classify(outline('smartphone'), {stroke: 2}).liveArea.padding;
    for (const side of ['left', 'top', 'right', 'bottom'] as const) {
      expect(p[side] >= 0 && p[side] < 12, side).toBe(true);
    }
    expect(p.left > p.top, 'a portrait glyph has more side padding').toBe(true);
  });
});
