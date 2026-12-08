// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file NestedButtonHold.a11y.chromium.spec.ts
 * @input The Nested Control Press story's Button Hold In Row in a built
 *   Storybook (an Item row with an end-content Button that has an icon, and
 *   counts of the Button's runs and the row's) and real touch input through
 *   CDP
 * @output Real-engine proof of `spec:AST-094` FR41 for a control's own
 *   box: a finger held 0.6 s, past the long-press threshold, on the Button's
 *   icon, its padding or its label, then lifted still, runs the Button once,
 *   runs the row never, and starts no text selection. On a touch-first page,
 *   a selection that is not a press, such as Select All, still takes the
 *   Button's label
 * @position Accessibility spec. Mobile Safari on an iOS simulator is the
 *   other half of FR41's box row; it runs outside CI.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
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

const STORY = 'core-nested-control-press--button-hold-in-row';

/** A phone: touch screen, primary pointer coarse. */
const PHONE = {
  viewport: {width: 402, height: 714},
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
} as const;

type Point = {x: number; y: number};

/** Where a finger lands on the Button: its icon, or its leading padding. */
async function targets(
  page: Page,
): Promise<Record<'icon' | 'padding' | 'label', Point>> {
  const button = page.getByRole('button', {name: 'Archive'});
  const box = await button.boundingBox();
  const icon = await button.locator('svg').boundingBox();
  const label = await button.getByText('Archive').boundingBox();
  if (box == null || icon == null || label == null) {
    throw new Error('The Button, its icon or its label has no box');
  }
  const paddingStart = await button.evaluate(
    element => parseFloat(getComputedStyle(element).paddingInlineStart) || 0,
  );
  expect(paddingStart, 'the Button has leading padding').toBeGreaterThan(2);
  return {
    icon: {x: icon.x + icon.width / 2, y: icon.y + icon.height / 2},
    padding: {x: box.x + paddingStart / 2, y: box.y + box.height / 2},
    label: {x: label.x + label.width / 2, y: label.y + label.height / 2},
  };
}

async function runs(page: Page, id: string): Promise<number> {
  const text = await page.getByTestId(id).textContent();
  return Number(/(\d+)/.exec(text ?? '')?.[1] ?? NaN);
}

for (const target of ['icon', 'padding', 'label'] as const) {
  for (const holdMs of [600]) {
    test(`a finger held ${holdMs} ms on the Button's ${target} runs the Button once and selects nothing`, async ({
      browser,
    }) => {
      const context = await browser.newContext(PHONE);
      const page = await context.newPage();
      try {
        await page.goto(
          `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`,
          {waitUntil: 'load'},
        );
        await page.getByRole('button', {name: 'Archive'}).waitFor();
        await page.evaluate(() => {
          const log = {count: 0};
          (
            window as unknown as {selectionChanges: typeof log}
          ).selectionChanges = log;
          document.addEventListener('selectionchange', () => {
            log.count += 1;
          });
        });
        const at = (await targets(page))[target];
        const cdp = await context.newCDPSession(page);

        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{x: at.x, y: at.y, id: 1}],
        });
        await page.waitForTimeout(holdMs);
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchEnd',
          touchPoints: [],
        });

        await expect
          .poll(async () => runs(page, 'hold-row-button-runs'))
          .toBe(1);
        // A late click or a second activation would land in this time.
        await page.waitForTimeout(300);
        expect(await runs(page, 'hold-row-button-runs')).toBe(1);
        expect(await runs(page, 'hold-row-row-runs')).toBe(0);
        const selection = await page.evaluate(() => ({
          text: getSelection()?.toString() ?? '',
          changes: (window as unknown as {selectionChanges: {count: number}})
            .selectionChanges.count,
        }));
        expect(selection.text, 'selected text').toBe('');
        expect(selection.changes, 'selectionchange events').toBe(0);
        // The lock is for the press only.
        expect(
          await page
            .getByRole('button', {name: 'Archive'})
            .evaluate(element => getComputedStyle(element).userSelect),
          'user-select after the lift',
        ).not.toBe('none');
      } finally {
        await context.close();
      }
    });
  }
}

test("on a touch-first page, Select All still takes the Button's label", async ({
  browser,
}) => {
  const context = await browser.newContext(PHONE);
  const page = await context.newPage();
  try {
    await page.goto(
      `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`,
      {waitUntil: 'load'},
    );
    const button = page.getByRole('button', {name: 'Archive'});
    await button.waitFor();
    expect(
      await page.evaluate(() => matchMedia('(pointer: coarse)').matches),
      'the primary pointer is coarse',
    ).toBe(true);
    const selected = await button.evaluate(element => {
      getSelection()?.selectAllChildren(element.ownerDocument.body);
      return getSelection()?.toString() ?? '';
    });
    expect(selected).toContain('Archive');
  } finally {
    await context.close();
  }
});
