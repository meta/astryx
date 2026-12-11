// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file axes.test.ts
 * @input Battery and bell glyph records; the exact-path axes model fixture
 * @output Tests that declared axes become CSS custom properties and labels,
 *   clamp, snap and warn, and that axis metadata survives the decode
 * @position Internal to Lab; colocated test for axes.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {describe, expect, it} from 'vitest';

import * as A from './axes';
import * as V3 from '../format/decoder';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = path.join(HERE, '..', '__fixtures__', 'exact', 'axes-v4.bin');

const level = {
  min: 0,
  max: 1,
  default: 1,
  anchors: [0, 0.1, 0.25, 0.5, 0.75, 1],
  label: 'Battery {percent}',
};
const battery = {name: 'battery', axes: {level}};
const stepped = {
  name: 'battery',
  axes: {level: {...level, snap: 'anchors' as const}},
};
const bell = {name: 'bell', axes: {}};

describe('glyph value axes', () => {
  it('a declared axis becomes a CSS custom property and an accessible label', () => {
    const r = A.resolve(battery, {icon: battery, level: 0.6}, {dev: false});
    expect(r.style).toEqual({'--icon-level': '0.6'});
    expect(r.label).toBe('Battery 60%');
  });

  it('values clamp to the axis range; the default applies when unset', () => {
    expect(A.resolve(battery, {level: 3}, {dev: false}).values.level).toBe(1);
    expect(A.resolve(battery, {}, {dev: false}).values.level).toBe(1);
  });

  it('snap "anchors" rounds to the nearest shipped step', () => {
    expect(A.resolve(stepped, {level: 0.6}, {dev: false}).values.level).toBe(
      0.5,
    );
  });

  it('an undeclared axis is ignored with a warning (untyped JS)', () => {
    const r = A.resolve(bell, {icon: bell, level: 0.6}, {dev: false});
    expect(r.style).toEqual({});
    expect(r.warnings).toEqual(['bell has no "level" axis; ignored']);
  });

  it('axis metadata travels in the glyph file (eager and lazy decode)', () => {
    const bytes = new Uint8Array(fs.readFileSync(FIXTURE));
    for (const lazy of [false, true]) {
      const m = V3.decodeModel(V3.parse(bytes), {lazy});
      expect(m.icons.house.axes).toEqual({
        level: {
          min: 0,
          max: 1,
          default: 1,
          anchors: [0, 0.5, 1],
          label: 'House {percent}',
        },
      });
      expect(m.icons.heart.axes).toBeUndefined();
    }
  });
});
