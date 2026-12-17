// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/DropdownMenu

/**
 * @file DropdownMenuLeadingColumn.a11y.chromium.spec.ts
 * @input The `Core/DropdownMenu` MixedLeadingColumns story in a built Storybook
 * @output Real-engine proof that icon rows and choice rows align their labels
 *   on one edge in mixed menus, plain rows keep row padding, icon-only menus
 *   and nested submenus stay independent, RTL mirrors cleanly, and coarse
 *   pointers leave icon slots at their own width.
 * @position Run with `pnpm test:a11y-contract`.
 */

import {
  expect,
  test,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

const STORY_ID = 'core-dropdownmenu--mixed-leading-columns';

async function settle(page: Page) {
  await holdMotionStill(page);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      document
        .getAnimations()
        .filter(animation =>
          Number.isFinite(
            Number(animation.effect?.getComputedTiming().endTime),
          ),
        )
        .map(async animation => animation.finished.catch(() => undefined)),
    );
  });
}

async function labelStartOffset(
  row: Locator,
  labelText: string,
  dir: 'ltr' | 'rtl' = 'ltr',
): Promise<number> {
  return row.evaluate(
    (el, {text, direction}) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        if (node.textContent?.trim() === text) {
          const range = document.createRange();
          range.selectNodeContents(node);
          const textRect = range.getBoundingClientRect();
          const rowRect = el.getBoundingClientRect();
          return Math.round(
            direction === 'rtl'
              ? rowRect.right - textRect.right
              : textRect.left - rowRect.left,
          );
        }
        node = walker.nextNode();
      }
      return -1;
    },
    {text: labelText, direction: dir},
  );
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

test('mixed md popover aligns icon and submenu row labels with checkbox and radio labels while plain rows stay at row padding', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=${STORY_ID}&viewMode=story`,
    {waitUntil: 'load'},
  );
  await page.getByRole('button', {name: 'Mixed md'}).click();

  const menu = page.getByRole('menu', {name: 'Mixed md'});
  await expect(menu).toBeVisible();
  await settle(page);

  const exportRow = menu.getByRole('menuitem', {name: 'Export CSV'});
  const printRow = menu.getByRole('menuitem', {name: 'Print'});
  const checkboxRow = menu.getByRole('menuitemcheckbox', {
    name: 'Show archived',
  });
  const radioRow = menu.getByRole('menuitemradio', {name: 'Number'});
  const submenuRow = menu.getByRole('menuitem', {name: 'More'});

  const [exportStart, printStart, checkboxStart, radioStart, submenuStart] =
    await Promise.all([
      labelStartOffset(exportRow, 'Export CSV'),
      labelStartOffset(printRow, 'Print'),
      labelStartOffset(checkboxRow, 'Show archived'),
      labelStartOffset(radioRow, 'Number'),
      labelStartOffset(submenuRow, 'More'),
    ]);

  expect(checkboxStart).toBeGreaterThan(32);
  expect(exportStart).toBe(checkboxStart);
  expect(radioStart).toBe(checkboxStart);
  expect(submenuStart).toBe(checkboxStart);
  expect(printStart).toBe(8);

  // Verify the 16px icon is centered inside the widened start slot.
  const iconCenterDelta = await exportRow.evaluate(el => {
    const svg = el.querySelector('svg');
    const slot = svg?.parentElement;
    if (!svg || !slot) {
      return -1;
    }
    const svgRect = svg.getBoundingClientRect();
    const slotRect = slot.getBoundingClientRect();
    const svgCenter = svgRect.left + svgRect.width / 2;
    const slotCenter = slotRect.left + slotRect.width / 2;
    return Math.abs(svgCenter - slotCenter);
  });
  expect(iconCenterDelta).toBeLessThanOrEqual(1);
});

test('mixed sm popover aligns icon row labels with sm choice rows', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=${STORY_ID}&viewMode=story`,
    {waitUntil: 'load'},
  );
  await page.getByRole('button', {name: 'Mixed sm'}).click();

  const menu = page.getByRole('menu', {name: 'Mixed sm'});
  await expect(menu).toBeVisible();
  await settle(page);

  const exportStart = await labelStartOffset(
    menu.getByRole('menuitem', {name: 'Export CSV'}),
    'Export CSV',
  );
  const printStart = await labelStartOffset(
    menu.getByRole('menuitem', {name: 'Print'}),
    'Print',
  );
  const checkboxStart = await labelStartOffset(
    menu.getByRole('menuitemcheckbox', {name: 'Show archived'}),
    'Show archived',
  );
  const radioStart = await labelStartOffset(
    menu.getByRole('menuitemradio', {name: 'Number'}),
    'Number',
  );

  expect(checkboxStart).toBe(36);
  expect(exportStart).toBe(checkboxStart);
  expect(radioStart).toBe(checkboxStart);
  expect(printStart).toBe(8);
});

test('icon-only menu keeps 16px icon column and nested submenus stay independent', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=${STORY_ID}&viewMode=story`,
    {waitUntil: 'load'},
  );

  // Parent has only icons, while its submenu has a checkbox row.
  await page.getByRole('button', {name: 'Icons only'}).click();
  const iconsOnlyMenu = page.getByRole('menu', {name: 'Icons only'});
  await expect(iconsOnlyMenu).toBeVisible();
  await settle(page);

  const iconsOnlyStart = await labelStartOffset(
    iconsOnlyMenu.getByRole('menuitem', {name: 'Export CSV'}),
    'Export CSV',
  );
  expect(iconsOnlyStart).toBe(32);

  const filterTrigger = iconsOnlyMenu.getByRole('menuitem', {name: 'Filter'});
  await filterTrigger.hover();
  const filterSubmenu = page.getByRole('menu', {name: 'Filter'});
  await expect(filterSubmenu).toBeVisible();
  await settle(page);

  const iconsOnlyStartWithSubmenu = await labelStartOffset(
    iconsOnlyMenu.getByRole('menuitem', {name: 'Export CSV'}),
    'Export CSV',
  );
  expect(iconsOnlyStartWithSubmenu).toBe(32);

  await page.keyboard.press('Escape');
  await expect(filterSubmenu).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(iconsOnlyMenu).toBeHidden();

  // Parent has choice rows, while its submenu has only an icon row.
  await page.getByRole('button', {name: 'Mixed md'}).click();
  const mixedMenu = page.getByRole('menu', {name: 'Mixed md'});
  await expect(mixedMenu).toBeVisible();
  await settle(page);

  const moreTrigger = mixedMenu.getByRole('menuitem', {name: 'More'});
  await moreTrigger.hover();
  const submenu = page.getByRole('menu', {name: 'More'});
  await expect(submenu).toBeVisible();
  await settle(page);

  const submenuIconStart = await labelStartOffset(
    submenu.getByRole('menuitem', {name: 'Rename'}),
    'Rename',
  );
  expect(submenuIconStart).toBe(32);
});

test('coarse pointer moves choice markers to inline end and keeps icon rows at 16px column', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: {width: 402, height: 714},
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto(
    `${storybook.origin}/iframe.html?id=${STORY_ID}&viewMode=story`,
    {waitUntil: 'load'},
  );
  await page.getByRole('button', {name: 'Mixed md'}).click();

  const menu = page.getByRole('menu', {name: 'Mixed md'});
  await expect(menu).toBeVisible();
  await settle(page);

  const exportStart = await labelStartOffset(
    menu.getByRole('menuitem', {name: 'Export CSV'}),
    'Export CSV',
  );
  const checkboxStart = await labelStartOffset(
    menu.getByRole('menuitemcheckbox', {name: 'Show archived'}),
    'Show archived',
  );
  expect(exportStart).toBe(32);
  expect(checkboxStart).toBe(8);

  await context.close();
});

test('RTL mixed menu aligns icon and choice row labels on the inline-start edge', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=${STORY_ID}&viewMode=story`,
    {waitUntil: 'load'},
  );
  await page.getByRole('button', {name: 'Mixed RTL'}).click();

  const menu = page.getByRole('menu', {name: 'Mixed RTL'});
  await expect(menu).toBeVisible();
  await settle(page);

  const exportStart = await labelStartOffset(
    menu.getByRole('menuitem', {name: 'Export CSV'}),
    'Export CSV',
    'rtl',
  );
  const printStart = await labelStartOffset(
    menu.getByRole('menuitem', {name: 'Print'}),
    'Print',
    'rtl',
  );
  const checkboxStart = await labelStartOffset(
    menu.getByRole('menuitemcheckbox', {name: 'Show archived'}),
    'Show archived',
    'rtl',
  );
  const radioStart = await labelStartOffset(
    menu.getByRole('menuitemradio', {name: 'Number'}),
    'Number',
    'rtl',
  );

  expect(checkboxStart).toBeGreaterThan(32);
  expect(exportStart).toBe(checkboxStart);
  expect(radioStart).toBe(checkboxStart);
  expect(printStart).toBe(8);
});
