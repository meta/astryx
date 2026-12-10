// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file lottieImport.test.ts
 * @input The Lottie fixtures in ../__fixtures__/lottie
 * @output Tests the CSS, SVG, morph frames, sampling and feature report of
 *   compile, and the segment timer of controls
 * @position Internal to Lab; colocated test for lottieImport.ts
 *
 * A compiled animation uses native CSS keyframes and never animates `d`.
 */

import fs from 'node:fs';
import path from 'node:path';
import {afterEach, describe, expect, it, vi} from 'vitest';

import {
  compile,
  controls,
  sample,
  type LottieAnimation,
  type LottieProp,
  type LottieShape,
} from './lottieImport';

const FIX = path.join(__dirname, '..', '__fixtures__', 'lottie');
// Fixture JSON is untyped; the tests read nested fields directly.
const load = (n: string): LottieAnimation =>
  JSON.parse(
    fs.readFileSync(path.join(FIX, n + '.json'), 'utf8'),
  ) as LottieAnimation;
const NAMES = ['checkCircle', 'heart', 'loading', 'menu', 'playPause'];

/** A stand-in for a Web Animations Animation: time moves only on advance(). */
class FakeAnimation {
  currentTime = 0;
  playbackRate = 1;
  playing = false;
  play(): void {
    this.playing = true;
  }
  pause(): void {
    this.playing = false;
  }
  reverse(): void {
    this.playbackRate = -this.playbackRate;
    this.playing = true;
  }
  advance(ms: number): void {
    if (this.playing) {
      this.currentTime += ms * this.playbackRate;
    }
  }
}

function fakeElement(): {
  el: Element;
  anim: FakeAnimation;
  tick: (ms: number) => void;
} {
  const anim = new FakeAnimation();
  const el = {getAnimations: () => [anim]} as unknown as Element;
  return {
    el,
    anim,
    tick: ms => {
      anim.advance(ms);
      vi.advanceTimersByTime(ms);
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
});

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

  it('path morphs are precomputed frames that CSS steps through, never CSS d', () => {
    const frames = compile(load('menu'), {name: 'm'});
    expect(frames.report.morphTracks).toBe(2);
    expect(frames.morphs.every(m => m.frames.length >= 2)).toBe(true);
    expect(frames.css).toMatch(/@property --f/);
    expect(frames.svg).toContain(frames.morphs[0].frames[5]);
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

  it('escapes the title in the label and the title element', () => {
    const svg = compile(load('heart'), {name: 'h', title: 'R&D "<like>"'}).svg;
    const escaped = 'R&amp;D &quot;&lt;like&gt;&quot;';
    expect(svg).toContain(
      'role="img" aria-label="' + escaped + '"><title>' + escaped + '</title>',
    );
    // An already escaped title keeps its text: the name is "R&amp;D", not "R&D".
    expect(compile(load('heart'), {name: 'h', title: 'R&amp;D'}).svg).toContain(
      'aria-label="R&amp;amp;D"',
    );
  });

  it('writes only finite positive numbers for the view box and size', () => {
    const hostile = {
      ...load('heart'),
      w: '24" onload="x' as unknown as number,
      h: -5,
    };
    const svg = compile(hostile, {
      name: 'h',
      size: '1" onload="y' as unknown as number,
    }).svg;
    expect(svg).toContain('viewBox="0 0 24 24" width="24" height="24"');
    expect(svg).not.toContain('onload');
  });

  it('a segment stops at its end, at the current speed', () => {
    vi.useFakeTimers();
    const {el, anim, tick} = fakeElement();
    const c = controls(el);
    c.speed(2);
    c.segment(0, 400);
    tick(150);
    expect(anim.playing, 'not yet at 400 ms of animation time').toBe(true);
    tick(60);
    expect(anim.playing).toBe(false);
    expect(anim.currentTime).toBe(400);
  });

  it('a speed change during a segment moves its end timer', () => {
    vi.useFakeTimers();
    const {el, anim, tick} = fakeElement();
    const c = controls(el);
    c.segment(0, 400);
    tick(100);
    c.speed(0.5);
    expect(anim.playbackRate).toBe(0.5);
    tick(500);
    expect(anim.playing, '300 ms of animation time left at half speed').toBe(
      true,
    );
    tick(110);
    expect(anim.playing).toBe(false);
    expect(anim.currentTime).toBe(400);
  });

  it('a new segment or a reverse cancels the earlier segment timer', () => {
    vi.useFakeTimers();
    const {el, anim, tick} = fakeElement();
    const c = controls(el);
    c.segment(0, 100);
    tick(50);
    c.segment(0, 1000);
    tick(200);
    expect(anim.playing, 'the first segment does not stop the second').toBe(
      true,
    );
    c.reverse();
    tick(2000);
    expect(anim.playing, 'no segment timer pauses a reverse').toBe(true);
    expect(vi.getTimerCount()).toBe(0);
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

  it('skips hidden and non-shape layers and reports each skip', () => {
    // On a fill, `r` is the fill rule, not a rotation: 2 is even-odd.
    const evenOddFill = {
      ty: 'fl',
      r: 2,
      c: {a: 0, k: [0, 0, 0, 1]},
      o: {a: 0, k: 100},
    } as unknown as LottieShape;
    const rect: LottieShape = {
      ty: 'gr',
      it: [
        {
          ty: 'rc',
          s: {a: 0, k: [10, 10]},
          p: {a: 0, k: [12, 12]},
          r: {a: 0, k: 0},
        },
        {ty: 'fl', c: {a: 0, k: [0, 0, 0, 1]}, o: {a: 0, k: 100}},
        {ty: 'tr'},
      ],
    };
    const json: LottieAnimation = {
      fr: 30,
      ip: 0,
      op: 10,
      w: 24,
      h: 24,
      layers: [
        {ty: 1, nm: 'solid', ks: {}},
        {ty: 13, nm: 'camera'},
        {ty: 6, nm: 'audio'},
        {ty: 4, nm: 'hidden', hd: true, ks: {}, shapes: [rect]},
        {
          ty: 4,
          nm: 'shown',
          ef: [{ty: 5}],
          bm: 3,
          ks: {},
          shapes: [
            {...rect, hd: true, nm: 'hiddenShape'},
            {
              ty: 'gr',
              it: [
                {ty: 'el', s: {a: 0, k: [8, 8]}, p: {a: 0, k: [12, 12]}},
                evenOddFill,
                {
                  ty: 'st',
                  d: [{n: 'd', v: {a: 0, k: 2}}],
                  c: {a: 0, k: [0, 0, 0, 1]},
                  o: {a: 0, k: 100},
                  w: {a: 0, k: 2},
                },
                {ty: 'tr'},
              ],
            },
          ],
        },
      ],
    };
    const out = compile(json, {name: 'x'});
    const features = out.report.unsupported.map(u => u.feature);
    for (const f of [
      'solid layer',
      'camera layer',
      'audio layer',
      'hidden layer',
      'hidden shape',
      'layer effects',
      'blend mode',
      'stroke dashes',
    ]) {
      expect(features, f).toContain(f);
    }
    // The hidden layer and the hidden shape draw nothing: one ellipse is left.
    expect(out.svg.match(/<path /g)?.length).toBe(1);
    expect(out.svg + out.css).toContain('fill-rule:evenodd');
  });

  it('compiles a position with separate dimensions', () => {
    const json: LottieAnimation = {
      fr: 30,
      ip: 0,
      op: 10,
      w: 24,
      h: 24,
      layers: [
        {
          ty: 4,
          nm: 'split',
          ks: {
            p: {
              s: true,
              x: {
                a: 1,
                k: [
                  {
                    t: 0,
                    s: [4],
                    o: {x: [0.5], y: [0.5]},
                    i: {x: [0.5], y: [0.5]},
                  },
                  {t: 10, s: [20]},
                ],
              },
              y: {a: 0, k: 12},
            } as LottieProp,
          },
          shapes: [],
        },
      ],
    };
    const out = compile(json, {name: 'x'});
    expect(out.css).not.toContain('NaN');
    expect(out.css).toContain('translate(4px,12px)');
    expect(out.css).toContain('translate(20px,12px)');
    expect(out.report.unsupported).toEqual([]);
  });

  it('keeps layer keys in composition time, inside each in/out window', () => {
    const out = compile(load('loading'), {name: 'l'});
    const json = load('loading');
    const percent = (t: number) =>
      ((t - (json.ip ?? 0)) / ((json.op ?? 0) - (json.ip ?? 0))) * 100;
    for (const layer of json.layers ?? []) {
      const keys: number[] = [];
      const walk = (value: unknown): void => {
        if (Array.isArray(value)) {
          value.forEach(walk);
        } else if (value && typeof value === 'object') {
          const record = value as Record<string, unknown>;
          if (record.a === 1 && Array.isArray(record.k)) {
            for (const kf of record.k as Array<{t?: number}>) {
              if (typeof kf.t === 'number') {
                keys.push(kf.t);
              }
            }
          }
          Object.values(record).forEach(walk);
        }
      };
      walk(layer.shapes);
      walk(layer.ks);
      for (const t of keys) {
        expect(t).toBeGreaterThanOrEqual((layer.ip ?? 0) - 1);
        expect(t).toBeLessThanOrEqual(layer.op ?? 0);
        expect(percent(t)).toBeLessThanOrEqual(100);
      }
    }
    // No compiled track collapses: each keyframe block keeps distinct stops.
    const blocks =
      out.css.match(/@keyframes [^{]+\{(?:[^{}]*\{[^}]*\})+\}/g) ?? [];
    expect(blocks.length).toBeGreaterThan(0);
    for (const block of blocks) {
      const stops = new Set(block.match(/[\d.]+%(?=\{)/g));
      expect(stops.size, block.slice(0, 60)).toBeGreaterThan(1);
    }
    expect(out.report.unsupported).toEqual([]);
  });

  it('starts ellipses at the top and rectangles at the top-right, clockwise', () => {
    const shape = (it: LottieShape): LottieAnimation => ({
      fr: 30,
      ip: 0,
      op: 10,
      w: 24,
      h: 24,
      layers: [
        {
          ty: 4,
          nm: 'l',
          ks: {},
          shapes: [
            {
              ty: 'gr',
              it: [
                it,
                {
                  ty: 'st',
                  c: {a: 0, k: [0, 0, 0, 1]},
                  o: {a: 0, k: 100},
                  w: {a: 0, k: 2},
                },
                {ty: 'tr'},
              ],
            },
          ],
        },
      ],
    });
    const ellipse = compile(
      shape({ty: 'el', p: {a: 0, k: [12, 12]}, s: {a: 0, k: [10, 10]}}),
      {name: 'x'},
    ).svg;
    expect(ellipse).toContain('d="M12 7A5 5 0 1 1 12 17');
    const rect = compile(
      shape({
        ty: 'rc',
        p: {a: 0, k: [12, 12]},
        s: {a: 0, k: [10, 10]},
        r: {a: 0, k: 0},
      }),
      {name: 'x'},
    ).svg;
    expect(rect).toContain('d="M17 7L17 17L7 17L7 7L17 7Z');
    const reversed = compile(
      shape({ty: 'el', p: {a: 0, k: [12, 12]}, s: {a: 0, k: [10, 10]}, d: 3}),
      {name: 'x'},
    ).svg;
    expect(reversed).toContain('d="M12 7A5 5 0 1 0 12 17');
    // A reversed rounded rectangle starts on the right edge below the
    // top-right arc, as the clockwise one does.
    const roundedReversed = compile(
      shape({
        ty: 'rc',
        p: {a: 0, k: [12, 12]},
        s: {a: 0, k: [10, 10]},
        r: {a: 0, k: 2},
        d: 3,
      }),
      {name: 'x'},
    ).svg;
    expect(roundedReversed).toContain('d="M17 9A2 2 0 0 0 15 7L9 7');
  });

  it('reports motion paths, auto-orient, skew, individual trims and unknown keys; compiles miter limits', () => {
    const json: LottieAnimation = {
      fr: 30,
      ip: 0,
      op: 10,
      w: 24,
      h: 24,
      layers: [
        {
          ty: 4,
          nm: 'l',
          ao: 1,
          zz: 1,
          ks: {
            sk: {a: 0, k: 10},
            p: {
              a: 1,
              k: [
                {
                  t: 0,
                  s: [0, 0],
                  to: [0, 5],
                  ti: [0, 5],
                  o: {x: 0.5, y: 0.5},
                  i: {x: 0.5, y: 0.5},
                },
                {t: 10, s: [10, 0]},
              ],
            },
          },
          shapes: [
            {
              ty: 'gr',
              it: [
                {ty: 'el', p: {a: 0, k: [12, 12]}, s: {a: 0, k: [10, 10]}},
                {
                  ty: 'st',
                  ml: 7,
                  c: {a: 0, k: [0, 0, 0, 1]},
                  o: {a: 0, k: 100},
                  w: {a: 0, k: 2},
                },
                {
                  ty: 'tm',
                  m: 2,
                  s: {a: 0, k: 0},
                  e: {a: 0, k: 50},
                  o: {a: 0, k: 0},
                },
                {ty: 'tr'},
              ],
            },
          ],
        },
      ],
    };
    const out = compile(json, {name: 'x'});
    const features = out.report.unsupported.map(u => u.feature);
    for (const f of [
      'motion path',
      'auto-orient',
      'layer skew',
      'individual trim',
      'property zz',
    ]) {
      expect(features, f).toContain(f);
    }
    expect(out.svg + out.css).toContain('stroke-miterlimit:7');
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
