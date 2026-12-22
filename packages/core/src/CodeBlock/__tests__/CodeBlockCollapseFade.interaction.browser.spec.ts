// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file CodeBlockCollapseFade.interaction.browser.spec.ts
 * @input The built Storybook's `Core/CodeBlock` Collapsible in text and
 *   Collapsible stories at desktop width, in the interaction config's phone
 *   profile (touch, coarse pointer)
 * @output Real-browser evidence for `component:CodeBlock` FR5: a collapse or
 *   expand fades the code and moves the content after the block once, and a
 *   block sized to its code keeps its width and shows one edge under its
 *   header while collapsed
 * @position Testing; the unit cases are CodeBlock/CodeBlock.test.tsx
 *
 * SYNC: When modified, update FR5's Verification row in CodeBlock.spec.md.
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
  await page.locator('[aria-expanded]').first().waitFor({state: 'attached'});
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
  });
}

interface Samples {
  /** Each frame's layout place of the paragraph after the block. */
  layoutTops: number[];
  /** Each frame's opacity of the code region. */
  opacities: number[];
}

/**
 * Toggles the block by its header and samples the paragraph after it on every
 * frame for 500 ms.
 */
async function toggleAndSample(page: Page): Promise<Samples> {
  return page.evaluate(async () => {
    const toggle = document.querySelector<HTMLElement>('[aria-expanded]');
    const after = document.querySelector<HTMLElement>(
      '[data-testid="after-block"]',
    );
    if (toggle == null || after == null) {
      throw new Error('Collapsible CodeBlock story parts not found');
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
      throw new Error('Collapsible CodeBlock region not found');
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
  test(`${direction === 'expand' ? 'an' : 'a'} ${direction} fades the code and moves the content after the block once`, async ({
    page,
  }) => {
    await openStory(page, 'core-codeblock--collapsible-in-text');
    if (direction === 'expand') {
      await toggleAndSample(page);
    }
    const {layoutTops, opacities} = await toggleAndSample(page);
    // The paragraph keeps its place, then takes its new one: at most two
    // places, never one per frame.
    expect(distinct(layoutTops)).toBeLessThanOrEqual(2);
    expect(fades(opacities)).toBe(true);
  });
}

test('a collapsed block sized to its code keeps its width and drops the header divider', async ({
  page,
}) => {
  await openStory(page, 'core-codeblock--collapsible');
  const result = await page.evaluate(async () => {
    const toggle = document.querySelector<HTMLElement>('[aria-expanded]');
    const root = toggle?.closest<HTMLElement>('.astryx-code-block');
    const headerRow = toggle?.parentElement;
    if (toggle == null || root == null || headerRow == null) {
      throw new Error('Collapsible CodeBlock story parts not found');
    }
    const widthBefore = root.getBoundingClientRect().width;
    toggle.click();
    await new Promise(resolve => setTimeout(resolve, 600));
    return {
      widthBefore,
      widthAfter: root.getBoundingClientRect().width,
      dividerColor: getComputedStyle(headerRow).borderBottomColor,
    };
  });
  expect(result.widthAfter).toBe(result.widthBefore);
  expect(result.dividerColor).toBe('rgba(0, 0, 0, 0)');
});
