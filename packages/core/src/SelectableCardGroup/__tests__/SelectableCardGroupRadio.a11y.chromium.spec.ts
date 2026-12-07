// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SelectableCardGroupRadio.a11y.chromium.spec.ts
 * @input Uses Playwright and the a11y-spec Storybook server
 * @output Real-browser keyboard checks for a single-choice SelectableCardGroup
 * @position Its cards are native radios with one name, so they form a native
 * radio group: one tab stop on the checked card, arrow keys that move and select
 * with wrapping, Space on a focused card, and a click that never deselects.
 * jsdom has no native radio-group keyboard, so only a real engine shows it.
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

const STORY = 'core-selectablecardgroup--single-choice';

async function open(page: Page): Promise<void> {
  await page.goto(
    `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`,
    {waitUntil: 'load'},
  );
  await page.getByRole('radiogroup', {name: 'Plan'}).waitFor();
}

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

test.describe('SelectableCardGroup, single choice', () => {
  test('is a named radio group of native radios', async ({page}) => {
    await open(page);
    const group = page.getByRole('radiogroup', {name: 'Plan'});
    await expect(group.getByRole('radio')).toHaveCount(3);
    await expect(page.getByRole('checkbox')).toHaveCount(0);
    await expect(page.getByRole('radio', {name: 'Basic'})).toBeChecked();
  });

  test('one tab stop on the checked card; arrows move and select, wrapping', async ({
    page,
  }) => {
    await open(page);
    await page.getByText('Pro', {exact: true}).click();
    expect(await checkedName(page)).toBe('Pro');
    await page.evaluate(() => {
      (document.activeElement as HTMLElement | null)?.blur();
    });
    await page.keyboard.press('Tab');
    expect(await focusedName(page)).toBe('Pro');
    await page.keyboard.press('Tab');
    expect(['Basic', 'Pro', 'Team']).not.toContain(await focusedName(page));
    await page.keyboard.press('Shift+Tab');
    expect(await focusedName(page)).toBe('Pro');

    await page.keyboard.press('ArrowRight');
    expect(await focusedName(page)).toBe('Team');
    expect(await checkedName(page)).toBe('Team');
    await page.keyboard.press('ArrowRight');
    expect(await focusedName(page)).toBe('Basic');
    expect(await checkedName(page)).toBe('Basic');
    await page.keyboard.press('ArrowLeft');
    expect(await checkedName(page)).toBe('Team');
  });

  test('with none chosen, Tab lands on the first card and checks nothing', async ({
    page,
  }) => {
    await page.goto(
      `${storybook.origin}/iframe.html?id=core-selectablecardgroup--vertical&viewMode=story`,
      {waitUntil: 'load'},
    );
    await page.getByRole('radiogroup', {name: 'Plan'}).waitFor();
    const checked = page.locator('#storybook-root input[type="radio"]:checked');
    await expect(checked).toHaveCount(0);
    await page.keyboard.press('Tab');
    expect(await focusedName(page)).toBe('Basic');
    await expect(checked).toHaveCount(0);
    await page.keyboard.press('ArrowDown');
    expect(await focusedName(page)).toBe('Pro');
    expect(await checkedName(page)).toBe('Pro');
  });

  test('with none chosen, a re-render while a card has focus adds no Tab stop', async ({
    page,
  }) => {
    await page.goto(
      `${storybook.origin}/iframe.html?id=core-selectablecardgroup--vertical&viewMode=story`,
      {waitUntil: 'load'},
    );
    const group = page.getByRole('radiogroup', {name: 'Plan'});
    await group.waitFor();
    await page.keyboard.press('Tab');
    expect(await focusedName(page)).toBe('Basic');
    // A React commit writes each radio's name again. With none checked,
    // Chromium then stops the next Tab on the next radio.
    await page.evaluate(() => {
      for (const radio of document.querySelectorAll<HTMLInputElement>(
        '#storybook-root input[type="radio"]',
      )) {
        radio.setAttribute('name', radio.name);
      }
    });
    await page.keyboard.press('Tab');
    expect(
      await group.evaluate(element => element.contains(document.activeElement)),
    ).toBe(false);
  });

  test('Space selects the focused card; a click on the chosen card keeps it', async ({
    page,
  }) => {
    await open(page);
    await page.getByRole('radio', {name: 'Team'}).focus();
    await page.keyboard.press('Space');
    expect(await checkedName(page)).toBe('Team');
    await page.getByText('Team', {exact: true}).click();
    expect(await checkedName(page)).toBe('Team');
    await page.getByText('Basic', {exact: true}).click();
    expect(await checkedName(page)).toBe('Basic');
  });
});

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

test('two groups that share an htmlName in separate forms stay separate', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-selectablecardgroup--two-forms-shared-name&viewMode=story`,
    {waitUntil: 'load'},
  );
  await page.getByRole('radiogroup', {name: 'Second plan'}).waitFor();
  await expect(page.getByRole('radio', {name: 'First Pro'})).toBeChecked();
  await expect(page.getByRole('radio', {name: 'Second Team'})).toBeChecked();
  await page.getByRole('radio', {name: 'Second Team'}).focus();
  await page.keyboard.press('ArrowRight');
  // The arrow wraps inside the second group and leaves the first alone.
  await expect(page.getByRole('radio', {name: 'Second Basic'})).toBeChecked();
  await expect(page.getByRole('radio', {name: 'First Pro'})).toBeChecked();
  const submitted = await page.evaluate(() =>
    Array.from(document.querySelectorAll('form')).map(form =>
      Array.from(new FormData(form).entries()).map(
        ([k, v]) => `${k}=${typeof v === 'string' ? v : v.name}`,
      ),
    ),
  );
  expect(submitted).toEqual([['plan=pro'], ['plan=basic']]);
});
