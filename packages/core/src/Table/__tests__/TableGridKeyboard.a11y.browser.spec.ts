// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Table/|apps/storybook/stories/TableGrid\.stories)

/**
 * @file TableGridKeyboard.a11y.browser.spec.ts
 * @input Built TableGrid stories, native focus, keyboard and layout
 * @output Real-browser evidence for the grid module's one Tab stop, row and
 *   control keys, Page keys by the rows on screen, RTL, focus across reorder,
 *   cell widgets that move their own stop, shadow roots, and controls that
 *   cannot take focus
 * @position Grid module keyboard walk; runs in every browser project that
 *   takes cross-browser specs
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import {
  addNeighbours,
  focused,
  openStory,
  serveTableGridStories,
} from './tableGridStories';

serveTableGridStories();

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

test('a control moved out of the grid regains its native Tab stop', async ({
  page,
}) => {
  await openStory(page, 'default');
  await addNeighbours(page);
  const edit = page.getByRole('button', {name: 'Edit Bob'});
  await expect(edit).toHaveAttribute('tabindex', '-1');
  const after = await page.getByRole('button', {name: 'After'}).elementHandle();
  if (after == null) {
    throw new Error('The After button is missing');
  }
  await edit.evaluate((button, neighbour) => neighbour.before(button), after);
  await expect(edit).not.toHaveAttribute('tabindex');

  await page.getByRole('button', {name: 'Before'}).focus();
  await page.keyboard.press('Tab');
  expect(await focused(page)).toBe('row:Alice Johnson');
  await page.keyboard.press('Tab');
  await expect(edit).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', {name: 'After'})).toBeFocused();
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

test('Enter outside the grid that mounts a focused field in a row leaves focus there', async ({
  page,
}) => {
  await openStory(page, 'with-rename-field');
  await page.getByRole('button', {name: 'Rename Bob'}).focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('textbox', {name: 'New name for Bob'}),
  ).toBeFocused();
});

test('the Right arrow skips a control inside a closed details element', async ({
  page,
}) => {
  await openStory(page, 'with-collapsed-details');
  await page.locator('#storybook-root tbody tr').first().focus();
  await page.keyboard.press('ArrowRight');
  expect(await focused(page)).toBe('summary:More');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', {name: 'Open Alice'})).toBeFocused();
});
