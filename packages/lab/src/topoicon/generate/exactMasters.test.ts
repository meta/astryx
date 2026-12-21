// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file exactMasters.test.ts
 * @input The exact-path model fixture and its source SVG files
 * @output Tests that exact masters render their source path data unchanged
 * @position Internal to Lab; generation-rule test for the renderer and decoder
 *
 * A master stored exactly renders its source path data at its own weight
 * and size. Other weights and sizes generate from the topology.
 */

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {describe, expect, it} from 'vitest';

import * as V3 from '../format/decoder';
import {resolveMaster, renderIcon} from './renderer';
import type {DecodedIcon} from '../format/decoder';
import {lucideModel} from '../__tests__/harness';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FIX = path.join(HERE, '..', '__fixtures__', 'exact');
const model = V3.decodeModel(
  V3.parse(new Uint8Array(fs.readFileSync(path.join(FIX, 'exact-v4.bin')))),
);
const numbers = (d: string): Array<string | number> =>
  (d.match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)/g) || []).map(t =>
    /[A-Za-z]/.test(t) ? t : Number(t),
  );
const sourceD = (name: string): string[] =>
  [
    ...fs
      .readFileSync(path.join(FIX, `${name}-filled.svg`), 'utf8')
      .matchAll(/ d="([^"]+)"/g),
  ].map(m => m[1]);
const emittedD = (svg: string): string[] =>
  [...svg.matchAll(/ d="([^"]+)"/g)].map(m => m[1]);

describe('exact masters', () => {
  it('a master at its own coordinate renders its source path data', () => {
    for (const name of ['heart', 'bell', 'house']) {
      const r = renderIcon({icon: model.icons[name], variant: 'filled'});
      expect(r.exact, name).toBe(true);
      expect(emittedD(r.svg).map(numbers), name).toEqual(
        sourceD(name).map(numbers),
      );
    }
  });

  it('a weight change on the anchor generates from its topology', () => {
    const r = renderIcon({
      icon: model.icons.heart,
      variant: 'filled',
      weight: 0.25,
    });
    expect(r.exact).not.toBe(true);
    expect(Math.abs((r.delta ?? NaN) - 0.25)).toBeLessThan(1e-9);
  });

  it('another size generates (no size master); its own size stays exact', () => {
    expect(
      renderIcon({icon: model.icons.bell, variant: 'filled', size: 16}).exact,
    ).not.toBe(true);
    expect(
      renderIcon({icon: model.icons.bell, variant: 'filled', size: 24}).exact,
    ).toBe(true);
  });

  it('an exact-only master renders unchanged and warns when asked to change', () => {
    const r = renderIcon({
      icon: model.icons.house,
      variant: 'filled@700',
      weight: 0.2,
    });
    expect(r.exact).toBe(true);
    expect(r.warnings.some(w => /no topology/.test(w))).toBe(true);
  });

  it('a transform wraps the exact master without editing it', () => {
    const r = renderIcon({
      icon: model.icons.heart,
      variant: 'filled',
      transform: [-1, 0, 0, 1, 24, 0],
    });
    expect(r.svg).toMatch(/<g transform="matrix\(-1 0 0 1 24 0\)">/);
    expect(emittedD(r.svg).map(numbers)).toEqual(sourceD('heart').map(numbers));
  });

  it('resolveMaster picks the exact master, else the nearest anchor with an offset', () => {
    const house = model.icons.house;
    expect(
      resolveMaster(house, {style: 'filled', weight: 700, size: 24}),
    ).toEqual({
      variant: 'filled@700',
      weight: 0,
      exact: true,
    });
    expect(
      resolveMaster(house, {style: 'filled', weight: 500, size: 24}),
    ).toEqual({
      variant: 'filled',
      weight: 0,
      exact: true,
    });
    const mid = resolveMaster(house, {style: 'filled', weight: 600, size: 24});
    // The 700 master is exact-only, so the anchor generates.
    expect(mid.variant).toBe('filled');
    expect(Math.abs(mid.weight - 0.125)).toBeLessThan(1e-9);
  });

  it('resolveMaster never answers a style the icon does not have with another style', () => {
    const heart = model.icons.heart;
    expect(Object.keys(heart.variants)).not.toContain('outline');
    const pick = resolveMaster(heart, {
      style: 'outline',
      weight: 500,
      size: 24,
    });
    expect(pick).toEqual({variant: 'outline', weight: 0, exact: false});
    expect(heart.variants[pick.variant]).toBeUndefined();
  });

  it('shipped models decode unchanged (no exact data)', () => {
    const lucide = lucideModel();
    const outline = lucide.icons.heart.variants.outline;
    expect('exact' in outline ? outline.exact : undefined).toBeUndefined();
    expect(
      renderIcon({icon: lucide.icons.heart, variant: 'outline'}).exact,
    ).toBeUndefined();
  });

  it('a small exact master keeps its own grid (a 20 px master drawn on 20 units)', () => {
    const icon: DecodedIcon = {
      variants: {
        'filled/20': {
          surfaces: [],
          critical: null,
          exact: [{rule: 'evenodd', d: 'M2 2h16v16H2z'}],
          axes: {weight: 500, size: 20},
        },
      },
    };
    const out = renderIcon({icon, variant: 'filled/20', size: 20});
    expect(out.svg).toMatch(/viewBox="0 0 20 20" width="20" height="20"/);
    // Without topology the master scales on the same grid.
    const big = renderIcon({icon, variant: 'filled/20', size: 40});
    expect(big.svg).toMatch(/viewBox="0 0 20 20" width="40" height="40"/);
  });
});
