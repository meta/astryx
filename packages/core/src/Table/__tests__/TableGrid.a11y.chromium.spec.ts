// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Table/|apps/storybook/stories/TableGrid\.stories)

/**
 * @file TableGrid.a11y.chromium.spec.ts
 * @input Built TableGrid stories, native focus, keyboard and layout
 * @output Real-browser evidence for the grid role, one Tab stop, row and
 *   control keys, Page keys by the rows on screen, RTL, the focus ring, a
 *   cell widget that moves its own stop, held in its cell or above the Table,
 *   late-attached shadow roots and a hidden wrapper outside a shadow root
 * @position Grid plugin browser tests; Tab order and paging need a real engine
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

async function openStory(page: Page, id: string) {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-tablegrid--${id}&viewMode=story`,
  );
  await expect(page.locator('#storybook-root tbody tr').first()).toBeVisible();
}

/** Puts a button before and after the table, so Tab has somewhere to go. */
async function addNeighbours(page: Page) {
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
async function focused(page: Page) {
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

test('a flat table becomes a named grid of rows and grid cells', async ({
  page,
}) => {
  await openStory(page, 'default');
  const grid = page.getByRole('grid', {name: 'Team members'});
  await expect(grid).toBeVisible();
  await expect(grid.getByRole('columnheader')).toHaveCount(4);
  await expect(grid.getByRole('row')).toHaveCount(6);
  await expect(grid.getByRole('gridcell')).toHaveCount(20);
  await expect(page.getByRole('table')).toHaveCount(0);
});

test('Tab reaches one row, and the next Tab leaves the grid', async ({
  page,
}) => {
  await openStory(page, 'default');
  await addNeighbours(page);
  await page.getByRole('button', {name: 'Before'}).focus();
  await page.keyboard.press('Tab');
  expect(await focused(page)).toBe('row:Alice Johnson');
  await page.keyboard.press('Tab');
  expect(await focused(page)).toBe('button:After');
  await page.keyboard.press('Shift+Tab');
  expect(await focused(page)).toBe('row:Alice Johnson');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.getByRole('button', {name: 'After'}).focus();
  await page.keyboard.press('Shift+Tab');
  expect(await focused(page)).toBe('row:Charlie Brown');
});

test('arrow keys, Home and End move between rows and into a row', async ({
  page,
}) => {
  await openStory(page, 'default');
  await page.locator('#storybook-root tbody tr').first().focus();
  await page.keyboard.press('ArrowDown');
  expect(await focused(page)).toBe('row:Bob Smith');
  await page.keyboard.press('End');
  expect(await focused(page)).toBe('row:Eve Davis');
  await page.keyboard.press('ArrowDown');
  expect(await focused(page)).toBe('row:Eve Davis');
  await page.keyboard.press('Control+Home');
  expect(await focused(page)).toBe('row:Alice Johnson');
  await page.keyboard.press('ArrowRight');
  expect(await focused(page)).toBe('button:Edit Alice');
  await page.keyboard.press('ArrowRight');
  expect(await focused(page)).toBe('button:Remove Alice');
  await page.keyboard.press('ArrowDown');
  expect(await focused(page)).toBe('row:Bob Smith');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  expect(await focused(page)).toBe('row:Bob Smith');
});

test('the inline arrows mirror in right-to-left text', async ({page}) => {
  await openStory(page, 'right-to-left');
  await page.locator('#storybook-root tbody tr').first().focus();
  await page.keyboard.press('ArrowRight');
  expect(await focused(page)).toBe('row:Alice Johnson');
  await page.keyboard.press('ArrowLeft');
  expect(await focused(page)).toBe('button:Edit Alice');
  await page.keyboard.press('ArrowRight');
  expect(await focused(page)).toBe('row:Alice Johnson');
});

/** The focused row's ring: its own outline, and the inset shadows its cells draw. */
async function readRing(page: Page) {
  return page.evaluate(() => {
    const row = document.activeElement as HTMLElement;
    const cells = Array.from(row.querySelectorAll('td'));
    return {
      tag: row.tagName,
      isFocusVisible: row.matches(':focus-visible'),
      outlineStyle: getComputedStyle(row).outlineStyle,
      cellShadows: cells.map(cell => getComputedStyle(cell).boxShadow),
    };
  });
}

test('a keyboard move draws an inset ring, and a pointer press draws none', async ({
  page,
}) => {
  await openStory(page, 'default');
  await page.locator('#storybook-root tbody tr').first().focus();
  await page.keyboard.press('ArrowDown');
  const ring = await readRing(page);
  expect(ring.isFocusVisible).toBe(true);
  expect(ring.outlineStyle).toBe('none');
  expect(ring.cellShadows).toHaveLength(4);
  for (const shadow of ring.cellShadows) {
    expect(shadow).toContain('inset');
  }
  // The first and last cells add the row's two side edges.
  expect(ring.cellShadows[0].split('inset').length).toBe(4);
  expect(ring.cellShadows[3].split('inset').length).toBe(4);
  expect(ring.cellShadows[1].split('inset').length).toBe(3);

  await page.getByRole('gridcell', {name: 'Nairobi'}).click();
  const afterPointer = await readRing(page);
  expect(afterPointer.tag).toBe('TR');
  expect(afterPointer.isFocusVisible).toBe(false);
  expect(afterPointer.cellShadows.every(shadow => shadow === 'none')).toBe(
    true,
  );
  expect(await focused(page)).toBe('row:Diana Prince');
  await expect(page.locator('#storybook-root tbody tr').nth(3)).toHaveAttribute(
    'tabindex',
    '0',
  );
});

test('a pinned cell draws its part of the ring over the scrolled cells', async ({
  page,
}) => {
  await openStory(page, 'pinned-column');
  await page.locator('#storybook-root tbody tr').first().focus();
  await page.keyboard.press('ArrowDown');
  await page
    .locator('#storybook-root .astryx-table-scroll-wrapper')
    .evaluate(node => {
      node.scrollLeft = 80;
    });
  const pinned = await page.evaluate(() => {
    const cell = (document.activeElement as HTMLElement).querySelector('td');
    const style = getComputedStyle(cell as HTMLElement);
    return {position: style.position, shadow: style.boxShadow};
  });
  expect(pinned.position).toBe('sticky');
  expect(pinned.shadow).toContain('inset');
});

test('forced colors draw the ring as the row outline', async ({page}) => {
  await page.emulateMedia({forcedColors: 'active'});
  await openStory(page, 'default');
  await page.locator('#storybook-root tbody tr').first().focus();
  await page.keyboard.press('ArrowDown');
  const ring = await readRing(page);
  expect(ring.isFocusVisible).toBe(true);
  expect(ring.outlineStyle).toBe('solid');
});

test('PageDown and PageUp move by the rows on screen', async ({page}) => {
  await page.setViewportSize({width: 900, height: 480});
  await openStory(page, 'long-table');
  await page.locator('#storybook-root tbody tr').first().focus();
  const rowsOnScreen = await page.evaluate(() => {
    const row = document.querySelector(
      '#storybook-root tbody tr',
    ) as HTMLElement;
    return Math.floor(window.innerHeight / row.getBoundingClientRect().height);
  });
  expect(rowsOnScreen).toBeGreaterThan(2);
  await page.keyboard.press('PageDown');
  expect(await focused(page)).toBe(`row:Person ${1 + rowsOnScreen}`);
  const isInView = await page.evaluate(() => {
    const rect = (
      document.activeElement as HTMLElement
    ).getBoundingClientRect();
    return rect.top >= 0 && rect.bottom <= window.innerHeight + 1;
  });
  expect(isInView).toBe(true);
  await page.keyboard.press('PageUp');
  expect(await focused(page)).toBe('row:Person 1');
  await page.keyboard.press('End');
  expect(await focused(page)).toBe('row:Person 60');
  await page.keyboard.press('PageDown');
  expect(await focused(page)).toBe('row:Person 60');
});

test('the selection checkbox is a cell control, and Space on a row selects nothing', async ({
  page,
}) => {
  await openStory(page, 'with-selection');
  await page.locator('#storybook-root tbody tr').nth(1).focus();
  await page.keyboard.press('Space');
  await expect(
    page.getByRole('checkbox', {name: 'Select Bob'}),
  ).not.toBeChecked();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('checkbox', {name: 'Select Bob'})).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.getByRole('checkbox', {name: 'Select Bob'})).toBeChecked();
  await expect(page.locator('#storybook-root tbody tr').nth(1)).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.getByRole('grid')).not.toHaveAttribute(
    'aria-multiselectable',
  );
});

test('a text field keeps its arrows, and Tab moves between its row controls', async ({
  page,
}) => {
  await openStory(page, 'editable-cells');
  await page.locator('#storybook-root tbody tr').nth(1).focus();
  await page.keyboard.press('ArrowRight');
  const field = page.getByRole('textbox', {name: 'Note for Bob'});
  await expect(field).toBeFocused();
  await page.keyboard.type('ok');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowDown');
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('ok');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', {name: 'Save Bob'})).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(field).toBeFocused();
  await page.keyboard.press('Escape');
  expect(await focused(page)).toBe('row:Bob Smith');
});

test('focus stays on a row and on a row control when the rows reorder', async ({
  page,
}) => {
  await openStory(page, 'reorder');
  const rows = page.locator('#storybook-root tbody tr');
  await rows.first().focus();
  await page.keyboard.press('ArrowDown');
  expect(await focused(page)).toBe('row:Bob Smith');
  // A click from script moves no focus, so the rows reorder while Bob's row
  // keeps it; the reverse moves that row from second to fourth.
  await page.getByRole('button', {name: 'Reverse order'}).evaluate(button => {
    (button as HTMLButtonElement).click();
  });
  await expect(rows.first()).toContainText('Eve Davis');
  expect(await focused(page)).toBe('row:Bob Smith');
  await expect(rows.nth(3)).toHaveAttribute('tabindex', '0');

  // Moving a row to the end moves that row's own element.
  await page.keyboard.press('ArrowUp');
  expect(await focused(page)).toBe('row:Charlie Brown');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(rows.last()).toContainText('Charlie Brown');
  await expect(
    page.getByRole('button', {name: 'Move Charlie to end'}),
  ).toBeFocused();
  await expect(rows.last()).toHaveAttribute('tabindex', '0');
});

test('a cell widget that moves its own stop stays out of the Tab order', async ({
  page,
}) => {
  await openStory(page, 'with-segmented-control');
  await addNeighbours(page);
  const edit = page.getByRole('radio', {name: 'Edit Charlie'});
  await edit.click();
  await expect(edit).toHaveAttribute('aria-checked', 'true');
  await expect(edit).toHaveAttribute('tabindex', '-1');
  await expect(page.getByRole('radio', {name: 'View Charlie'})).toHaveAttribute(
    'tabindex',
    '-1',
  );

  // Tab from another row's stop leaves the table, and Shift+Tab comes back.
  await page.locator('#storybook-root tbody tr').first().focus();
  await page.keyboard.press('Tab');
  expect(await focused(page)).toBe('button:After');
  await page.keyboard.press('Shift+Tab');
  expect(await focused(page)).toBe('row:Alice Johnson');

  // The Right arrow reaches the chosen segment, and Escape returns to its row.
  await page.locator('#storybook-root tbody tr').nth(2).focus();
  await page.keyboard.press('ArrowRight');
  await expect(edit).toBeFocused();
  await page.keyboard.press('Escape');
  expect(await focused(page)).toBe('row:Charlie Brown');
});

test('a shadow root a cell attaches after mount loses its Tab stop', async ({
  page,
}) => {
  await openStory(page, 'with-late-shadow-root');
  await addNeighbours(page);
  const shareTabIndexes = async () =>
    page.evaluate(() =>
      Array.from(
        document.querySelectorAll('#storybook-root tbody tr td span'),
        host =>
          host.shadowRoot?.querySelector('button')?.getAttribute('tabindex'),
      ),
    );
  expect((await shareTabIndexes()).length).toBe(5);

  // Tab into the grid, then Tab again: focus leaves the table instead of
  // landing on a share button in another row.
  await page.getByRole('button', {name: 'Before'}).focus();
  await page.keyboard.press('Tab');
  expect(await focused(page)).toBe('row:Alice Johnson');
  expect(await shareTabIndexes()).toEqual(['-1', '-1', '-1', '-1', '-1']);
  await page.keyboard.press('Tab');
  expect(await focused(page)).toBe('button:After');
  await page.keyboard.press('Shift+Tab');
  expect(await focused(page)).toBe('row:Alice Johnson');
});

test('Shift+Tab into the grid past a late shadow root lands on the stop row', async ({
  page,
}) => {
  await openStory(page, 'with-late-shadow-root');
  await addNeighbours(page);
  await page.getByRole('button', {name: 'After'}).focus();
  await page.keyboard.press('Shift+Tab');
  expect(await focused(page)).toBe('row:Alice Johnson');
  await page.keyboard.press('Tab');
  expect(await focused(page)).toBe('button:After');
});

test('the Right arrow skips a shadow root control under a hidden wrapper', async ({
  page,
}) => {
  await openStory(page, 'with-hidden-shadow-control');
  await page.locator('#storybook-root tbody tr').first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', {name: 'Open Alice'})).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  expect(await focused(page)).toBe('row:Alice Johnson');
});

test('a segmented control held above the Table keeps its chosen stop', async ({
  page,
}) => {
  await openStory(page, 'with-controlled-segmented-control');
  await addNeighbours(page);
  const edit = page.getByRole('radio', {name: 'Edit Charlie'});
  await edit.click();
  await expect(edit).toHaveAttribute('aria-checked', 'true');
  await expect(edit).toHaveAttribute('tabindex', '-1');
  await expect(page.getByRole('radio', {name: 'View Charlie'})).toHaveAttribute(
    'tabindex',
    '-1',
  );
  await page.locator('#storybook-root tbody tr').first().focus();
  await page.keyboard.press('Tab');
  expect(await focused(page)).toBe('button:After');
  await page.locator('#storybook-root tbody tr').nth(2).focus();
  await page.keyboard.press('ArrowRight');
  await expect(edit).toBeFocused();
});
