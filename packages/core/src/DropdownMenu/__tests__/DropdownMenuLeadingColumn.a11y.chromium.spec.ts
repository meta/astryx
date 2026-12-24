// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/DropdownMenu

/**
 * @file DropdownMenuLeadingColumn.a11y.chromium.spec.ts
 * @input The `Core/DropdownMenu` MixedLeadingColumns story in a built Storybook
 * @output Real-engine proof that, at every menu size, a checkbox or radio
 *   row's label starts on the same edge as an icon row's, in any menu and its
 *   submenus, with rows of one height; that right to left mirrors it; and that
 *   under a coarse pointer the indicator sits at the row's end inside its
 *   padding.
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

// A row icon is 16px and the row's inline padding and gap are 8px each, so a
// label after an icon or an indicator starts 32px in; a plain row's label
// starts at the row padding.
const ICON_EDGE = 32;
const PLAIN_EDGE = 8;

async function openMenu(page: Page, name: string): Promise<Locator> {
  await page.getByRole('button', {name}).click();
  const menu = page.getByRole('menu', {name});
  await expect(menu).toBeVisible();
  await settle(page);
  return menu;
}

async function rowHeight(row: Locator): Promise<number> {
  return row.evaluate(el => el.getBoundingClientRect().height);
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

for (const size of ['sm', 'md', 'lg'] as const) {
  test(`${size}: icon, checkbox and radio labels start on one edge, with rows of one height`, async ({
    page,
  }) => {
    await page.goto(
      `${storybook.origin}/iframe.html?id=${STORY_ID}&viewMode=story`,
      {waitUntil: 'load'},
    );
    const menu = await openMenu(page, `Mixed ${size}`);

    const exportRow = menu.getByRole('menuitem', {name: 'Export CSV'});
    const printRow = menu.getByRole('menuitem', {name: 'Print'});
    const checkboxRow = menu.getByRole('menuitemcheckbox', {
      name: 'Show archived',
    });
    const radioRow = menu.getByRole('menuitemradio', {name: 'Number'});

    expect(await labelStartOffset(exportRow, 'Export CSV')).toBe(ICON_EDGE);
    expect(await labelStartOffset(checkboxRow, 'Show archived')).toBe(
      ICON_EDGE,
    );
    expect(await labelStartOffset(radioRow, 'Number')).toBe(ICON_EDGE);
    expect(await labelStartOffset(printRow, 'Print')).toBe(PLAIN_EDGE);

    // The 20px indicator overhangs the label's line, so its row stays as
    // tall as an action row.
    const actionHeight = await rowHeight(exportRow);
    expect(await rowHeight(printRow)).toBe(actionHeight);
    expect(await rowHeight(checkboxRow)).toBe(actionHeight);
    expect(await rowHeight(radioRow)).toBe(actionHeight);

    // The indicator is 20px at every menu size.
    const indicatorSize = await checkboxRow.evaluate(el => {
      const box = el
        .querySelector('.astryx-checkbox-indicator')
        ?.getBoundingClientRect();
      return box ? [box.width, box.height] : null;
    });
    expect(indicatorSize).toEqual([20, 20]);
  });
}

test('submenus keep the same edge, whatever rows the parent menu holds', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=${STORY_ID}&viewMode=story`,
    {waitUntil: 'load'},
  );

  // A parent with choice rows opens a submenu with only an icon row.
  const mixedMenu = await openMenu(page, 'Mixed md');
  const moreRow = mixedMenu.getByRole('menuitem', {name: 'More'});
  expect(await labelStartOffset(moreRow, 'More')).toBe(ICON_EDGE);
  await moreRow.focus();
  await page.keyboard.press('ArrowRight');
  const moreMenu = page.getByRole('menu', {name: 'More'});
  await expect(moreMenu).toBeVisible();
  await settle(page);
  expect(
    await labelStartOffset(
      moreMenu.getByRole('menuitem', {name: 'Rename'}),
      'Rename',
    ),
  ).toBe(ICON_EDGE);
  await page.keyboard.press('Escape');
  await expect(moreMenu).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(mixedMenu).toBeHidden();

  // A parent with only icon rows opens a submenu with a checkbox row.
  const iconsMenu = await openMenu(page, 'Icons only');
  const exportRow = iconsMenu.getByRole('menuitem', {name: 'Export CSV'});
  expect(await labelStartOffset(exportRow, 'Export CSV')).toBe(ICON_EDGE);
  await iconsMenu.getByRole('menuitem', {name: 'Filter'}).focus();
  await page.keyboard.press('ArrowRight');
  const filterMenu = page.getByRole('menu', {name: 'Filter'});
  await expect(filterMenu).toBeVisible();
  await settle(page);
  expect(
    await labelStartOffset(
      filterMenu.getByRole('menuitemcheckbox', {name: 'Only open'}),
      'Only open',
    ),
  ).toBe(ICON_EDGE);
  expect(await labelStartOffset(exportRow, 'Export CSV')).toBe(ICON_EDGE);
});

test('right to left: icon, checkbox and radio labels start on one edge', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=${STORY_ID}&viewMode=story`,
    {waitUntil: 'load'},
  );
  const menu = await openMenu(page, 'Mixed RTL');

  expect(
    await labelStartOffset(
      menu.getByRole('menuitem', {name: 'Export CSV'}),
      'Export CSV',
      'rtl',
    ),
  ).toBe(ICON_EDGE);
  expect(
    await labelStartOffset(
      menu.getByRole('menuitemcheckbox', {name: 'Show archived'}),
      'Show archived',
      'rtl',
    ),
  ).toBe(ICON_EDGE);
  expect(
    await labelStartOffset(
      menu.getByRole('menuitemradio', {name: 'Number'}),
      'Number',
      'rtl',
    ),
  ).toBe(ICON_EDGE);
  expect(
    await labelStartOffset(
      menu.getByRole('menuitem', {name: 'Print'}),
      'Print',
      'rtl',
    ),
  ).toBe(PLAIN_EDGE);
});

test('coarse pointer: the indicator sits at the row end inside its padding', async ({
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
  const menu = await openMenu(page, 'Mixed md');

  const checkboxRow = menu.getByRole('menuitemcheckbox', {
    name: 'Show archived',
  });
  expect(
    await labelStartOffset(
      menu.getByRole('menuitem', {name: 'Export CSV'}),
      'Export CSV',
    ),
  ).toBe(ICON_EDGE);
  expect(await labelStartOffset(checkboxRow, 'Show archived')).toBe(PLAIN_EDGE);

  const endGap = await checkboxRow.evaluate(el => {
    const indicator = el.querySelector('.astryx-checkbox-indicator');
    if (!indicator) {
      return null;
    }
    const row = el.getBoundingClientRect();
    const box = indicator.getBoundingClientRect();
    const paddingEnd = parseFloat(getComputedStyle(el).paddingInlineEnd);
    return Math.round(row.right - paddingEnd - box.right);
  });
  expect(endGap).toBe(0);

  await context.close();
});
