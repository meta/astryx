// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file lottieImport.test.ts
 * @input The Lottie fixtures in ../__fixtures__/lottie
 * @output Tests the CSS, SVG, morph tracks, sampling and feature report of compile
 * @position Internal to Lab; colocated test for lottieImport.ts
 *
 * A compiled animation uses native CSS keyframes and never animates `d`.
 */

import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, it} from 'vitest';

import {
  compile,
  morphPathAt,
  sample,
  type LottieAnimation,
  type MorphTrack,
} from './lottieImport';

const FIX = path.join(__dirname, '..', '__fixtures__', 'lottie');
// Fixture JSON is untyped; the tests read nested fields directly.
const load = (n: string): LottieAnimation =>
  JSON.parse(
    fs.readFileSync(path.join(FIX, n + '.json'), 'utf8'),
  ) as LottieAnimation;
const NAMES = ['checkCircle', 'heart', 'loading', 'menu', 'playPause'];

function frameTrack(m: MorphTrack): Extract<MorphTrack, {mode: 'frames'}> {
  if (m.mode !== 'frames') {
    throw new Error('expected a frames track');
  }
  return m;
}

function runtimeTrack(m: MorphTrack): Extract<MorphTrack, {mode: 'runtime'}> {
  if (m.mode !== 'runtime') {
    throw new Error('expected a runtime track');
  }
  return m;
}

describe('Lottie import', () => {
  it('every fixture compiles with nothing unsupported', () => {
    for (const n of NAMES) {
      const o = compile(load(n), {name: n});
      expect(o.report.unsupported, n).toEqual([]);
      expect(o.report.tracks, `${n}: has animation tracks`).toBeGreaterThan(0);
      expect(o.css).toMatch(/@keyframes/);
      expect(o.css, `${n}: never animates the d property`).not.toMatch(
        /(^|[;{])\s*d\s*:/,
      );
    }
  });

  it('trim paths become stroke-dasharray/offset on pathLength 100', () => {
    const o = compile(load('checkCircle'), {name: 'cc'});
    expect(o.svg).toMatch(/pathLength="100"/);
    expect(o.css).toMatch(/stroke-dasharray:/);
    expect(o.css).toMatch(/stroke-dashoffset:/);
  });

  it('path morphs are topology frames or runtime keys, never CSS d', () => {
    const frames = compile(load('menu'), {name: 'm', morph: 'frames'});
    expect(frames.report.morphTracks).toBe(2);
    expect(frames.morphs.every(m => frameTrack(m).frames.length >= 2)).toBe(
      true,
    );
    expect(frames.css).toMatch(/@property --f/);
    const runtime = compile(load('menu'), {name: 'm', morph: 'runtime'});
    expect(runtime.morphs.every(m => runtimeTrack(m).keys.length >= 2)).toBe(
      true,
    );
    const cache: Record<number, string> = {};
    const track = runtimeTrack(runtime.morphs[0]);
    const d1 = morphPathAt(track, 5, cache);
    expect(morphPathAt(track, 5, cache), 'cached').toBe(d1);
    expect(d1, 'both modes produce the same path').toBe(
      frameTrack(frames.morphs[0]).frames[5],
    );
  });

  it('reduced motion holds the rest frame; loop and duration are tokens', () => {
    const o = compile(load('heart'), {name: 'h'});
    expect(o.css).toMatch(
      /prefers-reduced-motion: reduce\)\{\.tl-h \*\{animation:none!important\}/,
    );
    expect(
      o.css,
      'one iteration unless asked (Lottie defaults to no loop)',
    ).toMatch(/var\(--icon-anim-iterations,1\)/);
    expect(o.css).toMatch(/var\(--icon-anim-duration,0\.333s\)/);
  });

  it('colours are theme roles and stroke widths follow the weight scale', () => {
    const o = compile(load('heart'), {name: 'h'});
    expect(o.svg).toMatch(/var\(--icon-ink, currentColor\)/);
    expect(o.svg).toMatch(/var\(--icon-stroke-scale, 1\)/);
    expect(o.svg, 'var() never in a presentation attribute').not.toMatch(
      /(fill|stroke)="var\(/,
    );
  });

  it('accessibility is one labelled element, or hidden when decorative', () => {
    expect(compile(load('heart'), {name: 'h', title: 'Like'}).svg).toMatch(
      /role="img" aria-label="Like"><title>Like<\/title>/,
    );
    expect(compile(load('heart'), {name: 'h'}).svg).toMatch(
      /aria-hidden="true"/,
    );
  });

  it('a hold key and keys past the out point are sampled exactly', () => {
    const layer = load('checkCircle').layers?.[1];
    const tm = layer?.shapes?.[0].it?.find(x => x.ty === 'tm');
    expect(sample(tm?.s, 8)).toEqual([100]);
    expect(sample(tm?.s, 9), "the value after a hold is the key's own").toEqual(
      [0],
    );
    const menu = compile(load('menu'), {name: 'm'});
    const stops = [...menu.css.matchAll(/([\d.]+)%\{/g)].map(m => +m[1]);
    expect(
      stops.length > 0 && stops.every(v => v >= 0 && v <= 100),
      'no keyframe outside 0-100%',
    ).toBe(true);
  });

  it('unsupported features are reported with their handling', () => {
    const json: LottieAnimation = {
      fr: 30,
      ip: 0,
      op: 10,
      w: 24,
      h: 24,
      assets: [{id: 'i', p: 'data:image/png;base64,AA'}],
      layers: [
        {ty: 2, nm: 'img'},
        {ty: 0, nm: 'pre', refId: 'x'},
        {ty: 5, nm: 'text'},
        {
          ty: 4,
          nm: 'masked',
          hasMask: true,
          masksProperties: [{}],
          ks: {},
          shapes: [],
        },
        {ty: 4, nm: 'matte', tt: 1, ks: {}, shapes: []},
        {ty: 4, nm: 'remap', tm: {a: 0, k: 0}, ks: {}, shapes: []},
        {
          ty: 4,
          nm: 'expr',
          ks: {p: {a: 0, k: [0, 0], x: 'wiggle(1,2)'}},
          shapes: [{ty: 'gr', it: [{ty: 'mm'}, {ty: 'rp'}, {ty: 'tr'}]}],
        },
      ],
    };
    const features = compile(json, {name: 'x'}).report.unsupported.map(
      u => u.feature,
    );
    for (const f of [
      'image assets',
      'image layer',
      'precomp',
      'text layer',
      'mask',
      'track matte',
      'time remap',
      'expression',
      'merge paths',
      'repeater',
    ]) {
      expect(features, f).toContain(f);
    }
  });
});
