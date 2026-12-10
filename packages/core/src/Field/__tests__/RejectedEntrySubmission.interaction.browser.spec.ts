// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file RejectedEntrySubmission.interaction.browser.spec.ts
 * @input The built "In A Form" stories of NumberInput and TimeInput: one
 *   field, a Save button, and a count of the form's submissions
 * @output Proof in a browser that a rejected entry stops a native submission,
 *   that after a person's press or Enter the field cancels the browser's
 *   report and takes focus, that a script call keeps the browser's report,
 *   and that a valid entry and a noValidate form submit
 * @position Interaction tests of Field/useRejectedEntryValidity.ts through
 *   NumberInput.tsx and TimeInput.tsx, run by `pnpm test:interaction`
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

const members = [
  {
    name: 'NumberInput',
    story: 'core-numberinput--in-a-form',
    role: 'spinbutton',
    label: 'Seats',
    rejected: '1.5',
    valid: '7',
    message: 'Invalid number',
  },
  {
    name: 'TimeInput',
    story: 'core-timeinput--in-a-form&args=presentation:text-input',
    role: 'textbox',
    label: 'Start time',
    rejected: '25:99',
    valid: '2:30 PM',
    message: 'Invalid time',
  },
] as const;

/** Records whether each `invalid` event of the page was canceled. */
async function recordInvalid(page: Page): Promise<() => Promise<boolean[]>> {
  await page.evaluate(() => {
    const events: Event[] = [];
    document.addEventListener('invalid', event => events.push(event), true);
    Object.assign(window, {invalidEvents: events});
  });
  return async () =>
    page.evaluate(() =>
      (window as unknown as {invalidEvents: Event[]}).invalidEvents.map(
        event => event.defaultPrevented,
      ),
    );
}

for (const member of members) {
  test.describe(`${member.name}: a rejected entry in a native form`, () => {
    test.beforeEach(async ({page}) => {
      await page.goto(
        `${storybook()}/iframe.html?id=${member.story}&viewMode=story`,
      );
    });
    const field = (page: Page) =>
      page.getByRole(member.role, {name: member.label});
    const submissions = (page: Page) => page.locator('output');

    test('Enter and a press on Save submit nothing, cancel the browser report, and leave focus in the field', async ({
      page,
    }) => {
      const canceled = await recordInvalid(page);
      await field(page).pressSequentially(member.rejected);
      await field(page).press('Enter');
      await expect(page.getByText(member.message).first()).toBeVisible();
      expect(await canceled()).toEqual([true]);

      await page.getByRole('button', {name: 'Save'}).click();
      await expect(field(page)).toBeFocused();
      expect(await canceled()).toEqual([true, true]);
      await expect(submissions(page)).toHaveText('Submissions: 0');
    });

    test('Enter again repeats the message through the alert of the field', async ({
      page,
    }) => {
      const alert = field(page).locator(
        'xpath=following-sibling::*[@role="alert"]',
      );
      await field(page).pressSequentially(member.rejected);
      await field(page).press('Enter');
      await expect(alert).toHaveText('');
      await field(page).press('Enter');
      await expect(alert).toHaveText(member.message);
    });

    test('requestSubmit() stops at the submit event for an entry that is not committed', async ({
      page,
    }) => {
      const canceled = await recordInvalid(page);
      await field(page).pressSequentially(member.rejected);
      await page.evaluate(() =>
        document.querySelector('form')?.requestSubmit(),
      );
      await expect(page.getByText(member.message).first()).toBeVisible();
      expect(await canceled()).toEqual([]);
      await expect(submissions(page)).toHaveText('Submissions: 0');
    });

    test('a script reportValidity() in another task keeps the browser report', async ({
      page,
    }) => {
      await field(page).pressSequentially(member.rejected);
      await page.getByRole('button', {name: 'Save'}).focus();
      const canceled = await recordInvalid(page);
      const isValid = await page.evaluate(
        async () =>
          new Promise(resolve =>
            setTimeout(
              () => resolve(document.querySelector('form')?.reportValidity()),
              0,
            ),
          ),
      );
      expect(isValid).toBe(false);
      expect(await canceled()).toEqual([false]);
      await expect(field(page)).toBeFocused();
    });

    test('a valid entry submits, and a noValidate form submits a rejected one', async ({
      page,
    }) => {
      await field(page).pressSequentially(member.valid);
      await field(page).press('Enter');
      await expect(submissions(page)).toHaveText('Submissions: 1');

      await field(page).fill(member.rejected);
      await page.evaluate(() => {
        (document.querySelector('form') as HTMLFormElement).noValidate = true;
      });
      await field(page).press('Enter');
      await expect(submissions(page)).toHaveText('Submissions: 2');
      expect(
        await field(page).evaluate(
          (input: HTMLInputElement) => input.validationMessage,
        ),
      ).toBe(member.message);
    });
  });
}
