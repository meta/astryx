// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y release-only

/**
 * @file Dialog.a11y.browser.spec.ts
 * @input Built Dialog stories and real Chromium/WebKit pointer and keyboard input
 * @output Browser evidence that the initial and returning focus of Dialog and
 *   the other layers follow the last input (docs/architecture/interaction-modality.md INV1)
 * @position Cross-browser proof; jsdom only proves which focus call Dialog makes.
 *
 * `:focus-visible` is the engine's own answer, so only a shipping engine can
 * show whether a ring is drawn. WebKit is the engine that draws one after a
 * pointer press, both on the focus Dialog moves into the modal and on the
 * focus its native close restores to the invoker.
 */

import {
  expect,
  test,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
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

async function mount(page: Page, story: string): Promise<void> {
  await page.goto(
    `${storybook.origin}/iframe.html?id=a11y-dialog-modal-pattern--${story}&viewMode=story`,
  );
}

async function matchesFocusVisible(locator: Locator): Promise<boolean> {
  return locator.evaluate(element => element.matches(':focus-visible'));
}

test('a pointer open draws no ring on the initial focus', async ({page}) => {
  await mount(page, 'pointer-focus-visibility');
  await page.getByRole('button', {name: 'Delete item', exact: true}).click();
  const cancel = page.getByRole('button', {name: 'Cancel', exact: true});
  await expect(cancel).toBeFocused();
  expect(await matchesFocusVisible(cancel)).toBe(false);
});

test('a pointer close draws no ring on the returned focus', async ({page}) => {
  await mount(page, 'pointer-focus-visibility');
  const opener = page.getByRole('button', {name: 'Delete item', exact: true});
  await opener.click();
  await page.getByRole('button', {name: 'Cancel', exact: true}).click();
  await expect(page.getByRole('alertdialog')).toBeHidden();
  await expect(opener).toBeFocused();
  expect(await matchesFocusVisible(opener)).toBe(false);
});

test('a keyboard open and Escape close keep both focus rings', async ({
  page,
}) => {
  await mount(page, 'pointer-focus-visibility');
  const opener = page.getByRole('button', {name: 'Delete item', exact: true});
  await opener.focus();
  await page.keyboard.press('Enter');
  const cancel = page.getByRole('button', {name: 'Cancel', exact: true});
  await expect(cancel).toBeFocused();
  expect(await matchesFocusVisible(cancel)).toBe(true);

  await page.keyboard.press('Escape');
  await expect(page.getByRole('alertdialog')).toBeHidden();
  await expect(opener).toBeFocused();
  expect(await matchesFocusVisible(opener)).toBe(true);
});

test('the input that closes owns the returned ring', async ({page}) => {
  await mount(page, 'pointer-focus-visibility');
  const opener = page.getByRole('button', {name: 'Delete item', exact: true});
  await opener.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', {name: 'Cancel', exact: true}).click();
  await expect(page.getByRole('alertdialog')).toBeHidden();
  await expect(opener).toBeFocused();
  expect(await matchesFocusVisible(opener)).toBe(false);
});

test('a pointer-opened form still shows where typing goes', async ({page}) => {
  await mount(page, 'explicit-descendant-focus');
  await page
    .getByRole('button', {name: 'Open contract dialog', exact: true})
    .click();
  const field = page.getByRole('textbox', {name: 'Name', exact: true});
  await expect(field).toBeFocused();
  // The field paints its own focus treatment through `:focus-within` on its
  // wrapper, so hiding the shared ring leaves it in place.
  expect(
    await field.evaluate(element => {
      const wrapper = element.parentElement;
      return (
        wrapper != null &&
        wrapper.matches(':focus-within') &&
        getComputedStyle(wrapper).boxShadow !== 'none'
      );
    }),
  ).toBe(true);
  await page.keyboard.type('Ada');
  await expect(field).toHaveValue('Ada');
});

async function mountOpenOnLoad(page: Page, args = ''): Promise<void> {
  await mount(page, `open-on-load&args=${args}`);
}

async function drawsRing(locator: Locator): Promise<boolean> {
  return locator.evaluate(
    element => getComputedStyle(element).outlineStyle !== 'none',
  );
}

function button(page: Page, name: string): Locator {
  return page.getByRole('button', {name, exact: true});
}

for (const [summary, args, initial, next] of [
  ['a dialog', '', 'Close', 'Invite'],
  ['a full-screen dialog', 'variant:fullscreen', 'Close', 'Invite'],
  ['an AlertDialog', 'content:alert', 'Cancel', 'Delete'],
  ['a popover', 'content:popover', 'Close', 'Invite'],
  ['a popover sheet', 'content:sheet', 'Close', 'Invite'],
  // The viewer's one control: Tab wraps to it.
  ['a lightbox', 'content:lightbox', 'Close', 'Close'],
  ['a drawer', 'content:drawer', 'Close', 'Invite'],
] as const) {
  test.describe(`${summary} that the page opens at phone width`, () => {
    test.use({viewport: {width: 390, height: 844}});

    test.beforeEach(async ({page}) => {
      await mountOpenOnLoad(page, args);
      await expect(button(page, initial)).toBeFocused();
      await expect
        .poll(async () => drawsRing(button(page, initial)))
        .toBe(false);
    });

    test('Shift shows the ring where focus is', async ({page}) => {
      await page.keyboard.press('Shift');
      await expect(button(page, initial)).toBeFocused();
      expect(await drawsRing(button(page, initial))).toBe(true);
    });

    test('Tab shows the ring on the next control', async ({page}) => {
      await page.keyboard.press('Tab');
      await expect(button(page, next)).toBeFocused();
      expect(await drawsRing(button(page, next))).toBe(true);
    });

    test('the first Enter closes it', async ({page}) => {
      await page.keyboard.press('Enter');
      await expect(button(page, initial)).toBeHidden();
    });
  });
}

test('the control that takes focus on load opens its tooltip only on keyboard focus', async ({
  page,
}) => {
  await mountOpenOnLoad(page);
  const close = button(page, 'Close');
  await expect(close).toBeFocused();
  await expect(close).toHaveAccessibleDescription('Discards the draft');
  // A focus that opened the tooltip would show it well within this time.
  await page.waitForTimeout(500);
  await expect(page.getByRole('tooltip')).toBeHidden();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(close).toBeFocused();
  await expect(page.getByRole('tooltip')).toBeVisible();
});

for (const [content, closeRole] of [
  ['actions', 'button'],
  ['popover', 'button'],
  ['lightbox', 'button'],
  ['drawer', 'button'],
  ['nav', 'button'],
  ['menu', 'menuitem'],
  ['selector', 'option'],
] as const) {
  test(`focus that a closing layer returns before any input draws no ring: ${content}`, async ({
    page,
  }) => {
    await mountOpenOnLoad(page, `isOpenOnLoad:!false;content:${content}`);
    const opener = page.getByRole('button', {name: /^Open/});
    await opener.focus();
    // `click()` from code sends no key and no pointer press.
    await opener.evaluate((element: HTMLElement) => element.click());
    const close = page.getByRole(closeRole, {name: 'Close', exact: true});
    await expect(close).toBeVisible();
    await expect(opener).not.toBeFocused();
    await close.evaluate((element: HTMLElement) => element.click());
    await expect(opener).toBeFocused();
    // The box around a Selector's trigger draws the trigger's ring.
    const ringOwner =
      content === 'selector' ? opener.locator('xpath=..') : opener;
    expect(await drawsRing(ringOwner)).toBe(false);
    await page.keyboard.press('Shift');
    expect(await drawsRing(ringOwner)).toBe(true);
  });
}

test('a menu and its sub-menu that open before any input draw no ring until the first key', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-dropdownmenu--submenu&viewMode=story`,
  );
  await button(page, 'Actions').evaluate((element: HTMLElement) =>
    element.click(),
  );
  const row = page.getByRole('menuitem').first();
  await expect(row).toBeFocused();
  expect(await drawsRing(row)).toBe(false);

  const parent = page.locator('[role="menuitem"][aria-haspopup]').first();
  await parent.evaluate((element: HTMLElement) => element.click());
  await expect(parent).toHaveAttribute('aria-expanded', 'true');
  const childRow = page.locator('[role="menuitem"]:focus');
  await expect(childRow).not.toHaveAttribute('aria-haspopup');
  expect(await drawsRing(childRow)).toBe(false);
  await page.keyboard.press('Shift');
  expect(await drawsRing(childRow)).toBe(true);
});

test('the first key does not focus the control a second time', async ({
  page,
}) => {
  await mountOpenOnLoad(page);
  const close = button(page, 'Close');
  await expect(close).toBeFocused();
  expect(await drawsRing(close)).toBe(false);
  await close.evaluate(element => {
    for (const type of ['focus', 'blur']) {
      element.addEventListener(type, () => {
        element.dataset.refocused = 'true';
      });
    }
  });
  await page.keyboard.press('ArrowDown');
  expect(await drawsRing(close)).toBe(true);
  await expect(close).not.toHaveAttribute('data-refocused');
});

test('a text field that takes focus on load shows where typing goes', async ({
  page,
}) => {
  await mountOpenOnLoad(page, 'content:field');
  const field = page.getByRole('textbox', {name: 'Email', exact: true});
  await expect(field).toBeFocused();
  expect(await matchesFocusVisible(field)).toBe(true);
  expect(
    await field.evaluate(element =>
      getComputedStyle(element).getPropertyValue('--focus-outline-style'),
    ),
  ).not.toBe('none');
});

for (const [summary, key, ring] of [
  ['a key pressed before hydration keeps the ring', 'Tab', true],
  ['no press before hydration draws no ring', null, false],
] as const) {
  test(`${summary} of a dialog that hydrates open`, async ({page}) => {
    // The key came long before: a press stays "active" for only some seconds.
    await page.addInitScript(() => {
      Object.defineProperty(UserActivation.prototype, 'isActive', {
        get: () => false,
      });
    });
    await mount(page, 'open-on-hydration');
    const hydrate = button(page, 'Hydrate');
    await expect(hydrate).toBeVisible();
    if (key != null) {
      await page.keyboard.press(key);
    }
    await hydrate.evaluate((element: HTMLElement) => element.click());
    const close = button(page, 'Close');
    await expect(close).toBeFocused();
    expect(await drawsRing(close)).toBe(ring);
    await expect(page.locator('output')).toHaveAttribute('data-errors', '0');
  });
}

test('a key on the page before it draws no ring in a dialog that the next page opens', async ({
  page,
}) => {
  await mount(page, 'pointer-focus-visibility');
  await expect(button(page, 'Delete item')).toBeVisible();
  await page.evaluate(() => {
    const next = document.createElement('a');
    next.href = location.href.replace(
      'pointer-focus-visibility',
      'open-on-load',
    );
    next.textContent = 'Next page';
    document.body.prepend(next);
  });
  const next = page.getByRole('link', {name: 'Next page'});
  await next.focus();
  await page.keyboard.press('Enter');
  const close = button(page, 'Close');
  await expect(close).toBeFocused();
  expect(await drawsRing(close)).toBe(false);
});
