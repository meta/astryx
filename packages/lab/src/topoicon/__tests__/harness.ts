// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file harness.ts
 * @input The test model fixtures in ../__fixtures__
 * @output Exports the renderer and decoder namespaces, cached fixture
 *   models, masterOf, exactPathsOf, FIXTURES, loopsOfD, render, bounds and
 *   frameOverflow
 * @position Internal to Lab tests; shared by the topoicon rule tests
 *
 * render() renders an icon and parses the emitted path data back into
 * loops, so a test can check the geometry that a browser draws.
 */

import fs from 'node:fs';
import path from 'node:path';

import * as V3 from '../format/decoder';
import type {DecodedModel} from '../format/decoder';
import * as R from '../generate/renderer';
import type {
  RenderOptions,
  RenderResult,
  SourceIcon,
} from '../generate/renderer';
import type {
  ExactPath,
  Loop,
  Master,
  Model,
  Point,
  Variant,
} from '../format/types';

export {R, V3};

const FIXTURE_DIR = path.join(__dirname, '..', '__fixtures__');

/** The bytes of a file in the fixture folder. */
export function fixtureBytes(name: string): Uint8Array {
  return new Uint8Array(fs.readFileSync(path.join(FIXTURE_DIR, name)));
}

const models = new Map<string, DecodedModel>();

function cachedModel(file: string): DecodedModel {
  let model = models.get(file);
  if (!model) {
    model = V3.decodeModel(V3.parse(fixtureBytes(file)));
    models.set(file, model);
  }
  return model;
}

/** The Lucide test model (outline, filled and duotone variants), decoded once. */
export function lucideModel(): DecodedModel {
  return cachedModel('lucide-tests.bin');
}

/** The Heroicons test model, decoded once. */
export function heroiconsModel(): DecodedModel {
  return cachedModel('heroicons-tests.bin');
}

/** Glyphs that each exercise at least one generation rule. */
export const FIXTURES = [
  'calendar-days',
  'info',
  'circle-dot',
  'ellipsis',
  'grip-vertical',
  'house',
  'eye',
  'camera',
  'heart',
  'bell',
  'target',
  'square',
];

function isMaster(v: Variant | undefined): v is Master {
  return !!v && Array.isArray((v as Partial<Master>).surfaces);
}

/** One master of a decoded icon. It throws when the variant is missing or is a coloring. */
export function masterOf(
  icon: {variants: Record<string, Variant>},
  variant = 'outline',
): Master {
  const v = icon.variants[variant];
  if (!isMaster(v)) {
    throw new Error('no ' + variant + ' master');
  }
  return v;
}

const packedModels = new Map<string, Model>();

/**
 * Every drawing of one variant of a fixture model as exact paths, with the
 * stored curves. The even-odd rule gives the holes.
 */
export function exactPathsOf(
  file: string,
  variant: string,
): Array<{name: string; paths: ExactPath[]; parts: number; holes: number}> {
  const model = packedModels.get(file) ?? V3.parse(fixtureBytes(file));
  packedModels.set(file, model);
  const pt = (p: Point): string => p.map(v => v / model.quant).join(' ');
  return Object.entries(model.icons).flatMap(([name, icon]) => {
    const v = icon.variants[variant];
    if (!v || !('surfaces' in v) || !v.surfaces.length) {
      return [];
    }
    const refs = v.surfaces.flatMap(s => [s.outer, ...s.holes]);
    const d = refs
      .map(ref => {
        const {start, segments} = model.loops[ref];
        const body = segments.map(
          ([, pts]) => 'LQC'[pts.length - 1] + pts.map(pt).join(' '),
        );
        return 'M' + pt(start) + body.join('') + 'Z';
      })
      .join('');
    return [
      {
        name,
        paths: [{rule: 'evenodd', d}],
        parts: v.surfaces.length,
        holes: refs.length - v.surfaces.length,
      },
    ];
  });
}

const NUMBER = /-?(?:\d+\.?\d*|\.\d+)/g;

function numbers(text: string): number[] {
  return (text.match(NUMBER) || []).map(Number);
}

/** Parses emitted path data (absolute, or compact relative) into loops of 3 or more points. */
export function loopsOfD(d: string): Loop[] {
  const out: Loop[] = [];
  for (const sub of d.split(/[Zz]/)) {
    const s = sub.trim();
    if (!s) {
      continue;
    }
    let pts: Loop;
    if (s.includes('l')) {
      const [m, l] = s.slice(1).split('l');
      const [x0, y0] = numbers(m);
      pts = [[x0, y0]];
      const r = numbers(l);
      for (let i = 0; i + 1 < r.length; i += 2) {
        const p = pts[pts.length - 1];
        pts.push([p[0] + r[i], p[1] + r[i + 1]]);
      }
    } else {
      const v = numbers(s);
      pts = [];
      for (let i = 0; i + 1 < v.length; i += 2) {
        pts.push([v[i], v[i + 1]]);
      }
    }
    if (pts.length >= 3) {
      out.push(pts);
    }
  }
  return out;
}

export type HarnessRender = RenderResult & {loops: Loop[]};

/** Renders the outline variant by default and adds the emitted loops. */
export function render(
  icon: SourceIcon,
  opts?: Partial<RenderOptions>,
): HarnessRender {
  const r = R.renderIcon({variant: 'outline', icon, ...opts});
  const d = [...r.svg.matchAll(/ d="([^"]+)"/g)].map(m => m[1]).join('');
  return {...r, loops: loopsOfD(d)};
}

export function bounds(loops: Loop[]): {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
} {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const l of loops) {
    for (const [x, y] of l) {
      if (x < x0) {
        x0 = x;
      }
      if (x > x1) {
        x1 = x;
      }
      if (y < y0) {
        y0 = y;
      }
      if (y > y1) {
        y1 = y;
      }
    }
  }
  return {x0, y0, x1, y1};
}

/** How far ink goes outside the 24x24 frame, in units (0 when it is inside). */
export function frameOverflow(loops: Loop[]): number {
  const b = bounds(loops);
  return Math.max(0, -b.x0, -b.y0, b.x1 - 24, b.y1 - 24);
}
