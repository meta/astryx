// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DateRangeInputSheet.interaction.browser.spec.ts
 * @input The built DateRangeInput stories "With Value" (the default
 *   presentation) and "Touch Sheet", real touch input and the interaction
 *   harness
 * @output Interaction proofs for the range bottom sheet under a finger, in
 *   Chromium and WebKit: the default opens the sheet on a phone; a tap marks
 *   a start and a tap in a later month ends the draft, which Apply commits
 *   and a close drops; a tap on the field's clear empties it and opens no
 *   sheet; a tablet shows two
 *   months side by side; the preset chips sit on one line that runs to the
 *   sheet's edges, the first chip on the title's line, in both directions,
 *   and a chip fills the draft; and under reduced motion a key into another
 *   month scrolls it into view at once
 * @position Interaction tests of DateRangeSheetFrame.tsx and RangeMonthList.tsx
 *   (`*.interaction.browser.spec.ts`, run by `pnpm test:interaction`)
 */

import {
  expect,
  test,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {
  openStory,
  touchDriver,
  withStorybook,
  type TouchDriver,
} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

async function tapCenter(driver: TouchDriver, locator: Locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (box == null) {
    throw new Error('no box');
  }
  await driver.tap({x: box.x + box.width / 2, y: box.y + box.height / 2});
}

/** Waits until the open sheet's box stays put across 100 ms. */
async function untilSheetRests(page: Page) {
  const panel = page.locator('dialog[open] .astryx-bottom-sheet').first();
  let previous = JSON.stringify(await panel.boundingBox());
  for (let attempt = 0; attempt < 50; attempt++) {
    await page.waitForTimeout(100);
    const current = JSON.stringify(await panel.boundingBox());
    if (current === previous) {
      return;
    }
    previous = current;
  }
  throw new Error('the sheet never came to rest');
}

async function openSheet(page: Page, story: string) {
  await openStory(page, storybook(), story);
  const driver = await touchDriver(page);
  const trigger = page.locator('button[aria-haspopup="dialog"]').last();
  await trigger.waitFor();
  await tapCenter(driver, trigger);
  const sheet = page.getByRole('dialog', {name: /dates|period/i});
  await expect(sheet).toBeVisible();
  await untilSheetRests(page);
  return {driver, trigger, sheet};
}

function dayIn(sheet: Locator, iso: string): Locator {
  return sheet.locator(`button[data-date="${iso}"]`);
}

test('the default presentation opens the bottom sheet under a finger', async ({
  page,
}) => {
  const {sheet} = await openSheet(page, 'core-daterangeinput--with-value');
  await expect(
    sheet.getByRole('heading', {name: 'Report period'}),
  ).toBeVisible();
  // The month of the range's start opens at the top of the scroll.
  await expect(sheet.getByRole('grid', {name: 'March 2026'})).toBeVisible();
  await expect(page.getByRole('button', {name: 'Previous month'})).toHaveCount(
    0,
  );
});

test('a tap marks a start, a tap in a later month ends the draft, and Apply commits it', async ({
  page,
}) => {
  const {driver, trigger, sheet} = await openSheet(
    page,
    'core-daterangeinput--with-value',
  );
  const apply = sheet.getByRole('button', {name: 'Apply'});
  await tapCenter(driver, dayIn(sheet, '2026-03-28'));
  await expect(apply).toHaveAttribute('aria-disabled', 'true');
  const april = dayIn(sheet, '2026-04-03');
  await tapCenter(driver, april);
  await expect(apply).not.toHaveAttribute('aria-disabled', 'true');
  await expect(
    sheet.locator('button[data-date="2026-03-31"]').locator('..'),
  ).toHaveAttribute('aria-selected', 'true');
  // The field keeps its range until Apply.
  await expect(trigger).toHaveText(/Mar 10/);
  await tapCenter(driver, apply);
  await expect(sheet).toBeHidden();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toHaveText(/Mar 28.*Apr 3/);
});

test('closing without Apply drops the draft and keeps the value', async ({
  page,
}) => {
  const {driver, trigger, sheet} = await openSheet(
    page,
    'core-daterangeinput--with-value',
  );
  await tapCenter(driver, dayIn(sheet, '2026-03-28'));
  await tapCenter(driver, dayIn(sheet, '2026-04-03'));
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(trigger).toHaveText(/Mar 10/);
  // The next opening, once the exit ends, shows the value again.
  await expect(page.locator('dialog')).toHaveCount(0);
  await tapCenter(driver, trigger);
  await expect(sheet).toBeVisible();
  await untilSheetRests(page);
  await expect(
    sheet.locator('button[data-date="2026-04-03"]').locator('..'),
  ).not.toHaveAttribute('aria-selected', 'true');
});

test('one weekday row draws above the months; each grid keeps hidden column headers', async ({
  page,
}) => {
  const {sheet} = await openSheet(page, 'core-daterangeinput--touch-sheet');
  const july = sheet.getByRole('grid', {name: 'July 2026'});
  await expect(july).toBeVisible();
  // The grid's headers are there for assistive technology and draw nothing.
  const headerBoxes = await july.getByRole('columnheader').evaluateAll(cells =>
    cells.map(cell => {
      const box = cell.getBoundingClientRect();
      return Math.max(box.width, box.height);
    }),
  );
  expect(headerBoxes).toHaveLength(7);
  for (const size of headerBoxes) {
    expect(size).toBeLessThanOrEqual(1);
  }
  // The sheet's own row draws the seven names once, above the months.
  const drawnRows = await sheet.evaluate(
    dialog =>
      Array.from(dialog.querySelectorAll('[aria-hidden="true"]')).filter(
        row =>
          row.closest('[role="grid"]') == null &&
          row.children.length === 7 &&
          row.getBoundingClientRect().height > 8,
      ).length,
  );
  expect(drawnRows).toBe(1);
});

test('a focused day stays mounted and focused when its month scrolls away', async ({
  page,
}) => {
  const {sheet} = await openSheet(page, 'core-daterangeinput--touch-sheet');
  const day = dayIn(sheet, '2026-07-15');
  await day.focus();
  await expect(day).toBeFocused();
  await sheet.evaluate(dialog => {
    const scroller = Array.from(dialog.querySelectorAll('*')).find(
      element =>
        getComputedStyle(element).overflowY === 'auto' &&
        element.scrollHeight > element.clientHeight,
    );
    if (scroller == null) {
      throw new Error('no sheet scroller');
    }
    scroller.scrollTop += 9000;
  });
  // Far months mount, and the focused day's month stays mounted with them.
  await expect(
    sheet.getByRole('grid', {name: /\b20(2[89]|3\d)\b/}).first(),
  ).toBeAttached();
  await expect(sheet.getByRole('grid', {name: 'July 2026'})).toBeAttached();
  await page.waitForTimeout(300);
  await expect(day).toBeFocused();
  expect(
    await page.evaluate(
      () => document.activeElement?.closest('dialog[open]') != null,
    ),
  ).toBe(true);
});

test('a tap on the field clear empties the range and opens no sheet', async ({
  page,
}) => {
  await openStory(page, storybook(), 'core-daterangeinput--with-value');
  const driver = await touchDriver(page);
  const trigger = page.locator('button[aria-haspopup="dialog"]').last();
  await tapCenter(driver, page.getByRole('button', {name: /clear/i}));
  await expect(trigger).toHaveText('Select date range');
  // The clear sits beside the trigger: its tap must not reach the trigger.
  await page.waitForTimeout(300);
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

/** Opens a story's sheet in a writing direction, through Storybook's direction global. */
async function openSheetIn(
  page: Page,
  story: string,
  direction: 'ltr' | 'rtl',
) {
  await openStory(page, storybook(), story);
  if (direction === 'rtl') {
    await page.goto(
      `${storybook()}/iframe.html?id=${story}&viewMode=story&globals=direction:rtl`,
    );
  }
  const driver = await touchDriver(page);
  const trigger = page.locator('button[aria-haspopup="dialog"]').last();
  await trigger.waitFor();
  await tapCenter(driver, trigger);
  const sheet = page.getByRole('dialog', {name: /dates|period/i});
  await expect(sheet).toBeVisible();
  await untilSheetRests(page);
  return {driver, trigger, sheet};
}

interface ChipRowGeometry {
  readonly panel: {readonly start: number; readonly end: number};
  readonly titleStart: number;
  readonly monthStart: number;
  readonly scroller: {readonly start: number; readonly end: number};
  readonly chipTops: ReadonlyArray<number>;
  readonly firstChipStart: number;
  readonly endGap: number;
  readonly overflows: boolean;
}

/**
 * Reads the chip row in inline coordinates: start is the left edge left to
 * right and the right edge right to left. The end gap is read with the row
 * scrolled to its end.
 */
async function readChipRow(page: Page): Promise<ChipRowGeometry> {
  return page.evaluate(() => {
    const dialog = document.querySelector('dialog[open]');
    const panel = dialog?.querySelector('.astryx-bottom-sheet');
    const group = dialog?.querySelector(
      '[role="group"][aria-label="Preset date ranges"]',
    );
    const scroller = group?.parentElement;
    const title = dialog?.querySelector('h2');
    const grids = [...(dialog?.querySelectorAll('[role="grid"]') ?? [])];
    if (
      panel == null ||
      group == null ||
      scroller == null ||
      title == null ||
      grids.length === 0
    ) {
      throw new Error('missing sheet parts');
    }
    const isRtl = getComputedStyle(scroller).direction === 'rtl';
    const start = (rect: DOMRect) => (isRtl ? -rect.right : rect.left);
    const end = (rect: DOMRect) => (isRtl ? -rect.left : rect.right);
    const chips = [...group.querySelectorAll('button')];
    // The sheet's inline edges are inside its border.
    const outer = panel.getBoundingClientRect();
    const border = parseFloat(getComputedStyle(panel).borderInlineStartWidth);
    const panelRect = new DOMRect(
      outer.left + border,
      outer.top,
      outer.width - 2 * border,
      outer.height,
    );
    const scrollerRect = scroller.getBoundingClientRect();
    const firstChipStart = start(chips[0].getBoundingClientRect());
    const overflows = scroller.scrollWidth > scroller.clientWidth + 1;
    scroller.scrollLeft = isRtl ? -scroller.scrollWidth : scroller.scrollWidth;
    const lastEnd = end(chips[chips.length - 1].getBoundingClientRect());
    const endGap = end(scrollerRect) - lastEnd;
    scroller.scrollLeft = 0;
    return {
      panel: {start: start(panelRect), end: end(panelRect)},
      titleStart: start(title.getBoundingClientRect()),
      // The months in view: their first column starts on the content line.
      monthStart: Math.min(
        ...grids
          .map(grid => grid.getBoundingClientRect())
          .filter(
            rect =>
              rect.left >= panelRect.left - 1 &&
              rect.right <= panelRect.right + 1,
          )
          .map(start),
      ),
      scroller: {start: start(scrollerRect), end: end(scrollerRect)},
      chipTops: chips.map(chip => chip.getBoundingClientRect().top),
      firstChipStart,
      endGap,
      overflows,
    };
  });
}

for (const [device, viewport] of [
  ['phone', {width: 390, height: 844}],
  ['tablet', {width: 1024, height: 1366}],
] as const) {
  for (const direction of ['ltr', 'rtl'] as const) {
    test.describe(`the chip row on a ${device}, ${direction}`, () => {
      test.use({viewport});

      test('the chips sit on one line that runs to the sheet edges, the first chip on the title line', async ({
        page,
      }) => {
        await openSheetIn(
          page,
          'core-daterangeinput--with-presets-and-value',
          direction,
        );
        const row = await readChipRow(page);
        // One line.
        for (const top of row.chipTops) {
          expect(Math.abs(top - row.chipTops[0])).toBeLessThan(1);
        }
        // The scroller runs to the sheet's inline edges.
        expect(Math.abs(row.scroller.start - row.panel.start)).toBeLessThan(1);
        expect(Math.abs(row.scroller.end - row.panel.end)).toBeLessThan(1);
        // At rest the first chip starts on the title's and the months' line.
        expect(Math.abs(row.firstChipStart - row.titleStart)).toBeLessThan(1);
        expect(Math.abs(row.monthStart - row.titleStart)).toBeLessThan(1);
        // The last chip keeps the same inset at the row's end.
        const inset = row.titleStart - row.panel.start;
        expect(inset).toBeGreaterThan(0);
        if (row.overflows) {
          expect(Math.abs(row.endGap - inset)).toBeLessThan(1);
        } else {
          expect(row.endGap).toBeGreaterThanOrEqual(inset - 1);
        }
      });

      test('keyboard focus scrolls a chip into view inside the inset', async ({
        page,
        browserName,
      }) => {
        const {sheet} = await openSheetIn(
          page,
          'core-daterangeinput--with-presets-and-value',
          direction,
        );
        const chips = sheet
          .getByRole('group', {name: 'Preset date ranges'})
          .getByRole('button');
        const count = await chips.count();
        await chips.first().focus();
        // Safari on macOS moves Tab through buttons only with Option.
        const tab =
          browserName === 'webkit' && process.platform === 'darwin'
            ? 'Alt+Tab'
            : 'Tab';
        for (let index = 1; index < count; index++) {
          await page.keyboard.press(tab);
        }
        await expect(chips.last()).toBeFocused();
        const inside = await page.evaluate(() => {
          const group = document.querySelector(
            'dialog[open] [role="group"][aria-label="Preset date ranges"]',
          );
          const scroller = group?.parentElement;
          const title = document.querySelector('dialog[open] h2');
          const chip = document.activeElement;
          if (scroller == null || title == null || chip == null) {
            throw new Error('missing parts');
          }
          const isRtl = getComputedStyle(scroller).direction === 'rtl';
          const s = scroller.getBoundingClientRect();
          const c = chip.getBoundingClientRect();
          const t = title.getBoundingClientRect();
          const inset = isRtl ? s.right - t.right : t.left - s.left;
          return {
            startGap: isRtl ? s.right - c.right : c.left - s.left,
            endGap: isRtl ? c.left - s.left : s.right - c.right,
            inset,
          };
        });
        expect(inside.startGap).toBeGreaterThanOrEqual(inside.inset - 1);
        expect(inside.endGap).toBeGreaterThanOrEqual(inside.inset - 1);
      });
    });
  }
}

test('a chip fills the draft, and Apply commits it', async ({page}) => {
  const {driver, trigger, sheet} = await openSheet(
    page,
    'core-daterangeinput--with-presets-and-value',
  );
  const before = await trigger.textContent();
  const chip = sheet.getByRole('button', {name: 'Last 30 days'});
  await tapCenter(driver, chip);
  await expect(chip).toHaveAttribute('aria-current', 'true');
  await expect(sheet).toBeVisible();
  await expect(trigger).toHaveText(before ?? '');
  await tapCenter(driver, sheet.getByRole('button', {name: 'Apply'}));
  await expect(sheet).toBeHidden();
  await expect(trigger).not.toHaveText(before ?? '');
});

test.describe('on a tablet', () => {
  test.use({viewport: {width: 820, height: 1180}});

  test('two months sit side by side, each under its weekday row', async ({
    page,
  }) => {
    const {sheet} = await openSheet(page, 'core-daterangeinput--touch-sheet');
    const july = sheet.getByRole('grid', {name: 'July 2026'});
    const august = sheet.getByRole('grid', {name: 'August 2026'});
    await expect(july).toBeVisible();
    await expect(august).toBeVisible();
    const julyBox = await july.boundingBox();
    const augustBox = await august.boundingBox();
    if (julyBox == null || augustBox == null) {
      throw new Error('no grid boxes');
    }
    // The opening month is the first column, and both months are on screen.
    const sheetBox = await sheet.boundingBox();
    if (sheetBox == null) {
      throw new Error('no sheet box');
    }
    expect(julyBox.x).toBeGreaterThanOrEqual(sheetBox.x);
    expect(augustBox.x + augustBox.width).toBeLessThanOrEqual(
      sheetBox.x + sheetBox.width,
    );
    expect(Math.abs(julyBox.y - augustBox.y)).toBeLessThan(1);
    expect(augustBox.x).toBeGreaterThan(julyBox.x + julyBox.width);
    expect(Math.abs(julyBox.width - augustBox.width)).toBeLessThan(1);
    await expect(july.getByRole('columnheader')).toHaveCount(7);
    await expect(july.getByRole('columnheader').first()).toBeVisible();
  });
});

test.describe('under reduced motion', () => {
  test.use({contextOptions: {reducedMotion: 'reduce'}});

  test('a key into the next month brings it into view at once', async ({
    page,
  }) => {
    const {sheet} = await openSheet(page, 'core-daterangeinput--touch-sheet');
    const last = dayIn(sheet, '2026-07-31');
    await last.focus();
    await page.keyboard.press('ArrowRight');
    const next = dayIn(sheet, '2026-08-01');
    await expect(next).toBeFocused();
    // One frame after the key, the month is already in view: nothing scrolls
    // over time.
    const positions = await page.evaluate(async () => {
      const read = () =>
        document
          .querySelector('button[data-date="2026-08-01"]')
          ?.getBoundingClientRect().top ?? null;
      const first = read();
      await new Promise(resolve => requestAnimationFrame(resolve));
      await new Promise(resolve => requestAnimationFrame(resolve));
      return [first, read()];
    });
    expect(positions[0]).not.toBeNull();
    expect(positions[0]).toBe(positions[1]);
  });
});
