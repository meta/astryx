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
      root.getByRole('button', {name: 'Disabled token'}),
    );
    await tapAt({
      x: Math.ceil(token.x) + 3,
      y: Math.round(token.y + token.height / 2),
    });
    const row = await boxOf(root.getByText('Disabled row'));
    await tapAt({
      x: Math.round(row.x + row.width / 2),
      y: Math.ceil(row.y) + 3,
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
    await tapOn(root.getByRole('link', {name: /Disabled link with a reason/}));
    await expect(page.getByRole('tooltip')).toHaveText(
      'Ask an admin to turn it on',
    );
  });
});
