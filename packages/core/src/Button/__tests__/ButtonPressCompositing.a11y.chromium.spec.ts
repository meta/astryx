// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/Button ^packages/core/src/privateAttributes/press

/**
 * @file ButtonPressCompositing.a11y.chromium.spec.ts
 * @input Uses @astryxdesign/a11y-spec/playwright, the static Storybook server,
 *   and the `Core/Button` Primary story across integer and fractional device
 *   pixel ratios
 * @output Real-engine proof that Button enables `will-change: transform` and
 *   holds a composited layer at rest on fractional DPRs (avoiding 1px label
 *   snaps during press scaling), omits it on 1x/2x integer DPRs and under
 *   `prefers-reduced-motion: reduce`, and keeps coarse-pointer press
 *   compositing working at 1x/2x
 * @position Browser proof for `pressCompositedAtFractionalDpr` in
 *   privateAttributes/press.stylex.ts as composed by Button
 */

import {expect, test, type Browser} from '@astryxdesign/a11y-spec/playwright';
// @ts-expect-error -- pngjs ships no declarations; runtime support is pinned.
import {PNG} from 'pngjs';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

let storybook: StaticServer;

test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});

test.afterAll(async () => {
  await storybook?.close();
});

const STORY = 'core-button--primary';
const BUTTON_SELECTOR = '#storybook-root [data-astryx-pressable]';

interface CompositingSample {
  willChange: string;
  transform: string;
  compositedButtonLayers: number;
  compositingReasonIds: string[][];
}

async function measureButtonCompositing(
  browser: Browser,
  options: {
    deviceScaleFactor: number;
    reducedMotion?: 'reduce' | 'no-preference';
    isMobile?: boolean;
    hasTouch?: boolean;
  },
): Promise<CompositingSample> {
  const context = await browser.newContext({
    viewport: {width: 800, height: 400},
    deviceScaleFactor: options.deviceScaleFactor,
    reducedMotion: options.reducedMotion ?? 'no-preference',
    isMobile: options.isMobile ?? false,
    hasTouch: options.hasTouch ?? false,
  });
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('LayerTree.enable');

    let latestLayers: {
      layerId: string;
      width: number;
      height: number;
      drawsContent: boolean;
    }[] = [];
    cdp.on('LayerTree.layerTreeDidChange', event => {
      latestLayers = event.layers ?? [];
    });

    await page.goto(
      `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`,
      {
        waitUntil: 'load',
      },
    );
    const button = page.locator(BUTTON_SELECTOR).first();
    await expect(button).toBeVisible();
    await page.evaluate(
      async () =>
        new Promise<void>(resolve => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
    );

    const {willChange, transform} = await button.evaluate(el => {
      const style = getComputedStyle(el);
      return {willChange: style.willChange, transform: style.transform};
    });
    const box = await button.boundingBox();
    if (box == null) {
      throw new Error('Button has no bounding box');
    }

    const cssWidth = Math.round(box.width);
    const cssHeight = Math.round(box.height);
    const physWidth = Math.round(box.width * options.deviceScaleFactor);
    const physHeight = Math.round(box.height * options.deviceScaleFactor);
    const matchingLayers = latestLayers.filter(
      layer =>
        layer.drawsContent &&
        ((Math.abs(layer.width - cssWidth) <= 2 &&
          Math.abs(layer.height - cssHeight) <= 2) ||
          (Math.abs(layer.width - physWidth) <= 2 &&
            Math.abs(layer.height - physHeight) <= 2)),
    );

    const compositingReasonIds: string[][] = [];
    for (const layer of matchingLayers) {
      const reasons = await cdp.send('LayerTree.compositingReasons', {
        layerId: layer.layerId,
      });
      compositingReasonIds.push(reasons.compositingReasonIds);
    }

    return {
      willChange,
      transform,
      compositedButtonLayers: matchingLayers.length,
      compositingReasonIds,
    };
  } finally {
    await context.close();
  }
}

for (const dpr of [1.125, 1.25, 1.375]) {
  test(`fractional DPR (${dpr}) promotes Button with will-change: transform and scale(0.9999) at rest`, async ({
    browser,
  }) => {
    const sample = await measureButtonCompositing(browser, {
      deviceScaleFactor: dpr,
    });
    expect(sample.willChange).toBe('transform');
    expect(sample.transform).toBe('matrix(0.9999, 0, 0, 0.9999, 0, 0)');
    expect(sample.compositedButtonLayers).toBeGreaterThanOrEqual(1);
    expect(sample.compositingReasonIds.flat()).toContain('WillChangeTransform');
  });
}

for (const dpr of [1, 2]) {
  test(`integer DPR (${dpr}x) does not promote Button at rest`, async ({
    browser,
  }) => {
    const sample = await measureButtonCompositing(browser, {
      deviceScaleFactor: dpr,
    });
    expect(sample.willChange).toBe('auto');
    expect(sample.transform).toBe('matrix(1, 0, 0, 1, 0, 0)');
    expect(sample.compositedButtonLayers).toBe(0);
  });
}

test('prefers-reduced-motion: reduce disables rest compositing even at fractional DPR', async ({
  browser,
}) => {
  const sample = await measureButtonCompositing(browser, {
    deviceScaleFactor: 1.25,
    reducedMotion: 'reduce',
  });
  expect(sample.willChange).toBe('auto');
  expect(sample.transform).toBe('matrix(1, 0, 0, 1, 0, 0)');
  expect(sample.compositedButtonLayers).toBe(0);
});

test('coarse pointer at 1x still receives will-change: transform while pressed', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: {width: 402, height: 714},
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  try {
    const page = await context.newPage();
    await page.goto(
      `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`,
      {waitUntil: 'load'},
    );
    const button = page.locator(BUTTON_SELECTOR).first();
    await expect(button).toBeVisible();

    const restWillChange = await button.evaluate(
      el => getComputedStyle(el).willChange,
    );
    expect(restWillChange).toBe('auto');

    const pressedWillChange = await button.evaluate(el => {
      el.setAttribute('data-astryx-press', 'on');
      return getComputedStyle(el).willChange;
    });
    expect(pressedWillChange).toBe('transform');
  } finally {
    await context.close();
  }
});

interface LabelVerticalBounds {
  minTy: number;
  maxTy: number;
  comY: number;
}

function measurePrimaryLabelRows(pngBuffer: Buffer): LabelVerticalBounds {
  const png = PNG.sync.read(pngBuffer);
  const {width, height, data} = png;

  // Locate the blue primary button box against the light canvas.
  let minBx = width;
  let maxBx = -1;
  let minBy = height;
  let maxBy = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      if (data[i] < 240 || data[i + 1] < 240 || data[i + 2] < 240) {
        minBx = Math.min(minBx, x);
        maxBx = Math.max(maxBx, x);
        minBy = Math.min(minBy, y);
        maxBy = Math.max(maxBy, y);
      }
    }
  }

  // Sample the solid button fill near the top padding, clear of glyph rows.
  const bgSamples: number[] = [];
  const bgY = minBy + 4;
  for (let x = minBx + 8; x <= maxBx - 8; x += 1) {
    bgSamples.push(data[(bgY * width + x) * 4]);
  }
  bgSamples.sort((a, b) => a - b);
  const bg = bgSamples[Math.floor(bgSamples.length / 2)] ?? 0;

  // Measure foreground glyph rows above the button fill so the dark neutral
  // surface background (e.g. #1b1b1b) does not bias the vertical bounds.
  let minTy = height;
  let maxTy = -1;
  let sumY = 0;
  let weightSum = 0;
  for (let y = minBy + 4; y <= maxBy - 4; y += 1) {
    for (let x = minBx + 4; x <= maxBx - 4; x += 1) {
      const fg = Math.max(0, data[(y * width + x) * 4] - bg);
      if (fg > 20) {
        const w = fg / 255;
        sumY += y * w;
        weightSum += w;
        if (fg > 128) {
          minTy = Math.min(minTy, y);
          maxTy = Math.max(maxTy, y);
        }
      }
    }
  }

  if (weightSum === 0) {
    throw new Error('Could not locate white label pixels inside Button');
  }
  return {minTy, maxTy, comY: sumY / weightSum};
}

test('at DPR 1.25 with a 0.6 px offset, pressing and releasing Button keeps the label on the same device pixel row', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: {width: 800, height: 400},
    deviceScaleFactor: 1.25,
    isMobile: false,
    hasTouch: false,
  });
  try {
    const page = await context.newPage();
    await page.goto(
      `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`,
      {waitUntil: 'load'},
    );
    const button = page.locator(BUTTON_SELECTOR).first();
    await expect(button).toBeVisible();

    await button.evaluate(el => {
      el.style.marginTop = '0.6px';
      el.style.marginLeft = '0.6px';
    });
    await page.evaluate(
      async () =>
        new Promise<void>(resolve => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
    );

    const box = await button.boundingBox();
    if (box == null) {
      throw new Error('Button has no bounding box');
    }
    const clip = {
      x: Math.max(0, Math.floor(box.x) - 4),
      y: Math.max(0, Math.floor(box.y) - 4),
      width: Math.ceil(box.width) + 8,
      height: Math.ceil(box.height) + 8,
    };

    const rest = measurePrimaryLabelRows(await page.screenshot({clip}));
    const frames: LabelVerticalBounds[] = [];

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    for (let i = 0; i < 12; i += 1) {
      await page.waitForTimeout(16);
      frames.push(measurePrimaryLabelRows(await page.screenshot({clip})));
    }
    await page.mouse.up();
    for (let i = 0; i < 12; i += 1) {
      await page.waitForTimeout(16);
      frames.push(measurePrimaryLabelRows(await page.screenshot({clip})));
    }

    for (const frame of frames) {
      expect(frame.minTy).toBe(rest.minTy);
      expect(frame.maxTy).toBe(rest.maxTy);
      expect(Math.abs(frame.comY - rest.comY)).toBeLessThan(0.4);
    }
  } finally {
    await context.close();
  }
});
