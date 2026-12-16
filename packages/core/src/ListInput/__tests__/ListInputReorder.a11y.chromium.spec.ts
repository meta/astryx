// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ListInputReorder.a11y.chromium.spec.ts
 * @input The Core/ListInput › Tag Options and Reorder Handle Options stories
 *   and the A11y/ListInput › Fixed record fixture in a built Storybook. Real
 *   Chromium touch input (CDP) and keys on a phone viewport
 * @output Browser evidence that on a touch screen a keyboard move slides the
 *   records it swaps rather than jumping them in one frame. UIKit's motion is
 *   the same on every touch screen. With a mouse, the records take their
 *   places without travel. Reorder mode marks the record with the list's
 *   insertion line, and stays on through each move. The Add button, each
 *   handle and a fixed record's Remove keep to the record columns. A start
 *   handle's finger target is at least an end handle's, with each reveal
 *   behaviour and in a host that clips at the list's edges
 * @position Chromium proof for ListInput's reorder, which runs on core List's
 *   reorder session (List/ListReorderScope.tsx)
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

test.use({
  hasTouch: true,
  isMobile: true,
  viewport: {width: 390, height: 844},
  deviceScaleFactor: 3,
});

const sleep = async (ms: number) =>
  new Promise(resolve => setTimeout(resolve, ms));

const HANDLE = 'li[data-astryx-item-key] button[data-astryx-list-reorder]';

/** Records whose row (the record's <li>) is moving in the next frame. */
async function movingRecords(page: Page) {
  return page.evaluate(
    async () =>
      new Promise<number>(resolve =>
        requestAnimationFrame(() =>
          resolve(
            Array.from(document.querySelectorAll('li[data-astryx-item-key]'))
              .map(record => record.closest('li'))
              .filter(
                (row): row is HTMLLIElement =>
                  row != null &&
                  row
                    .getAnimations()
                    .some(animation => animation.playState === 'running'),
              ).length,
          ),
        ),
      ),
  );
}
const STORY = 'core-listinput--tag-options';

test('on a touch screen a keyboard move slides the two records it swaps', async ({
  page,
}) => {
  await page.goto(`${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`);
  const handle = page.locator(HANDLE).first();
  await expect(handle).toBeVisible();
  await handle.scrollIntoViewIfNeeded();
  const order = async () =>
    page.evaluate(() =>
      Array.from(document.querySelectorAll('li[data-astryx-item-key]')).map(
        row => row.getAttribute('data-astryx-item-key'),
      ),
    );
  const before = await order();
  await page.keyboard.press('Shift');
  await handle.focus();
  // Enter turns on reorder mode; each arrow then moves the record a place.
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  const moving = await movingRecords(page);
  expect(moving).toBeGreaterThanOrEqual(2);
  await sleep(600);
  const after = await order();
  expect(after[1]).toBe(before[0]);
  expect(after[0]).toBe(before[1]);
});

/**
 * The list's insertion line, its own ::after. It tells whether the list is
 * painted, whether the line shows, and the line's top in the page.
 */
async function insertionLine(page: Page) {
  return page.evaluate(() => {
    const list = document
      .querySelector('li[data-astryx-item-key]')
      ?.closest<HTMLElement>('ol');
    if (list == null) {
      return null;
    }
    const box = list.getBoundingClientRect();
    const line = getComputedStyle(list, '::after');
    const lineY = parseFloat(line.translate.split(' ')[1] ?? '');
    return {
      isPainted: box.width > 0 && box.height > 0,
      isShown: line.content !== 'none' && line.display !== 'none',
      top: box.top + list.clientTop + lineY,
    };
  });
}

/** The top of the record with `key` in the page. */
async function recordTop(page: Page, key: string | null) {
  return page.evaluate(
    k =>
      document
        .querySelector(`li[data-astryx-item-key="${k}"]`)
        ?.closest('li')
        ?.getBoundingClientRect().top ?? Number.NaN,
    key,
  );
}

test.describe('with a mouse', () => {
  test.use({hasTouch: false, isMobile: false});

  test('a keyboard move takes its place without travel', async ({page}) => {
    await page.goto(
      `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`,
    );
    const handle = page.locator(HANDLE).first();
    await expect(handle).toBeVisible();
    await handle.scrollIntoViewIfNeeded();
    const coarse = await page.evaluate(
      () => matchMedia('(pointer: coarse)').matches,
    );
    expect(coarse).toBe(false);
    await page.keyboard.press('Shift');
    await handle.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowDown');
    expect(await movingRecords(page)).toBe(0);
  });

  test('reorder mode marks the record with the insertion line through each move', async ({
    page,
  }) => {
    await page.goto(
      `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`,
    );
    const first = page.locator(HANDLE).first();
    await expect(first).toBeVisible();
    await first.scrollIntoViewIfNeeded();
    const key = await page
      .locator('li[data-astryx-item-key]')
      .first()
      .getAttribute('data-astryx-item-key');
    const handle = page.locator(
      `li[data-astryx-item-key="${key}"] button[data-astryx-list-reorder]`,
    );
    const before = await insertionLine(page);
    expect(before?.isPainted).toBe(true);
    expect(before?.isShown).toBe(false);
    await page.keyboard.press('Shift');
    await handle.focus();
    await page.keyboard.press('Enter');
    await expect(handle).toHaveAttribute('aria-pressed', 'true');
    // The line marks the record's place from the start of the mode.
    await expect
      .poll(async () => (await insertionLine(page))?.isShown)
      .toBe(true);
    for (const press of ['ArrowDown', 'ArrowUp']) {
      await page.keyboard.press(press);
      await expect(handle).toHaveAttribute('aria-pressed', 'true');
      await expect
        .poll(async () => (await insertionLine(page))?.isShown)
        .toBe(true);
    }
    // Back at the top: the line sits at the record's top edge.
    const line = await insertionLine(page);
    expect(
      Math.abs((line?.top ?? Number.NaN) - (await recordTop(page, key))),
    ).toBeLessThan(6);
  });
});

test.describe('a mouse drop that moves the first record', () => {
  test.use({
    hasTouch: false,
    isMobile: false,
    viewport: {width: 1280, height: 800},
    deviceScaleFactor: 1,
  });

  test("starts each moved record's glide where its fields were shown, though only the first record carries the column labels", async ({
    page,
  }) => {
    await page.goto(
      `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`,
    );
    const handle = page.locator(HANDLE).first();
    await expect(handle).toBeVisible();
    // Each record's first field top, keyed by the record.
    const fieldTops = async () =>
      page.evaluate(
        async () =>
          new Promise<Record<string, number>>(resolve =>
            requestAnimationFrame(() =>
              resolve(
                Object.fromEntries(
                  Array.from(
                    document.querySelectorAll('li[data-astryx-item-key]'),
                  ).map(record => [
                    record.getAttribute('data-astryx-item-key') ?? '',
                    record
                      .querySelector('input, [role="combobox"], button')
                      ?.getBoundingClientRect().top ?? NaN,
                  ]),
                ),
              ),
            ),
          ),
      );
    const order = async () =>
      page.evaluate(() =>
        Array.from(document.querySelectorAll('li[data-astryx-item-key]')).map(
          row => row.getAttribute('data-astryx-item-key') ?? '',
        ),
      );
    const before = await order();
    expect(before.length).toBeGreaterThanOrEqual(3);
    const records = page.locator('li[data-astryx-item-key]');
    const third = await records.nth(2).boundingBox();
    const box = await handle.boundingBox();
    if (box == null || third == null) {
      throw new Error('no handle or third record');
    }
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 12, {steps: 3});
    await page.mouse.move(x, third.y + third.height * 0.75, {steps: 12});
    await sleep(300);
    // The other records stay still during the drag: these are their shown
    // places just before the drop.
    const shown = await fieldTops();
    // The glide starts at the drop and runs on the page's animation clock.
    // The clock stands still from just before the release until the tops are
    // read, so the read sees the glide's first frame however slowly the test
    // runs.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Animation.enable');
    await cdp.send('Animation.setPlaybackRate', {playbackRate: 0});
    await page.mouse.up();
    const landed = await fieldTops();
    await cdp.send('Animation.setPlaybackRate', {playbackRate: 1});
    const after = await order();
    expect(after[0]).toBe(before[1]);
    // The record that became first gained the column labels, and its fields
    // still start the glide where they were shown.
    for (const key of before.slice(1, 3)) {
      expect(Math.abs(landed[key] - shown[key])).toBeLessThan(2);
    }
  });
});

test.describe('the record columns', () => {
  for (const viewport of [
    {width: 390, height: 844},
    {width: 1024, height: 768},
  ]) {
    test(`at ${viewport.width} px, the Add button and each reorder handle stay inside the list's columns`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto(
        `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`,
      );
      await page.locator(HANDLE).first().waitFor();
      const overflow = await page.evaluate(() => {
        const right = (element: Element | null) =>
          element?.getBoundingClientRect().right ?? Number.NaN;
        const fieldsEnd = Math.max(
          ...Array.from(
            document.querySelectorAll(
              'li[data-astryx-item-key] > div > div:first-child > div',
            ),
            right,
          ),
        );
        const handles = Array.from(
          document.querySelectorAll(
            'li[data-astryx-item-key] button[data-astryx-list-reorder]',
          ),
        );
        const listEnd = right(
          document.querySelector('li[data-astryx-item-key]')?.closest('ol') ??
            null,
        );
        return {
          addPastFields:
            right(
              Array.from(document.querySelectorAll('button')).find(button =>
                button.textContent?.startsWith('Add'),
              ) ?? null,
            ) - fieldsEnd,
          handlePastList: Math.max(
            ...handles.map(handle => right(handle) - listEnd),
          ),
          handlePastRecord: Math.max(
            ...handles.map(
              handle =>
                right(handle) -
                right(handle.closest('li[data-astryx-item-key]')),
            ),
          ),
          handles: handles.length,
        };
      });
      expect(overflow.handles, JSON.stringify(overflow)).toBeGreaterThan(1);
      // The Add button ends where the record fields end, in the Remove
      // column's gap.
      expect(
        overflow.addPastFields,
        JSON.stringify(overflow),
      ).toBeLessThanOrEqual(0.5);
      // A handle and its focus ring, which sits inside it, end inside the
      // record and the list.
      expect(
        overflow.handlePastRecord,
        JSON.stringify(overflow),
      ).toBeLessThanOrEqual(0.5);
      expect(
        overflow.handlePastList,
        JSON.stringify(overflow),
      ).toBeLessThanOrEqual(0.5);
    });
  }
});

const FIXED_STORY = 'a11y-listinput--fixed-record';

test.describe('a record that stays put', () => {
  for (const viewport of [
    {width: 390, height: 844},
    {width: 1024, height: 768},
  ]) {
    test(`at ${viewport.width} px, keeps its Remove in the column of every other record's Remove`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto(
        `${storybook.origin}/iframe.html?id=${FIXED_STORY}&viewMode=story`,
      );
      await page.locator(HANDLE).first().waitFor();
      const records = await page.evaluate(() =>
        Array.from(
          document.querySelectorAll('li[data-astryx-item-key]'),
          record => ({
            hasHandle:
              record.querySelector('button[data-astryx-list-reorder]') != null,
            removeLeft:
              record
                .querySelector('button[aria-label^="Remove"]')
                ?.getBoundingClientRect().left ?? Number.NaN,
          }),
        ),
      );
      const detail = JSON.stringify(records);
      const fixed = records.filter(record => !record.hasHandle);
      expect(fixed, detail).toHaveLength(1);
      for (const record of records) {
        expect(
          Math.abs(record.removeLeft - fixed[0].removeLeft),
          detail,
        ).toBeLessThanOrEqual(0.5);
      }
    });
  }
});

const REVEAL_BEHAVIORS = ['always', 'adaptive'] as const;
const LABEL_LAYOUTS = ['vertical', 'horizontal-labels'] as const;

test.describe('a finger on the reorder handle', () => {
  /** The span across the first handle's centre that lands on it, each axis. */
  async function handleTarget(
    page: Page,
    placement: 'start' | 'end',
    revealBehavior: (typeof REVEAL_BEHAVIORS)[number],
    isClipped = false,
    labelLayout: (typeof LABEL_LAYOUTS)[number] = 'vertical',
  ) {
    await page.goto(
      `${storybook.origin}/iframe.html?id=core-listinput--reorder-handle-options&viewMode=story&args=placement:${placement};revealBehavior:${revealBehavior};labelLayout:${labelLayout}`,
    );
    const handle = page.locator(HANDLE).first();
    await handle.waitFor();
    if (isClipped) {
      // ListInput's nearest boxing host (Field's root under vertical labels,
      // Field's input-status wrapper under horizontal labels) becomes a host
      // that clips at the list's edges and publishes no padding.
      await page.evaluate(() => {
        const group = document
          .querySelector('li[data-astryx-item-key]')
          ?.closest<HTMLElement>('[role="group"]');
        const host = group?.parentElement;
        if (group == null || host == null) {
          throw new Error('no ListInput clipping host');
        }
        host.style.setProperty('padding', '0');
        host.style.setProperty('overflow', 'clip');
        const clip = getComputedStyle(host);
        const box = host.getBoundingClientRect();
        if (
          clip.display === 'contents' ||
          clip.overflowX !== 'clip' ||
          box.width <= 0 ||
          box.height <= 0
        ) {
          throw new Error(
            `the ListInput clipping host does not clip (display ${clip.display}, overflow-x ${clip.overflowX}, box ${box.width}x${box.height})`,
          );
        }
      });
    }
    // The hit area's observers settle its reach after layout.
    await sleep(300);
    return handle.evaluate(element => {
      const box = element.getBoundingClientRect();
      const cx = box.left + box.width / 2;
      const cy = box.top + box.height / 2;
      const lands = (x: number, y: number) =>
        document
          .elementFromPoint(x, y)
          ?.closest('button[data-astryx-list-reorder]') === element;
      const span = (at: (offset: number) => [number, number]) => {
        let first = Number.NaN;
        let last = Number.NaN;
        for (let offset = -40; offset <= 40; offset += 0.5) {
          if (lands(...at(offset))) {
            if (Number.isNaN(first)) {
              first = offset;
            }
            last = offset;
          }
        }
        return last - first + 0.5;
      };
      return {
        width: span(offset => [cx + offset, cy]),
        height: span(offset => [cx, cy + offset]),
      };
    });
  }

  for (const revealBehavior of REVEAL_BEHAVIORS) {
    test.describe(`revealing ${revealBehavior}`, () => {
      test("a start handle's target is at least as large as an end handle's", async ({
        page,
      }) => {
        test.skip(
          !(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)),
          'the finger target applies under (pointer: coarse)',
        );
        const end = await handleTarget(page, 'end', revealBehavior);
        const start = await handleTarget(page, 'start', revealBehavior);
        const detail = JSON.stringify({start, end});
        expect(start.width, detail).toBeGreaterThanOrEqual(end.width - 0.5);
        expect(start.height, detail).toBeGreaterThanOrEqual(end.height - 0.5);
      });

      for (const labelLayout of LABEL_LAYOUTS) {
        test(`in a host that clips at the list's edges (${labelLayout} labels), a start handle's target is still at least as large as an end handle's`, async ({
          page,
        }) => {
          test.skip(
            !(await page.evaluate(
              () => matchMedia('(pointer: coarse)').matches,
            )),
            'the finger target applies under (pointer: coarse)',
          );
          const end = await handleTarget(
            page,
            'end',
            revealBehavior,
            true,
            labelLayout,
          );
          const start = await handleTarget(
            page,
            'start',
            revealBehavior,
            true,
            labelLayout,
          );
          const detail = JSON.stringify({start, end});
          expect(start.width, detail).toBeGreaterThanOrEqual(end.width - 0.5);
          expect(start.height, detail).toBeGreaterThanOrEqual(end.height - 0.5);
        });
      }
    });
  }
});
