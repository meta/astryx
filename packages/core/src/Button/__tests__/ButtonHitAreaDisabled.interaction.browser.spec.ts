// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ButtonHitAreaDisabled.interaction.browser.spec.ts
 * @input The built "Touch beside disabled controls" Button story and real
 *   touch input on a phone-sized touch context
 * @output Browser proof that a tap on a disabled Link, Token or Item row right
 *   beside a small Button does nothing: the disabled control's visible box
 *   wins over the Button's band (spec:AST-094 FR42); that a tap on a disabled
 *   Link inside a clickable card does not run the card (spec:AST-085 FR2); and
 *   that a disabled Link's tooltip opens on a tap (component:Tooltip FR5)
 * @position Browser layer of Button's hit band beside disabled controls; the
 *   band itself is internal/touchHitArea.stylex.ts
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import {
  openStory,
  tap,
  touchDriver,
  withStorybook,
} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);
const STORY = 'core-button--touch-beside-disabled';

test.describe('Button touch target beside a disabled control (spec:AST-094 FR42)', () => {
  test('a tap on a disabled Link, Token or Item row beside a small Button does nothing', async ({
    page,
  }) => {
    await openStory(page, storybook(), STORY);
    const driver = await touchDriver(page);
    const root = page.locator('#storybook-root');
    const taps = root.locator('output[aria-label="Taps"]');
    const tapAt = async (at: {x: number; y: number}) => {
      if (driver.engine === 'webkit') {
        await driver.tap(at);
      } else {
        await driver.play(tap(at, {holdMs: 50}));
      }
    };
    const boxOf = async (locator: ReturnType<typeof root.locator>) => {
      const box = await locator.boundingBox();
      if (box == null) {
        throw new Error('no box');
      }
      return box;
    };

    // 3 px inside each disabled control, inside the Button's band. Whole
    // pixels, because the WebKit driver rounds a tap to one.
    const link = await boxOf(
      root.getByRole('link', {name: 'Disabled link', exact: true}),
    );
    await tapAt({
      x: Math.ceil(link.x) + 3,
      y: Math.round(link.y + link.height / 2),
    });
    const token = await boxOf(
      root.getByRole('button', {name: 'Disabled token', exact: true}),
    );
    await tapAt({
      x: Math.ceil(token.x) + 3,
      y: Math.round(token.y + token.height / 2),
    });
    // 3 px under the "Act on row" Button, on the disabled row's top edge,
    // inside the Button's band.
    const rowButton = await boxOf(
      root.getByRole('button', {name: 'Act on row'}),
    );
    await tapAt({
      x: Math.round(rowButton.x + rowButton.width / 2),
      y: Math.ceil(rowButton.y + rowButton.height) + 3,
    });
    await expect(taps).toHaveText('Taps 0');

    // Control: a tap on a Button's own box presses it.
    const act = await boxOf(root.getByRole('button', {name: 'Act on link'}));
    await tapAt({
      x: Math.round(act.x + act.width / 2),
      y: Math.round(act.y + act.height / 2),
    });
    await expect(taps).toHaveText('Taps 1');
  });

  test('a tap on a disabled Link in a clickable card runs nothing, and a disabled Link’s tooltip opens', async ({
    page,
  }) => {
    await openStory(page, storybook(), STORY);
    const driver = await touchDriver(page);
    const root = page.locator('#storybook-root');
    const tapOn = async (locator: ReturnType<typeof root.locator>) => {
      const box = await locator.boundingBox();
      if (box == null) {
        throw new Error('no box');
      }
      const at = {
        x: Math.round(box.x + box.width / 2),
        y: Math.round(box.y + box.height / 2),
      };
      if (driver.engine === 'webkit') {
        await driver.tap(at);
      } else {
        await driver.play(tap(at, {holdMs: 50}));
      }
    };
    const cardTaps = root.locator('output[aria-label="Card taps"]');
    await tapOn(root.getByRole('link', {name: 'Disabled link in a card'}));
    await expect(cardTaps).toHaveText('Card 0');
    // The token's icon and the row's start icon are outside their own
    // buttons: the disabled chip and row keep the click from the card.
    await tapOn(root.getByTestId('card-token').locator('svg').first());
    await tapOn(root.getByTestId('card-row').locator('svg').first());
    await expect(cardTaps).toHaveText('Card 0');
    // A working control inside a disabled row still acts.
    const taps = root.locator('output[aria-label="Taps"]');
    const before = Number((await taps.textContent())?.replace(/\D/g, ''));
    await tapOn(root.getByRole('button', {name: 'Still works'}));
    await expect(taps).toHaveText(`Taps ${before + 1}`);
    await expect(cardTaps).toHaveText('Card 0');
    // A disabled row with no action is not a control: a tap on it is a tap on
    // the card's surface, which runs the card.
    await tapOn(root.getByTestId('card-plain-row'));
    await expect(cardTaps).toHaveText('Card 1');
    await tapOn(root.getByRole('link', {name: /Disabled link with a reason/}));
    await expect(page.getByRole('tooltip')).toHaveText(
      'Ask an admin to turn it on',
    );
  });
});

test.describe('Disabled Tokens and rows under a mouse', () => {
  test.use({isMobile: false, hasTouch: false});

  test('a disabled clickable Token paints no hover', async ({page}) => {
    await openStory(page, storybook(), STORY);
    const chip = page
      .locator('#storybook-root')
      .getByRole('button', {name: 'Disabled token', exact: true})
      .locator('..');
    const paint = async () =>
      chip.evaluate(element => getComputedStyle(element).backgroundImage);
    const atRest = await paint();
    await chip.hover();
    expect(await paint()).toBe(atRest);
  });

  test('a mouse press on a disabled Token or row paints no press on the card or row around it', async ({
    page,
  }) => {
    await openStory(page, storybook(), STORY);
    const root = page.locator('#storybook-root');
    const paintOf = async (container: ReturnType<typeof root.locator>) =>
      container.evaluate(element => {
        const own = getComputedStyle(element);
        const after = getComputedStyle(element, '::after');
        return [
          own.backgroundColor,
          own.backgroundImage,
          after.backgroundColor,
          after.backgroundImage,
          after.opacity,
        ].join(' | ');
      });
    const press = async (
      at: {x: number; y: number},
      container: ReturnType<typeof root.locator>,
    ) => {
      await page.mouse.move(at.x, at.y);
      await page.waitForTimeout(100);
      const hovered = await paintOf(container);
      await page.mouse.down();
      await page.waitForTimeout(150);
      const pressed = await paintOf(container);
      await page.mouse.up();
      await page.mouse.move(1, 1);
      await page.waitForTimeout(100);
      return {hovered, pressed};
    };
    const centerOf = async (locator: ReturnType<typeof root.locator>) => {
      const box = await locator.boundingBox();
      if (box == null) {
        throw new Error('no box');
      }
      return {x: box.x + box.width / 2, y: box.y + box.height / 2};
    };
    const card = root.getByTestId('touch-card');
    // Control: a press on the card's own surface paints the card pressed.
    const cardBox = await card.boundingBox();
    if (cardBox == null) {
      throw new Error('no box');
    }
    const surface = await press({x: cardBox.x + 6, y: cardBox.y + 6}, card);
    expect(surface.pressed).not.toBe(surface.hovered);
    // A clickable ListItem paints its press for any nested control, enabled
    // or disabled, so it is not checked here.
    for (const [target, container] of [
      [root.getByTestId('card-token').locator('svg').first(), card],
      [root.getByTestId('card-row').locator('svg').first(), card],
      [root.getByTestId('table-token'), root.getByTestId('touch-table-row')],
    ] as const) {
      const {hovered, pressed} = await press(await centerOf(target), container);
      expect(pressed).toBe(hovered);
    }
  });
});
