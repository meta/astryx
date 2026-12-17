// Copyright (c) Meta Platforms, Inc. and affiliates.

/** Real-browser proof that NumberInput's steppers show and step under every pointer. */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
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

test.afterAll(async () => storybook?.close());

for (const width of [390, 1280]) {
  for (const hasTouch of [false, true]) {
    test(`${hasTouch ? 'coarse' : 'fine'} pointer at ${width}px shows steppers that step, beside direct and keyboard entry`, async ({
      browser,
    }) => {
      const context = await browser.newContext({
        viewport: {width, height: 800},
        hasTouch,
      });
      try {
        const page = await context.newPage();
        await page.goto(
          `${storybook.origin}/iframe.html?id=core-numberinput--with-number-steppers&viewMode=story`,
        );
        await holdMotionStill(page);
        const input = page.getByRole('spinbutton', {name: 'Quantity'});
        const increment = page.locator(
          'button[aria-label="Increment Quantity"]',
        );
        const decrement = page.locator(
          'button[aria-label="Decrement Quantity"]',
        );
        const control = page.locator('.astryx-number-input');
        await expect(input).toBeVisible();
        expect(
          await page.evaluate(() => matchMedia('(pointer: coarse)').matches),
        ).toBe(hasTouch);

        // The stepper lane takes the end padding under every pointer. A
        // non-default theme value must not come back at the end.
        await control.evaluate(element => {
          element.style.setProperty(
            '--astryx-number-input-padding-inline-end',
            '20px',
          );
        });
        for (const direction of ['ltr', 'rtl']) {
          await control.evaluate((element, dir) => {
            element.setAttribute('dir', dir);
          }, direction);
          await expect(control).toHaveCSS('direction', direction);
          await expect(control).toHaveCSS('padding-inline-end', '0px');
          await expect(increment).toBeVisible();
          await expect(decrement).toBeVisible();
        }

        if (hasTouch) {
          await increment.tap();
          await expect(input).toHaveValue('3');
          await decrement.tap();
          await expect(input).toHaveValue('2');
        } else {
          await increment.click();
          await expect(input).toHaveValue('3');
          await decrement.click();
          await expect(input).toHaveValue('2');
        }
        // With a larger root text size, the row stays as tall as the stepper
        // column under every pointer, so no stepper glyph overruns its button.
        await page.evaluate(() => {
          document.documentElement.style.fontSize = '20px';
        });
        const rows = await control.evaluate(element => {
          const buttons = [
            ...element.querySelectorAll('.astryx-number-input-stepper'),
          ];
          return buttons.map(button => ({
            button: button.getBoundingClientRect().height,
            glyph:
              button.querySelector('svg')?.getBoundingClientRect().height ?? 0,
          }));
        });
        expect(rows).toHaveLength(2);
        for (const row of rows) {
          expect(row.button).toBeGreaterThanOrEqual(row.glyph);
        }
        await page.evaluate(() => {
          document.documentElement.style.fontSize = '';
        });

        await input.focus();
        await input.press('ArrowUp');
        await expect(input).toHaveValue('3');
        await input.press('ArrowDown');
        await expect(input).toHaveValue('2');
        await input.fill('7');
        await input.press('Enter');
        await expect(input).toHaveAttribute('aria-valuenow', '7');
        await expect(input).toHaveAttribute('inputmode', 'decimal');
      } finally {
        await context.close();
      }
    });
  }
}
