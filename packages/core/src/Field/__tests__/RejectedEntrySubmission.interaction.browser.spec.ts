// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file RejectedEntrySubmission.interaction.browser.spec.ts
 * @input The built "In A Form" stories of NumberInput, TimeInput, DateInput,
 *   and DateTimeInput: one field, a second field (in an InputGroup where the
 *   input is InputGroup-compatible), a Save button, and a count of the
 *   form's submissions
 * @output Proof in a browser that a rejected entry stops a native submission,
 *   that after a person's press or Enter the field cancels the browser's
 *   report and the first rejected field takes focus, that a script call
 *   keeps the browser's report, also in a handler of the press, that one
 *   press announces once, and that a valid entry, a noValidate form, and
 *   form.submit() submit
 * @position Interaction tests of Field/useRejectedEntryValidity.ts through
 *   NumberInput.tsx, TimeInput.tsx, DateInput.tsx, and DateTimeInput.tsx, run
 *   by `pnpm test:interaction`
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

interface Member {
  name: string;
  story: string;
  role: 'spinbutton' | 'textbox' | 'combobox';
  label: string;
  rejected: string;
  valid: string;
  message: string;
  /** The name that the story's field posts its text under, when it has one. */
  posted: string | null;
  /**
   * The field holds back the Enter that commits typed text, so that Enter
   * starts no submission. An Enter after accepted text, or after kept
   * unreadable text, starts one.
   */
  holdsEnterBack?: boolean;
  /** The field is not InputGroup-compatible; its story has two plain fields. */
  isOutsideGroups?: boolean;
}

const members: ReadonlyArray<Member> = [
  {
    name: 'NumberInput',
    story: 'core-numberinput--in-a-form',
    role: 'spinbutton',
    label: 'Seats',
    rejected: '1.5',
    valid: '7',
    message: 'Invalid number',
    posted: 'seats',
  },
  {
    name: 'TimeInput',
    story: 'core-timeinput--in-a-form&args=presentation:text-input',
    role: 'textbox',
    label: 'Start time',
    rejected: '25:99',
    valid: '2:30 PM',
    message: 'Invalid time',
    // TimeInput types no `name` prop, so its story posts no time.
    posted: null,
  },
  {
    name: 'DateInput',
    story: 'core-dateinput--in-a-form&args=presentation:popover',
    role: 'combobox',
    label: 'Start date',
    rejected: 'tomorrowish',
    valid: '01/15/2024',
    message: 'Invalid date',
    posted: null,
    holdsEnterBack: true,
  },
  {
    name: 'DateTimeInput date segment',
    story: 'core-datetimeinput--in-a-form&args=presentation:popover',
    role: 'combobox',
    label: 'Starts',
    rejected: 'tomorrowish',
    valid: '01/15/2024',
    message: 'Invalid date',
    posted: null,
    holdsEnterBack: true,
    isOutsideGroups: true,
  },
  {
    name: 'DateTimeInput time segment',
    story: 'core-datetimeinput--in-a-form&args=presentation:popover',
    role: 'textbox',
    label: 'Starts time',
    rejected: '25:99',
    valid: '2:30 PM',
    message: 'Invalid time',
    posted: null,
    isOutsideGroups: true,
  },
];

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

/** Waits until a render that follows the latest event is in the page. */
async function settle(page: Page): Promise<void> {
  await page.evaluate(
    async () =>
      new Promise<void>(resolve => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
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
    const groupedField = (page: Page) => page.getByRole(member.role).nth(1);
    const save = (page: Page) => page.getByRole('button', {name: 'Save'});
    const submissions = (page: Page) => page.locator('output');
    /** Starts a submission with Enter in the field. */
    const submitWithEnter = async (page: Page) => {
      if (member.holdsEnterBack) {
        await field(page).press('Enter');
      }
      await field(page).press('Enter');
    };
    const alertText = async (input: ReturnType<typeof field>) =>
      input
        .locator('xpath=following-sibling::*[@role="alert"]')
        .evaluate(alert => alert.textContent);
    /** The address of the story with more of its args set. */
    const storyWith = (args: string) => {
      const story = member.story.includes('&args=')
        ? `${member.story};${args}`
        : `${member.story}&args=${args}`;
      return `${storybook()}/iframe.html?id=${story}&viewMode=story`;
    };
    /** The status of the InputGroup, which says a grouped field's rejection. */
    const groupStatus = (page: Page) =>
      page.locator('.astryx-field-status', {hasText: member.message});

    const enterAndPressTitle = member.holdsEnterBack
      ? 'Enter commits and starts no submission; a press on Save submits nothing, cancels the browser report, and leaves focus in the field'
      : 'Enter and a press on Save submit nothing, cancel the browser report, and leave focus in the field';
    test(enterAndPressTitle, async ({page}) => {
      const canceled = await recordInvalid(page);
      await field(page).pressSequentially(member.rejected);
      await field(page).press('Enter');
      await expect(page.getByText(member.message).first()).toBeVisible();
      // An Enter that the field holds back validates nothing.
      const afterEnter = member.holdsEnterBack ? [] : [true];
      expect(await canceled()).toEqual(afterEnter);

      await save(page).click();
      await expect(field(page)).toBeFocused();
      expect(await canceled()).toEqual([...afterEnter, true]);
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

    test('a press on Save with an entry that is not committed stops the submission and returns focus to the field', async ({
      page,
    }) => {
      const canceled = await recordInvalid(page);
      await field(page).pressSequentially(member.rejected);
      await save(page).click();
      await expect(field(page)).toBeFocused();
      expect(await canceled()).toEqual([true]);
      await expect(page.getByText(member.message).first()).toBeVisible();
      await expect(submissions(page)).toHaveText('Submissions: 0');
    });

    test('with two rejected fields, focus moves to the first, then to the second once the first is valid', async ({
      page,
    }) => {
      await field(page).pressSequentially(member.rejected);
      await groupedField(page).pressSequentially(member.rejected);
      await save(page).click();
      await expect(field(page)).toBeFocused();

      await field(page).fill(member.valid);
      await save(page).click();
      await expect(groupedField(page)).toBeFocused();
      await expect(submissions(page)).toHaveText('Submissions: 0');
    });

    test('inside an InputGroup, a press on Save after Tab revealed the rejection moves focus and repeats nothing', async ({
      page,
    }) => {
      test.skip(member.isOutsideGroups === true, 'not InputGroup-compatible');
      const grouped = groupedField(page);
      await grouped.pressSequentially(member.rejected);
      await grouped.press('Tab');
      await expect(save(page)).toBeFocused();
      // The group's status says the rejection that Tab revealed.
      await expect(groupStatus(page)).toBeVisible();
      expect(await alertText(grouped)).toBe('');

      await save(page).click();
      await expect(grouped).toBeFocused();
      // The group's status describes the field, so the alert repeats nothing.
      await settle(page);
      expect(await alertText(grouped)).toBe('');
      expect(
        await grouped.evaluate(
          (input: HTMLInputElement) => input.validationMessage,
        ),
      ).toBe(member.message);
    });

    test('inside an InputGroup, Space on Save after Tab revealed the rejection moves focus and repeats nothing', async ({
      page,
    }) => {
      test.skip(member.isOutsideGroups === true, 'not InputGroup-compatible');
      const grouped = groupedField(page);
      await grouped.pressSequentially(member.rejected);
      await grouped.press('Tab');
      await expect(save(page)).toBeFocused();
      // The group's status says the rejection that Tab revealed.
      await expect(groupStatus(page)).toBeVisible();
      expect(await alertText(grouped)).toBe('');

      await page.keyboard.press('Space');
      await expect(grouped).toBeFocused();
      // The group's status describes the field, so the alert repeats nothing.
      await settle(page);
      expect(await alertText(grouped)).toBe('');
      await expect(submissions(page)).toHaveText('Submissions: 0');
    });

    test('inside an InputGroup, a press on Save that takes no focus announces the message once', async ({
      page,
    }) => {
      test.skip(member.isOutsideGroups === true, 'not InputGroup-compatible');
      const grouped = groupedField(page);
      await grouped.pressSequentially(member.rejected);
      // Some engines leave a pressed button without focus: the field blurs
      // and no element takes focus.
      await save(page).evaluate((button: HTMLButtonElement) => {
        button.addEventListener('mousedown', event => {
          event.preventDefault();
          (document.activeElement as HTMLElement | null)?.blur();
        });
      });
      await save(page).click();
      await expect(grouped).toBeFocused();
      await settle(page);
      await expect(groupStatus(page)).toBeVisible();
      expect(await alertText(grouped)).toBe('');
      await expect(submissions(page)).toHaveText('Submissions: 0');
    });

    test('inside an InputGroup, Enter again in the field repeats the message through its alert', async ({
      page,
    }) => {
      test.skip(member.isOutsideGroups === true, 'not InputGroup-compatible');
      const grouped = groupedField(page);
      await grouped.pressSequentially(member.rejected);
      await grouped.press('Enter');
      await expect(groupStatus(page)).toBeVisible();
      expect(await alertText(grouped)).toBe('');
      // Focus does not move, so nothing reads the description again.
      await grouped.press('Enter');
      await expect
        .poll(async () => alertText(grouped))
        .toBe(`${member.message}\u00A0`);
      await expect(grouped).toBeFocused();
      await expect(submissions(page)).toHaveText('Submissions: 0');
    });

    test('inside an InputGroup that shows its own error message, a press on Save repeats the message of the field through its alert', async ({
      page,
    }) => {
      test.skip(member.isOutsideGroups === true, 'not InputGroup-compatible');
      await page.goto(storyWith('groupError:Fix+the+group'));
      const grouped = groupedField(page);
      await grouped.pressSequentially(member.rejected);
      await grouped.press('Tab');
      await expect(save(page)).toBeFocused();
      await expect(
        page.locator('.astryx-field-status', {hasText: 'Fix the group'}),
      ).toBeVisible();
      await expect.poll(async () => alertText(grouped)).toBe(member.message);

      await save(page).click();
      await expect(grouped).toBeFocused();
      await expect
        .poll(async () => alertText(grouped))
        .toBe(`${member.message}\u00A0`);
      await expect(submissions(page)).toHaveText('Submissions: 0');
    });

    test('inside an InputGroup, a field with its own error message repeats that message through its alert after a press on Save', async ({
      page,
    }) => {
      test.skip(member.isOutsideGroups === true, 'not InputGroup-compatible');
      await page.goto(storyWith('groupedFieldError:Fix+this+entry'));
      const grouped = groupedField(page);
      await grouped.pressSequentially(member.rejected);
      await grouped.press('Tab');
      await expect(save(page)).toBeFocused();
      await expect.poll(async () => alertText(grouped)).toBe(member.message);

      await save(page).click();
      await expect(grouped).toBeFocused();
      await expect
        .poll(async () => alertText(grouped))
        .toBe('Fix this entry\u00A0');
      expect(
        await grouped.evaluate(
          (input: HTMLInputElement) => input.validationMessage,
        ),
      ).toBe('Fix this entry');
      await expect(submissions(page)).toHaveText('Submissions: 0');
    });

    test('a checkValidity() call in a click handler on Save that prevents the default action moves no focus and repeats nothing', async ({
      page,
    }) => {
      test.skip(member.isOutsideGroups === true, 'not InputGroup-compatible');
      const grouped = groupedField(page);
      await grouped.pressSequentially(member.rejected);
      await grouped.press('Tab');
      await expect(save(page)).toBeFocused();
      // The group's status says the rejection that Tab revealed.
      await expect(groupStatus(page)).toBeVisible();
      expect(await alertText(grouped)).toBe('');

      await save(page).evaluate((button: HTMLButtonElement) => {
        button.addEventListener('click', event => {
          button.form?.checkValidity();
          event.preventDefault();
        });
      });
      const canceled = await recordInvalid(page);
      await save(page).click();
      await settle(page);
      expect(await canceled()).toEqual([false]);
      await expect(grouped).not.toBeFocused();
      expect(await alertText(grouped)).toBe('');
      await expect(submissions(page)).toHaveText('Submissions: 0');
    });

    test('a checkValidity() call in a click handler on Save moves no focus, and the submission then stops with focus in the field', async ({
      page,
    }) => {
      test.skip(member.isOutsideGroups === true, 'not InputGroup-compatible');
      const grouped = groupedField(page);
      await grouped.pressSequentially(member.rejected);
      await grouped.press('Tab');
      await expect(save(page)).toBeFocused();
      // The group's status says the rejection that Tab revealed.
      await expect(groupStatus(page)).toBeVisible();
      expect(await alertText(grouped)).toBe('');

      await grouped.evaluate((input: HTMLInputElement) => {
        const seen = {focusCount: 0, hadFocusAfterCall: false};
        Object.assign(window, {seen});
        input.addEventListener('focus', () => {
          seen.focusCount += 1;
        });
        const button = input.form?.querySelector('button[type="submit"]');
        button?.addEventListener('click', () => {
          input.form?.checkValidity();
          seen.hadFocusAfterCall = document.activeElement === input;
        });
      });
      const canceled = await recordInvalid(page);
      await save(page).click();
      await expect(grouped).toBeFocused();
      expect(await canceled()).toEqual([false, true]);
      expect(
        await page.evaluate(
          () =>
            (
              window as unknown as {
                seen: {focusCount: number; hadFocusAfterCall: boolean};
              }
            ).seen,
        ),
      ).toEqual({focusCount: 1, hadFocusAfterCall: false});
      // The group's status describes the field, so the alert repeats nothing.
      await settle(page);
      expect(await alertText(grouped)).toBe('');
      await expect(submissions(page)).toHaveText('Submissions: 0');
    });

    test('Enter repeats nothing when a click handler on Save calls checkValidity() and prevents the default action', async ({
      page,
    }) => {
      await field(page).pressSequentially(member.rejected);
      await field(page).press('Enter');
      await expect(page.getByText(member.message).first()).toBeVisible();
      // Enter in a field clicks the form's default button.
      await save(page).evaluate((button: HTMLButtonElement) => {
        button.addEventListener('click', event => {
          button.form?.checkValidity();
          event.preventDefault();
        });
      });
      const canceled = await recordInvalid(page);
      await field(page).press('Enter');
      await settle(page);
      expect(await canceled()).toEqual([false]);
      await expect(field(page)).toBeFocused();
      expect(await alertText(field(page))).toBe('');
    });

    test('a requestSubmit() call in a click handler keeps the browser report, on a button that is not a submit button and on Save', async ({
      page,
    }) => {
      await field(page).pressSequentially(member.rejected);
      await field(page).press('Enter');
      await expect(page.getByText(member.message).first()).toBeVisible();
      await page.evaluate(() => {
        const form = document.querySelector('form') as HTMLFormElement;
        const plain = document.createElement('button');
        plain.type = 'button';
        plain.textContent = 'Check';
        plain.addEventListener('click', () => form.requestSubmit());
        form.append(plain);
      });
      const canceled = await recordInvalid(page);
      await page.getByRole('button', {name: 'Check'}).click();
      await expect(field(page)).toBeFocused();
      expect(await canceled()).toEqual([false]);

      await save(page).evaluate((button: HTMLButtonElement) => {
        button.addEventListener('click', event => {
          event.preventDefault();
          button.form?.requestSubmit();
        });
      });
      await save(page).click();
      await expect(field(page)).toBeFocused();
      expect(await canceled()).toEqual([false, false]);
      await expect(submissions(page)).toHaveText('Submissions: 0');
    });

    test('form.submit() submits a rejected entry, and posts its typed text where the story names the field', async ({
      page,
    }) => {
      await field(page).pressSequentially(member.rejected);
      await field(page).press('Enter');
      await expect(page.getByText(member.message).first()).toBeVisible();
      await page.evaluate(() => document.querySelector('form')?.submit());
      // The submission replaces the story's query with what the form posts.
      await page.waitForURL(url =>
        member.posted == null
          ? !url.searchParams.has('id')
          : url.searchParams.get(member.posted) === member.rejected,
      );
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

    test("a script reportValidity() in a task after a person's submission keeps the browser report", async ({
      page,
    }) => {
      await field(page).pressSequentially(member.rejected);
      await field(page).press('Enter');
      await expect(page.getByText(member.message).first()).toBeVisible();
      await save(page).focus();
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

    test('a valid entry submits, and a noValidate form and a formNoValidate button submit a rejected one', async ({
      page,
    }) => {
      await field(page).pressSequentially(member.valid);
      await submitWithEnter(page);
      await expect(submissions(page)).toHaveText('Submissions: 1');

      await field(page).fill(member.rejected);
      await page.evaluate(() => {
        (document.querySelector('form') as HTMLFormElement).noValidate = true;
      });
      await submitWithEnter(page);
      await expect(submissions(page)).toHaveText('Submissions: 2');

      await page.evaluate(() => {
        (document.querySelector('form') as HTMLFormElement).noValidate = false;
      });
      await save(page).evaluate((button: HTMLButtonElement) => {
        button.formNoValidate = true;
      });
      await save(page).click();
      await expect(submissions(page)).toHaveText('Submissions: 3');
      expect(
        await field(page).evaluate(
          (input: HTMLInputElement) => input.validationMessage,
        ),
      ).toBe(member.message);
    });
  });
}

test.describe('DateTimeInput: two segments in a native form', () => {
  test('with both segments rejected, each segment fails validation with its own message and focus moves to the date segment', async ({
    page,
  }) => {
    await page.goto(
      `${storybook()}/iframe.html?id=core-datetimeinput--in-a-form&args=presentation:popover&viewMode=story`,
    );
    const date = page.getByRole('combobox', {name: 'Starts'});
    const time = page.getByRole('textbox', {name: 'Starts time'});
    const save = page.getByRole('button', {name: 'Save'});
    await date.pressSequentially('tomorrowish');
    await time.pressSequentially('25:99');
    await save.click();
    await expect(date).toBeFocused();
    const validationMessage = (input: HTMLInputElement) =>
      input.validationMessage;
    expect(await date.evaluate(validationMessage)).toBe('Invalid date');
    expect(await time.evaluate(validationMessage)).toBe('Invalid time');
    await expect(page.locator('output')).toHaveText('Submissions: 0');
  });
});

test.describe('DateInput: the native date control in a native form', () => {
  test('Enter stops the submission for a date outside max, and a press on Save submits once blur restores the committed date', async ({
    page,
  }) => {
    await page.goto(
      `${storybook()}/iframe.html?id=core-dateinput--in-a-form&args=presentation:native;max:2026-12-31&viewMode=story`,
    );
    const canceled = await recordInvalid(page);
    const control = page.locator('input[type="date"]').first();
    await control.fill('2027-01-05');
    await control.press('Enter');
    await expect(
      page.getByText(/^Enter a date on or before/).first(),
    ).toBeVisible();
    expect(await canceled()).toEqual([true]);
    await expect(control).toBeFocused();
    expect(
      await control.evaluate(
        (input: HTMLInputElement) => input.validity.customError,
      ),
    ).toBe(true);
    await expect(page.locator('output')).toHaveText('Submissions: 0');

    await page.getByRole('button', {name: 'Save'}).click();
    await expect(page.locator('output')).toHaveText('Submissions: 1');
    await expect(control).toHaveValue('');
  });
});
