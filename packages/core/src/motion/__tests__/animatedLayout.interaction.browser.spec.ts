// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file animatedLayout.interaction.browser.spec.ts
 * @input The animated-layout module bundled with esbuild onto fixture pages
 *   written inline, real Chromium and WebKit (the interaction projects: a
 *   phone with a coarse pointer) plus a fine-pointer describe
 * @output Proof of which elements glide after a reported size change, by how
 *   much, and on one shared start and the theme's move curve. That curve may
 *   be a `linear()` or `steps()` easing. A disclosure's indicator turns on the
 *   timing read where the area is, through a nested theme scope. It checks that
 *   the glide never passes the area or scrolls it, and that nothing moves
 *   without a handle. It checks Reduce Motion by pointer, and the edge reveal:
 *   a block-end and an inline-edge reveal and conceal, and the two-state form.
 *   Each element's moving edge sits on the content beside it on every frame, a
 *   reversal included. The copy of a content area's visible part shows its
 *   content as it was
 * @position Real-browser verification of `spec:AST-105` and
 *   `architecture:react-component-runtime` INV12
 */

import {fileURLToPath} from 'node:url';
import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {requireFrames} from '@astryxdesign/interaction-harness';
import {build} from 'esbuild';
import {cubicBezier} from '../bezier';
import {LATE_START_MS} from '../frameBlock';
import type * as Bundle from './animatedLayoutBundle';
import {stylexDeclarations} from './stylexDeclarationsPlugin';

/** One animation on an element: its first frame and its timing. */
interface MotionRead {
  first: string | null;
  opacity: string | null;
  composite: string;
  duration: number;
  startTime: number | null;
}

declare global {
  interface Window {
    AnimatedLayout: typeof Bundle;
    /** Runs one reported change; resolves after the glide is set up. */
    change: (options: {
      changed: string;
      mutate: string;
      area?: string;
      handle?: boolean;
    }) => Promise<void>;
    /** Animations on an element: their first transform and timing. */
    motionOf: (selector: string) => MotionRead[];
    /** The first animation's keyframes: each one's time in ms and its y. */
    curveOf: (selector: string) => {t: number; y: number}[];
    /**
     * Pauses every animation `ms` into its motion: the page as it shows then,
     * however far apart the browser draws its frames.
     */
    holdAt: (ms: number) => void;
    /** Plays on every animation `holdAt` left paused. */
    resumeAll: () => void;
    /**
     * Plays `animations` by painted frames: each frame moves them `stepMs`
     * further on their own clock and then calls `onFrame`, until they end.
     * A loaded machine then slows the run, but every step is a drawn frame.
     * Then they finish, so their finish runs.
     */
    playByFrames: (
      animations: Animation[],
      stepMs: number,
      onFrame: (ms: number) => void,
    ) => Promise<void>;
    /**
     * An element's box where its glide's own keyframes put it at the glide's
     * current time. WebKit evaluates a compositor-run translate a little
     * ahead of the frame (measured: up to 1.6 px at a fast glide's peak
     * speed, 0 in some frames) while a clip on the main thread reads exactly
     * its keyframes, so the edge proofs place what the edge rides by its
     * keyframes: the same clock the module rides on.
     */
    glideBoxOf: (element: Element) => DOMRect;
    /**
     * A glide's translate at `time` ms of its own clock, from its keyframes.
     * `glideBoxOf` reads it at the glide's current time. A retarget proof
     * reads a replaced glide at the change's start, where it would show then.
     */
    glideOffsetAt: (
      animation: Animation,
      time: number,
    ) => {x: number; y: number};
    /**
     * The px an element's `inset()` clip hides from each side, from its clip
     * animation's own keyframes at its current time (the computed clip when
     * nothing animates it). With `glideBoxOf`, the edge proofs read both
     * sides of a ride on the module's own clock; `computedInsetOf` and the
     * rect read what the engine evaluates, which in WebKit runs a little
     * apart (a compositor translate ahead of the frame, a main-thread clip a
     * frame behind on a late first frame) and is reported beside them.
     */
    insetOf: (element: Element) => {
      top: number;
      right: number;
      bottom: number;
      left: number;
    };
    /** The px an element's computed `inset()` clip hides from each side. */
    computedInsetOf: (element: Element) => {
      top: number;
      right: number;
      bottom: number;
      left: number;
    };
  }
}

let script = '';

test.beforeAll(async () => {
  const result = await build({
    entryPoints: [
      fileURLToPath(new URL('./animatedLayoutBundle.ts', import.meta.url)),
    ],
    plugins: [stylexDeclarations],
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'AnimatedLayout',
    target: 'es2022',
  });
  script = result.outputFiles[0].text;
});

const BASE_STYLE = `
  html, body { margin: 0; font: 14px sans-serif; background: #fff; }
  .area { position: relative; height: 560px; overflow: auto; }
  .row { height: 40px; margin: 0 0 4px; background: #eef; }
  .grow { height: 0; overflow: hidden; background: #fd9; }
  .grow.open { height: 80px; }
`;

const HELPERS = `
window.change = async ({changed, mutate, area = '#area', handle = true}) => {
  const container = document.querySelector(area);
  const target = document.querySelector(changed);
  const layout = handle
    ? AnimatedLayout.createAnimatedLayout(() => container)
    : null;
  const report = AnimatedLayout.reportLayoutChange(layout, () => target);
  report.measureBefore();
  new Function(mutate)();
  report.animate();
  AnimatedLayout.playLayoutChange(layout, target);
  await new Promise(resolve => queueMicrotask(resolve));
};
window.holdAt = ms => {
  for (const animation of document.getAnimations()) {
    animation.pause();
    animation.currentTime = ms;
  }
};
window.resumeAll = () => {
  for (const animation of document.getAnimations()) {
    if (animation.playState === 'paused') {
      animation.play();
    }
  }
};
window.playByFrames = async (animations, stepMs, onFrame) => {
  const end = Math.max(
    0,
    ...animations.map(animation =>
      Number(animation.effect.getComputedTiming().endTime),
    ),
  );
  for (const animation of animations) {
    animation.pause();
  }
  for (let ms = stepMs; ; ms += stepMs) {
    const at = Math.min(ms, end);
    for (const animation of animations) {
      animation.currentTime = at;
    }
    await new Promise(resolve => requestAnimationFrame(() => resolve()));
    onFrame(at);
    if (at >= end) {
      break;
    }
  }
  for (const animation of animations) {
    animation.finish();
  }
};
window.glideOffsetAt = (animation, time) => {
  const numbers = value =>
    [...String(value).matchAll(/(-?[\\d.e+-]+)px/g)].map(m => Number(m[1]));
  const frames = animation.effect.getKeyframes();
  const duration = Number(animation.effect.getTiming().duration);
  const at = Math.min(1, Math.max(0, time / duration));
  let i = 0;
  while (i < frames.length - 2 && frames[i + 1].computedOffset < at) {
    i += 1;
  }
  const [x0 = 0, y0 = 0] = numbers(frames[i].translate);
  const [x1 = 0, y1 = 0] = numbers(frames[i + 1].translate);
  const span = frames[i + 1].computedOffset - frames[i].computedOffset;
  const f = span > 0 ? (at - frames[i].computedOffset) / span : 1;
  return {x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f};
};
window.glideBoxOf = element => {
  // Where layout puts it (offsets ignore transforms; this page lays out on
  // whole pixels), plus its glide's translate from the glide's keyframes at
  // its current time: no evaluated transform is read at all.
  let x = 0;
  let y = 0;
  for (let node = element; node != null; node = node.offsetParent) {
    x += node.offsetLeft + (node === element ? 0 : node.clientLeft);
    y += node.offsetTop + (node === element ? 0 : node.clientTop);
  }
  x -= window.scrollX;
  y -= window.scrollY;
  const animation = element
    .getAnimations()
    .filter(a => a.effect.getKeyframes().some(k => k.translate != null))
    .at(-1);
  if (animation != null) {
    const offset = window.glideOffsetAt(animation, Number(animation.currentTime));
    x += offset.x;
    y += offset.y;
  }
  return new DOMRect(x, y, element.offsetWidth, element.offsetHeight);
};
const parseInset = (value, box) => {
  const out = {top: 0, right: 0, bottom: 0, left: 0};
  const match = /^inset\\(([^)]*?)(?:\\s+round\\s[^)]*)?\\)$/.exec(
    String(value ?? ''),
  );
  if (match == null) {
    return out;
  }
  const [t, r = t, b = t, l = r] = match[1].trim().split(/\\s+/);
  const px = (value, size) =>
    value.endsWith('%') ? (parseFloat(value) / 100) * size : parseFloat(value);
  return {
    top: px(t, box.height),
    right: px(r, box.width),
    bottom: px(b, box.height),
    left: px(l, box.width),
  };
};
window.computedInsetOf = element =>
  parseInset(getComputedStyle(element).clipPath, element.getBoundingClientRect());
window.insetOf = element => {
  const box = element.getBoundingClientRect();
  const animation = element
    .getAnimations()
    .filter(a => a.effect.getKeyframes().some(k => k.clipPath != null))
    .at(-1);
  if (animation == null) {
    return window.computedInsetOf(element);
  }
  const frames = animation.effect.getKeyframes();
  const duration = Number(animation.effect.getTiming().duration);
  const at = Math.min(1, Math.max(0, Number(animation.currentTime) / duration));
  let i = 0;
  while (i < frames.length - 2 && frames[i + 1].computedOffset < at) {
    i += 1;
  }
  const a = parseInset(frames[i].clipPath, box);
  const b = parseInset(frames[i + 1].clipPath, box);
  const span = frames[i + 1].computedOffset - frames[i].computedOffset;
  const f = span > 0 ? (at - frames[i].computedOffset) / span : 1;
  return {
    top: a.top + (b.top - a.top) * f,
    right: a.right + (b.right - a.right) * f,
    bottom: a.bottom + (b.bottom - a.bottom) * f,
    left: a.left + (b.left - a.left) * f,
  };
};
window.motionOf = selector => {
  const element = document.querySelector(selector);
  return element.getAnimations({subtree: false}).map(animation => {
    const effect = animation.effect;
    const frames = effect.getKeyframes();
    const timing = effect.getTiming();
    return {
      first: frames[0].translate ?? frames[0].transform ?? null,
      opacity: frames[0].opacity == null ? null : String(frames[0].opacity),
      composite: effect.composite,
      duration: Number(timing.duration),
      startTime: animation.startTime == null ? null : Number(animation.startTime),
    };
  });
};
window.curveOf = selector => {
  const [animation] = document
    .querySelector(selector)
    .getAnimations({subtree: false});
  const duration = Number(animation.effect.getTiming().duration);
  return animation.effect.getKeyframes().map(frame => {
    const match = /^(-?[\\d.e+-]+)px(?:\\s+(-?[\\d.e+-]+)px)?/.exec(
      frame.translate ?? '',
    );
    return {
      t: frame.computedOffset * duration,
      y: match == null || match[2] == null ? 0 : Number(match[2]),
    };
  });
};
`;

async function open(page: Page, body: string, style = '') {
  const html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<style>${BASE_STYLE}${style}</style>
${body}
<script>${script}</script>
<script>${HELPERS}</script>`;
  await page.route('http://layout.test/', async route =>
    route.fulfill({contentType: 'text/html', body: html}),
  );
  await page.goto('http://layout.test/');
}

const OPEN_GROW = `document.querySelector('#grow').classList.add('open')`;

/** Reports one change from the test (its options cross into the page). */
async function change(
  page: Page,
  options: {
    changed?: string;
    mutate?: string;
    area?: string;
    handle?: boolean;
  } = {},
) {
  await page.evaluate(async o => window.change(o), {
    changed: '#grow',
    mutate: OPEN_GROW,
    ...options,
  });
}

/**
 * A change starts at its frame's time. One made more than LATE_START_MS past
 * its frame starts on the live clock, while the change runs. The no-jump
 * checks read the old place at that start, so a start the module dates
 * anywhere else fails here first.
 */
function expectStartInChange(run: {
  start: number;
  frameTime: number;
  changeFrom: number;
  changedBy: number;
}) {
  if (run.start !== run.frameTime) {
    expect(run.start - run.frameTime).toBeGreaterThan(LATE_START_MS);
    expect(run.start).toBeGreaterThanOrEqual(run.changeFrom);
    expect(run.start).toBeLessThanOrEqual(run.changedBy);
  }
}

/** Until every animation on the page has finished. */
async function settle(page: Page) {
  await expect
    .poll(async () => page.evaluate(() => document.getAnimations().length), {
      timeout: 5000,
    })
    .toBe(0);
}

/** Every keyframe sits on `points` over `ms`, from the first one's offset. */
function expectOnCurve(
  curve: {t: number; y: number}[],
  points: readonly [number, number, number, number],
  ms: number,
) {
  expectOnEase(
    curve,
    cubicBezier([...points] as [number, number, number, number]),
    ms,
  );
}

/** Every keyframe sits on `ease` over `ms`, from the first one's offset. */
function expectOnEase(
  curve: {t: number; y: number}[],
  ease: (x: number) => number,
  ms: number,
) {
  const from = curve[0].y;
  // The glide moves the row: a curve read as all zeros proves nothing.
  expect(curve.length).toBeGreaterThan(2);
  expect(Math.abs(from)).toBeGreaterThan(10);
  for (const {t, y} of curve) {
    expect(y, `${t} ms`).toBeCloseTo(from * (1 - ease(Math.min(1, t / ms))), 2);
  }
}

/** The translate an animation starts from, in px. */
function startOffset(first: string | null): {x: number; y: number} {
  // The browser shortens `-80px 0px` to `-80px`.
  const match = /^(-?[\d.e+-]+)px(?:\s+(-?[\d.e+-]+)px)?/.exec(first ?? '');
  return match == null
    ? {x: 0, y: 0}
    : {x: Number(match[1]), y: match[2] == null ? 0 : Number(match[2])};
}

test.describe('spec:AST-105 Coverage', () => {
  test('normal-flow siblings at each ancestor level glide, and nothing past the area moves', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area">
        <section id="l1">
          <div id="l2">
            <div id="l3"><div id="grow" class="grow"></div><div id="s3" class="row"></div></div>
            <div id="s2" class="row"></div>
          </div>
          <div id="s1" class="row"></div>
        </section>
        <div id="s0" class="row"></div>
      </div>
      <div id="outside" class="row"></div>`,
    );
    await change(page);
    for (const id of ['#s3', '#s2', '#s1', '#s0']) {
      const [motion] = await page.evaluate(s => window.motionOf(s), id);
      expect(motion, id).toBeDefined();
      expect(startOffset(motion.first).y, id).toBeCloseTo(-80, 0);
      expect(motion.composite, id).toBe('replace');
    }
    expect(await page.evaluate(() => window.motionOf('#outside'))).toEqual([]);
  });

  test('a display: contents wrapper has no box: its children glide in its place', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area"><div id="grow" class="grow"></div>
        <div id="wrap" style="display: contents"><div id="c1" class="row"></div><div id="c2" class="row"></div></div></div>`,
    );
    await change(page);
    expect(await page.evaluate(() => window.motionOf('#wrap'))).toEqual([]);
    for (const id of ['#c1', '#c2']) {
      expect(await page.evaluate(s => window.motionOf(s), id)).toHaveLength(1);
    }
  });

  test('absolute and fixed elements take their final place; an absolute badge rides with its row', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area"><div id="grow" class="grow"></div>
        <div id="row" class="row" style="position: relative"><span id="badge" style="position: absolute; top: 4px; right: 4px; width: 16px; height: 16px; background: #c00"></span></div>
        <div id="abs" style="position: absolute; top: 200px; left: 0; width: 40px; height: 40px; background: #0c0"></div>
        <div id="fixed" style="position: fixed; bottom: 0; right: 0; width: 40px; height: 40px; background: #00c"></div></div>`,
    );
    const before = await page.locator('#badge').boundingBox();
    await change(page);
    expect(await page.evaluate(() => window.motionOf('#abs'))).toEqual([]);
    expect(await page.evaluate(() => window.motionOf('#fixed'))).toEqual([]);
    expect(await page.evaluate(() => window.motionOf('#badge'))).toEqual([]);
    // Halfway through, the row and its badge are between the two places.
    await page.evaluate(() => {
      for (const animation of document
        .querySelector<HTMLElement>('#row')
        ?.getAnimations() ?? []) {
        animation.pause();
        animation.currentTime = 60;
      }
    });
    const mid = await page.locator('#badge').boundingBox();
    expect(mid?.y ?? 0).toBeGreaterThan(before?.y ?? 0);
    expect(mid?.y ?? 0).toBeLessThan((before?.y ?? 0) + 80);
  });

  test('a sticky element glides while unstuck and stays put while stuck', async ({
    page,
  }) => {
    // Both headers come after the change; the first is stuck at the area's
    // top, the second is still in flow below. No scroll anchoring, so content
    // after a change above the fold moves.
    await open(
      page,
      `<div id="area" class="area" style="overflow-anchor: none">
        <div id="grow" class="grow"></div>
        ${'<div class="row"></div>'.repeat(2)}
        <div id="stuck" style="position: sticky; top: 0; height: 30px; background: #ccf"></div>
        ${'<div class="row"></div>'.repeat(10)}
        <div id="unstuck" style="position: sticky; top: 0; height: 30px; background: #fcc"></div>
        ${'<div class="row"></div>'.repeat(20)}
      </div>`,
    );
    const stuckTop = await page.evaluate(() => {
      const area = document.querySelector('#area') as HTMLElement;
      area.scrollTop = 300;
      const top = area.getBoundingClientRect().top;
      return (
        (document.querySelector('#stuck')?.getBoundingClientRect().top ?? 0) -
        top
      );
    });
    // Precondition: the first header is stuck at the top.
    expect(stuckTop).toBeCloseTo(0, 0);
    await change(page);
    expect(await page.evaluate(() => window.motionOf('#stuck'))).toEqual([]);
    const [unstuck] = await page.evaluate(() => window.motionOf('#unstuck'));
    expect(startOffset(unstuck.first).y).toBeCloseTo(-80, 0);
  });

  test('a float after the change glides', async ({page}) => {
    await open(
      page,
      `<div id="area" class="area"><div id="grow" class="grow"></div>
        <div id="float" style="float: left; width: 60px; height: 60px; background: #9c9"></div></div>`,
    );
    await change(page);
    expect(await page.evaluate(() => window.motionOf('#float'))).toHaveLength(
      1,
    );
  });

  test('flex items: an item that wraps glides, a row-direction neighbor whose rectangle does not change stays', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area">
        <div style="display: flex; flex-wrap: wrap; gap: 4px; width: 200px">
          <div id="chip" style="width: 40px; height: 24px; background: #fd9"></div>
          <div id="t1" style="width: 60px; height: 24px; background: #ddd"></div>
          <div id="t2" style="width: 60px; height: 24px; background: #ddd"></div>
        </div>
        <div style="display: flex; align-items: flex-start; gap: 8px">
          <div id="tall" style="width: 40px; height: 30px; background: #fd9"></div>
          <div id="neighbor" style="width: 40px; height: 30px; background: #9cf"></div>
        </div>
        <div id="below" class="row"></div>
      </div>`,
    );
    // The first chip widens: the last item wraps to a new line and glides.
    const t2Before = await page.evaluate(
      () => document.querySelector('#t2')?.getBoundingClientRect().top ?? 0,
    );
    // Read in the change's own task, before any frame. A read a round trip
    // later lands after however many frames the browser drew meanwhile: under
    // load WebKit's first frame after the change comes 44-101 ms later, by
    // which time the glide is that far along its curve, and a round trip can
    // outlast the whole glide.
    const wrap = await page.evaluate(async () => {
      await window.change({
        changed: '#chip',
        mutate: `document.querySelector('#chip').style.width = '120px'`,
      });
      return {
        top: document.querySelector('#t2')?.getBoundingClientRect().top ?? 0,
        motion: window.motionOf('#t2'),
      };
    });
    const [wrapped] = wrap.motion;
    expect(wrapped).toBeDefined();
    // It wrapped: its layout moved down a line, and it starts where it was.
    expect(startOffset(wrapped.first).y).toBeLessThan(-20);
    // In the commit's own task, before anything paints, it is still where it
    // was.
    expect(Math.abs(wrap.top - t2Before)).toBeLessThan(0.5);
    await settle(page);
    // An item grows taller: its row-direction neighbor keeps its rectangle and
    // stays; the content after the row glides.
    const taller = await page.evaluate(async () => {
      await window.change({
        changed: '#tall',
        mutate: `document.querySelector('#tall').style.height = '110px'`,
      });
      return {
        neighbor: window.motionOf('#neighbor'),
        below: window.motionOf('#below'),
      };
    });
    expect(taller.neighbor).toEqual([]);
    const [below] = taller.below;
    expect(startOffset(below.first).y).toBeCloseTo(-80, 0);
  });

  test('hidden, display: none and zero-size elements are skipped', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area"><div id="grow" class="grow"></div>
        <div id="hidden" class="row" style="visibility: hidden"></div>
        <div id="none" class="row" style="display: none"></div>
        <div id="empty" style="height: 0"></div>
        <div id="after" class="row"></div></div>`,
    );
    await change(page);
    for (const id of ['#hidden', '#none', '#empty']) {
      expect(await page.evaluate(s => window.motionOf(s), id), id).toEqual([]);
    }
    expect(await page.evaluate(() => window.motionOf('#after'))).toHaveLength(
      1,
    );
  });

  test('elements outside the visible part land without animation', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area"><div id="grow" class="grow"></div>
        ${Array.from({length: 40}, (_, i) => `<div id="r${i}" class="row"></div>`).join('')}</div>`,
    );
    await change(page);
    expect(await page.evaluate(() => window.motionOf('#r0'))).toHaveLength(1);
    // Far below the fold before and after.
    expect(await page.evaluate(() => window.motionOf('#r39'))).toEqual([]);
    // A change above the fold, out of sight: the changed element plays nothing.
    await settle(page);
    await page.evaluate(() => {
      (document.querySelector('#area') as HTMLElement).scrollTop = 1200;
    });
    await change(page, {
      changed: '#r2',
      mutate: `document.querySelector('#r2').style.height = '120px'`,
    });
    expect(await page.evaluate(() => window.motionOf('#r2'))).toEqual([]);
  });

  test('a row under a scaled panel moves by its layout change, corrected for the scale', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area"><div style="transform: scale(0.5); transform-origin: 0 0">
        <div id="grow" class="grow"></div><div id="scaled" class="row"></div></div></div>`,
    );
    await change(page);
    const [motion] = await page.evaluate(() => window.motionOf('#scaled'));
    // 80 px of layout: 40 px on screen, translated in the panel's own space.
    expect(startOffset(motion.first).y).toBeCloseTo(-80, 0);
  });

  test("a follower with its own scale glides from its old place: its own scale is no ancestor's", async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area"><div id="grow" class="grow"></div>
        <div id="pressed" class="row" style="transform: scale(0.98)"></div>
        <div id="half" class="row" style="scale: 0.5"></div>
        <div id="flipped" class="row" style="scale: -1"></div>
        <div id="mirrored" class="row" style="scale: 1 -1"></div>
        <div id="pressing" class="row" style="transition: transform 2s linear"></div></div>`,
    );
    // A press starting on #pressing: its own transition runs from
    // \`transform: none\` toward a scale while the change happens.
    await page.evaluate(() => {
      const pressing = document.querySelector<HTMLElement>('#pressing');
      if (pressing != null) {
        void pressing.offsetHeight;
        pressing.style.transform = 'scale(0.98)';
      }
    });
    await change(page);
    // A negative scale flips the element in place: it glides the same way.
    for (const id of [
      '#pressed',
      '#half',
      '#flipped',
      '#mirrored',
      '#pressing',
    ]) {
      const motions = await page.evaluate(s => window.motionOf(s), id);
      const glide = motions.find(motion => (motion.first ?? '').includes('px'));
      expect(glide, `${id} ${JSON.stringify(motions)}`).toBeDefined();
      // 80 px of layout, translated in its parent's space: a \`translate\`
      // does not go through the element's own scale.
      expect(startOffset(glide?.first ?? null).y, id).toBeCloseTo(-80, 0);
    }
  });

  test('top-layer content is never moved', async ({page}) => {
    await open(
      page,
      `<div id="area" class="area"><div id="grow" class="grow"></div>
        <div class="row"></div><div id="pop" popover>menu</div></div>`,
    );
    await page.evaluate(() =>
      (document.querySelector('#pop') as HTMLElement).showPopover(),
    );
    await change(page);
    expect(await page.evaluate(() => window.motionOf('#pop'))).toEqual([]);
  });

  /**
   * Opens a row gliding after #grow's change, then retargets its glide with
   * a second change (#second) made `lateMs` into a frame, as a change in a
   * slow frame is. Reads the row on the glides' own clock (`glideBoxOf`, at
   * each frame's time): WebKit evaluates a running transform for
   * `getBoundingClientRect` at the moment of the read, so a box read late in
   * its frame places the row further on, and over one short frame read up to
   * 1.8 times its speed.
   */
  async function retarget(page: Page, lateMs: number) {
    // The row glides longer than the setup below can be late, so it still
    // moves at the second change on a loaded runner.
    await open(
      page,
      `<div id="area" class="area"><div id="grow" class="grow"></div>
        <div id="second" class="grow"></div><div id="after" class="row"></div></div>`,
      '#area { --duration-medium: 1000ms; }',
    );
    // The row's speed over the frame before the second change and from the
    // change's start to the frame after it, and its place either side.
    return page.evaluate(
      async ({opening, mutate, late}) => {
        const row = document.querySelector('#after') as HTMLElement;
        const frame = async () =>
          new Promise<number>(resolve => requestAnimationFrame(resolve));
        await window.change({changed: '#grow', mutate: opening});
        const [first] = window.motionOf('#after');
        await new Promise<void>(resolve => {
          setTimeout(resolve, 100);
        });
        const t0 = await frame();
        const y0 = window.glideBoxOf(row).top;
        const t1 = await frame();
        const y1 = window.glideBoxOf(row).top;
        const glide = row
          .getAnimations()
          .filter(a =>
            (a.effect as KeyframeEffect)
              .getKeyframes()
              .some(k => k.translate != null),
          )
          .at(-1);
        // Its clock as read now: a glide the change replaces loses both.
        const time = Number(glide?.currentTime);
        const startTime = Number(glide?.startTime);
        const frameTime = Number(document.timeline.currentTime);
        const until = performance.now() + late;
        while (performance.now() < until) {
          // The change comes `late` ms into the frame.
        }
        const changeFrom = performance.now();
        await window.change({changed: '#second', mutate});
        const changedBy = performance.now();
        const y1After = window.glideBoxOf(row).top;
        // A change made late in its frame starts on the live clock. The
        // glide it replaces moved on until then, so the new one starts there.
        const start = window.AnimatedLayout.layoutStartFor(document);
        const shownAt = Math.max(time, start - startTime);
        const y1AtStart =
          glide?.playState === 'idle'
            ? y1 +
              window.glideOffsetAt(glide, shownAt).y -
              window.glideOffsetAt(glide, time).y
            : y1;
        // The first frame after the new glide's start: a late change starts it
        // after the frame its task ran in.
        let t2 = await frame();
        while (t2 <= start) {
          t2 = await frame();
        }
        const y2 = window.glideBoxOf(row).top;
        return {
          first,
          run: {
            before: (y1 - y0) / (t1 - t0),
            after: (y2 - y1After) / (t2 - start),
            y1AtStart,
            y1After,
            start,
            frameTime,
            changeFrom,
            changedBy,
          },
        };
      },
      {
        opening: OPEN_GROW,
        mutate: `document.querySelector('#second').classList.add('open')`,
        late: lateMs,
      },
    );
  }

  test('an element already moving keeps its motion and adds the new move: no jump, no lost speed', async ({
    page,
  }) => {
    const {first, run} = await retarget(page, 0);
    const motions = await page.evaluate(() => window.motionOf('#after'));
    expect(motions).toHaveLength(1);
    expect(motions[0].composite).toBe('replace');
    expect(motions[0].startTime).not.toBe(first.startTime);
    // No jump: the new glide starts where the old one is drawn, which is a
    // straight line between two of its keyframes.
    expectStartInChange(run);
    expect(Math.abs(run.y1After - run.y1AtStart)).toBeLessThan(0.01);
    // Still gliding down at least as fast: the new move adds to the motion.
    expect(run.before).toBeGreaterThan(0);
    expect(run.after).toBeGreaterThan(run.before * 0.9);
    // It still lands where layout put it: 160 px below where it began.
    await settle(page);
    const landed = await page.evaluate(() => {
      const area = document.querySelector('#area')?.getBoundingClientRect();
      const row = document.querySelector('#after')?.getBoundingClientRect();
      return (row?.top ?? 0) - (area?.top ?? 0);
    });
    expect(landed).toBeCloseTo(160, 0);
  });

  for (const lateMs of [1, 9, 40, 100]) {
    test(`a change made ${lateMs} ms into its frame retargets a glide where it is drawn`, async ({
      page,
    }) => {
      // In WebKit the box read before the change sampled the old glide at
      // that moment, while the new glide ran on the frame's time, so it
      // started that many ms of motion ahead (0.3 px at 1 ms, about 3 px at
      // 9 ms).
      const {run} = await retarget(page, lateMs);
      expectStartInChange(run);
      expect(Math.abs(run.y1After - run.y1AtStart)).toBeLessThan(0.01);
      expect(run.after).toBeGreaterThan(run.before * 0.9);
    });
  }

  /**
   * As `retarget`, for a row inside a card that the first change sets
   * gliding: the second change, inside the card and `lateMs` ms into a frame,
   * moves the row within the card while the card's glide is retargeted. The
   * row is read where it is drawn: its layout place plus every glide on it
   * and on its ancestors, each from its keyframes at its current time.
   */
  async function nestedRetarget(
    page: Page,
    lateMs: number,
    body = `<div id="area" class="area"><div id="grow" class="grow"></div>
        <div id="card"><div id="inner" class="grow"></div><div id="row" class="row"></div></div></div>`,
  ) {
    // The card glides longer than the setup below can be late, so it still
    // moves at the second change on a loaded runner.
    await open(page, body, '#area { --duration-medium: 1000ms; }');
    return page.evaluate(
      async ({first, mutate, late}) => {
        const card = document.querySelector('#card') as HTMLElement;
        const row = document.querySelector('#row') as HTMLElement;
        const layoutTop = (element: HTMLElement) => {
          let y = 0;
          for (
            let node: HTMLElement | null = element;
            node != null;
            node = node.offsetParent as HTMLElement | null
          ) {
            y += node.offsetTop + (node === element ? 0 : node.clientTop);
          }
          return y - window.scrollY;
        };
        const drawnTop = (element: HTMLElement) => {
          let y = window.glideBoxOf(element).top;
          for (
            let node = element.parentElement;
            node != null && node !== document.body;
            node = node.parentElement
          ) {
            y += window.glideBoxOf(node).top - layoutTop(node);
          }
          return y;
        };
        const frame = async () =>
          new Promise<number>(resolve => requestAnimationFrame(resolve));
        // The first change sets the card gliding, then its glide runs 100 ms.
        await window.change({changed: '#grow', mutate: first});
        await new Promise<void>(resolve => {
          setTimeout(resolve, 100);
        });
        await frame();
        await frame();
        const cardGlidingBefore = card.getAnimations().length > 0;
        const cardGlide = card.getAnimations().at(-1) ?? null;
        const y1 = drawnTop(row);
        // Each glide that carries the row, with its clock as read now: a
        // glide the change replaces loses both.
        const carriers: {
          glide: Animation;
          time: number;
          startTime: number;
        }[] = [];
        for (
          let node: HTMLElement | null = row;
          node != null && node !== document.body;
          node = node.parentElement
        ) {
          const glide = node
            .getAnimations()
            .filter(a =>
              (a.effect as KeyframeEffect)
                .getKeyframes()
                .some(k => k.translate != null),
            )
            .at(-1);
          if (glide != null) {
            carriers.push({
              glide,
              time: Number(glide.currentTime),
              startTime: Number(glide.startTime),
            });
          }
        }
        const frameTime = Number(document.timeline.currentTime);
        const until = performance.now() + late;
        while (performance.now() < until) {
          // The change comes `late` ms into the frame.
        }
        const changeFrom = performance.now();
        await window.change({changed: '#inner', mutate});
        const changedBy = performance.now();
        const y1After = drawnTop(row);
        // A change made late in its frame starts on the live clock. A glide
        // it replaces moved on until then, while one it keeps reads the same
        // on both sides of the change.
        const start = window.AnimatedLayout.layoutStartFor(document);
        let y1AtStart = y1;
        for (const {glide, time, startTime} of carriers) {
          if (glide.playState === 'idle') {
            const shownAt = Math.max(time, start - startTime);
            y1AtStart +=
              window.glideOffsetAt(glide, shownAt).y -
              window.glideOffsetAt(glide, time).y;
          }
        }
        return {
          cardGlidingBefore,
          cardGlidingAfter: card.getAnimations().length > 0,
          cardRetargeted: card.getAnimations().at(-1) !== cardGlide,
          rowGlidingAfter: row.getAnimations().length > 0,
          y1AtStart,
          y1After,
          start,
          frameTime,
          changeFrom,
          changedBy,
        };
      },
      {
        first: OPEN_GROW,
        mutate: `document.querySelector('#inner').classList.add('open')`,
        late: lateMs,
      },
    );
  }

  for (const lateMs of [0, 1, 9, 30, 40, 60, 100]) {
    test(`a row inside a gliding card, moved by a change in the card ${lateMs} ms into its frame, starts where it is drawn`, async ({
      page,
    }) => {
      // The row's recorded place carried the card's glide as WebKit sampled
      // it at the read, while the card's own place is on its glide's clock:
      // the row's new glide took up the difference (about 2.3 px at 9 ms).
      const run = await nestedRetarget(page, lateMs);
      expect(run.cardGlidingBefore).toBe(true);
      expect(run.cardGlidingAfter).toBe(true);
      expect(run.cardRetargeted).toBe(true);
      expect(run.rowGlidingAfter).toBe(true);
      expectStartInChange(run);
      expect(Math.abs(run.y1After - run.y1AtStart)).toBeLessThan(0.01);
    });
  }

  for (const lateMs of [0, 1, 9, 30, 40, 60, 100]) {
    test(`a row inside a gliding card that keeps its glide (an absolutely positioned panel), moved by a change in the card ${lateMs} ms into its frame, starts where it is drawn`, async ({
      page,
    }) => {
      // Inside an absolutely positioned panel the change takes no ancestors,
      // so the card keeps its glide through the change while the row moves:
      // the row's places before and after the change both carry the card's
      // glide, and both must read it on the same clock.
      const run = await nestedRetarget(
        page,
        lateMs,
        `<div id="area" class="area"><div id="panel" style="position: absolute; inset: 0 0 auto 0"><div id="grow" class="grow"></div>
          <div id="card"><div id="inner" class="grow"></div><div id="row" class="row"></div></div></div></div>`,
      );
      expect(run.cardGlidingBefore).toBe(true);
      expect(run.cardGlidingAfter).toBe(true);
      expect(run.cardRetargeted).toBe(false);
      expect(run.rowGlidingAfter).toBe(true);
      expectStartInChange(run);
      expect(Math.abs(run.y1After - run.y1AtStart)).toBeLessThan(0.01);
    });
  }

  test('a change made after a block longer than its motion still shows its motion: the block delays it instead of skipping past it', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area"><div id="grow" class="grow"></div>
        <div id="after" class="row"></div></div>`,
    );
    const run = await page.evaluate(async mutate => {
      const frame = async () =>
        new Promise<number>(resolve => requestAnimationFrame(resolve));
      await frame();
      // In a task after that frame, something reads the timeline first, as
      // any animation started there does. That holds its time for the rest of
      // the task. Then the page is busy for 1000 ms and makes the change.
      await new Promise<void>(resolve => {
        setTimeout(resolve, 0);
      });
      const early = document.timeline.currentTime;
      const end = performance.now() + 1000;
      while (performance.now() < end) {
        // the page's main thread is busy
      }
      const held = document.timeline.currentTime === early;
      await window.change({changed: '#grow', mutate});
      const [animation] = (
        document.querySelector('#after') as HTMLElement
      ).getAnimations();
      const duration = Number(animation.effect?.getComputedTiming().endTime);
      await frame();
      await frame();
      return {
        duration,
        held,
        playState: animation.playState,
        currentTime: Number(animation.currentTime),
      };
    }, OPEN_GROW);
    test.info().annotations.push({
      type: 'after a block',
      description: JSON.stringify(run),
    });
    // The timeline still read the time from before the block, and the glide
    // is shorter than the block. Started on that time, it would be over by the
    // first frame after the block.
    expect(run.held).toBe(true);
    expect(run.duration).toBeLessThan(1000);
    expect(run.playState).toBe('running');
    expect(run.currentTime).toBeLessThan(run.duration / 2);
  });

  test('a change made after a block retargets a running glide from where the compositor has it, not from before the block', async ({
    page,
  }) => {
    // A glide long enough to still run when the 400 ms block ends.
    await open(
      page,
      `<div id="area" class="area"><div id="grow" class="grow"></div>
        <div id="second" class="grow"></div><div id="after" class="row"></div></div>`,
      '#area { --duration-medium: 1000ms; }',
    );
    await change(page);
    await page.waitForTimeout(100);
    const run = await page.evaluate(async mutate => {
      const row = document.querySelector('#after') as HTMLElement;
      const frame = async () =>
        new Promise<number>(resolve => requestAnimationFrame(resolve));
      await frame();
      await new Promise<void>(resolve => {
        setTimeout(resolve, 0);
      });
      // Reading the glide reads the timeline, which then holds its time for
      // the rest of this task.
      const [first] = row.getAnimations();
      const heldElapsed = Number(first.currentTime);
      const yHeld = window.glideBoxOf(row).top;
      const keyframes =
        (first.effect as KeyframeEffect | null)?.getKeyframes() ?? [];
      const duration = Number(first.effect?.getComputedTiming().duration);
      // The glide's y offset `elapsed` ms after its start, from its keyframes.
      const yAt = (elapsed: number) => {
        const p = Math.min(1, Math.max(0, elapsed / duration));
        for (let i = 0; i + 1 < keyframes.length; i++) {
          const a = keyframes[i].computedOffset;
          const b = keyframes[i + 1].computedOffset;
          if (p >= a && p <= b) {
            const ya = parseFloat(String(keyframes[i].translate).split(' ')[1]);
            const yb = parseFloat(
              String(keyframes[i + 1].translate).split(' ')[1],
            );
            return ya + ((yb - ya) * (p - a)) / Math.max(b - a, 1e-9);
          }
        }
        return 0;
      };
      const end = performance.now() + 400;
      while (performance.now() < end) {
        // the page's main thread is busy
      }
      // Where the compositor has the row as the block ends.
      const reached =
        yHeld +
        yAt(performance.now() - Number(first.startTime)) -
        yAt(heldElapsed);
      await window.change({changed: '#second', mutate});
      await frame();
      await frame();
      return {yHeld, reached, shown: window.glideBoxOf(row).top};
    }, `document.querySelector('#second').classList.add('open')`);
    test.info().annotations.push({
      type: 'a retarget after a block',
      description: JSON.stringify(run),
    });
    // The row glides down. Two frames after the block it is past where the
    // compositor had it as the block ended, not back near its place before.
    expect(run.reached).toBeGreaterThan(run.yHeld + 20);
    expect(run.shown).toBeGreaterThanOrEqual(run.reached - 1);
  });

  test('a change made after a block that follows an earlier layout motion in the same task still shows its motion', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area" style="height: 200px"><div id="grow" class="grow"></div>
        <div id="after" class="row"></div></div>
        <div id="area2" class="area" style="height: 200px"><div id="grow2" class="grow"></div>
        <div id="after2" class="row"></div></div>`,
    );
    const run = await page.evaluate(async () => {
      const frame = async () =>
        new Promise<number>(resolve => requestAnimationFrame(resolve));
      await frame();
      // In one task after that frame: a layout motion, then the page busy
      // for 1000 ms, then a second change.
      await new Promise<void>(resolve => {
        setTimeout(resolve, 0);
      });
      const early = document.timeline.currentTime;
      await window.change({
        changed: '#grow',
        area: '#area',
        mutate: `document.querySelector('#grow').classList.add('open')`,
      });
      const end = performance.now() + 1000;
      while (performance.now() < end) {
        // the page's main thread is busy
      }
      const blockEnd = performance.now();
      const held = document.timeline.currentTime === early;
      await window.change({
        changed: '#grow2',
        area: '#area2',
        mutate: `document.querySelector('#grow2').classList.add('open')`,
      });
      const [animation] = (
        document.querySelector('#after2') as HTMLElement
      ).getAnimations();
      const duration = Number(animation.effect?.getComputedTiming().endTime);
      return {
        duration,
        held,
        blockEnd,
        startTime: Number(animation.startTime),
        early: Number(early),
      };
    });
    test.info().annotations.push({
      type: 'a second change after a block',
      description: JSON.stringify(run),
    });
    // The timeline still read the time from before the block, and the second
    // change's glide is shorter than the block. Started on that time, as the
    // first change's was, it would be over by the first frame after the block.
    // It starts at the change instead, after the block, whenever the frames
    // after it come.
    expect(run.held).toBe(true);
    expect(run.duration).toBeLessThan(1000);
    // A start read back can sit a round-off below an equal clock reading.
    expect(run.startTime).toBeGreaterThanOrEqual(run.blockEnd - 5e-7);
  });

  test('a swap whose parts ride the glide starts them with the glide, on the start read for the change, however late in its frame the change is made', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area" style="height: 300px"><div id="grow" class="grow"></div>
        <div id="after" class="row"></div></div>`,
    );
    const run = await page.evaluate(async () => {
      await new Promise<number>(resolve => requestAnimationFrame(resolve));
      const container = document.querySelector('#area') as HTMLElement;
      const target = document.querySelector('#grow') as HTMLElement;
      const row = document.querySelector('#after') as HTMLElement;
      const layout = window.AnimatedLayout.createAnimatedLayout(
        () => container,
      );
      const report = window.AnimatedLayout.reportLayoutChange(
        layout,
        () => target,
      );
      report.measureBefore();
      const swap = window.AnimatedLayout.holdLayoutSwap(layout, row, {
        isVisiblePart: true,
      });
      target.classList.add('open');
      // Late in the frame. A change made from rest starts with the first
      // frame drawn after its task, however late in its frame it is made.
      const end = performance.now() + 50;
      while (performance.now() < end) {
        // the page's main thread is busy
      }
      report.animate();
      // As a shell does, it keeps the change's start for its own clock. Then
      // it plays a swap whose parts ride the row's glide, which flushes first.
      const startedAt = window.AnimatedLayout.layoutStartReaderFor(document);
      if (swap != null) {
        window.AnimatedLayout.playLayoutSwap(swap, {
          host: container,
          copy: p => ({opacity: 1 - p}),
          rideWith: {element: row, travel: {x: 0, y: 80}},
          incoming: [],
        });
      }
      // The first frame after the task starts the change.
      await new Promise<number>(resolve => requestAnimationFrame(resolve));
      const glide = row
        .getAnimations()
        .find(animation => animation.playState !== 'finished');
      const copy = swap?.copy.getAnimations()[0];
      return {
        startedAt: startedAt(),
        glide: glide == null ? null : Number(glide.startTime),
        copy: copy == null ? null : Number(copy.startTime),
      };
    });
    test.info().annotations.push({
      type: 'the starts of a riding swap',
      description: JSON.stringify(run),
    });
    expect(run.glide).not.toBeNull();
    expect(run.copy).not.toBeNull();
    // The browser keeps a start time in its own units, so the one read back
    // can differ from the one written by round-off. Another start differs by
    // a clock step or more.
    expect(run.glide).toBeCloseTo(run.startedAt, 6);
    expect(run.copy).toBeCloseTo(run.startedAt, 6);
  });

  for (const view of [
    {
      name: 'a view that fills it by a percentage height',
      main: 'height: 300px; overflow: auto',
      html: `<div style="display: flex; flex-direction: column; height: 100%">
          <div data-part style="flex: 1 1 0; min-height: 0; overflow: auto">
            <div data-part style="height: 900px"></div></div>
          <div data-part style="height: 40px"></div></div>`,
      scrolled: '[data-part]',
    },
    {
      name: 'content longer than it, under a sticky header',
      main: 'height: 300px; overflow: auto',
      html: `<div data-part style="position: sticky; top: 0; height: 30px"></div>
        <div data-part style="height: 2000px"></div>`,
      scrolled: '#main',
    },
    {
      name: 'a sticky header that sticks to the scroller around it',
      main: 'overflow: clip',
      html: `<div data-part style="position: sticky; top: 0; height: 30px"></div>
        <div data-part style="height: 2000px"></div>`,
      scrolled: '#area',
    },
  ]) {
    test(`the copy of a content area's visible part shows ${view.name} as it was`, async ({
      page,
    }) => {
      await open(
        page,
        `<div id="area" class="area">
          <div id="main" style="box-sizing: border-box; ${view.main}; padding: 10px; border: 2px solid #99c; background: #eef">${view.html}</div>
        </div>`,
      );
      const shown = await page.evaluate(scrolled => {
        const container = document.querySelector('#area') as HTMLElement;
        const main = document.querySelector('#main') as HTMLElement;
        const scroller = document.querySelector(scrolled) as HTMLElement;
        scroller.scrollTop = 500;
        const read = (root: HTMLElement) =>
          [...root.querySelectorAll('[data-part]')].map(part => {
            const {x, y, width, height} = part.getBoundingClientRect();
            return {x, y, width, height};
          });
        const swap = window.AnimatedLayout.holdLayoutSwap(
          window.AnimatedLayout.createAnimatedLayout(() => container),
          main,
          {isVisiblePart: true},
        );
        if (swap == null) {
          throw new Error('no copy');
        }
        window.AnimatedLayout.playLayoutSwap(swap, {
          host: container,
          copy: p => ({opacity: 1 - p}),
          incoming: [],
        });
        return {
          scrollTop: scroller.scrollTop,
          element: read(main),
          copy: read(swap.copy),
        };
      }, view.scrolled);
      expect(shown.scrollTop).toBe(500);
      expect(shown.copy).toEqual(shown.element);
    });
  }

  test('a change begun after a block that follows an earlier layout motion, with nothing run between them, still shows its motion', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area" style="height: 200px"><div id="grow" class="grow"></div>
        <div id="after" class="row"></div></div>
        <div id="area2" class="area" style="height: 200px"><div id="grow2" class="grow"></div>
        <div id="after2" class="row"></div></div>`,
    );
    const run = await page.evaluate(async () => {
      await new Promise<number>(resolve => requestAnimationFrame(resolve));
      await new Promise<void>(resolve => {
        setTimeout(resolve, 0);
      });
      const early = document.timeline.currentTime;
      const make = (area: string, changed: string) => {
        const container = document.querySelector(area);
        const target = document.querySelector(changed) as HTMLElement;
        const layout = window.AnimatedLayout.createAnimatedLayout(
          () => container,
        );
        const report = window.AnimatedLayout.reportLayoutChange(
          layout,
          () => target,
        );
        report.measureBefore();
        target.classList.add('open');
        report.animate();
        return window.AnimatedLayout.playLayoutChange(layout, target);
      };
      // In one run of script, with no microtask between: a layout change,
      // the page busy for 1000 ms, then a second change.
      const firstEntrance = make('#area', '#grow');
      const end = performance.now() + 1000;
      while (performance.now() < end) {
        // the page's main thread is busy
      }
      const blockEnd = performance.now();
      const held = document.timeline.currentTime === early;
      const entrance = make('#area2', '#grow2');
      await new Promise<void>(resolve => {
        queueMicrotask(resolve);
      });
      const [glide] = (
        document.querySelector('#after2') as HTMLElement
      ).getAnimations();
      const [firstGlide] = (
        document.querySelector('#after') as HTMLElement
      ).getAnimations();
      return {
        held,
        blockEnd,
        entrance: entrance == null ? null : Number(entrance.startTime),
        glide: glide == null ? null : Number(glide.startTime),
        firstEntrance:
          firstEntrance == null ? null : Number(firstEntrance.startTime),
        firstGlide: firstGlide == null ? null : Number(firstGlide.startTime),
      };
    });
    test.info().annotations.push({
      type: 'a change begun after a block',
      description: JSON.stringify(run),
    });
    // The second change takes a start of its own, after the block, and its
    // entrance and glide share it. The first change's glide, made at its flush
    // after the block, keeps the start its own entrance took. Two starts there
    // would leave its rows over the content it reveals.
    expect(run.held).toBe(true);
    expect(run.entrance).not.toBeNull();
    expect(Number(run.entrance)).toBeGreaterThanOrEqual(run.blockEnd);
    expect(run.glide).toBe(run.entrance);
    expect(run.firstEntrance).not.toBeNull();
    expect(run.firstGlide).toBe(run.firstEntrance);
  });

  test('a change\u2019s own entrance and the glide of the content after it share one start, however long the rest of its commit runs', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area" style="height: 300px"><div id="grow" class="grow"></div>
        <div id="after" class="row"></div></div>`,
    );
    const run = await page.evaluate(async () => {
      await new Promise<number>(resolve => requestAnimationFrame(resolve));
      const container = document.querySelector('#area');
      const target = document.querySelector('#grow') as HTMLElement;
      const layout = window.AnimatedLayout.createAnimatedLayout(
        () => container,
      );
      const report = window.AnimatedLayout.reportLayoutChange(
        layout,
        () => target,
      );
      report.measureBefore();
      target.classList.add('open');
      report.animate();
      // The entrance plays in the adopter's layout effect. The glide of the
      // row after it is made once the commit's other layout effects have run,
      // here 60 ms of them.
      const entrance = window.AnimatedLayout.playLayoutChange(layout, target);
      const end = performance.now() + 60;
      while (performance.now() < end) {
        // the rest of the commit
      }
      await new Promise<void>(resolve => {
        queueMicrotask(resolve);
      });
      const [glide] = (
        document.querySelector('#after') as HTMLElement
      ).getAnimations();
      return {
        entrance: entrance == null ? null : Number(entrance.startTime),
        glide: glide == null ? null : Number(glide.startTime),
      };
    });
    test.info().annotations.push({
      type: 'the starts of one change',
      description: JSON.stringify(run),
    });
    // Two starts would put the revealed edge ahead of the row after it for
    // the whole motion.
    expect(run.entrance).not.toBeNull();
    expect(run.glide).not.toBeNull();
    expect(run.glide).toBe(run.entrance);
  });

  test('in a same-origin frame made after the page, a change glides at once, on that frame\u2019s own clock', async ({
    page,
  }) => {
    await open(page, '<div id="host"></div>');
    const run = await page.evaluate(async style => {
      const frame = async (view: Window) =>
        new Promise<number>(resolve => view.requestAnimationFrame(resolve));
      // Frames first, so the frame's clock starts well after the page's.
      for (let i = 0; i < 30; i++) {
        await frame(window);
      }
      const iframe = document.createElement('iframe');
      iframe.style.cssText = 'width: 400px; height: 600px; border: 0';
      iframe.srcdoc = `<!doctype html><style>${style}</style>
        <div id="area" class="area"><div id="grow" class="grow"></div>
        <div id="after" class="row"></div></div>`;
      const loaded = new Promise(resolve => {
        iframe.addEventListener('load', resolve, {once: true});
      });
      document.getElementById('host')?.appendChild(iframe);
      await loaded;
      const doc = iframe.contentDocument as Document;
      const view = iframe.contentWindow as Window;
      await frame(view);
      await frame(view);
      const area = doc.getElementById('area') as HTMLElement;
      const grow = doc.getElementById('grow') as HTMLElement;
      const layout = window.AnimatedLayout.createAnimatedLayout(() => area);
      const report = window.AnimatedLayout.reportLayoutChange(
        layout,
        () => grow,
      );
      report.measureBefore();
      grow.classList.add('open');
      report.animate();
      window.AnimatedLayout.playLayoutChange(layout, grow);
      // The frame time on the frame's timeline as the change is made.
      const changeFrame = Number(doc.timeline.currentTime);
      // The frame's first frame after the change starts the change.
      await frame(view);
      const [animation] = (
        doc.getElementById('after') as HTMLElement
      ).getAnimations();
      // These reads happen at a frame after the one that starts the change.
      // They take the glide's start and the frame's clock. The engines keep
      // these times to the microsecond.
      const us = (ms: number) => Math.round(ms * 1000) / 1000;
      return {
        gap: performance.now() - view.performance.now(),
        playState: animation.playState,
        startTime: us(Number(animation.startTime)),
        changeFrame: us(changeFrame),
        now: us(view.performance.now()),
      };
    }, BASE_STYLE);
    test.info().annotations.push({
      type: 'a change in a frame',
      description: JSON.stringify(run),
    });
    // The frame's clock started well after the page's...
    expect(run.gap).toBeGreaterThan(100);
    // ...and the row after the change glides from the first frame drawn
    // after it. Its start is on the frame's own clock, from the frame the
    // change was made in to now. Made in a frame callback, the change can draw
    // in that same frame, and the browser then dates the start itself, in its
    // own units. On the page's clock it would sit `gap` later and hold its
    // old place.
    expect(run.playState).toBe('running');
    expect(run.startTime).toBeGreaterThanOrEqual(run.changeFrame - 0.1);
    expect(run.startTime).toBeLessThanOrEqual(run.now);
  });

  test('nested areas: motion stops at the inner area; an inner area moves as one unit', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area"><div id="outerGrow" class="grow"></div>
        <div id="inner" style="height: 200px; overflow: auto"><div id="grow" class="grow"></div><div id="innerAfter" class="row"></div></div>
        <div id="outerAfter" class="row"></div></div>`,
    );
    await change(page, {area: '#inner'});
    expect(
      await page.evaluate(() => window.motionOf('#innerAfter')),
    ).toHaveLength(1);
    expect(await page.evaluate(() => window.motionOf('#outerAfter'))).toEqual(
      [],
    );
    await settle(page);
    await change(page, {
      changed: '#outerGrow',
      mutate: `document.querySelector('#outerGrow').classList.add('open')`,
    });
    expect(await page.evaluate(() => window.motionOf('#inner'))).toHaveLength(
      1,
    );
    expect(
      (await page.evaluate(() => window.motionOf('#innerAfter'))).length,
    ).toBe(0);
  });

  for (const painted of [false, true]) {
    test(`an exit in ${painted ? 'a painted' : 'an unpainted'} area that keeps its space: the content after the area stays until the exit ends, then moves once${painted ? ', and the area’s end edge follows the conceal' : ''}`, async ({
      page,
    }) => {
      await open(
        page,
        `<div id="area" style="border-radius: 12px; background: #eef; overflow: hidden; padding: 8px">
          <div id="content" style="height: 120px; background: #fd9">Details</div></div>
        <div id="outside" class="row"></div>`,
      );
      const result = await page.evaluate(async isPainted => {
        const area = document.querySelector('#area') as HTMLElement;
        const content = document.querySelector('#content') as HTMLElement;
        const outside = document.querySelector('#outside') as HTMLElement;
        const handle = window.AnimatedLayout.createAnimatedLayout(
          () => area,
          undefined,
          {
            keepsSpace: true,
            surface: isPainted
              ? window.AnimatedLayout.paintedSurface
              : undefined,
          },
        );
        const report = window.AnimatedLayout.reportLayoutChange(
          handle,
          () => content,
        );
        report.measureBefore();
        report.animate();
        const startTop = outside.getBoundingClientRect().top;
        let isDone = false;
        const held = window.AnimatedLayout.holdLayoutExit(
          handle,
          content,
          () => {
            // The component hides it: the one layout that frees its space.
            content.style.display = 'none';
            window.AnimatedLayout.releaseLayoutExit(content);
            isDone = true;
          },
        );
        const margin = content.style.getPropertyValue('margin-block-end');
        const frames: {
          top: number;
          clip: string;
          inset: {top: number; right: number; bottom: number; left: number};
          done: boolean;
        }[] = [];
        const read = () => {
          frames.push({
            top: outside.getBoundingClientRect().top,
            clip: getComputedStyle(area).clipPath,
            inset: window.computedInsetOf(area),
            done: isDone,
          });
        };
        // The conceal plays by painted frames, so a loaded machine cannot
        // leave the proof with too few of them.
        await window.playByFrames(document.getAnimations(), 16, read);
        await new Promise<void>(resolve => {
          let after = 0;
          const tick = () => {
            read();
            after += isDone ? 1 : 0;
            if (after < 3) {
              requestAnimationFrame(tick);
            } else {
              resolve();
            }
          };
          requestAnimationFrame(tick);
        });
        return {held, margin, startTop, frames};
      }, painted);
      expect(result.held).toBe(true);
      expect(result.margin).toBe('');
      const during = result.frames.filter(frame => !frame.done);
      const ended = result.frames.filter(frame => frame.done);
      expect(during.length).toBeGreaterThan(5);
      // While it conceals, the content after the area does not move.
      for (const frame of during) {
        expect(frame.top).toBe(result.startTop);
      }
      // When it ends, that content moves once, by the space it gave up.
      for (const frame of ended) {
        expect(frame.top).toBeCloseTo(result.startTop - 120, 0);
      }
      // Only the end edge is clipped, with the area's corners.
      const insets = during.map(({clip, inset}) =>
        clip.endsWith(' round 12px)') &&
        inset.top === 0 &&
        inset.right === 0 &&
        inset.left === 0
          ? inset.bottom
          : null,
      );
      if (painted) {
        // The area's end edge follows what the content has concealed, never
        // past it, and the surface ends at the area's final size.
        const known = insets.filter((inset): inset is number => inset != null);
        expect(known).toHaveLength(insets.length);
        for (let index = 1; index < known.length; index += 1) {
          expect(known[index]).toBeGreaterThanOrEqual(known[index - 1]);
        }
        const last = known.at(-1) ?? 0;
        expect(last).toBeGreaterThan(100);
        expect(last).toBeLessThanOrEqual(120);
      } else {
        expect(during.every(frame => frame.clip === 'none')).toBe(true);
      }
      // Released with the layout that hides the content: no clip is left.
      expect(ended.every(frame => frame.clip === 'none')).toBe(true);
    });
  }

  test('a painted area that keeps an exiting element\u2019s space lays the close out no more often than an unpainted one', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName !== 'chromium',
      'Layouts are counted through the Chrome DevTools Protocol.',
    );
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    const layouts = async () =>
      (await cdp.send('Performance.getMetrics')).metrics.find(
        metric => metric.name === 'LayoutCount',
      )?.value ?? 0;
    const counts: {painted: number[]; unpainted: number[]} = {
      painted: [],
      unpainted: [],
    };
    for (let run = 0; run < 3; run += 1) {
      for (const painted of [false, true]) {
        await open(
          page,
          `<div id="area" style="border-radius: 12px; background: #eef; overflow: hidden; padding: 8px">
            <div id="content" style="height: 120px; background: #fd9">Details</div></div>
          <div id="outside" class="row"></div>`,
        );
        // Read at settled moments: after the page's own first frames, and
        // after the close has ended, so a late frame on a loaded machine
        // does not fall inside one count and outside the other.
        const frames = async (count: number) =>
          page.evaluate(
            async n =>
              new Promise<void>(resolve => {
                let left = n;
                const tick = () => {
                  left -= 1;
                  if (left > 0) {
                    requestAnimationFrame(tick);
                  } else {
                    resolve();
                  }
                };
                requestAnimationFrame(tick);
              }),
            count,
          );
        await frames(2);
        const before = await layouts();
        const held = await page.evaluate(isPainted => {
          const area = document.querySelector('#area') as HTMLElement;
          const content = document.querySelector('#content') as HTMLElement;
          const handle = window.AnimatedLayout.createAnimatedLayout(
            () => area,
            undefined,
            {
              keepsSpace: true,
              surface: isPainted
                ? window.AnimatedLayout.paintedSurface
                : undefined,
            },
          );
          const report = window.AnimatedLayout.reportLayoutChange(
            handle,
            () => content,
          );
          report.measureBefore();
          report.animate();
          return window.AnimatedLayout.holdLayoutExit(
            handle,
            content,
            () => {},
          );
        }, painted);
        expect(held).toBe(true);
        await page.evaluate(async () =>
          Promise.all(document.getAnimations().map(async a => a.finished)),
        );
        await frames(2);
        counts[painted ? 'painted' : 'unpainted'].push(
          (await layouts()) - before,
        );
      }
    }
    expect(Math.min(...counts.painted)).toBeLessThanOrEqual(
      Math.min(...counts.unpainted),
    );
  });

  test('an exit in an area that keeps its space, opened again mid-exit, ends at once: its conceal and its surface clip stop, and nothing after the area moved', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" style="border-radius: 12px; background: #eef; overflow: hidden">
        <div id="content" style="height: 120px; background: #fd9">Details</div></div>
      <div id="outside" class="row"></div>`,
    );
    const result = await page.evaluate(async () => {
      const area = document.querySelector('#area') as HTMLElement;
      const content = document.querySelector('#content') as HTMLElement;
      const outside = document.querySelector('#outside') as HTMLElement;
      const handle = window.AnimatedLayout.createAnimatedLayout(
        () => area,
        undefined,
        {keepsSpace: true, surface: window.AnimatedLayout.paintedSurface},
      );
      const report = window.AnimatedLayout.reportLayoutChange(
        handle,
        () => content,
      );
      report.measureBefore();
      report.animate();
      const startTop = outside.getBoundingClientRect().top;
      window.AnimatedLayout.holdLayoutExit(handle, content, () => {});
      await new Promise<void>(resolve => {
        let count = 0;
        const tick = () => {
          count += 1;
          if (count < 4) {
            requestAnimationFrame(tick);
          } else {
            resolve();
          }
        };
        requestAnimationFrame(tick);
      });
      const clipMidExit = getComputedStyle(area).clipPath;
      const insetMidExit = window.computedInsetOf(area);
      window.AnimatedLayout.releaseLayoutExit(content);
      return {
        startTop,
        clipMidExit,
        insetMidExit,
        clipAfter: getComputedStyle(area).clipPath,
        contentClip: getComputedStyle(content).clipPath,
        animations: [area, content].map(
          element => element.getAnimations().length,
        ),
        top: outside.getBoundingClientRect().top,
        inert: content.hasAttribute('inert'),
      };
    });
    expect(result.clipMidExit.endsWith(' round 12px)')).toBe(true);
    expect(result.insetMidExit.bottom).toBeGreaterThan(0);
    expect([
      result.insetMidExit.top,
      result.insetMidExit.right,
      result.insetMidExit.left,
    ]).toEqual([0, 0, 0]);
    expect(result.clipAfter).toBe('none');
    expect(result.contentClip).toBe('none');
    expect(result.animations).toEqual([0, 0]);
    expect(result.top).toBe(result.startTop);
    expect(result.inert).toBe(false);
  });

  test('an exit whose element plays its own fade gives up its space at once, adds no conceal, and the content after it glides', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area"><div id="content" style="height: 80px; background: #fd9; transition: opacity 150ms">Details</div>
        <div id="a" class="row"></div><div id="b" class="row"></div></div>`,
    );
    const result = await page.evaluate(async () => {
      const area = document.querySelector('#area');
      const content = document.querySelector('#content') as HTMLElement;
      const handle = window.AnimatedLayout.createAnimatedLayout(() => area);
      const report = window.AnimatedLayout.reportLayoutChange(
        handle,
        () => content,
      );
      report.measureBefore();
      report.animate();
      // The component plays its own fade.
      content.style.opacity = '0';
      let isDone = false;
      const held = window.AnimatedLayout.holdLayoutExit(
        handle,
        content,
        () => {
          isDone = true;
        },
        {conceals: false},
      );
      await new Promise<void>(resolve => {
        queueMicrotask(resolve);
      });
      const followers =
        window.motionOf('#a').length + window.motionOf('#b').length;
      const drawn = content
        .getAnimations()
        .filter(animation => !(animation instanceof CSSTransition))
        .flatMap(animation =>
          (animation.effect as KeyframeEffect)
            .getKeyframes()
            .flatMap(frame =>
              Object.keys(frame).filter(
                key =>
                  !['offset', 'computedOffset', 'easing', 'composite'].includes(
                    key,
                  ),
              ),
            ),
        );
      const clips: string[] = [];
      await new Promise<void>(resolve => {
        const tick = () => {
          clips.push(getComputedStyle(content).clipPath);
          if (!isDone) {
            requestAnimationFrame(tick);
          } else {
            resolve();
          }
        };
        requestAnimationFrame(tick);
      });
      return {
        held,
        margin: content.style.getPropertyValue('margin-block-end'),
        drawn,
        clips,
        followers,
      };
    });
    expect(result.held).toBe(true);
    expect(result.margin).toMatch(/^-\d/);
    expect(result.drawn).toEqual([]);
    expect(result.clips.every(clip => clip === 'none')).toBe(true);
    expect(result.followers).toBeGreaterThan(0);
  });
});

test.describe('architecture:react-component-runtime INV12', () => {
  test('a 10-level by 50-sibling tree on a throttled phone: one move per follower, none inside a subtree, none past the area, no height', async ({
    page,
    browserName,
  }) => {
    if (browserName === 'chromium') {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});
    }
    // Level k holds the path to the changed element plus 49 rows, each with
    // a child of its own (a subtree the walk must not enter).
    const level = (depth: number): string => {
      const rows = Array.from(
        {length: 49},
        () =>
          `<div class="sib" data-depth="${depth}" style="height: 2px"><i class="inner" style="display: block; height: 1px"></i></div>`,
      ).join('');
      const inner =
        depth === 9
          ? '<div id="g1" class="grow"></div><div id="g2" class="grow"></div>'
          : level(depth + 1);
      return `<div class="lvl">${inner}</div>${rows}`;
    };
    await open(
      page,
      `<div id="area" class="area" style="height: 700px">${level(0)}</div>
       <div id="outside" class="row"></div>`,
    );
    // Two changes in one frame, read in the same task: on a throttled page a
    // second round trip can outlast the glide.
    const report = await page.evaluate(async () => {
      const area = document.querySelector('#area');
      const layout = window.AnimatedLayout.createAnimatedLayout(() => area);
      const one = window.AnimatedLayout.reportLayoutChange(layout, () =>
        document.querySelector('#g1'),
      );
      const two = window.AnimatedLayout.reportLayoutChange(layout, () =>
        document.querySelector('#g2'),
      );
      one.measureBefore();
      two.measureBefore();
      document.querySelector('#g1')?.classList.add('open');
      document.querySelector('#g2')?.classList.add('open');
      one.animate();
      two.animate();
      await new Promise<void>(resolve => {
        queueMicrotask(resolve);
      });
      const animations = document.getAnimations();
      const targets = animations.map(
        a => (a.effect as KeyframeEffect).target as Element,
      );
      return {
        total: animations.length,
        distinct: new Set(targets).size,
        intoSubtree: targets.filter(t => t.classList.contains('inner')).length,
        pastArea: targets.filter(t => t.id === 'outside').length,
        animatesHeight: animations.some(a =>
          (a.effect as KeyframeEffect)
            .getKeyframes()
            .some(f => 'height' in f || 'top' in f),
        ),
        followers: targets.filter(t => t.classList.contains('sib')).length,
      };
    });
    expect(report.followers).toBeGreaterThan(0);
    expect(report.distinct).toBe(report.total);
    expect(report.intoSubtree).toBe(0);
    expect(report.pastArea).toBe(0);
    expect(report.animatesHeight).toBe(false);
  });
});

test.describe('spec:AST-105 FR2–FR4', () => {
  const PAGE = `<div id="area" class="area"><div id="grow" class="grow"></div>
    <div id="a" class="row"></div><div id="b" class="row"></div>
    ${'<div class="row"></div>'.repeat(30)}</div>`;

  test('without a handle nothing animates (FR2)', async ({page}) => {
    await open(page, PAGE);
    await change(page, {handle: false});
    for (const id of ['#grow', '#a', '#b']) {
      expect(await page.evaluate(s => window.motionOf(s), id), id).toEqual([]);
    }
  });

  test('two changes in one frame move each element once, by its total change (FR3)', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area"><div id="g1" class="grow"></div><div id="g2" class="grow"></div><div id="after" class="row"></div></div>`,
    );
    await page.evaluate(async () => {
      const area = document.querySelector('#area');
      const layout = window.AnimatedLayout.createAnimatedLayout(() => area);
      const one = window.AnimatedLayout.reportLayoutChange(layout, () =>
        document.querySelector('#g1'),
      );
      const two = window.AnimatedLayout.reportLayoutChange(layout, () =>
        document.querySelector('#g2'),
      );
      one.measureBefore();
      two.measureBefore();
      document.querySelector<HTMLElement>('#g1')?.classList.add('open');
      document.querySelector<HTMLElement>('#g2')?.classList.add('open');
      one.animate();
      two.animate();
      await new Promise<void>(resolve => {
        queueMicrotask(resolve);
      });
    });
    const motions = await page.evaluate(() => window.motionOf('#after'));
    expect(motions).toHaveLength(1);
    expect(startOffset(motions[0].first).y).toBeCloseTo(-160, 0);
    // The second changed element, pushed down by the first, moves with its
    // row from its old place.
    const [second] = await page.evaluate(() => window.motionOf('#g2'));
    expect(startOffset(second.first).y).toBeCloseTo(-80, 0);
  });

  test('nested changes compose whichever is reported first: a row inside a moving folder moves only by its own change (FR3)', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area"><div id="a" class="grow"></div>
        <div id="folder"><div id="inner" class="grow"></div><div id="row" class="row"></div></div>
        <div id="after" class="row"></div></div>`,
    );
    await page.evaluate(async () => {
      const area = document.querySelector('#area');
      const layout = window.AnimatedLayout.createAnimatedLayout(() => area);
      // The inner change is reported first.
      const inner = window.AnimatedLayout.reportLayoutChange(layout, () =>
        document.querySelector('#inner'),
      );
      const outer = window.AnimatedLayout.reportLayoutChange(layout, () =>
        document.querySelector('#a'),
      );
      inner.measureBefore();
      outer.measureBefore();
      document.querySelector<HTMLElement>('#inner')?.classList.add('open');
      document.querySelector<HTMLElement>('#a')?.classList.add('open');
      inner.animate();
      outer.animate();
      await new Promise<void>(resolve => {
        queueMicrotask(resolve);
      });
    });
    const [folder] = await page.evaluate(() => window.motionOf('#folder'));
    const [row] = await page.evaluate(() => window.motionOf('#row'));
    const [after] = await page.evaluate(() => window.motionOf('#after'));
    // The folder moves by the first change; the row inside it by the inner
    // one alone; what follows by both.
    expect(startOffset(folder.first).y).toBeCloseTo(-80, 0);
    expect(startOffset(row.first).y).toBeCloseTo(-80, 0);
    expect(startOffset(after.first).y).toBeCloseTo(-160, 0);
  });

  for (const row of [
    {
      name: 'a centered row',
      justify: 'center',
      items: ['before', 'changed', 'after'],
      // The row grows by 80 px: an item before moves left by half of it.
      expectX: 40,
    },
    {
      name: 'a space-between row',
      justify: 'space-between',
      items: ['first', 'before', 'changed', 'last'],
      // Four items: the gaps shrink by a third of the growth each.
      expectX: 80 / 3,
    },
    {
      name: 'an end-aligned row',
      justify: 'flex-end',
      items: ['before', 'changed'],
      expectX: 80,
    },
  ]) {
    test(`an earlier sibling ${row.name} moves glides from its old place (spec:AST-105 Coverage)`, async ({
      page,
    }) => {
      await open(
        page,
        `<div id="area" class="area"><div style="display: flex; justify-content: ${row.justify}; gap: 8px">
          ${row.items
            .map(
              id =>
                `<div id="${id}" style="width: 60px; height: 24px; flex: none; background: #ddd"></div>`,
            )
            .join('')}
        </div></div>`,
      );
      await change(page, {
        changed: '#changed',
        mutate: `document.querySelector('#changed').style.width = '140px'`,
      });
      const [motion] = await page.evaluate(() => window.motionOf('#before'));
      expect(motion).toBeDefined();
      expect(startOffset(motion.first).x).toBeCloseTo(row.expectX, 0);
    });
  }

  test('an earlier sibling that order places after the change glides from its old place (spec:AST-105 Coverage)', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area"><div style="display: flex; gap: 8px">
        <div id="ordered" style="order: 1; width: 60px; height: 24px; flex: none; background: #ddd"></div>
        <div id="changed" style="width: 60px; height: 24px; flex: none; background: #ddd"></div>
      </div></div>`,
    );
    await change(page, {
      changed: '#changed',
      mutate: `document.querySelector('#changed').style.width = '140px'`,
    });
    const [motion] = await page.evaluate(() => window.motionOf('#ordered'));
    expect(motion).toBeDefined();
    // First in the DOM, laid out after the change: it starts 80 px back.
    expect(startOffset(motion.first).x).toBeCloseTo(-80, 0);
  });

  for (const position of ['absolute', 'fixed']) {
    test(`a ${position} ancestor of the change takes its final place (spec:AST-105 Coverage)`, async ({
      page,
    }) => {
      await open(
        page,
        `<div id="area" class="area">
          <div id="anchored" style="position: ${position}; left: 0; bottom: 0; width: 300px">
            <div id="grow" class="grow"></div><div class="row"></div>
          </div>
        </div>`,
      );
      await change(page);
      // Anchored at its bottom, it grows upward: its top moves, yet it never
      // glides.
      expect(await page.evaluate(() => window.motionOf('#anchored'))).toEqual(
        [],
      );
    });
  }

  test('inside a positioned ancestor only the content after the change moves: the header before it and the card around it take their final place (spec:AST-105 Coverage)', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area">
        <div style="position: absolute; left: 0; right: 0; bottom: 0">
          <div id="header" class="row"></div>
          <div id="card" style="padding: 8px; background: #eee"><div id="trigger" class="row"></div><div id="grow" class="grow"></div></div>
          <div id="footer" class="row"></div>
        </div>
      </div>`,
    );
    await change(page);
    // Docked at the bottom, the panel rises as the content opens, and
    // everything around the change takes its place at once with it, so no
    // gap opens and the revealing content never covers what is above it.
    for (const id of ['#header', '#card', '#trigger']) {
      expect(await page.evaluate(s => window.motionOf(s), id), id).toEqual([]);
    }
  });

  test('a stuck sticky footer around the change stays at the area edge (spec:AST-105 Coverage, FR7)', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area">${Array.from(
        {length: 30},
        () => '<div class="row"></div>',
      ).join(
        '',
      )}<div id="footer" style="position: sticky; bottom: 0; background: #ccc"><div id="grow" class="grow"></div><div class="row"></div></div></div>`,
    );
    await change(page);
    expect(await page.evaluate(() => window.motionOf('#footer'))).toEqual([]);
  });

  for (const reduce of [false, true]) {
    test(`a change above the visible part inside a wrapper: with scroll anchoring the rows in view and their wrapper stay put${reduce ? ' under Reduce Motion' : ''} (FR3)`, async ({
      page,
    }) => {
      if (reduce) {
        await page.emulateMedia({reducedMotion: 'reduce'});
      }
      await open(
        page,
        `<div id="area" class="area"><div id="wrapper"><div id="grow" class="grow"></div>${Array.from(
          {length: 1000},
          (_, i) => `<div id="r${i}" class="row"></div>`,
        ).join('')}</div></div>`,
      );
      const result = await page.evaluate(async () => {
        const area = document.querySelector('#area') as HTMLElement;
        area.scrollTop = 4200;
        const inView = document.querySelector('#r95') as HTMLElement;
        const before = inView.getBoundingClientRect().top;
        await window.change({
          changed: '#grow',
          mutate: `document.querySelector('#grow').classList.add('open')`,
        });
        const wrapper = document.querySelector('#wrapper') as HTMLElement;
        const moving = [wrapper, ...wrapper.children].filter(
          element => element.getAnimations().length > 0,
        ).length;
        const shown = inView.getBoundingClientRect().top;
        document.getAnimations().forEach(animation => animation.finish());
        return {moving, before, shown};
      });
      // The browser keeps the rows in view where they were; nothing glides
      // or fades, the wrapper around them included.
      expect(result.moving).toBe(0);
      expect(Math.abs(result.shown - result.before)).toBeLessThan(1);
    });
  }

  test('a change above the view in a panel the page scrolls: with the page anchoring its scroll, the rows in view and their wrapper stay put (FR3)', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area"><div id="wrapper"><div id="grow" class="grow"></div>${Array.from(
        {length: 1000},
        (_, i) => `<div id="r${i}" class="row"></div>`,
      ).join('')}</div></div>`,
    );
    const result = await page.evaluate(async () => {
      window.scrollTo(0, 4200);
      const inView = document.querySelector('#r95') as HTMLElement;
      const before = inView.getBoundingClientRect().top;
      await window.change({
        changed: '#grow',
        mutate: `document.querySelector('#grow').classList.add('open')`,
      });
      const wrapper = document.querySelector('#wrapper') as HTMLElement;
      const moving = [wrapper, ...wrapper.children].filter(
        element => element.getAnimations().length > 0,
      ).length;
      const shown = inView.getBoundingClientRect().top;
      document.getAnimations().forEach(animation => animation.finish());
      return {moving, before, shown};
    });
    expect(result.moving).toBe(0);
    expect(Math.abs(result.shown - result.before)).toBeLessThan(1);
  });

  test('a sticky footer stuck to the viewport in a panel the page scrolls stays at the edge (FR7)', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area">${Array.from(
        {length: 60},
        () => '<div class="row"></div>',
      ).join(
        '',
      )}<div id="footer" style="position: sticky; bottom: 0; background: #ccc"><div id="grow" class="grow"></div><div class="row"></div></div>${Array.from(
        {length: 60},
        () => '<div class="row"></div>',
      ).join('')}</div>`,
    );
    await page.evaluate(() => window.scrollTo(0, 200));
    await change(page);
    expect(await page.evaluate(() => window.motionOf('#footer'))).toEqual([]);
  });

  test('in a multi-column list the rows of a later column glide too (spec:AST-105 Coverage)', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area"><div id="list" style="columns: 2; column-gap: 8px">${[
        '<div id="grow" class="grow"></div>',
        ...Array.from(
          {length: 120},
          (_, i) =>
            `<div id="c${i}" class="row" style="break-inside: avoid"></div>`,
        ),
      ].join('')}</div></div>`,
    );
    await change(page);
    const moving = await page.evaluate(
      () =>
        [...document.querySelectorAll('#list > .row')].filter(
          row => row.getAnimations().length > 0,
        ).length,
    );
    // Every row shifts one slot along the columns; the rows in view glide,
    // the second column's included, though they come past the band in DOM
    // order.
    expect(moving).toBeGreaterThanOrEqual(20);
  });

  test('in a dialog re-centered as it grows, the header and trigger before the change stay with their card (FR3)', async ({
    page,
  }) => {
    await open(
      page,
      `<div style="position: fixed; inset: 0; display: flex; align-items: center; justify-content: center">
        <div id="area" style="width: 320px; background: #fff; border: 1px solid #999">
          <div id="header" class="row"></div>
          <div id="card" style="padding: 8px; background: #eee"><div id="trigger" class="row"></div><div id="grow" class="grow"></div></div>
        </div>
      </div>`,
    );
    await change(page);
    // The dialog rises by half the opening at once; what is before the
    // change in it rises with it, never over the opening content.
    for (const id of ['#header', '#card', '#trigger']) {
      expect(await page.evaluate(s => window.motionOf(s), id), id).toEqual([]);
    }
  });

  test('a sticky footer stuck to the viewport stays at the edge when the body sets an overflow (FR7)', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area">${Array.from(
        {length: 60},
        () => '<div class="row"></div>',
      ).join(
        '',
      )}<div id="footer" style="position: sticky; bottom: 0; background: #ccc"><div id="grow" class="grow"></div><div class="row"></div></div>${Array.from(
        {length: 60},
        () => '<div class="row"></div>',
      ).join('')}</div>`,
      'body { overflow-x: hidden; }',
    );
    await page.evaluate(() => window.scrollTo(0, 200));
    await change(page);
    expect(await page.evaluate(() => window.motionOf('#footer'))).toEqual([]);
  });

  test('closing an item above the view while opening one in view, in one frame: the rows the browser keeps in place stay put (FR3)', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area"><div id="shut" style="height: 344px; overflow: hidden; background: #fd9"></div>${Array.from(
        {length: 30},
        (_, i) =>
          i === 14
            ? '<div id="grow" class="grow"></div>'
            : `<div id="q${i}" class="row"></div>`,
      ).join('')}</div>`,
    );
    const result = await page.evaluate(async () => {
      const area = document.querySelector('#area') as HTMLElement;
      area.scrollTop = 395;
      const layout = window.AnimatedLayout.createAnimatedLayout(() => area);
      const shut = window.AnimatedLayout.reportLayoutChange(layout, () =>
        document.querySelector('#shut'),
      );
      const grow = window.AnimatedLayout.reportLayoutChange(layout, () =>
        document.querySelector('#grow'),
      );
      shut.measureBefore();
      grow.measureBefore();
      (document.querySelector('#shut') as HTMLElement).style.height = '0px';
      document.querySelector('#grow')?.classList.add('open');
      shut.animate();
      grow.animate();
      await new Promise<void>(resolve => {
        queueMicrotask(resolve);
      });
      // The rows in view before the opening one: anchoring keeps them still.
      return [5, 6, 7, 8, 9].map(
        i => document.querySelector(`#q${i}`)?.getAnimations().length ?? -1,
      );
    });
    expect(result).toEqual([0, 0, 0, 0, 0]);
  });

  for (const anchoring of ['auto', 'none']) {
    test(`a change above the band with scroll anchoring ${anchoring === 'auto' ? 'on' : 'off'}: ${anchoring === 'auto' ? 'the rows in view stay put and the walk stops' : 'the rows in view glide'} (FR3)`, async ({
      page,
    }) => {
      await open(
        page,
        `<div id="area" class="area" style="overflow-anchor: ${anchoring}"><div id="grow" class="grow"></div>${Array.from(
          {length: 1000},
          (_, i) => `<div id="r${i}" class="row"></div>`,
        ).join('')}</div>`,
      );
      const result = await page.evaluate(async () => {
        const area = document.querySelector('#area') as HTMLElement;
        area.scrollTop = 3600 + 600;
        const firstInView = document.querySelector('#r95') as HTMLElement;
        const before = firstInView.getBoundingClientRect().top;
        await window.change({
          changed: '#grow',
          mutate: `document.querySelector('#grow').classList.add('open')`,
        });
        const moving = [...area.children].filter(
          row => row.getAnimations().length > 0,
        ).length;
        document.getAnimations().forEach(animation => animation.finish());
        return {moving, before, after: firstInView.getBoundingClientRect().top};
      });
      if (anchoring === 'auto') {
        // The browser keeps the rows in view where they were: nothing moves.
        expect(result.moving).toBe(0);
        expect(Math.abs(result.after - result.before)).toBeLessThan(1);
      } else {
        // They shift down 80 px, and glide there.
        expect(result.moving).toBeGreaterThanOrEqual(12);
      }
    });
  }

  test('in a centered column an unstuck sticky card around the change glides with the content before it (spec:AST-105 Coverage)', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area"><div style="display: flex; flex-direction: column; justify-content: center; min-height: 400px">
        <div id="above" class="row"></div>
        <div id="card" style="position: sticky; top: 0; background: #eee"><div id="grow" class="grow"></div><div class="row"></div></div>
        <div class="row"></div>
      </div></div>`,
    );
    await change(page);
    const [above] = await page.evaluate(() => window.motionOf('#above'));
    const [card] = await page.evaluate(() => window.motionOf('#card'));
    // Not stuck, the card is in flow: it rises with the row above it, so
    // that row never crosses it.
    expect(above).toBeDefined();
    expect(card).toBeDefined();
    expect(startOffset(card.first).y).toBeCloseTo(
      startOffset(above.first).y,
      0,
    );
  });

  test('in a centered column the card around the change glides with the content before it, so nothing slides over the opening content (spec:AST-105 Coverage)', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area"><div style="display: flex; flex-direction: column; justify-content: center; min-height: 400px">
        <div id="before" class="row" style="margin: 0"></div>
        <div id="card" style="padding: 8px; background: #eef"><div id="title" style="height: 24px">Title</div><div id="changed" style="height: 0"></div></div>
        <div id="after" class="row" style="margin: 0"></div></div></div>`,
    );
    await change(page, {
      changed: '#changed',
      mutate: `document.querySelector('#changed').style.height = '120px'`,
    });
    const card = await page.evaluate(() => window.motionOf('#card'));
    const before = await page.evaluate(() => window.motionOf('#before'));
    const title = await page.evaluate(() => window.motionOf('#title'));
    // The card and the row above it glide up together from their old place;
    // the title inside the card rides with it.
    expect(startOffset(card[0].first).y).toBeCloseTo(60, 0);
    expect(startOffset(before[0].first).y).toBeCloseTo(60, 0);
    expect(title).toEqual([]);
  });

  test('in a long list the walk reads only the rows near the visible part, and rows a tall collapse pulls up into view glide in (FR3)', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area" style="overflow-anchor: none">
        ${'<div class="row" style="margin: 0"></div>'.repeat(1000)}
        <div id="tall" style="height: 1200px; background: #fd9"></div>
        ${Array.from({length: 1000}, (_, i) => `<div id="r${i}" class="row" style="margin: 0"></div>`).join('')}
      </div>`,
    );
    const result = await page.evaluate(async () => {
      const area = document.querySelector('#area') as HTMLElement;
      const tall = document.querySelector('#tall') as HTMLElement;
      // The tall item's bottom part in view.
      area.scrollTop = tall.offsetTop + 1000 - area.clientHeight / 2;
      const prototype = Element.prototype;
      const original = prototype.getBoundingClientRect;
      let reads = 0;
      prototype.getBoundingClientRect = function getBoundingClientRect(
        this: Element,
      ) {
        reads += 1;
        return original.call(this);
      };
      const layout = window.AnimatedLayout.createAnimatedLayout(() => area);
      const report = window.AnimatedLayout.reportLayoutChange(
        layout,
        () => tall,
      );
      report.measureBefore();
      tall.style.height = '0px';
      report.animate();
      await new Promise<void>(resolve => {
        queueMicrotask(resolve);
      });
      prototype.getBoundingClientRect = original;
      // Rows now in view that were below the area's visible part plus one
      // viewport before the collapse: the band reached them because the
      // collapsing item is taller than a viewport.
      const areaRect = area.getBoundingClientRect();
      const inView = [
        ...area.querySelectorAll<HTMLElement>('[id^="r"]'),
      ].filter(row => {
        const rect = row.getBoundingClientRect();
        return rect.bottom > areaRect.top && rect.top < areaRect.bottom;
      });
      const lowest = inView.at(-1);
      return {
        reads,
        rows: inView.length,
        lowestGlides: lowest?.getAnimations().length ?? 0,
      };
    });
    // Two thousand rows, but only those near the visible part are read.
    expect(result.reads).toBeLessThan(200);
    expect(result.rows).toBeGreaterThan(0);
    expect(result.lowestGlides).toBe(1);
  });

  test('the glide never scrolls the area (FR3)', async ({page}) => {
    // The same change with and without a handle, from the same scroll
    // position: the area's scroll (the browser's own scroll anchoring
    // included) is identical, frame by frame, so the glide adds none.
    const scrollsOf = async (handle: boolean) => {
      await open(page, PAGE);
      return page.evaluate(
        async ({mutate, withHandle}) => {
          const area = document.querySelector('#area') as HTMLElement;
          area.scrollTop = 40;
          const frame = async () =>
            new Promise(resolve => requestAnimationFrame(resolve));
          await frame();
          await frame();
          await window.change({changed: '#grow', mutate, handle: withHandle});
          const tops: number[] = [];
          for (let i = 0; i < 40; i++) {
            tops.push(area.scrollTop);
            await frame();
          }
          return tops;
        },
        {mutate: OPEN_GROW, withHandle: handle},
      );
    };
    const without = await scrollsOf(false);
    const withHandle = await scrollsOf(true);
    expect(withHandle).toEqual(without);
  });

  test("the changed element and its followers start on one frame on the theme's move curve (FR4)", async ({
    page,
  }) => {
    await open(page, PAGE);
    await change(page);
    await page.waitForTimeout(50);
    const grow = await page.evaluate(() => window.motionOf('#grow'));
    const follower = await page.evaluate(() => window.motionOf('#a'));
    expect(grow).toHaveLength(1);
    expect(follower).toHaveLength(1);
    expect(grow[0].startTime).toBe(follower[0].startTime);
    expect(grow[0].duration).toBeCloseTo(follower[0].duration, 3);
    // With no stylesheet, the tokens read core's declared values.
    expect(follower[0].duration).toBeCloseTo(410, 3);
    expectOnCurve(
      await page.evaluate(() => window.curveOf('#a')),
      [0.24, 1, 0.4, 1],
      410,
    );
  });

  for (const layout of [
    {
      name: 'block flow',
      html: `<div style="display: block"><div id="content" style="height: 80px; background: #fd9">Details</div><div id="a" class="row" style="margin: 0"></div></div>`,
    },
    {
      name: 'a column flex box with a gap',
      html: `<div style="display: flex; flex-direction: column; gap: 12px"><div id="content" style="height: 80px; background: #fd9">Details</div><div id="a" class="row" style="margin: 0"></div></div>`,
    },
    {
      name: 'a centered column',
      html: `<div style="display: flex; flex-direction: column; justify-content: center; min-height: 400px"><div class="row"></div><div id="content" style="height: 80px; background: #fd9">Details</div><div id="a" class="row"></div></div>`,
    },
    {
      name: 'a space-between column',
      html: `<div style="display: flex; flex-direction: column; justify-content: space-between; min-height: 400px"><div class="row"></div><div id="content" style="height: 80px; background: #fd9">Details</div><div id="a" class="row"></div><div class="row"></div></div>`,
    },
    {
      name: 'a column that ends a flex row',
      html: `<div style="display: flex; gap: 8px"><div style="display: flex; flex-direction: column; flex: 1"><div class="row"></div><div id="content" style="height: 80px; background: #fd9">Details</div></div><div style="width: 60px; height: 40px; background: #ddd"></div></div><div id="a" class="row"></div>`,
    },
  ]) {
    test(`an exit in ${layout.name} lands the content after it exactly where it goes once hidden (FR4)`, async ({
      page,
    }) => {
      await open(
        page,
        `<div id="area" class="area">${layout.html}<div class="row"></div></div>`,
      );
      const result = await page.evaluate(async () => {
        const area = document.querySelector('#area');
        const content = document.querySelector('#content') as HTMLElement;
        const a = document.querySelector('#a') as HTMLElement;
        const handle = window.AnimatedLayout.createAnimatedLayout(() => area);
        const report = window.AnimatedLayout.reportLayoutChange(
          handle,
          () => content,
        );
        report.measureBefore();
        report.animate();
        // Where the content after it lands once the element is gone.
        content.style.display = 'none';
        const target = a.getBoundingClientRect().top;
        content.style.display = '';
        const held = window.AnimatedLayout.holdLayoutExit(
          handle,
          content,
          () => {},
        );
        await new Promise<void>(resolve => {
          queueMicrotask(resolve);
        });
        a.getAnimations().forEach(animation => animation.finish());
        const landed = a.getBoundingClientRect().top;
        // When the element hides, nothing after it moves again.
        content.style.display = 'none';
        window.AnimatedLayout.releaseLayoutExit(content);
        const hidden = a.getBoundingClientRect().top;
        return {held, landed, hidden, target};
      });
      if (result.held) {
        expect(Math.abs(result.landed - result.target)).toBeLessThan(0.5);
      }
      expect(Math.abs(result.hidden - result.target)).toBeLessThan(0.5);
    });
  }

  test('a closing element exits on the same motion while the content after it glides up at once (FR4)', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area"><div id="content" style="height: 80px; background: #fd9">Details</div>
        <div id="a" class="row"></div><div id="b" class="row"></div></div>`,
    );
    const result = await page.evaluate(async () => {
      const area = document.querySelector('#area');
      const content = document.querySelector('#content') as HTMLElement;
      const layout = window.AnimatedLayout.createAnimatedLayout(() => area);
      const report = window.AnimatedLayout.reportLayoutChange(
        layout,
        () => content,
      );
      report.measureBefore();
      // The component closes it but keeps it rendered for the exit, holding
      // it once the change reports it measured.
      report.animate();
      let finished = false;
      const held = window.AnimatedLayout.holdLayoutExit(layout, content, () => {
        finished = true;
      });
      await new Promise<void>(resolve => {
        queueMicrotask(resolve);
      });
      const exit = content.getAnimations()[0];
      const timing = exit?.effect?.getTiming();
      const followerStart = window.motionOf('#a')[0]?.first ?? null;
      const visible = getComputedStyle(content).display !== 'none';
      await exit?.finished;
      // The finish event follows the finished promise.
      await new Promise(resolve => {
        setTimeout(resolve, 50);
      });
      return {
        held,
        visible,
        position: getComputedStyle(content).position,
        marginEnd: content.style.getPropertyValue('margin-block-end'),
        followerStart,
        exitDuration: Number(timing?.duration),
        followerDuration: window.motionOf('#a')[0]?.duration ?? null,
        finished,
      };
    });
    expect(result.held).toBe(true);
    expect(result.visible).toBe(true);
    // In flow, where it was, giving up its space.
    expect(result.position).toBe('static');
    expect(result.marginEnd).toBe('-80px');
    // The row below starts 80 px lower, where it was, and glides up.
    expect(startOffset(result.followerStart).y).toBeCloseTo(80, 0);
    expect(result.finished).toBe(true);
  });

  test('an exiting element in a scrolled area stays where it is, scrolls with the area and keeps its width (FR4)', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area" style="overflow-anchor: none">
        ${'<div class="row"></div>'.repeat(3)}
        <div id="content" style="box-sizing: content-box; padding: 12px 18px; border: 2px solid #c90; height: 80px">Details</div>
        ${'<div class="row"></div>'.repeat(30)}
      </div>`,
    );
    const result = await page.evaluate(async () => {
      const area = document.querySelector('#area') as HTMLElement;
      const content = document.querySelector('#content') as HTMLElement;
      area.scrollTop = 60;
      const before = content.getBoundingClientRect();
      const layout = window.AnimatedLayout.createAnimatedLayout(() => area);
      const report = window.AnimatedLayout.reportLayoutChange(
        layout,
        () => content,
      );
      report.measureBefore();
      report.animate();
      window.AnimatedLayout.holdLayoutExit(layout, content, () => {});
      await new Promise<void>(resolve => {
        queueMicrotask(resolve);
      });
      const held = content.getBoundingClientRect();
      area.scrollTop = 80;
      const scrolled = content.getBoundingClientRect();
      return {before, held, scrolled};
    });
    expect(result.held.top).toBeCloseTo(result.before.top, 0);
    expect(result.held.width).toBeCloseTo(result.before.width, 0);
    // It scrolls with the area (so the area still clips it).
    expect(result.scrolled.top).toBeCloseTo(result.before.top - 20, 0);
  });

  for (const layout of [
    {
      name: 'a flex column with a gap',
      html: `<div style="display: flex; flex-direction: column; gap: 8px">
          <div class="row" style="margin: 0"></div>
          <div id="content" style="height: 80px; background: #fd9">Details</div>
          <div id="after" class="row" style="margin: 0"></div>
        </div>`,
    },
    {
      name: 'collapsing margins',
      html: `<div>
          <div class="row" style="margin: 0"></div>
          <div id="content" style="height: 80px; margin: 10px 0 20px; background: #fd9">Details</div>
          <div id="after" class="row" style="margin: 0"></div>
        </div>`,
    },
    {
      // What follows is inside a `display: contents` wrapper, as Tooltip and
      // Theme render one.
      name: 'a flex column whose next item is a display: contents wrapper',
      html: `<div style="display: flex; flex-direction: column; gap: 8px">
          <div class="row" style="margin: 0"></div>
          <div id="content" style="height: 80px; background: #fd9">Details</div>
          <div style="display: contents"><div id="after" class="row" style="margin: 0"></div></div>
        </div>`,
    },
    {
      // Under a scaled ancestor: the correction is read in screen px.
      name: 'a gap stack under a scaled ancestor',
      html: `<div style="transform: scale(0.5); transform-origin: 0 0">
          <div style="display: flex; flex-direction: column; gap: 8px">
            <div class="row" style="margin: 0"></div>
            <div id="content" style="height: 80px; background: #fd9">Details</div>
            <div id="after" class="row" style="margin: 0"></div>
          </div>
        </div>`,
    },
    {
      // Collapsible's shape: the content is the last child of a plain block
      // wrapper, and what follows sits after the wrapper.
      name: 'a plain wrapper, as its last child',
      html: `<div>
          <div class="row" style="margin: 0"></div>
          <div id="content" style="height: 80px; background: #fd9">Details</div>
        </div>
        <p id="after" style="margin: 0; height: 40px">Next</p>`,
    },
  ]) {
    test(`an exiting element frees exactly its space in ${layout.name}: the content after it does not jump when it hides (FR3, FR4)`, async ({
      page,
    }) => {
      await open(page, `<div id="area" class="area">${layout.html}</div>`);
      const result = await page.evaluate(async () => {
        const area = document.querySelector('#area');
        const content = document.querySelector('#content') as HTMLElement;
        const after = document.querySelector('#after') as HTMLElement;
        const layoutHandle = window.AnimatedLayout.createAnimatedLayout(
          () => area,
        );
        const report = window.AnimatedLayout.reportLayoutChange(
          layoutHandle,
          () => content,
        );
        report.measureBefore();
        const measured = report.animate();
        const held = window.AnimatedLayout.holdLayoutExit(
          layoutHandle,
          content,
          () => {},
        );
        const inert = content.hasAttribute('inert');
        await new Promise<void>(resolve => {
          queueMicrotask(resolve);
        });
        const glides = after.getAnimations().length;
        for (const animation of document.getAnimations()) {
          animation.finish();
        }
        const settled = after.getBoundingClientRect().top;
        // The component hides it once its exit ends.
        content.style.display = 'none';
        window.AnimatedLayout.releaseLayoutExit(content);
        const hidden = after.getBoundingClientRect().top;
        return {measured, held, inert, glides, settled, hidden};
      });
      expect(result.measured).toBe(true);
      expect(result.held).toBe(true);
      expect(result.inert).toBe(true);
      expect(result.glides).toBe(1);
      expect(result.settled).toBeCloseTo(result.hidden, 0);
    });
  }

  test("a closing flex-row item that sets its row's height hides at once, and the content after the row takes its final place at once", async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area">
        <div style="display: flex; align-items: flex-start; gap: 8px">
          <div id="content" style="width: 80px; height: 120px; background: #fd9"></div>
          <div style="width: 80px; height: 40px; background: #9cf"></div>
        </div>
        <div id="after" class="row" style="margin: 0"></div>
      </div>`,
    );
    const result = await page.evaluate(async () => {
      const area = document.querySelector('#area');
      const content = document.querySelector('#content') as HTMLElement;
      const after = document.querySelector('#after') as HTMLElement;
      const layoutHandle = window.AnimatedLayout.createAnimatedLayout(
        () => area,
      );
      const report = window.AnimatedLayout.reportLayoutChange(
        layoutHandle,
        () => content,
      );
      report.measureBefore();
      report.animate();
      const held = window.AnimatedLayout.holdLayoutExit(
        layoutHandle,
        content,
        () => {},
      );
      // The component hides it in the same commit.
      content.style.display = 'none';
      await new Promise<void>(resolve => {
        queueMicrotask(resolve);
      });
      return {
        held,
        margin: content.style.getPropertyValue('margin-inline-end'),
        glides: after.getAnimations().length,
      };
    });
    expect(result).toEqual({held: false, margin: '', glides: 0});
  });

  test('holding the exit keeps the CSS animations inside the element running (FR4)', async ({
    page,
  }) => {
    await open(
      page,
      `<style>@keyframes spin { to { rotate: 360deg; } }</style>
      <div id="area" class="area">
        <div id="content" style="height: 80px"><div id="spinner" style="width: 20px; height: 20px; background: #36c; animation: spin 2s linear infinite"></div></div>
        <div id="after" class="row"></div>
      </div>`,
    );
    const result = await page.evaluate(async () => {
      const area = document.querySelector('#area');
      const content = document.querySelector('#content') as HTMLElement;
      const spinner = document.querySelector('#spinner') as HTMLElement;
      await new Promise(resolve => {
        setTimeout(resolve, 300);
      });
      let restarts = 0;
      spinner.addEventListener('animationstart', () => {
        restarts += 1;
      });
      const before = Number(spinner.getAnimations()[0]?.currentTime);
      const layoutHandle = window.AnimatedLayout.createAnimatedLayout(
        () => area,
      );
      const report = window.AnimatedLayout.reportLayoutChange(
        layoutHandle,
        () => content,
      );
      report.measureBefore();
      report.animate();
      const held = window.AnimatedLayout.holdLayoutExit(
        layoutHandle,
        content,
        () => {},
      );
      const after = Number(spinner.getAnimations()[0]?.currentTime);
      await new Promise(resolve => {
        setTimeout(resolve, 100);
      });
      return {held, before, after, restarts};
    });
    expect(result.held).toBe(true);
    // The spinner kept its time: no restart from 0.
    expect(result.after).toBeGreaterThanOrEqual(result.before);
    expect(result.restarts).toBe(0);
  });

  test('a follower the app moves with its own transform takes its final place at once', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area"><div id="grow" class="grow"></div>
        <div id="moved" class="row" style="transform: translateX(4px)"></div>
        <div id="spun" class="row"></div>
        <div id="plain" class="row"></div></div>`,
    );
    await page.evaluate(() => {
      document
        .querySelector('#spun')
        ?.animate([{rotate: '0deg'}, {rotate: '3deg'}], {
          duration: 5000,
          iterations: Infinity,
        });
    });
    await change(page);
    expect(await page.evaluate(() => window.motionOf('#moved'))).toEqual([]);
    const spun = await page.evaluate(() => window.motionOf('#spun'));
    expect(spun.filter(m => m.first?.includes('px') === true)).toEqual([]);
    expect(await page.evaluate(() => window.motionOf('#plain'))).toHaveLength(
      1,
    );
  });

  for (const theme of [
    {
      name: 'at tempo 0.75',
      style: '--duration-medium: 307.5ms',
      ms: 307.5,
      points: [0.24, 1, 0.4, 1],
    },
    {
      name: 'at tempo 1.5',
      style: '--duration-medium: 615ms',
      ms: 615,
      points: [0.24, 1, 0.4, 1],
    },
    {
      name: "at character 'crisp'",
      style: '--ease-move: cubic-bezier(0, 0, 0.2, 1)',
      ms: 410,
      points: [0, 0, 0.2, 1],
    },
    {
      name: "at character 'expressive'",
      style: '--ease-move: cubic-bezier(0.3, 1.2, 0.5, 1)',
      ms: 410,
      points: [0.3, 1.2, 0.5, 1],
    },
  ] as const) {
    test(`a theme ${theme.name}: the glide plays its --ease-move over its --duration-medium (FR4)`, async ({
      page,
    }) => {
      // The tokens a theme with that knob writes on its scope.
      await open(page, PAGE, `#area { ${theme.style}; }`);
      await change(page);
      const [motion] = await page.evaluate(() => window.motionOf('#a'));
      expect(motion.duration).toBeCloseTo(theme.ms, 3);
      expectOnCurve(
        await page.evaluate(() => window.curveOf('#a')),
        theme.points,
        theme.ms,
      );
    });
  }

  for (const theme of [
    {
      easing: 'linear(0, 0.8 50%, 1)',
      // Two straight runs: to 0.8 at half the time, then on to 1.
      ease: (x: number) => (x < 0.5 ? 1.6 * x : 0.8 + 0.4 * (x - 0.5)),
    },
    {
      easing: 'steps(4, jump-end)',
      ease: (x: number) => Math.floor(4 * x) / 4,
    },
  ]) {
    test(`a theme whose --ease-move is ${theme.easing}: the glide plays it as the browser plays it (FR4)`, async ({
      page,
    }) => {
      // The motion scale's easing option writes such an easing.
      await open(page, PAGE, `#area { --ease-move: ${theme.easing}; }`);
      await change(page);
      const motions = await page.evaluate(() => window.motionOf('#a'));
      expect(motions, 'the content after the change glides').toHaveLength(1);
      expect(motions[0].duration).toBeCloseTo(410, 3);
      expectOnEase(
        await page.evaluate(() => window.curveOf('#a')),
        theme.ease,
        410,
      );
    });
  }

  test("a disclosure's indicator turns on the timing read where the area is, whatever theme scope sits between them (FR4)", async ({
    page,
  }) => {
    // The area's tokens, and a nested scope with others around the indicator.
    await open(
      page,
      PAGE,
      `#area { --duration-medium: 310ms; --ease-move: cubic-bezier(0.24, 1, 0.4, 1); }
       #grow { --duration-medium: 620ms; --ease-move: cubic-bezier(0, 0, 0.2, 1); }`,
    );
    await change(page);
    const [motion] = await page.evaluate(() => window.motionOf('#a'));
    const indicator = await page.evaluate(() => {
      const area = document.getElementById('area') as HTMLElement;
      const chevron = document.createElement('span');
      document.getElementById('grow')?.append(chevron);
      window.AnimatedLayout.applyLayoutChangeTransition(
        window.AnimatedLayout.createAnimatedLayout(() => area),
        chevron,
      );
      const style = getComputedStyle(chevron);
      return {
        ms: parseFloat(style.transitionDuration) * 1000,
        easing: style.transitionTimingFunction,
      };
    });
    expect(motion.duration).toBeCloseTo(310, 3);
    expect(indicator.ms).toBeCloseTo(motion.duration, 3);
    expect(indicator.easing).toBe('cubic-bezier(0.24, 1, 0.4, 1)');
  });

  test('under Reduce Motion with a coarse pointer, both cross-fade with no travel (FR4)', async ({
    page,
  }) => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    await open(page, PAGE);
    expect(
      await page.evaluate(() => matchMedia('(pointer: coarse)').matches),
    ).toBe(true);
    await change(page);
    for (const id of ['#grow', '#a']) {
      const [motion] = await page.evaluate(s => window.motionOf(s), id);
      expect(motion.first, id).toBeNull();
      expect(motion.opacity, id).toBe('0');
      expect(motion.duration, id).toBeLessThanOrEqual(200);
    }
  });
});

/** One frame of an edge reveal: the moving edge, the content beside it. */
interface EdgeFrame {
  phase: string;
  /** Where the element's moving edge shows (its box less its clip). */
  edge: number;
  /** Where the facing edge of the content beside it shows. */
  beside: number;
  /** How much of the element shows along the edge's axis. */
  shown: number;
  /**
   * How far the engine's evaluated clip and rect stand from the keyframes'
   * values at the animations' current time, both sides summed.
   */
  skew: number;
}

/**
 * The edge proofs read both sides of a ride on the module's clock. Chromium
 * evaluates exactly that (its skew stays under half a px); WebKit's skew is
 * reported, an engine clock the module cannot reach.
 */
function reportSkew(frames: EdgeFrame[], browserName: string) {
  const skew = Math.max(0, ...frames.map(f => f.skew));
  test.info().annotations.push({
    type: 'evaluation skew (px)',
    description: String(skew),
  });
  if (browserName === 'chromium') {
    expect(skew).toBeLessThan(0.5);
  }
}

test.describe('spec:AST-105 FR9 (the edge reveal)', () => {
  test('a block-start reveal and conceal, in a column that stacks from its end, keep the moving edge on the content before it on every frame, and the conceal leaves the element where it shows', async ({
    page,
    browserName,
  }) => {
    await open(
      page,
      `<div id="area" class="area" style="display: flex; flex-direction: column; justify-content: flex-end; height: 420px">
        <div class="row"></div><div id="a" class="row"></div>
        <div id="content" style="height: 80px; flex: none; background: #fd9; display: none">Details</div>
        <div class="row"></div></div>`,
    );
    const result = await page.evaluate(async () => {
      const AL = window.AnimatedLayout;
      const area = document.querySelector('#area');
      const content = document.querySelector('#content') as HTMLElement;
      const a = document.querySelector('#a') as HTMLElement;
      const layout = AL.createAnimatedLayout(() => area);
      const frames: (EdgeFrame & {t: number})[] = [];
      const bottoms: number[] = [];
      const read = (phase: string) => {
        const box = content.getBoundingClientRect();
        const inset = window.insetOf(content);
        const beside = window.glideBoxOf(a);
        frames.push({
          phase,
          t: performance.timeOrigin + performance.now(),
          edge: box.top + inset.top,
          beside: beside.bottom,
          shown: box.height - inset.top - inset.bottom,
          skew:
            Math.abs(window.computedInsetOf(content).top - inset.top) +
            Math.abs(a.getBoundingClientRect().top - beside.top),
        });
        if (phase.startsWith('closing')) {
          bottoms.push(box.bottom);
        }
      };
      const frame = async () =>
        new Promise<void>(resolve => {
          requestAnimationFrame(() => resolve());
        });
      await frame();
      // Shown: the content before it glides up out of its way, and its top
      // edge comes down with it.
      const opening = AL.reportLayoutChange(layout, () => content);
      opening.measureBefore();
      content.style.display = 'block';
      opening.animate();
      AL.playLayoutChange(layout, content, {edge: 'block-start'});
      await new Promise<void>(resolve => {
        queueMicrotask(resolve);
      });
      // Held at fixed times on its own clock, once it rides, so the reads
      // judge the curve however late the frames come. Then the reveal plays
      // again from its start on real frames.
      for (const ms of [20, 40, 60, 80, 100]) {
        window.holdAt(ms);
        read('opening held');
      }
      window.holdAt(0);
      // The reveal plays by painted frames, so a loaded machine cannot leave
      // the proof with too few of them. A frame after it has ended shows it
      // fully open, so it does not count as a frame of the motion.
      await window.playByFrames(document.getAnimations(), 16, () =>
        read('opening'),
      );
      for (let i = 0; i < 3; i++) {
        await frame();
        read('opening ended');
      }
      const openBottom = content.getBoundingClientRect().bottom;
      // The gap the layout leaves between them at rest (the rows' margins).
      const restGap =
        content.getBoundingClientRect().top - a.getBoundingClientRect().bottom;
      // Hidden again: the content before it glides back down over it, its
      // top edge on that content, while it stays where it shows.
      const closing = AL.reportLayoutChange(layout, () => content);
      const before = new Set(document.getAnimations());
      closing.measureBefore();
      closing.animate();
      const isHeld = AL.holdLayoutExit(layout, content, () => {}, {
        edge: 'block-start',
      });
      await new Promise<void>(resolve => {
        queueMicrotask(resolve);
      });
      // The conceal's own animations, held and played as the reveal's were.
      const concealing = document.getAnimations().filter(a => !before.has(a));
      const seek = (ms: number) => {
        for (const animation of concealing) {
          animation.pause();
          animation.currentTime = ms;
        }
      };
      for (const ms of [20, 40, 60, 80, 100]) {
        seek(ms);
        read('closing held');
      }
      seek(0);
      await window.playByFrames(concealing, 16, () => read('closing'));
      for (let i = 0; i < 3; i++) {
        await frame();
        read('closing');
      }
      return {frames, bottoms, openBottom, restGap, isHeld};
    });
    expect(result.isHeld).toBe(true);
    const shown = result.frames.filter(f => f.shown > 0.5);
    for (const f of shown) {
      expect(
        Math.abs(f.edge - f.beside - result.restGap),
        JSON.stringify({...f, restGap: result.restGap}),
      ).toBeLessThan(1.5);
    }
    // It stays where it shows while it conceals: no jump by its own size.
    for (const bottom of result.bottoms) {
      expect(Math.abs(bottom - result.openBottom)).toBeLessThan(1);
    }
    reportSkew(shown, browserName);
    // The held reads judge the curves. These prove the page drew both. Each
    // phase is judged on its own reads, so a gap in the other phase cannot
    // name it starved.
    for (const phase of ['opening', 'closing']) {
      requireFrames(
        result.frames.filter(f => f.phase.startsWith(phase)),
        {
          min: 5,
          during: `the ${phase === 'opening' ? 'reveal' : 'conceal'} plays`,
          where: f => f.phase === phase && f.shown > 0.5,
        },
      );
    }
  });

  test('a block-end reveal keeps its edge on the content after it on every frame, and a conceal that reverses it starts from what it shows', async ({
    page,
    browserName,
  }) => {
    await open(
      page,
      `<div id="area" class="area"><div class="row"></div>
        <div id="content" style="height: 80px; background: #fd9; display: none">Details</div>
        <div id="a" class="row"></div><div class="row"></div></div>`,
    );
    const frames = await page.evaluate(async () => {
      const area = document.querySelector('#area');
      const content = document.querySelector('#content') as HTMLElement;
      const a = document.querySelector('#a') as HTMLElement;
      const layout = window.AnimatedLayout.createAnimatedLayout(() => area);
      const out: EdgeFrame[] = [];
      const read = (phase: string) => {
        const box = content.getBoundingClientRect();
        const inset = window.insetOf(content);
        out.push({
          phase,
          edge: box.bottom - inset.bottom,
          beside: window.glideBoxOf(a).top,
          shown: box.height - inset.top - inset.bottom,
          skew:
            Math.abs(window.computedInsetOf(content).bottom - inset.bottom) +
            Math.abs(a.getBoundingClientRect().top - window.glideBoxOf(a).top),
        });
      };
      const frame = async () =>
        new Promise<void>(resolve => {
          requestAnimationFrame(() => resolve());
        });
      await frame();
      const opening = window.AnimatedLayout.reportLayoutChange(
        layout,
        () => content,
      );
      opening.measureBefore();
      content.style.display = '';
      opening.animate();
      window.AnimatedLayout.playLayoutChange(layout, content);
      await new Promise<void>(resolve => {
        queueMicrotask(resolve);
      });
      // Hold the reveal at fixed times on its own clock, once it rides. Late
      // frames then cannot end it before these reads.
      for (const ms of [20, 40, 60, 80, 100]) {
        window.holdAt(ms);
        read('opening');
      }
      // Closed again 120 ms into the reveal, as the page shows it then.
      window.holdAt(120);
      read('reversed');
      const closing = window.AnimatedLayout.reportLayoutChange(
        layout,
        () => content,
      );
      closing.measureBefore();
      closing.animate();
      window.AnimatedLayout.holdLayoutExit(layout, content, () => {});
      await new Promise<void>(resolve => {
        queueMicrotask(resolve);
      });
      // Where the conceal starts, on its own clock, before any frame.
      read('restart');
      // Hold the conceal at fixed times too, so late frames cannot skip it.
      for (const ms of [20, 40, 60, 80, 100]) {
        window.holdAt(ms);
        read('closing held');
      }
      window.resumeAll();
      for (let i = 0; i < 60; i++) {
        await frame();
        read('closing');
      }
      return out;
    });
    const shown = frames.filter(f => f.shown > 0.5);
    expect(shown.length).toBeGreaterThan(10);
    // Wherever the row after it shows, the content shows down to it.
    for (const f of shown) {
      expect(Math.abs(f.beside - f.edge), JSON.stringify(f)).toBeLessThan(1.5);
    }
    reportSkew(shown, browserName);
    // It closes from what it showed: no jump back to its whole height.
    const reversed = frames.find(f => f.phase === 'reversed') as EdgeFrame;
    const restart = frames.find(f => f.phase === 'restart') as EdgeFrame;
    expect(reversed.shown).toBeGreaterThan(5);
    expect(reversed.shown).toBeLessThan(75);
    expect(Math.abs(restart.shown - reversed.shown)).toBeLessThan(1.5);
  });

  for (const direction of ['ltr', 'rtl'] as const) {
    test(`an inline-end reveal and conceal keep its edge on the item after it on every frame (${direction})`, async ({
      page,
      browserName,
    }) => {
      await open(
        page,
        `<div id="area" class="area" dir="${direction}"><div style="display: flex; align-items: flex-start">
          <div style="width: 60px; height: 40px; flex: none; background: #ddd"></div>
          <div id="content" style="width: 120px; height: 40px; flex: none; background: #fd9; display: none">Panel</div>
          <div id="a" style="width: 100px; height: 40px; flex: none; background: #eef"></div>
        </div></div>`,
      );
      const frames = await page.evaluate(async rtl => {
        const area = document.querySelector('#area');
        const content = document.querySelector('#content') as HTMLElement;
        const a = document.querySelector('#a') as HTMLElement;
        const layout = window.AnimatedLayout.createAnimatedLayout(() => area);
        const out: EdgeFrame[] = [];
        const read = (phase: string) => {
          const box = content.getBoundingClientRect();
          const next = window.glideBoxOf(a);
          const inset = window.insetOf(content);
          const computed = window.computedInsetOf(content);
          out.push({
            phase,
            edge: rtl ? box.left + inset.left : box.right - inset.right,
            beside: rtl ? next.right : next.left,
            shown: box.width - inset.left - inset.right,
            skew:
              Math.abs(computed.left - inset.left) +
              Math.abs(computed.right - inset.right) +
              Math.abs(a.getBoundingClientRect().left - next.left),
          });
        };
        const frame = async () =>
          new Promise<void>(resolve => {
            requestAnimationFrame(() => resolve());
          });
        await frame();
        const opening = window.AnimatedLayout.reportLayoutChange(
          layout,
          () => content,
        );
        opening.measureBefore();
        content.style.display = '';
        opening.animate();
        window.AnimatedLayout.playLayoutChange(layout, content, {
          edge: 'inline-end',
        });
        await new Promise<void>(resolve => {
          queueMicrotask(resolve);
        });
        // Hold the reveal at fixed times on its own clock, once it rides.
        // Late frames then cannot end it before these reads.
        for (const ms of [20, 40, 60, 80, 100]) {
          window.holdAt(ms);
          read('opening');
        }
        // Closed again 120 ms into the reveal, as the page shows it then:
        // held, so the module's reading of the item after it and this
        // test's read the same time (a running transform is evaluated at a
        // time of its own in WebKit).
        window.holdAt(120);
        read('reversed');
        const closing = window.AnimatedLayout.reportLayoutChange(
          layout,
          () => content,
        );
        closing.measureBefore();
        closing.animate();
        window.AnimatedLayout.holdLayoutExit(layout, content, () => {}, {
          edge: 'inline-end',
        });
        await new Promise<void>(resolve => {
          queueMicrotask(resolve);
        });
        // Where the conceal starts, on its own clock, once it rides.
        read('restart');
        // Hold the conceal at fixed times too, so late frames cannot skip it.
        for (const ms of [20, 40, 60, 80, 100]) {
          window.holdAt(ms);
          read('closing held');
        }
        window.resumeAll();
        for (let i = 0; i < 60; i++) {
          await frame();
          read('closing');
        }
        return out;
      }, direction === 'rtl');
      const shown = frames.filter(f => f.shown > 0.5);
      expect(shown.length).toBeGreaterThan(10);
      for (const f of shown) {
        expect(Math.abs(f.beside - f.edge), JSON.stringify(f)).toBeLessThan(
          1.5,
        );
      }
      reportSkew(shown, browserName);
      const reversed = frames.find(f => f.phase === 'reversed') as EdgeFrame;
      const restart = frames.find(f => f.phase === 'restart') as EdgeFrame;
      expect(reversed.shown).toBeGreaterThan(5);
      expect(reversed.shown).toBeLessThan(115);
      expect(Math.abs(restart.shown - reversed.shown)).toBeLessThan(1.5);
    });
  }

  for (const direction of ['ltr', 'rtl'] as const) {
    test(`the two-state form holds the old state as one copy and keeps the edge on the column it rides, a reversal included (${direction})`, async ({
      page,
      browserName,
    }) => {
      await open(
        page,
        `<div id="area" class="area" dir="${direction}"><div id="row" style="display: flex; height: 300px">
          <nav id="panel" style="width: 260px; flex: none; background: #ccf"><span>Projects</span></nav>
          <div id="column" style="flex: 1; background: #efe">The page</div>
        </div></div>`,
        '#panel.narrow { width: 48px !important; }',
      );
      const result = await page.evaluate(async rtl => {
        const area = document.querySelector('#area');
        const row = document.querySelector('#row') as HTMLElement;
        const panel = document.querySelector('#panel') as HTMLElement;
        const column = document.querySelector('#column') as HTMLElement;
        const AL = window.AnimatedLayout;
        const layout = AL.createAnimatedLayout(() => area);
        const frames: EdgeFrame[] = [];
        let copies = 0;
        const read = (phase: string, element: Element) => {
          const box = element.getBoundingClientRect();
          const next = window.glideBoxOf(column);
          const inset = window.insetOf(element);
          const computed = window.computedInsetOf(element);
          frames.push({
            phase,
            edge: rtl ? box.left + inset.left : box.right - inset.right,
            beside: rtl ? next.right : next.left,
            shown: box.width - inset.left - inset.right,
            skew:
              Math.abs(computed.left - inset.left) +
              Math.abs(computed.right - inset.right) +
              Math.abs(column.getBoundingClientRect().left - next.left),
          });
        };
        const copyOf = () =>
          row.querySelector<HTMLElement>(
            ':scope > [inert][aria-hidden="true"]',
          );
        const frame = async () =>
          new Promise<void>(resolve => {
            requestAnimationFrame(() => resolve());
          });
        await frame();
        // Collapse: the old, wide panel is held and covered on its edge.
        let hold = AL.holdLayoutEdge(layout, panel, {edge: 'inline-end'});
        let report = AL.reportLayoutChange(layout, () => panel);
        report.measureBefore();
        panel.classList.add('narrow');
        report.animate();
        const motion = AL.playLayoutEdge(hold!, panel, layout, {
          edge: 'inline-end',
          rideWith: column,
        });
        await new Promise<void>(resolve => {
          queueMicrotask(resolve);
        });
        // Hold the collapse at fixed times on its own clock, once it rides.
        // Late frames then cannot end it before these reads or move it
        // between them.
        for (const ms of [20, 40, 60, 80, 100, 120]) {
          window.holdAt(ms);
          const copy = copyOf();
          copies = Math.max(copies, copy == null ? 0 : 1);
          if (copy != null) {
            read('collapsing', copy);
          }
        }
        // Expanded again 120 ms into the collapse, from the width it shows
        // then.
        const shown = motion.shown()?.extent ?? null;
        motion.end();
        hold = AL.holdLayoutEdge(layout, panel, {
          edge: 'inline-end',
          shown,
        });
        report = AL.reportLayoutChange(layout, () => panel);
        report.measureBefore();
        panel.classList.remove('narrow');
        report.animate();
        AL.playLayoutEdge(hold!, panel, layout, {
          edge: 'inline-end',
          rideWith: column,
        });
        await new Promise<void>(resolve => {
          queueMicrotask(resolve);
        });
        window.resumeAll();
        // Read where the expand starts in the task that makes it, before any
        // frame.
        read('expand start', panel);
        // Hold the expand at fixed times too, so late frames cannot skip its
        // edge check.
        for (const ms of [20, 40, 60, 80, 100, 120]) {
          window.holdAt(ms);
          read('expand held', panel);
        }
        window.resumeAll();
        for (let i = 0; i < 60; i++) {
          await frame();
          read('expanding', panel);
        }
        return {frames, copies, left: row.querySelectorAll('[inert]').length};
      }, direction === 'rtl');
      expect(result.copies).toBe(1);
      // The copy is gone once the motion ends.
      expect(result.left).toBe(0);
      // The case reads the collapse six times and the expand six times on
      // their own clock, plus the expand's start. It also judges every drawn
      // expanding frame, however many the page draws.
      const count = (phase: string) =>
        result.frames.filter(f => f.phase === phase).length;
      expect(count('collapsing')).toBe(6);
      expect(count('expand start')).toBe(1);
      expect(count('expand held')).toBe(6);
      const moving = result.frames.filter(
        f => f.shown > 48.5 && f.shown < 259.5,
      );
      // Every read on the motion's own clock is in mid-motion.
      expect(moving.filter(f => f.phase !== 'expanding')).toHaveLength(13);
      for (const f of moving) {
        expect(Math.abs(f.beside - f.edge), JSON.stringify(f)).toBeLessThan(
          1.5,
        );
      }
      reportSkew(moving, browserName);
      // The expand starts where the collapse got to. Read in that task, the
      // two match to 0.0 px.
      const lastCollapse = result.frames
        .filter(f => f.phase === 'collapsing')
        .at(-1) as EdgeFrame;
      const expandStart = result.frames.find(
        f => f.phase === 'expand start',
      ) as EdgeFrame;
      expect(Math.abs(expandStart.shown - lastCollapse.shown)).toBeLessThan(
        1.5,
      );
    });
  }

  // The reversal cases above cover a panel at the row's start. These cover a
  // panel at its end, which rides its inline-start edge.
  for (const direction of ['ltr', 'rtl'] as const) {
    test(`mid-motion, the two-state form reports the extent its boxes show (${direction}, the panel at the row\u2019s end)`, async ({
      page,
    }) => {
      await open(
        page,
        `<div id="area" class="area" dir="${direction}"><div id="row" style="display: flex; height: 300px"><div id="column" style="flex: 1; background: #efe">The page</div><nav id="panel" style="width: 260px; flex: none; background: #ccf"><span>Projects</span></nav></div></div>`,
        '#panel.narrow { width: 48px !important; }',
      );
      const reads = await page.evaluate(async rtl => {
        const area = document.querySelector('#area');
        const panel = document.querySelector('#panel') as HTMLElement;
        const column = document.querySelector('#column') as HTMLElement;
        const AL = window.AnimatedLayout;
        const layout = AL.createAnimatedLayout(() => area);
        await new Promise<void>(resolve => {
          requestAnimationFrame(() => resolve());
        });
        const hold = AL.holdLayoutEdge(layout, panel, {edge: 'inline-start'});
        const report = AL.reportLayoutChange(layout, () => panel);
        report.measureBefore();
        panel.classList.add('narrow');
        report.animate();
        const motion = AL.playLayoutEdge(hold!, panel, layout, {
          edge: 'inline-start',
          rideWith: column,
        });
        await new Promise<void>(resolve => {
          queueMicrotask(resolve);
        });
        // At the row's end the panel is on the right in LTR and on the left
        // in RTL. It shows from its outer edge to the column's edge, wherever
        // the column's glide has it.
        const out: {ms: number; shown: number | null; boxes: number}[] = [];
        for (const ms of [0, 20, 40, 60, 80, 100, 120, 160]) {
          window.holdAt(ms);
          const own = panel.getBoundingClientRect();
          const beside = column.getBoundingClientRect();
          out.push({
            ms,
            shown: motion.shown()?.extent ?? null,
            boxes: rtl ? beside.left - own.left : own.right - beside.right,
          });
        }
        window.resumeAll();
        return out;
      }, direction === 'rtl');
      expect(reads).toHaveLength(8);
      for (const read of reads) {
        expect(read.shown, JSON.stringify(read)).not.toBeNull();
        expect(
          Math.abs((read.shown ?? 0) - read.boxes),
          JSON.stringify(read),
        ).toBeLessThan(0.5);
      }
    });
  }

  test('the two-state form reversed after a block keeps the edge on the column it rides: the edge starts where the column shows, not where it showed before the block', async ({
    page,
    browserName,
  }) => {
    await open(
      page,
      `<div id="area" class="area"><div id="row" style="display: flex; height: 300px">
        <nav id="panel" style="width: 260px; flex: none; background: #ccf"><span>Projects</span></nav>
        <div id="column" style="flex: 1; background: #efe">The page</div>
      </div></div>`,
      '#panel.narrow { width: 48px !important; }',
    );
    const result = await page.evaluate(async () => {
      const area = document.querySelector('#area');
      const panel = document.querySelector('#panel') as HTMLElement;
      const column = document.querySelector('#column') as HTMLElement;
      const AL = window.AnimatedLayout;
      const layout = AL.createAnimatedLayout(() => area);
      const frames: EdgeFrame[] = [];
      const read = (phase: string) => {
        const box = panel.getBoundingClientRect();
        const next = window.glideBoxOf(column);
        const inset = window.insetOf(panel);
        const computed = window.computedInsetOf(panel);
        frames.push({
          phase,
          edge: box.right - inset.right,
          beside: next.left,
          shown: box.width - inset.left - inset.right,
          skew:
            Math.abs(computed.left - inset.left) +
            Math.abs(computed.right - inset.right) +
            Math.abs(column.getBoundingClientRect().left - next.left),
        });
      };
      const frame = async () =>
        new Promise<void>(resolve => {
          requestAnimationFrame(() => resolve());
        });
      await frame();
      // A collapse, left to run for 120 ms.
      let hold = AL.holdLayoutEdge(layout, panel, {edge: 'inline-end'});
      let report = AL.reportLayoutChange(layout, () => panel);
      report.measureBefore();
      panel.classList.add('narrow');
      report.animate();
      const motion = AL.playLayoutEdge(hold!, panel, layout, {
        edge: 'inline-end',
        rideWith: column,
      });
      const start = performance.now();
      while (performance.now() - start < 120) {
        await frame();
      }
      await new Promise<void>(resolve => {
        setTimeout(resolve, 0);
      });
      // The toggle back runs late in its task, after 50 ms of other work.
      // It reads what the panel shows, then its own work runs for 400 ms.
      const late = performance.now() + 50;
      while (performance.now() < late) {
        // the page's main thread is busy
      }
      const shownBefore = motion.shown()?.extent ?? null;
      const end = performance.now() + 400;
      while (performance.now() < end) {
        // the page's main thread is busy
      }
      motion.end();
      hold = AL.holdLayoutEdge(layout, panel, {
        edge: 'inline-end',
        shown: shownBefore,
      });
      report = AL.reportLayoutChange(layout, () => panel);
      report.measureBefore();
      panel.classList.remove('narrow');
      report.animate();
      AL.playLayoutEdge(hold!, panel, layout, {
        edge: 'inline-end',
        rideWith: column,
      });
      await new Promise<void>(resolve => {
        queueMicrotask(resolve);
      });
      // Hold the expand at fixed times on its own clock, once it rides. Late
      // frames then cannot end it before these reads.
      for (const ms of [20, 40, 60, 80, 100, 120]) {
        window.holdAt(ms);
        read('expanding held');
      }
      window.resumeAll();
      for (let i = 0; i < 60; i++) {
        await frame();
        read('expanding');
      }
      return {frames, shownBefore};
    });
    test.info().annotations.push({
      type: 'a two-state reversal after a block',
      description: JSON.stringify({
        shownBefore: result.shownBefore,
        first: result.frames[0],
      }),
    });
    const moving = result.frames.filter(f => f.shown > 48.5 && f.shown < 259.5);
    expect(moving.length).toBeGreaterThan(5);
    for (const f of moving) {
      expect(Math.abs(f.beside - f.edge), JSON.stringify(f)).toBeLessThan(1.5);
    }
    reportSkew(moving, browserName);
  });

  test('a copy carries on the CSS animations and transitions running in the old state, from where they were', async ({
    page,
  }) => {
    await open(
      page,
      `<div id="area" class="area"><div id="row" style="display: flex; height: 300px">
        <nav id="panel" style="width: 260px; flex: none; background: #ccf">
          <span class="pulse">Projects</span>
          <span class="fade">Inbox</span>
          <span class="entered">Done</span>
          <span class="entered-backwards">Later</span>
          <span class="entered-unfilled">Archive</span>
          <span class="arrived">Sent</span>
        </nav>
        <div id="column" style="flex: 1; background: #efe">The page</div>
      </div></div>`,
      `#panel.narrow { width: 48px !important; }
      @keyframes copy-pulse { from { opacity: 1; } to { opacity: 0.2; } }
      .pulse { animation: copy-pulse 1000ms linear infinite; }
      .fade { display: inline-block; transition: opacity 1000ms linear; }
      .fade.out { opacity: 0; }
      @keyframes copy-enter { from { translate: 0 20px; } to { translate: 0 0; } }
      .entered { display: inline-block; animation: copy-enter 100s linear both; }
      .entered-backwards { display: inline-block; animation: copy-enter 100s linear backwards; }
      .entered-unfilled { display: inline-block; animation: copy-enter 100s linear; }
      .arrived { display: inline-block; transition: opacity 1000ms linear; }
      @starting-style { .arrived { opacity: 0; } }`,
    );
    const result = await page.evaluate(async () => {
      const area = document.querySelector('#area');
      const row = document.querySelector('#row') as HTMLElement;
      const panel = document.querySelector('#panel') as HTMLElement;
      const column = document.querySelector('#column') as HTMLElement;
      const AL = window.AnimatedLayout;
      const layout = AL.createAnimatedLayout(() => area);
      await new Promise<void>(resolve => {
        requestAnimationFrame(() => resolve());
      });
      const pick = (root: ParentNode, name: string) =>
        root.querySelector(`.${name}`) as HTMLElement;
      // The old state runs a looping animation 400 ms in, and a transition
      // 400 ms into its second. Three entrances have played. One holds its
      // end, and two (backwards-filled and unfilled) have left the element.
      // Each entrance lasts 100 s, so it still runs here on a loaded machine,
      // and finish() ends it.
      const [pulse] = pick(panel, 'pulse').getAnimations();
      pulse.currentTime = 400;
      pick(panel, 'fade').classList.add('out');
      const [fade] = pick(panel, 'fade').getAnimations();
      fade.currentTime = 400;
      for (const name of ['entered', 'entered-backwards', 'entered-unfilled']) {
        pick(panel, name).getAnimations()[0].finish();
      }
      // A `@starting-style` fade-in has ended too, and a clone starts it again.
      for (const animation of pick(panel, 'arrived').getAnimations()) {
        animation.finish();
      }
      // Collapse: the old, wide panel is held as a copy.
      const hold = AL.holdLayoutEdge(layout, panel, {edge: 'inline-end'});
      const report = AL.reportLayoutChange(layout, () => panel);
      report.measureBefore();
      panel.classList.add('narrow');
      report.animate();
      if (hold == null) {
        throw new Error('the collapse held nothing');
      }
      AL.playLayoutEdge(hold, panel, layout, {
        edge: 'inline-end',
        rideWith: column,
      });
      const copy = row.querySelector<HTMLElement>(
        ':scope > [inert][aria-hidden="true"]',
      );
      if (copy == null) {
        throw new Error('the collapse held no copy');
      }
      const [copiedPulse] = pick(copy, 'pulse').getAnimations();
      return {
        pulse: pulse.currentTime,
        copiedPulse: copiedPulse?.currentTime ?? null,
        fade: Number(getComputedStyle(pick(panel, 'fade')).opacity),
        copiedFade: Number(getComputedStyle(pick(copy, 'fade')).opacity),
        entered: ['entered', 'entered-backwards', 'entered-unfilled'].map(
          name => getComputedStyle(pick(panel, name)).translate,
        ),
        copiedEntered: ['entered', 'entered-backwards', 'entered-unfilled'].map(
          name => getComputedStyle(pick(copy, name)).translate,
        ),
        arrived: Number(getComputedStyle(pick(panel, 'arrived')).opacity),
        copiedArrived: Number(getComputedStyle(pick(copy, 'arrived')).opacity),
      };
    });
    // Each runs on in the copy from where it was. A clone would start a CSS
    // animation again and show a transition's end. No entrance plays again,
    // whether it holds its end or not, a `@starting-style` fade-in included.
    expect(result.copiedPulse).not.toBeNull();
    expect(Math.abs(Number(result.copiedPulse) - result.pulse)).toBeLessThan(1);
    expect(result.fade).toBeGreaterThan(0.1);
    expect(Math.abs(result.copiedFade - result.fade)).toBeLessThan(0.01);
    expect(result.copiedEntered).toEqual(result.entered);
    expect(result.arrived).toBe(1);
    expect(result.copiedArrived).toBe(1);
  });

  for (const [side, direction, collapsed] of [
    ['start', 'ltr', 48],
    ['start', 'rtl', 0],
    ['end', 'ltr', 48],
  ] as const) {
    test(`a resized pane with no copy collapses and opens by the edge facing its handle, that edge on the handle on every frame, a reversal included (${side} pane, ${direction}, to ${collapsed} px)`, async ({
      page,
      browserName,
    }) => {
      const pane = `<aside id="pane" style="width: 260px; flex: none; background: #ccf"><div style="width: 220px">Files</div></aside>`;
      const grip = `<div id="grip" style="width: 8px; flex: none; background: #888"></div>`;
      const content = `<main id="content" style="flex: 1; background: #efe">The page</main>`;
      await open(
        page,
        `<div id="area" class="area" dir="${direction}"><div id="row" style="display: flex; height: 300px">${
          side === 'start' ? pane + grip + content : content + grip + pane
        }</div></div>`,
        `#pane.collapsed { width: ${collapsed}px !important; }`,
      );
      const result = await page.evaluate(
        async ({atStart, rtl}) => {
          const area = document.querySelector('#area');
          const paneEl = document.querySelector('#pane') as HTMLElement;
          const gripEl = document.querySelector('#grip') as HTMLElement;
          const AL = window.AnimatedLayout;
          const layout = AL.createAnimatedLayout(() => area);
          // The edge facing the handle, and the handle's side facing it.
          const edge = atStart ? 'inline-end' : 'inline-start';
          const physicalRight = atStart !== rtl;
          const frames: EdgeFrame[] = [];
          const read = (phase: string) => {
            const box = paneEl.getBoundingClientRect();
            const next = window.glideBoxOf(gripEl);
            const inset = window.insetOf(paneEl);
            const computed = window.computedInsetOf(paneEl);
            frames.push({
              phase,
              edge: physicalRight
                ? box.right - inset.right
                : box.left + inset.left,
              beside: physicalRight ? next.left : next.right,
              shown: box.width - inset.left - inset.right,
              skew:
                Math.abs(computed.left - inset.left) +
                Math.abs(computed.right - inset.right) +
                Math.abs(gripEl.getBoundingClientRect().left - next.left),
            });
          };
          const frame = async () =>
            new Promise<void>(resolve => {
              requestAnimationFrame(() => resolve());
            });
          const change = (collapse: boolean) => {
            const report = AL.reportLayoutEdge(layout, () => paneEl, {edge});
            report.measureBefore();
            paneEl.classList.toggle('collapsed', collapse);
            report.animate();
          };
          await frame();
          change(true);
          await new Promise<void>(resolve => {
            queueMicrotask(resolve);
          });
          // Hold the collapse at fixed times on its own clock, once it rides.
          // Late frames then cannot end it before these reads or move it
          // between them.
          for (const ms of [20, 40, 60, 80, 100]) {
            window.holdAt(ms);
            read('collapsing');
          }
          // Opened again 120 ms into the collapse, as the page shows it then.
          window.holdAt(120);
          read('reversed');
          change(false);
          await new Promise<void>(resolve => {
            queueMicrotask(resolve);
          });
          // Where the open starts, on its own clock, before any frame.
          read('restart');
          window.resumeAll();
          for (let i = 0; i < 60; i++) {
            await frame();
            read('opening');
          }
          return {
            frames,
            held: paneEl.style.getPropertyValue('inline-size'),
            rest: paneEl.getBoundingClientRect().width,
          };
        },
        {atStart: side === 'start', rtl: direction === 'rtl'},
      );
      const moving = result.frames.filter(f => f.shown > 0.5);
      expect(moving.length).toBeGreaterThan(10);
      // Wherever the handle shows, the pane shows up to it: no gap opens.
      for (const f of moving) {
        expect(Math.abs(f.beside - f.edge), JSON.stringify(f)).toBeLessThan(
          1.5,
        );
      }
      reportSkew(moving, browserName);
      // The open starts where the collapse got to.
      const reversed = result.frames.find(
        f => f.phase === 'reversed',
      ) as EdgeFrame;
      const restart = result.frames.find(
        f => f.phase === 'restart',
      ) as EdgeFrame;
      expect(reversed.shown).toBeGreaterThan(collapsed + 2);
      expect(reversed.shown).toBeLessThan(258);
      expect(Math.abs(restart.shown - reversed.shown)).toBeLessThan(1.5);
      // It lands open at its own size, holding nothing.
      expect(result.held).toBe('');
      expect(result.rest).toBeCloseTo(260, 0);
    });
  }
});

test.describe('spec:AST-105 FR5 and FR4 under a fine pointer', () => {
  test.use({
    isMobile: false,
    hasTouch: false,
    viewport: {width: 1280, height: 800},
  });

  const PAGE = `<div id="area" class="area"><div id="grow" class="grow"></div>
    <div id="a" class="row"></div></div>`;

  test('the glide applies under a mouse (FR5)', async ({page}) => {
    await open(page, PAGE);
    expect(
      await page.evaluate(() => matchMedia('(pointer: fine)').matches),
    ).toBe(true);
    await change(page);
    expect(await page.evaluate(() => window.motionOf('#a'))).toHaveLength(1);
  });

  test('under Reduce Motion with a fine pointer, both cross-fade with no travel, as under a finger (FR4)', async ({
    page,
  }) => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    await open(page, PAGE);
    await change(page);
    for (const id of ['#grow', '#a']) {
      const [motion] = await page.evaluate(s => window.motionOf(s), id);
      expect(motion.first, id).toBeNull();
      expect(motion.opacity, id).toBe('0');
      expect(motion.duration, id).toBeLessThanOrEqual(200);
    }
  });
});
