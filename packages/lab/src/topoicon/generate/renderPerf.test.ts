// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file renderPerf.test.ts
 * @input Random loops and the Lucide test model
 * @output Checks that the fast paths (crossing sweep, lazy decode, render
 *   cache, idle warming, length tables) give the same output as the plain ones
 * @position Internal to Lab tests
 */

import crypto from 'node:crypto';

import {describe, expect, it} from 'vitest';

import {decodeModel, parse, pointOnPoly} from '../format/decoder';
import * as C from './iconCache';
import {firstCrossing, renderIcon} from './renderer';
import type {RenderOptions} from './renderer';
import type {RenderResult} from './renderer';
import {fixtureBytes} from '../__tests__/harness';
import type {Loop, Point} from '../format/types';

const bytes = fixtureBytes('lucide-tests.bin');
const lazyModel = () => decodeModel(parse(bytes), {lazy: true});

function cross(a: Point, b: Point, c: Point, d: Point): boolean {
  const o = (p: Point, q: Point, r: Point) =>
    (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return o(a, b, c) > 0 !== o(a, b, d) > 0 && o(c, d, a) > 0 !== o(c, d, b) > 0;
}

/** The first crossing pair of a scan of every pair in order. Boxes must overlap, which excludes collinear float noise. */
function firstByScan(l: Loop): {i: number; j: number} | null {
  const n = l.length;
  if (n < 4) {
    return null;
  }
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) {
        continue;
      }
      const a = l[i];
      const b = l[(i + 1) % n];
      const c = l[j];
      const d = l[(j + 1) % n];
      if (
        Math.max(a[0], b[0]) < Math.min(c[0], d[0]) ||
        Math.max(c[0], d[0]) < Math.min(a[0], b[0])
      ) {
        continue;
      }
      if (
        Math.max(a[1], b[1]) < Math.min(c[1], d[1]) ||
        Math.max(c[1], d[1]) < Math.min(a[1], b[1])
      ) {
        continue;
      }
      if (cross(a, b, c, d)) {
        return {i, j};
      }
    }
  }
  return null;
}

function lcg(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
}

describe('render fast paths', () => {
  it('keeps the page cache and object ids under realm keys, so every copy shares them', () => {
    const realm = globalThis as unknown as Record<symbol, unknown>;
    expect(
      realm[Symbol.for('@astryxdesign/lab/topoicon/render-cache/v1')],
    ).toBe(C.shared);
    const ids = realm[Symbol.for('@astryxdesign/lab/topoicon/object-ids/v1')];
    expect(ids).toEqual(expect.objectContaining({next: expect.any(Number)}));
  });

  it('lists every icon with lazy decode and decodes one only when it is read', () => {
    const eager = decodeModel(parse(bytes));
    const lazy = lazyModel();
    expect(Object.keys(lazy.icons)).toEqual(Object.keys(eager.icons));
    for (const name of ['bell', 'heart', 'house']) {
      expect(
        renderIcon({icon: lazy.icons[name], variant: 'outline', weight: 0.25})
          .svg,
      ).toBe(
        renderIcon({icon: eager.icons[name], variant: 'outline', weight: 0.25})
          .svg,
      );
    }
  });

  it('returns the same result for repeat instances and evicts the least recently used', () => {
    const m = lazyModel();
    const cache = C.create({max: 2});
    const a = cache.render({
      icon: m.icons.bell,
      variant: 'outline',
      weight: 0.25,
      size: 16,
    });
    const b = cache.render({
      icon: m.icons.bell,
      variant: 'outline',
      weight: 0.25,
      size: 16,
    });
    expect(a).toBe(b);
    expect(a.svg).toBe(
      renderIcon({
        icon: m.icons.bell,
        variant: 'outline',
        weight: 0.25,
        size: 16,
      }).svg,
    );
    cache.render({icon: m.icons.heart, variant: 'outline'});
    cache.render({icon: m.icons.house, variant: 'outline'});
    expect(cache.stats()).toEqual({
      size: 2,
      max: 2,
      hits: 1,
      misses: 3,
      evictions: 1,
    });
    cache.setTheme('dark');
    expect(cache.stats().size).toBe(0);
  });

  it('keys every option that changes the output', () => {
    const m = lazyModel();
    const base: RenderOptions = {
      icon: m.icons.bell,
      variant: 'outline',
      size: 16,
    };
    const requests: RenderOptions[] = [
      base,
      {...base, liveArea: false},
      {...base, liveArea: 'short-axis'},
      {...base, safeMargin: 3},
      {...base, smallSizeTopology: 'drop', minFeaturePx: 4},
      {...base, minFeaturePx: 4},
      {...base, pixelSnap: false},
      {...base, containment: false},
      {...base, protectDots: false, weight: 1},
      {...base, colors: {secondary: 'red'}},
      {...base, title: 'Bell'},
      {...base, variant: 'filled', weight: 0.5},
      {...base, variant: 'filled', weight: 0.5, filledRule: null},
    ];
    const cache = C.create();
    const seen = new Set<string>();
    for (const request of requests) {
      const fresh = renderIcon(request).svg;
      seen.add(fresh);
      expect(cache.render(request).svg, JSON.stringify(request)).toBe(fresh);
    }
    // The list is useful only when the options really change the output.
    expect(seen.size).toBeGreaterThan(requests.length / 2);
    expect(cache.stats().misses).toBe(requests.length);
  });

  it('keys exact weight and size, so a nearby value gets its own render', () => {
    const m = lazyModel();
    const cache = C.create();
    const base = {icon: m.icons.bell, variant: 'outline', weight: 0.25};
    const whole = cache.render({...base, size: 16});
    const fractional = cache.render({...base, size: 16.4});
    expect(fractional).not.toBe(whole);
    expect(fractional.svg).toContain('width="16.4"');
    expect(cache.render({...base, weight: 0.2504, size: 16})).not.toBe(whole);
  });

  it('renders a request with an unknown option without the cache', () => {
    const m = lazyModel();
    const cache = C.create();
    const request = {
      icon: m.icons.bell,
      variant: 'outline',
      extra: 1,
    } as RenderOptions;
    expect(cache.key(request)).toBeNull();
    cache.render(request);
    cache.render(request);
    expect(cache.stats()).toMatchObject({size: 0, hits: 0, misses: 0});
  });

  it('warms uncached requests ahead, then renders hit the cache', async () => {
    const m = lazyModel();
    const cache = C.create();
    cache.render({icon: m.icons.bell, variant: 'outline', weight: 0.25});
    const reqs = ['bell', 'heart', 'house', 'heart'].map(n => ({
      icon: m.icons[n],
      variant: 'outline',
      weight: 0.25,
    }));
    const built = await cache.warm(reqs, {schedule: fn => fn()}).done;
    expect(built, 'bell was cached and heart repeats').toBe(2);
    const before = cache.stats().hits;
    for (const r of reqs) {
      cache.render(r);
    }
    expect(cache.stats().hits - before).toBe(4);
    expect(cache.render(reqs[1]).svg).toBe(renderIcon(reqs[1]).svg);
  });

  it('yields after each warm slice of at most budgetMs', async () => {
    let clock = 0;
    let current = 0;
    const fake = {
      renderIcon: (): Pick<RenderResult, 'svg'> => {
        clock += 1;
        current++;
        return {svg: ''};
      },
    };
    const cache = C.create({renderer: fake});
    const slices: number[] = [];
    const reqs = [];
    for (let i = 0; i < 10; i++) {
      reqs.push({icon: {}, weight: i});
    }
    const built = await cache.warm(reqs, {
      budgetMs: 3,
      now: () => clock,
      schedule: fn => {
        if (current) {
          slices.push(current);
        }
        current = 0;
        fn();
      },
    }).done;
    slices.push(current);
    expect(built).toBe(10);
    expect(slices).toEqual([3, 3, 3, 1]);
  });

  it('builds nothing more after a warm is cancelled', async () => {
    const cache = C.create({renderer: {renderIcon: () => ({svg: ''})}});
    const reqs = [];
    for (let i = 0; i < 5; i++) {
      reqs.push({icon: {}, weight: i});
    }
    const scheduled: Array<() => void> = [];
    const w = cache.warm(reqs, {
      budgetMs: 0,
      schedule: fn => scheduled.push(fn),
    });
    scheduled[scheduled.length - 1]();
    w.cancel();
    scheduled[scheduled.length - 1]();
    expect(await w.done).toBe(1);
    expect(cache.stats().size).toBe(1);
  });

  it('gives bit-identical points when it resamples with a precomputed length table', () => {
    const rnd = lcg(11);
    for (let t = 0; t < 500; t++) {
      const poly: Loop = [];
      const n = 3 + Math.floor(rnd() * 60);
      for (let i = 0; i < n; i++) {
        poly.push([rnd() * 24, rnd() * 24]);
      }
      const lens = poly.map((a, i) => {
        const b = poly[(i + 1) % n];
        return Math.hypot(b[0] - a[0], b[1] - a[1]);
      });
      const total = lens.reduce((x, y) => x + y, 0);
      for (let k = 0; k < 20; k++) {
        const s = (rnd() * 3 - 1) * total;
        const a = pointOnPoly(poly, s);
        const b = pointOnPoly(poly, s, lens, total);
        expect(
          Object.is(a[0], b[0]) && Object.is(a[1], b[1]),
          JSON.stringify({poly, s}),
        ).toBe(true);
      }
    }
  });

  it('keeps the decoded loops unchanged (every 5th test icon)', () => {
    // Golden hash of the decoder output for the Lucide test model. A decoder
    // speedup keeps it; a model rebuild or a deliberate geometry change updates it.
    const m = lazyModel();
    const names = Object.keys(m.icons).filter((_, i) => i % 5 === 0);
    const h = crypto.createHash('sha256');
    for (const n of names) {
      h.update(n + JSON.stringify(m.icons[n]));
    }
    expect(h.digest('hex')).toBe(
      '8bc2fdc9152d42a62af4a029843e30d2cd8215d8b75ae0311dc476b9ee6afde5',
    );
  });

  it('finds the same first crossing as a scan of every pair in order', () => {
    const rnd = lcg(5);
    for (let t = 0; t < 5000; t++) {
      const n = 4 + Math.floor(rnd() * 20);
      const loop: Loop = [];
      for (let i = 0; i < n; i++) {
        loop.push([rnd() * 24, rnd() * 24]);
      }
      expect(firstCrossing(loop), JSON.stringify(loop)).toEqual(
        firstByScan(loop),
      );
    }
  });

  it('does not see a crossing in collinear segments with separate extents, so the weight applies in full', () => {
    // Float noise in the orientation test once reported a crossing here, so
    // the offset "collapsed" and the renderer halved the weight.
    const a: Point = [8.969922147710342, 6.792932214707883];
    const b: Point = [9.239922147710343, 7.072932214707885];
    const c: Point = [9.509922147710343, 7.352932214707885];
    const d: Point = [9.779922147710343, 7.6329322147078855];
    expect(firstCrossing([a, b, [9, 12], c, d, [12, 2]])).toBeNull();
    const m = lazyModel();
    const out = renderIcon({
      icon: m.icons['bow-arrow'],
      variant: 'outline',
      weight: 0.5,
    });
    expect(out.delta).toBe(0.5);
    expect(
      out.warnings.some(w => /fell back/.test(w)),
      out.warnings.join('; '),
    ).toBe(false);
  });
});
