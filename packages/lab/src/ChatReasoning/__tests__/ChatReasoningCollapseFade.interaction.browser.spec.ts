// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ChatReasoningCollapseFade.interaction.browser.spec.ts
 * @input The built Storybook's `Lab/ChatReasoning` In message story at desktop
 *   width, in the interaction config's phone profile (touch, coarse pointer)
 * @output Real-browser evidence that a collapse or expand fades the reasoning
 *   and moves the answer after it once
 * @position Testing; the unit cases are ChatReasoning/ChatReasoning.test.tsx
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
  /** Each frame's layout place of the answer after the reasoning. */
  layoutTops: number[];
  /** Each frame's opacity of the reasoning content. */
  opacities: number[];
}

/**
 * Toggles the reasoning by its header and samples the answer after it on every
 * frame for 500 ms.
 */
async function toggleAndSample(page: Page): Promise<Samples> {
  return page.evaluate(async () => {
    const toggle = document.querySelector<HTMLElement>(
      '[aria-controls][aria-expanded]',
    );
    // The answer's Markdown root: the first element whose text is the answer.
    const after = Array.from(
      document.querySelectorAll<HTMLElement>('#storybook-root *'),
    ).find(element => element.textContent?.trim().startsWith('There are'));
    if (toggle == null || after == null) {
      throw new Error('ChatReasoning story parts not found');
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
      throw new Error('ChatReasoning content not found');
    }
    const samples = {layoutTops: [] as number[], opacities: [] as number[]};
    toggle.click();
    const start = performance.now();
    while (performance.now() - start < 500) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      samples.layoutTops.push(layoutTop(after));
      samples.opacities.push(Number(getComputedStyle(region).opacity));
    }
    return samples;
  });
}

const distinct = (values: number[]) => new Set(values).size;

const fades = (opacities: number[]) =>
  opacities.some(opacity => opacity > 0.05 && opacity < 0.95);

for (const direction of ['collapse', 'expand'] as const) {
  test(`${direction === 'expand' ? 'an' : 'a'} ${direction} fades the reasoning and moves the answer once`, async ({
    page,
  }) => {
    await openStory(page, 'lab-chatreasoning--in-message');
    // The story renders collapsed.
    if (direction === 'collapse') {
      await toggleAndSample(page);
    }
    const {layoutTops, opacities} = await toggleAndSample(page);
    // The answer keeps its place, then takes its new one: at most two places,
    // never one per frame.
    expect(distinct(layoutTops)).toBeLessThanOrEqual(2);
    expect(fades(opacities)).toBe(true);
  });
}
