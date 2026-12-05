// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SideNavGroupReveal.interaction.browser.spec.ts
 * @input The built Storybook's `Core/SideNav` Collapsible Items story at
 *   desktop width (mouse, fine pointer)
 * @output Real-browser evidence for `component:SideNavItem` FR13: a nested
 *   group's open and close move the rows after it to their new layout place
 *   once, and the rows still glide there on the shared motion
 * @position Testing; the unit cases are SideNav/SideNavItem.test.tsx
 *
 * SYNC: When modified, update FR13's Verification row in SideNavItem.spec.md.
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

// A desktop mouse: the project's phone emulation would give a coarse pointer.
test.use({
  viewport: {width: 1280, height: 800},
  deviceScaleFactor: 1,
  isMobile: false,
  hasTouch: false,
});

let storybook: StaticServer | undefined;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => {
  await storybook?.close();
});

const STORY = 'core-sidenav--collapsible-items';

async function openStory(page: Page): Promise<void> {
  await page.goto(
    `${storybook?.origin ?? ''}/iframe.html?id=${STORY}&viewMode=story`,
  );
  await page.locator('nav').first().waitFor({state: 'attached'});
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
  });
}

interface Samples {
  /** Each frame's layout place of the next row: transforms do not move it. */
  layoutTops: number[];
  /** Each frame's drawn place of the next row: a glide moves it. */
  drawnTops: number[];
}

/**
 * Toggles the first "Settings" group by its row and samples the next row (the
 * section's "Documents" row) on every frame for 500 ms.
 */
async function toggleAndSample(page: Page): Promise<Samples> {
  return page.evaluate(async () => {
    const rows = [...document.querySelectorAll<HTMLElement>('nav button')];
    const toggle = rows.find(row => row.textContent?.trim() === 'Settings');
    const next = rows.find(row => row.textContent?.trim() === 'Documents');
    if (toggle == null || next == null) {
      throw new Error('Collapsible Items story rows not found');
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
    const samples = {layoutTops: [] as number[], drawnTops: [] as number[]};
    toggle.click();
    const start = performance.now();
    while (performance.now() - start < 500) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      samples.layoutTops.push(layoutTop(next));
      samples.drawnTops.push(Math.round(next.getBoundingClientRect().top));
    }
    return samples;
  });
}

const distinct = (values: number[]) => new Set(values).size;

test('closing a nested group lays the rows after it out once, and they glide', async ({
  page,
}) => {
  await openStory(page);
  const {layoutTops, drawnTops} = await toggleAndSample(page);
  // The row after the group takes its new layout place in one step.
  expect(distinct(layoutTops)).toBe(1);
  // It still travels there over several frames.
  expect(distinct(drawnTops)).toBeGreaterThan(2);
});

test('opening a nested group lays the rows after it out once, and they glide', async ({
  page,
}) => {
  await openStory(page);
  await toggleAndSample(page);
  const {layoutTops, drawnTops} = await toggleAndSample(page);
  expect(distinct(layoutTops)).toBe(1);
  expect(distinct(drawnTops)).toBeGreaterThan(2);
});
