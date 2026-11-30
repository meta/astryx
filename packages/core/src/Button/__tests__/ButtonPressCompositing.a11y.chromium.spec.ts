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

    const willChange = await button.evaluate(
      el => getComputedStyle(el).willChange,
    );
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
      compositedButtonLayers: matchingLayers.length,
      compositingReasonIds,
    };
  } finally {
    await context.close();
  }
}

for (const dpr of [1.125, 1.25, 1.375]) {
  test(`fractional DPR (${dpr}) promotes Button with will-change: transform at rest`, async ({
    browser,
  }) => {
    const sample = await measureButtonCompositing(browser, {
      deviceScaleFactor: dpr,
    });
    expect(sample.willChange).toBe('transform');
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
