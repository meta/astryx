// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Table/|apps/storybook/stories/TableSelection\.stories)

/**
 * @file TableSingleSelection.a11y.chromium.spec.ts
 * @input Built SingleSelection story, native radio groups, keyboard and focus
 * @output Real-browser evidence for single selection: one radio group, one
 *   Tab stop, arrow keys that move the choice, names and the focus ring
 * @position Selection plugin browser tests; native radio behavior needs a
 *   real engine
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

async function openSingleSelection(page: Page, story = 'single-selection') {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-tableselection--${story}&viewMode=story`,
  );
  await expect(page.locator('#storybook-root tbody tr').first()).toBeVisible();
}

test('each selectable row has a named radio, and the header has none', async ({
  page,
}) => {
  await openSingleSelection(page);
  const table = page.getByRole('table', {name: 'Reviewers'});
  await expect(table.getByRole('checkbox')).toHaveCount(0);
  await expect(table.getByRole('radio', {name: 'Select Alice'})).toBeVisible();
  const diana = table.getByRole('radio', {name: 'Select Diana'});
  await expect(diana).toHaveAttribute('aria-disabled', 'true');
  await expect(diana).not.toHaveAttribute('disabled');
  const header = table.getByRole('columnheader').first();
  await expect(header).toHaveAccessibleName('Selection');
  await expect(header.getByRole('radio')).toHaveCount(0);
});

test('Tab reaches the radio group once, and the arrow keys move the choice', async ({
  page,
}) => {
  await openSingleSelection(page);
  const table = page.getByRole('table', {name: 'Reviewers'});
  await page.evaluate(() => {
    const root = document.querySelector('#storybook-root');
    const before = document.createElement('button');
    before.textContent = 'Before';
    const after = document.createElement('button');
    after.textContent = 'After';
    root?.prepend(before);
    root?.append(after);
  });
  await page.getByRole('button', {name: 'Before'}).focus();
  await page.keyboard.press('Tab');
  await expect(table.getByRole('radio', {name: 'Select Alice'})).toBeFocused();
  await page.keyboard.press('ArrowDown');
  const bob = table.getByRole('radio', {name: 'Select Bob'});
  await expect(bob).toBeFocused();
  await expect(bob).toBeChecked();
  await expect(page.locator('#storybook-root tbody tr').nth(1)).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.keyboard.press('ArrowDown');
  await expect(
    table.getByRole('radio', {name: 'Select Charlie'}),
  ).toBeChecked();
  await expect(bob).not.toBeChecked();
  await expect(
    page.locator('#storybook-root tbody tr').nth(1),
  ).not.toHaveAttribute('aria-selected');
  // Diana's row is locked: the arrow reaches her radio, which takes focus but
  // not the choice.
  await page.keyboard.press('ArrowDown');
  const diana = table.getByRole('radio', {name: 'Select Diana'});
  await expect(diana).toBeFocused();
  await expect(diana).not.toBeChecked();
  await expect(
    table.getByRole('radio', {name: 'Select Charlie'}),
  ).toBeChecked();
  await page.keyboard.press('ArrowDown');
  await expect(table.getByRole('radio', {name: 'Select Eve'})).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', {name: 'After'})).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(table.getByRole('radio', {name: 'Select Eve'})).toBeFocused();
});

test('grid arrows leave the radio choice to Space', async ({page}) => {
  await openSingleSelection(page, 'single-selection-grid');
  const grid = page.getByRole('grid', {name: 'Reviewers'});
  const radios = grid.getByRole('radio');
  await expect(radios).toHaveCount(5);
  for (const radio of await radios.all()) {
    await expect(radio).toHaveAttribute('tabindex', '-1');
  }
  const alice = grid.getByRole('radio', {name: 'Select Alice'});
  const bob = grid.getByRole('radio', {name: 'Select Bob'});
  await alice.focus();
  await page.keyboard.press('Space');
  await expect(alice).toBeChecked();
  await page.keyboard.press('ArrowDown');
  await expect(grid.locator('tbody tr').nth(1)).toBeFocused();
  await expect(alice).toBeChecked();
  await expect(bob).not.toBeChecked();
  await page.keyboard.press('ArrowRight');
  await expect(bob).toBeFocused();
  await page.keyboard.press('Space');
  await expect(bob).toBeChecked();
  await expect(alice).not.toBeChecked();
});

test('a keyboard-focused radio draws the indicator ring, and a click selects one row', async ({
  page,
}) => {
  await openSingleSelection(page);
  const table = page.getByRole('table', {name: 'Reviewers'});
  await table.getByRole('radio', {name: 'Select Alice'}).focus();
  await page.keyboard.press('ArrowDown');
  const ring = await page.evaluate(() => {
    const input = document.activeElement as HTMLInputElement;
    const indicator = input.parentElement?.querySelector(
      '.astryx-radio-indicator',
    );
    const style = getComputedStyle(indicator as Element);
    return {
      name: input.getAttribute('aria-label'),
      outline: style.outlineStyle,
    };
  });
  expect(ring.name).toBe('Select Bob');
  expect(ring.outline).not.toBe('none');

  await table.getByRole('radio', {name: 'Select Eve'}).click();
  await expect(table.getByRole('radio', {name: 'Select Eve'})).toBeChecked();
  await expect(table.getByRole('radio', {checked: true})).toHaveCount(1);
});

test('inside a form the radios stay one group, a locked radio included', async ({
  page,
}) => {
  await openSingleSelection(page, 'single-selection-in-form');
  const table = page.getByRole('table', {name: 'Reviewers'});
  await table.getByRole('radio', {name: 'Select Charlie'}).focus();
  await page.keyboard.press('ArrowDown');
  const diana = table.getByRole('radio', {name: 'Select Diana'});
  await expect(diana).toBeFocused();
  await expect(diana).not.toBeChecked();
  await page.keyboard.press('ArrowDown');
  await expect(table.getByRole('radio', {name: 'Select Eve'})).toBeChecked();
  // One group is one Tab stop: Shift+Tab leaves the radios.
  await page.keyboard.press('Shift+Tab');
  expect(
    await page.evaluate(
      () => (document.activeElement as HTMLInputElement | null)?.type,
    ),
  ).not.toBe('radio');
  expect(
    await page.evaluate(() =>
      Array.from(
        document.querySelectorAll<HTMLInputElement>(
          '#storybook-root input[type="radio"]',
        ),
      ).every(radio => radio.form === null),
    ),
  ).toBe(true);
});
