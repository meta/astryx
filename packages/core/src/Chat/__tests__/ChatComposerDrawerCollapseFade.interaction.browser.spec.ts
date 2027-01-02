// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ChatComposerDrawerCollapseFade.interaction.browser.spec.ts
 * @input The built Storybook's `Core/ChatComposer` With many attachments story
 *   at desktop width (mouse, fine pointer)
 * @output Real-browser evidence for `component:ChatComposerDrawer` FR4: a
 *   collapse or expand fades the content and moves the composer input once
 * @position Testing; the unit cases are Chat/ChatComposerDrawer.test.tsx
 *
 * SYNC: When modified, update FR4's Verification row in
 *   ChatComposerDrawer.spec.md.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

test.skip(
  ({browserName}) => browserName === 'webkit',
  'Chromium frame evidence; not yet verified in WebKit',
);

let storybook: StaticServer | undefined;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => {
  await storybook?.close();
});

async function openStory(page: Page, story: string): Promise<void> {
  await page.setViewportSize({width: 1280, height: 800});
  await page.goto(
    `${storybook?.origin ?? ''}/iframe.html?id=${story}&viewMode=story`,
  );
  await page
    .locator('[aria-controls][aria-expanded]')
    .waitFor({state: 'attached'});
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
  });
}

interface Samples {
  /** Each frame's layout place of the composer input after the drawer. */
  layoutTops: number[];
  /** Each frame's opacity of the drawer content. */
  opacities: number[];
}

/**
 * Toggles the drawer and samples the composer input after it on every frame
 * for 500 ms.
 */
async function toggleAndSample(page: Page): Promise<Samples> {
  return page.evaluate(async () => {
    const toggle = document.querySelector<HTMLElement>(
      '[aria-controls][aria-expanded]',
    );
    const after = document.querySelector<HTMLElement>(
      'textarea, [role="textbox"]',
    );
    if (toggle == null || after == null) {
      throw new Error('Composer drawer story parts not found');
    }
    const layoutTop = (element: HTMLElement) => {
      let top = 0;
      for (
        let node: HTMLElement | null = element;
        node != null;
        node = node.offsetParent as HTMLElement | null
      ) {
        top += node.offsetTop;
      }
      return top;
    };
    const region = document.getElementById(
      toggle.getAttribute('aria-controls') ?? '',
    );
    if (region == null) {
      throw new Error('Composer drawer content not found');
    }
    const samples = {layoutTops: [] as number[], opacities: [] as number[]};
    toggle.click();
    const start = performance.now();
    while (performance.now() - start < 500) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      samples.layoutTops.push(layoutTop(after));
      const content = region.firstElementChild ?? region;
      samples.opacities.push(Number(getComputedStyle(content).opacity));
    }
    return samples;
  });
}

const distinct = (values: number[]) => new Set(values).size;

const fades = (opacities: number[]) =>
  opacities.some(opacity => opacity > 0.05 && opacity < 0.95);

for (const direction of ['collapse', 'expand'] as const) {
  test(`${direction === 'expand' ? 'an' : 'a'} ${direction} fades the content and moves the composer input once`, async ({
    page,
  }) => {
    await openStory(page, 'core-chatcomposer--with-many-attachments');
    if (direction === 'expand') {
      await toggleAndSample(page);
    }
    const {layoutTops, opacities} = await toggleAndSample(page);
    // The input keeps its place, then takes its new one: at most two places,
    // never one per frame.
    expect(distinct(layoutTops)).toBeLessThanOrEqual(2);
    expect(fades(opacities)).toBe(true);
  });
}
