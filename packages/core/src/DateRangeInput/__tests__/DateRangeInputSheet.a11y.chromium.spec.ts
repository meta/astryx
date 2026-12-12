// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/DateRangeInput

/**
 * @file DateRangeInputSheet.a11y.chromium.spec.ts
 * @input The built "Touch Sheet" DateRangeInput story (July 3–9, 2026) open
 *   in its bottom sheet on a phone profile, and GRID_PATTERN
 * @output Real-engine evidence that each month of the sheet is an APG grid
 *   (role and name, column headers, arrows in reading order, Home and End),
 *   that the sheet is a dialog named by the field label, and that Apply stays
 *   focusable with aria-disabled while a start is marked
 * @position Chromium lane for component:DateRangeInput AR4–AR6
 */

import {
  expect,
  test,
  type CDPSession,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {
  GRID_PATTERN,
  blockingResults,
  checkAccessibilitySpec,
  formatFailures,
  summarize,
  type GridStateFacts,
} from '@astryxdesign/a11y-spec';
import {
  createChromiumHarness,
  holdMotionStill,
} from '@astryxdesign/a11y-spec/chromium';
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

test.use({hasTouch: true, isMobile: true, viewport: {width: 390, height: 844}});

/**
 * July 15, 2026 is a Wednesday, so its row runs July 12 (Sunday) to July 18
 * (Saturday), with July 8 above and 22 below: a full neighbourhood inside
 * one month row, clear of the July 3–9 range.
 */
const START_ISO = '2026-07-15';
const NEIGHBOURHOOD = {
  next: '2026-07-16',
  previous: '2026-07-14',
  below: '2026-07-22',
  above: '2026-07-08',
  rowStart: '2026-07-12',
  rowEnd: '2026-07-18',
} as const;

const FACTS: GridStateFacts = {
  hasColumnHeaders: true,
  rtl: false,
  multiselectable: true,
  // July 3 through 9.
  selectedCount: 7,
  // Enter in a range grid marks a start rather than selecting the day.
  enterSelectsStart: false,
  neighbours: ['next', 'previous', 'below', 'above', 'rowStart', 'rowEnd'],
};

async function openSheet(page: Page) {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-daterangeinput--touch-sheet&viewMode=story`,
    {waitUntil: 'load'},
  );
  await holdMotionStill(page);
  await page.locator('button[aria-haspopup="dialog"]').last().click();
  const sheet = page.locator('dialog[open]');
  await expect(sheet).toBeVisible();
  return sheet;
}

async function runGrid(page: Page, cdp: CDPSession) {
  return checkAccessibilitySpec({
    spec: GRID_PATTERN,
    binding: 'DateRangeInput sheet',
    state: 'range-sheet',
    facts: FACTS,
    knownFailures: [],
    mount: async () => {
      const sheet = await openSheet(page);
      const subject = sheet.getByRole('grid', {name: 'July 2026'});
      await subject.waitFor({state: 'attached'});
      const day = (iso: string) => sheet.locator(`button[data-date="${iso}"]`);
      return createChromiumHarness({
        page,
        cdp,
        subject,
        related: {
          start: day(START_ISO),
          startCell: sheet.locator(
            `[role="gridcell"]:has(> button[data-date="${START_ISO}"])`,
          ),
          ...Object.fromEntries(
            Object.entries(NEIGHBOURHOOD).map(([name, iso]) => [
              name,
              day(iso),
            ]),
          ),
        },
      });
    },
  });
}

test('each month of the sheet is an APG grid', async ({page}) => {
  const cdp = await page.context().newCDPSession(page);
  const result = await runGrid(page, cdp);
  const report = summarize(GRID_PATTERN, [result]);
  expect(formatFailures(blockingResults([result]))).toBe('');
  expect(report.unrunLayers).toEqual([]);
});

test('the sheet is a dialog named by the field label, and Apply stays focusable while a start is marked', async ({
  page,
}) => {
  const sheet = await openSheet(page);
  await expect(page.getByRole('dialog', {name: 'Trip dates'})).toBeVisible();
  await expect(
    sheet.getByRole('heading', {name: 'Trip dates', level: 2}),
  ).toBeVisible();
  // Every weekday column keeps a named header in the tree, though the sheet
  // draws one weekday row above all months.
  await expect(
    sheet.getByRole('grid', {name: 'July 2026'}).getByRole('columnheader'),
  ).toHaveCount(7);
  await sheet.locator('button[data-date="2026-07-15"]').click();
  const apply = sheet.getByRole('button', {name: 'Apply'});
  await expect(apply).toHaveAttribute('aria-disabled', 'true');
  await apply.focus();
  await expect(apply).toBeFocused();
  // Nothing in the sheet uses native disabled.
  expect(await sheet.locator('button:disabled').count()).toBe(0);
});
