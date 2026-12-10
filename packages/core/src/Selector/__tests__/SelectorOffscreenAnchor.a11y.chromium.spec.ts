// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/(Selector|Layer|Popover)/|apps/storybook/stories/Selector\.stories)

/**
 * @file SelectorOffscreenAnchor.a11y.chromium.spec.ts
 * @input The Long List story at 900x700, with room to scroll the page
 * @output Browser proof that the selected-item overlay, a post-adjusted
 *   layer, stays at the viewport's block-start gutter and stays painted when
 *   a page scroll carries its trigger fully out of the viewport
 * @position Chromium contract for the post-adjusted exception to
 *   AST-059 FR5
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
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
test.afterAll(async () => storybook?.close());

const GUTTER = 16;

test('the overlay stays at the gutter, painted, when its trigger scrolls fully out', async ({
  page,
}) => {
  await page.setViewportSize({width: 900, height: 700});
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-selector--long-list&viewMode=story`,
    {waitUntil: 'load'},
  );
  const trigger = page.getByRole('combobox').first();
  await expect(trigger).toBeVisible();
  // Room below the story so the page can scroll the trigger out of view.
  await page.evaluate(() => {
    const room = document.createElement('div');
    room.style.height = '3000px';
    document.getElementById('storybook-root')?.append(room);
  });
  await trigger.click();
  const listbox = page.getByRole('listbox');
  await expect(listbox).toBeVisible();
  await page.evaluate(async () => {
    const triggerBottom =
      document.querySelector('[role="combobox"]')?.getBoundingClientRect()
        .bottom ?? 0;
    await new Promise<void>(resolve => {
      window.addEventListener('scrollend', () => resolve(), {once: true});
      window.scrollBy({top: triggerBottom + 200, behavior: 'instant'});
      setTimeout(resolve, 500);
    });
    await new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
  });
  const placed = await listbox.evaluate(list => {
    const layer = list.closest('[popover]') ?? list;
    const box = layer.getBoundingClientRect();
    const triggerBottom =
      document.querySelector('[role="combobox"]')?.getBoundingClientRect()
        .bottom ?? Number.NaN;
    const hit = document.elementFromPoint(
      box.left + box.width / 2,
      box.top + box.height / 2,
    );
    return {
      triggerBottom,
      top: box.top,
      painted: hit != null && layer.contains(hit),
    };
  });
  const detail = JSON.stringify(placed);
  expect(placed.triggerBottom, detail).toBeLessThan(0);
  expect(Math.abs(placed.top - GUTTER), detail).toBeLessThan(1);
  expect(placed.painted, detail).toBe(true);
});
