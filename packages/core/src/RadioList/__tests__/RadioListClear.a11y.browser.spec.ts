// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/RadioList/|packages/core/src/utils/clearableRadioKey|apps/storybook/stories/RadioList\.stories)

/**
 * @file RadioListClear.a11y.browser.spec.ts
 * @input Storybook story core-radiolist--clearable: a clearable RadioList
 *   between two buttons
 * @output Real keyboard and pointer proof, in each browser the a11y config
 *   runs, that the checked radio clears on Space and a click, never on Enter,
 *   the arrows or a held Space's repeats, and that the group stays one Tab
 *   stop after a clear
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

async function openStory(page: Page, id: string): Promise<void> {
  await page.goto(`${storybook.origin}/iframe.html?id=${id}&viewMode=story`, {
    waitUntil: 'load',
  });
  await expect(page.getByRole('radio', {name: 'Email'})).toBeVisible();
}

test.describe('RadioList isClearable', () => {
  const STORY = 'core-radiolist--clearable';

  test('Space on the checked radio clears it; Enter and the arrows never clear', async ({
    page,
  }) => {
    await openStory(page, STORY);
    const sms = page.getByRole('radio', {name: 'SMS'});
    await sms.focus();
    await page.keyboard.press('Enter');
    await expect(sms).toBeChecked();
    await page.keyboard.press('Space');
    await expect(sms).not.toBeChecked();
    await expect(page.locator('input[type="radio"]:checked')).toHaveCount(0);
    await expect(sms).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(
      page.getByRole('radio', {name: 'Push notification'}),
    ).toBeChecked();
  });

  test('a click on the checked radio clears it, and the group stays a radio group', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await page.getByText('SMS', {exact: true}).click();
    await expect(page.locator('input[type="radio"]:checked')).toHaveCount(0);
    await expect(
      page.getByRole('radiogroup', {name: 'Notifications'}).getByRole('radio'),
    ).toHaveCount(3);
  });

  test('after a clear, Tab stops on the radios once and Shift+Tab leaves them in one press', async ({
    page,
  }) => {
    await openStory(page, STORY);
    const sms = page.getByRole('radio', {name: 'SMS'});
    await sms.focus();
    await page.keyboard.press('Space');
    await expect(sms).not.toBeChecked();
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('button', {name: 'Before'})).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('radio', {name: 'Email'})).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', {name: 'After'})).toBeFocused();
  });
  test('a held Space clears once and does not pick the radio back', async ({
    page,
  }) => {
    await openStory(page, STORY);
    const sms = page.getByRole('radio', {name: 'SMS'});
    await sms.focus();
    // A second keyboard.down() on a held key sends a trusted repeat keydown.
    for (let press = 0; press < 6; press++) {
      await page.keyboard.down(' ');
    }
    await page.keyboard.up(' ');
    await expect(sms).not.toBeChecked();
    await expect(page.locator('input[type="radio"]:checked')).toHaveCount(0);
  });
  for (const how of ['Space', 'a click', 'a click on its label'] as const) {
    test(`after ${how} clears, Tab and Shift+Tab enter on the first radio`, async ({
      page,
    }) => {
      await openStory(page, STORY);
      const sms = page.getByRole('radio', {name: 'SMS'});
      if (how === 'Space') {
        await sms.focus();
        await page.keyboard.press('Space');
      } else if (how === 'a click') {
        await sms.click();
      } else {
        await page.getByText('SMS', {exact: true}).click();
      }
      await expect(page.locator('input[type="radio"]:checked')).toHaveCount(0);
      await page.keyboard.press('Tab');
      await expect(page.getByRole('button', {name: 'After'})).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(page.getByRole('radio', {name: 'Email'})).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(page.getByRole('button', {name: 'Before'})).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(page.getByRole('radio', {name: 'Email'})).toBeFocused();
    });
  }

  test('script focus on the first radio from a control below stays there', async ({
    page,
  }) => {
    await openStory(page, STORY);
    const sms = page.getByRole('radio', {name: 'SMS'});
    await sms.focus();
    await page.keyboard.press('Space');
    await page.getByRole('button', {name: 'After'}).focus();
    await page.getByRole('radio', {name: 'Email'}).focus();
    await expect(page.getByRole('radio', {name: 'Email'})).toBeFocused();
  });
  test('after a clear, a new pick on another radio is the Tab stop again', async ({
    page,
  }) => {
    await openStory(page, STORY);
    const sms = page.getByRole('radio', {name: 'SMS'});
    await sms.focus();
    await page.keyboard.press('Space');
    await page.getByRole('radio', {name: 'Push notification'}).click();
    await page.getByRole('button', {name: 'Before'}).focus();
    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('radio', {name: 'Push notification'}),
    ).toBeFocused();
  });
});
