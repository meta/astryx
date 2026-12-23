// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/Item ^packages/core/src/privateAttributes/focusOwner ^apps/storybook/stories/Item

/**
 * @file ItemLinkRootFocusRing.a11y.chromium.spec.ts
 * @input The built "a11y/Item link root" story; real Chromium keyboard input
 * @output Browser evidence that a row whose root is the caller's plain anchor,
 *   with no role, draws the shared focus ring on that root under keyboard
 *   focus: enabled, disabled, and while the row's own button has focus. Inside
 *   a card that draws a focus-owner ring, only the link rings. A mouse press
 *   draws no ring
 * @position Chromium proof for component:Item, with the focus indicator of
 *   spec:AST-085 FR6 and the owning indicator of architecture:interaction-modality
 *   INV3. jsdom resolves no `:focus-visible`, so only a browser shows the ring.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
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
test.afterAll(async () => {
  await storybook?.close();
});

test.use({viewport: {width: 640, height: 480}});

const storyUrl = () =>
  `${storybook.origin}/iframe.html?id=a11y-item-link-root--rows&viewMode=story&globals=colorMode:light;astryxTheme:neutral`;

type Ring = {style: string; width: string; color: string};

async function ringOf(page: Page, label: string): Promise<Ring> {
  return page
    .getByRole('link', {name: new RegExp(`^${label}`)})
    .evaluate(el => {
      const css = getComputedStyle(el);
      return {
        style: css.outlineStyle,
        width: css.outlineWidth,
        color: css.outlineColor,
      };
    });
}

// The shared ring as the row's own theme resolves it: a theme can restyle the
// ring for the `item` target, so a probe inside the row reads its tokens.
async function sharedRingIn(page: Page, label: string): Promise<Ring> {
  return page
    .getByRole('link', {name: new RegExp(`^${label}`)})
    .evaluate(el => {
      const probe = document.createElement('span');
      probe.style.outline =
        'var(--focus-outline-width) var(--focus-outline-style) var(--focus-outline-color)';
      el.append(probe);
      const css = getComputedStyle(probe);
      const ring = {
        style: css.outlineStyle,
        width: css.outlineWidth,
        color: css.outlineColor,
      };
      probe.remove();
      return ring;
    });
}

async function tabTo(page: Page, label: string) {
  const link = page.getByRole('link', {name: new RegExp(`^${label}`)});
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    if (await link.evaluate(el => el === document.activeElement)) {
      return;
    }
  }
  throw new Error(`Tab did not reach the ${label} row`);
}

// Light only: dark changes the token values, not the rule.
for (const label of ['Billing', 'Archive']) {
  const state = label === 'Billing' ? 'an enabled' : 'a disabled';
  test(`${state} link-root row draws the shared focus ring under keyboard focus`, async ({
    page,
  }) => {
    await page.goto(storyUrl());
    await holdMotionStill(page);
    const shared = await sharedRingIn(page, label);
    expect(shared.style).not.toBe('none');

    const atRest = await ringOf(page, label);
    expect(atRest.style).toBe('none');

    await tabTo(page, label);
    const focused = await ringOf(page, label);
    expect(focused).toEqual(shared);
  });
}

test('a link-root row draws the shared focus ring while its own button has keyboard focus', async ({
  page,
}) => {
  await page.goto(storyUrl());
  await holdMotionStill(page);
  const shared = await sharedRingIn(page, 'Reports');
  await tabTo(page, 'Reports');
  // The row's own button is the next stop, inside the link.
  await page.keyboard.press('Tab');
  const button = page.getByRole('link', {name: /^Reports/}).getByRole('button');
  await expect(button).toBeFocused();
  expect(await ringOf(page, 'Reports')).toEqual(shared);
});

test('a link-root row inside a focus-owner card draws the one ring', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=a11y-item-link-root--in-card&viewMode=story&globals=colorMode:light;astryxTheme:neutral`,
  );
  await holdMotionStill(page);
  const shared = await sharedRingIn(page, 'Billing');
  await tabTo(page, 'Billing');
  const ringed = await page.evaluate(() =>
    [...document.querySelectorAll('#storybook-root *')]
      .filter(el => getComputedStyle(el).outlineStyle !== 'none')
      .map(el => el.getAttribute('href') ?? el.tagName),
  );
  expect(ringed).toEqual(['#billing']);
  expect(await ringOf(page, 'Billing')).toEqual(shared);
});

test('a mouse press on a link-root row draws no focus ring', async ({page}) => {
  await page.goto(storyUrl());
  await holdMotionStill(page);
  const billing = page.getByRole('link', {name: /^Billing/});
  const box = await billing.boundingBox();
  if (box == null) {
    throw new Error('no Billing row');
  }
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(billing).toBeFocused();
  expect((await ringOf(page, 'Billing')).style).toBe('none');
});
