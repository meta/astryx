// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SelectableCardGroupClear.a11y.browser.spec.ts
 * @input Storybook story core-selectablecardgroup--single-clearable
 * @output Real keyboard and pointer proof, in each browser the a11y config
 *   runs, that a type="singleClearable" group clears the chosen card on a
 *   click or Space, never on Enter or the arrows, and stays one Tab stop
 *   after a clear
 * @position jsdom has no native radio keyboard or Tab order.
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

async function checkedName(page: Page): Promise<string | null> {
  return page
    .locator('#storybook-root input[type="radio"]:checked')
    .getAttribute('aria-label');
}

async function focusedName(page: Page): Promise<string | null> {
  return page.evaluate(
    () => document.activeElement?.getAttribute('aria-label') ?? null,
  );
}

test.describe('type="singleClearable" (spec:AST-144 FR1–FR3)', () => {
  async function openClearable(page: Page): Promise<void> {
    await page.goto(
      `${storybook.origin}/iframe.html?id=core-selectablecardgroup--single-clearable&viewMode=story`,
      {waitUntil: 'load'},
    );
    await page.getByRole('radiogroup', {name: 'Plan'}).waitFor();
  }
  const checked = (page: Page) =>
    page.locator('#storybook-root input[type="radio"]:checked');

  test('a click on the chosen card clears it; a click on another picks it', async ({
    page,
  }) => {
    await openClearable(page);
    expect(await checkedName(page)).toBe('Basic');
    await page.getByText('Basic', {exact: true}).click();
    await expect(checked(page)).toHaveCount(0);
    await page.getByText('Pro', {exact: true}).click();
    expect(await checkedName(page)).toBe('Pro');
  });

  test('a held Space clears the chosen radio once and does not pick it back', async ({
    page,
  }) => {
    await openClearable(page);
    await page.getByRole('radio', {name: 'Basic'}).focus();
    // A second keyboard.down() on a held key sends a trusted repeat keydown.
    for (let press = 0; press < 6; press++) {
      await page.keyboard.down(' ');
    }
    await page.keyboard.up(' ');
    await expect(checked(page)).toHaveCount(0);
  });

  test('Space on the chosen radio clears it and keeps focus there; Enter and the arrows never clear', async ({
    page,
  }) => {
    await openClearable(page);
    const basic = page.getByRole('radio', {name: 'Basic'});
    await basic.focus();
    await page.keyboard.press('Enter');
    expect(await checkedName(page)).toBe('Basic');
    await page.keyboard.press('Space');
    await expect(checked(page)).toHaveCount(0);
    expect(await focusedName(page)).toBe('Basic');
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => checkedName(page)).toBe('Pro');
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => checkedName(page)).toBe('Team');
  });

  test('after a clear the radios are one Tab stop, and Shift+Tab leaves them in one press', async ({
    page,
  }) => {
    await openClearable(page);
    await page.evaluate(() => {
      const before = document.createElement('button');
      before.textContent = 'before';
      const after = document.createElement('button');
      after.textContent = 'after';
      const root = document.getElementById('storybook-root');
      root?.before(before);
      root?.after(after);
    });
    await page.getByRole('radio', {name: 'Pro'}).focus();
    await page.keyboard.press('Space');
    await expect.poll(async () => checkedName(page)).toBe('Pro');
    await page.keyboard.press('Space');
    await expect(checked(page)).toHaveCount(0);
    const active = async () =>
      page.evaluate(
        () =>
          document.activeElement?.getAttribute('aria-label') ??
          document.activeElement?.textContent ??
          null,
      );
    await page.keyboard.press('Tab');
    expect(await active()).toBe('after');
    await page.keyboard.press('Shift+Tab');
    expect(await active()).not.toBe('after');
    await page.keyboard.press('Shift+Tab');
    expect(await active()).toBe('before');
    await page.keyboard.press('Tab');
    expect(await active()).toBe('Basic');
    await page.getByRole('radio', {name: 'Team'}).focus();
    await page.keyboard.press('Shift+Tab');
    expect(await active()).toBe('before');
  });
});
