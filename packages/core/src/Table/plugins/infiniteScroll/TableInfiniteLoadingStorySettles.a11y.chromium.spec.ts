// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/Table/

/**
 * @file TableInfiniteLoadingStorySettles.a11y.chromium.spec.ts
 * @input Built loading story, IntersectionObserver
 * @output Evidence that the loading story finishes rendering only after its
 *   automatic loads settle, so a screenshot taken then is the same every time
 * @position Infinite-scroll browser integration tests; loading needs a real engine
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

const STORY = 'core-table-infinite-loading--manual-and-automatic-loading';

/** The part of Storybook's preview global this spec reads. */
interface PreviewGlobal {
  __STORYBOOK_PREVIEW__?: {
    selectionStore?: {selection?: {storyId?: string}};
    currentRender?: {phase?: string};
  };
}

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => {
  await storybook?.close();
});

/** The row count when Storybook reports the story's render as finished. */
async function rowsWhenFinished(page: Page): Promise<number> {
  await page.goto(`${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`);
  await page.waitForFunction(
    id => {
      const preview = (globalThis as PreviewGlobal).__STORYBOOK_PREVIEW__;
      return (
        preview?.selectionStore?.selection?.storyId === id &&
        preview?.currentRender?.phase === 'finished'
      );
    },
    STORY,
    {timeout: 30000},
  );
  return page.locator('#storybook-root tbody tr').count();
}

test('the loading story finishes after its automatic loads, with every row loaded', async ({
  page,
}) => {
  await page.setViewportSize({width: 1280, height: 720});
  expect(await rowsWhenFinished(page)).toBe(20);
});

test('the loading story settles without an error while the clock is held still', async ({
  page,
}) => {
  // The visual gate holds the clock still while it captures; timers still run.
  await page.clock.setFixedTime(new Date('2026-01-15T10:00:00Z'));
  const errors: string[] = [];
  page.on('console', message => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  await page.setViewportSize({width: 1280, height: 720});
  const started = performance.now();
  expect(await rowsWhenFinished(page)).toBe(20);
  // The loads take about 2 s; the story waits a quiet second after them.
  expect(performance.now() - started).toBeLessThan(8000);
  expect(errors).toEqual([]);
});

test('the loading story still finishes with its first rows when the end of the table is out of view', async ({
  page,
}) => {
  // The end of the table stays below the viewport, so nothing loads by itself.
  await page.setViewportSize({width: 1180, height: 120});
  expect(await rowsWhenFinished(page)).toBe(4);
});
