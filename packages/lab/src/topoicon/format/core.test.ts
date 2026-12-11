// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file core.test.ts
 * @input Exact-path model fixtures
 * @output Tests the container parser and stored-path SVG emission
 * @position Internal to Lab; colocated test for core.ts
 *
 * The decoder reuses the core parser, and core svg() emits the same
 * markup as the renderer for every exact master.
 */

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {describe, expect, it} from 'vitest';

import * as C from './core';
import * as V3 from './decoder';
import {renderIcon} from '../generate/renderer';
import type {Master} from './types';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FIX = path.join(HERE, '..', '__fixtures__', 'exact');
const models = ['exact-v4.bin', 'axes-v4.bin'].map(
  f => new Uint8Array(fs.readFileSync(path.join(FIX, f))),
);

describe('core', () => {
  it('decoder parses with the core parser', () => {
    expect(V3.parse).toBe(C.parse);
    for (const b of models) {
      expect(V3.parse(b)).toEqual(C.parse(b));
    }
  });

  it('core svg() is the renderer output for every exact master at its own coordinate', () => {
    let n = 0;
    for (const b of models) {
      const parsed = C.parse(b);
      const decoded = V3.decodeModel(V3.parse(b));
      for (const [name, icon] of Object.entries(decoded.icons)) {
        for (const [key, v] of Object.entries(icon.variants)) {
          if (!('exact' in v) || !v.exact || !v.exact.length) {
            continue;
          }
          const size = (v.axes && v.axes.size) || 24;
          const optionSets = [
            {},
            {colors: {ink: '#123', secondary: 'red'}},
            {title: 'A & <b>'},
          ];
          for (const opts of optionSets) {
            const want = renderIcon({icon, variant: key, size, ...opts}).svg;
            expect(
              C.svg(parsed.icons[name].variants[key], {size, ...opts}),
              `${name}/${key}`,
            ).toBe(want);
            n++;
          }
        }
      }
    }
    expect(n).toBeGreaterThanOrEqual(6);
  });

  it('a small exact master keeps its own grid; a variant without stored paths returns null', () => {
    const v: Master = {
      surfaces: [],
      critical: null,
      exact: [{rule: 'nonzero', d: 'M2 2h16v16H2z'}],
      axes: {weight: 500, size: 20},
    };
    expect(C.svg(v)).toMatch(/viewBox="0 0 20 20" width="20" height="20"/);
    expect(C.svg(v, {size: 20})).toBe(
      renderIcon({
        icon: {variants: {'filled/20': v}},
        variant: 'filled/20',
        size: 20,
      }).svg,
    );
    expect(
      C.svg({
        surfaces: [],
        critical: null,
        morphs: [['weight', {delta: 0.25}]],
      }),
    ).toBeNull();
  });
});
