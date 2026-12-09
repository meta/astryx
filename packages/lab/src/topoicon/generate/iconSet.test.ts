// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file iconSet.test.ts
 * @input The Lucide test model's bell, with and without a drawn 700 master
 * @output Tests that set axes are typed functions of their value, that sets
 *   swap axes, and that glyph deltas and unknown props behave as declared
 * @position Internal to Lab; colocated test for iconSet.ts
 */

import {describe, expect, it} from 'vitest';

import {lucideModel} from '../__tests__/harness';
import type {SetGlyph} from './glyphTypes';
import * as S from './iconSet';
import {offsetMaster} from './renderer';
import type {Master} from '../format/types';

const bell: SetGlyph = lucideModel().icons.bell;
const outline = bell.variants.outline as Master;
// A glyph with a drawn master at 700: the set's weight axis returns it as a delta.
const drawn = offsetMaster(outline, 0.3).master!;
const drawn700: Master = {
  ...drawn,
  critical: drawn.critical ?? null,
  axes: {weight: 700, size: null},
};
const bellWithMaster: SetGlyph = {
  name: 'bell',
  variants: {...bell.variants, 'outline@700': drawn700},
};

const weightStep = (r: S.SetRenderResult) =>
  r.plan.find(p => p.axis === 'weight')!;

describe('icon sets', () => {
  it('an axis is a function of its value that returns transforms and deltas', () => {
    const w = weightStep(S.render(S.standard, bell, {weight: 700}));
    expect(w.value).toBe(700);
    expect(w.transforms[0].name).toBe('offset');
    const t = w.transforms[0];
    expect(t.name === 'offset' && t.delta > 0).toBe(true);
  });

  it('the standard set uses a drawn master at its value as a delta; the mono set generates instead', () => {
    const std = S.render(S.standard, bellWithMaster, {weight: 700});
    expect(std.variant).toBe('outline@700');
    expect(weightStep(std).deltas).toEqual([{variant: 'outline@700'}]);
    const mono = S.render(S.mono, bellWithMaster, {weight: 700});
    expect(mono.variant).toBe('outline');
    expect(weightStep(mono).deltas.length).toBe(0);
  });

  it('swapping the weight axis changes the output, and the base glyph is untouched', () => {
    const before = JSON.stringify(outline.surfaces);
    const a = S.render(S.standard, bell, {weight: 700}).svg;
    const b = S.render(S.mono, bell, {weight: 700}).svg;
    expect(a).not.toBe(b);
    expect(JSON.stringify(outline.surfaces)).toBe(before);
    expect(S.mono.name).toBe('mono');
  });

  it('each set declares its value types: standard weight snaps to 300..700, mono takes 100..900', () => {
    const std = S.render(S.standard, bell, {weight: 680});
    expect(weightStep(std).value).toBe(700);
    expect(std.warnings.some(w => /not one of/.test(w))).toBe(true);
    expect(weightStep(S.render(S.mono, bell, {weight: 900})).value).toBe(900);
    expect(weightStep(S.render(S.mono, bell, {weight: 1200})).value).toBe(900);
  });

  it('a theme can swap one axis implementation with withAxis', () => {
    const coarse = S.withAxis(
      S.standard,
      'pixelGrid',
      {
        type: 'number',
        min: 0,
        max: 24,
        default: 12,
        apply: g => (g ? {transforms: [{name: 'pixel', grid: g}]} : {}),
      },
      'brand',
    );
    const r = S.render(coarse, bell, {});
    expect(r.plan.find(p => p.axis === 'pixelGrid')!.value).toBe(12);
    expect(coarse.name).toBe('brand');
    expect(
      S.standard.axes.pixelGrid.default,
      'the original set is unchanged',
    ).toBe(0);
  });

  it('pixel grid is an axis too; unknown props are ignored with a warning', () => {
    const r = S.render(S.standard, bell, {pixelGrid: 12, level: 0.5});
    expect(r.svg).toMatch(/crispEdges/);
    expect(r.warnings.some(w => /no "level" axis/.test(w))).toBe(true);
  });

  it('a glyph can add its own deltas at given axis values', () => {
    const g: SetGlyph = {
      ...bellWithMaster,
      deltas: {'weight=600': 'outline@700'},
    };
    expect(S.render(S.standard, g, {weight: 600}).variant).toBe('outline@700');
  });
});
