// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tableGridStories.ts
 * @input The built Storybook and a Playwright page
 * @output Helpers the TableGrid browser specs share: open a story, add
 *   buttons around the table, and name the focused element
 * @position Test helper for the TableGrid specs; not a spec itself
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

let storybook: StaticServer;

/** Serves the built Storybook for the spec file that calls it. */
export function serveTableGridStories() {
  test.beforeAll(async () => {
    storybook = await serveStorybook(
      process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
    );
  });
  test.afterAll(async () => {
    await storybook?.close();
  });
}

export async function openStory(page: Page, id: string) {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-tablegrid--${id}&viewMode=story`,
  );
  await expect(page.locator('#storybook-root tbody tr').first()).toBeVisible();
}

/** Puts a button before and after the table, so Tab has somewhere to go. */
export async function addNeighbours(page: Page) {
  await page.evaluate(() => {
    const root = document.querySelector('#storybook-root');
    if (root == null) {
      throw new Error('No story root');
    }
    const before = document.createElement('button');
    before.textContent = 'Before';
    const after = document.createElement('button');
    after.textContent = 'After';
    root.prepend(before);
    root.append(after);
  });
}

/** The focused element: a row's first cell text, or a control's name. */
export async function focused(page: Page) {
  return page.evaluate(() => {
    const active = document.activeElement as HTMLElement | null;
    if (active == null) {
      return null;
    }
    if (active.tagName === 'TR') {
      return `row:${active.querySelector('td')?.textContent ?? ''}`;
    }
    return `${active.tagName.toLowerCase()}:${
      active.getAttribute('aria-label') ?? active.textContent ?? ''
    }`;
  });
}
