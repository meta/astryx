// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/Timestamp

/**
 * @file Timestamp.a11y.browser.spec.ts
 * @input Built Storybook, keyboard navigation in Chromium and WebKit, and a
 *   delayed card chunk
 * @output Proof of sequential copy access, focus preservation on cold loads,
 *   a linked timestamp's single tab stop, and, before the card loads, a tap
 *   on a link that follows it with no card and keyboard or mouse focus that
 *   opens it
 * @position Browser regressions for Timestamp's lazy details attachment
 */

import AxeBuilder from '@axe-core/playwright';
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
test.afterAll(async () => storybook?.close());

for (const moveAway of [false, true]) {
  test(`cold card attachment ${moveAway ? 'respects newer focus' : 'preserves focus and opens details'}`, async ({
    page,
  }) => {
    let release!: () => void;
    const heldChunk = new Promise<void>(resolve => {
      release = resolve;
    });
    let intercepted = false;
    await page.route(/TimestampHoverCard[^/]*\.js(?:\?.*)?$/, async route => {
      intercepted = true;
      await heldChunk;
      await route.continue();
    });
    try {
      await page.goto(
        `${storybook.origin}/iframe.html?id=core-timestamp--relative-format&viewMode=story`,
      );
      const times = page.locator('#storybook-root time');
      await expect(times).toHaveCount(7);
      await expect.poll(() => intercepted).toBe(true);
      await page.keyboard.press('Tab');
      await expect(times.first()).toBeFocused();
      const original = await times.first().elementHandle();
      if (original === null) {
        throw new Error('Expected the first timestamp');
      }
      if (moveAway) {
        await page.keyboard.press('Tab');
        await expect(times.nth(1)).toBeFocused();
      }
      release();
      const activeTime = times.nth(moveAway ? 1 : 0);
      await expect(activeTime).toBeFocused();
      await expect(activeTime).toHaveAttribute('aria-controls', /.+/);
      // The card has attached, and the time the reader focused survived it.
      expect(await original.evaluate(node => node.isConnected)).toBe(true);
      if (moveAway) {
        await expect(times.first()).not.toHaveAttribute('aria-controls');
      }
      const cardId = await activeTime.getAttribute('aria-controls');
      const card = page.locator(`[id="${cardId}"]`);
      await expect(card).toBeVisible();
      await expect(activeTime).not.toHaveAttribute('aria-expanded');
      await page.keyboard.press('Tab');
      await expect(card.getByRole('button', {name: /^Copy /})).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(activeTime).toBeFocused();
      // The copy button's own tooltip dismisses independently of the card.
      await expect(page.getByRole('tooltip')).not.toBeVisible();
      await page.keyboard.press('Escape');
      await expect(card).not.toBeVisible();
      await expect(activeTime).toBeFocused();
    } finally {
      release();
    }
  });
}

test('each timestamp owns the next copy-button tab stop', async ({page}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-timestamp--relative-format&viewMode=story`,
  );
  const times = page.locator('#storybook-root time');
  await expect(times).toHaveCount(7);
  await page.keyboard.press('Tab');
  for (let index = 0; index < 2; index++) {
    await expect(times.nth(index)).toBeFocused();
    await expect(times.nth(index)).toHaveAttribute('aria-controls', /.+/);
    const id = await times.nth(index).getAttribute('aria-controls');
    await page.keyboard.press('Tab');
    await expect(
      page.locator(`[id="${id}"]`).getByRole('button', {name: /^Copy /}),
    ).toBeFocused();
    await page.keyboard.press('Tab');
  }
  await expect(times.nth(2)).toBeFocused();
});

test('an open card passes axe, and the time carries no unsupported popup attribute', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-timestamp--relative-format&viewMode=story`,
  );
  await expect(page.locator('#storybook-root time')).toHaveCount(7);
  const time = page.locator('#storybook-root time').first();
  await page.keyboard.press('Tab');
  await expect(time).toBeFocused();
  await expect(time).toHaveAttribute('aria-controls', /.+/);
  await expect(time).not.toHaveAttribute('aria-haspopup');
  await expect(time).not.toHaveAttribute('aria-expanded');
  // A story is a page fragment with no landmarks or heading.
  const results = await new AxeBuilder({page})
    .disableRules(['landmark-one-main', 'page-has-heading-one', 'region'])
    .analyze();
  expect(
    results.violations.map(
      violation =>
        `${violation.id}: ${violation.nodes.map(node => node.target.join(' ')).join(', ')}`,
    ),
  ).toEqual([]);
});

test('a linked timestamp: the link is the tab stop and names its open card', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-timestamp--linked&viewMode=story`,
  );
  const links = page.locator('#storybook-root a[href]');
  await expect(links).toHaveCount(3);
  // The time inside each link adds no tab stop of its own.
  await expect(page.locator('#storybook-root [tabindex]')).toHaveCount(0);
  const link = links.first();
  await expect(link).toHaveAttribute('aria-expanded', 'false');
  // WebKit leaves links out of the Tab order unless a platform setting adds
  // them, so every engine reaches the link the same way. The key press first
  // makes the scripted focus count as keyboard focus.
  await page.keyboard.press('Shift');
  await link.focus();
  await expect(link).toBeFocused();
  await expect(link).toHaveAttribute('aria-controls', /.+/);
  await expect(link).toHaveAttribute('aria-haspopup', 'dialog');
  await expect(link).toHaveAttribute('aria-expanded', 'true');
  await expect(link.locator('time')).not.toHaveAttribute('aria-controls');
  const card = page.locator(
    `[id="${await link.getAttribute('aria-controls')}"]`,
  );
  await expect(card).toBeVisible();
  const results = await new AxeBuilder({page})
    .disableRules(['landmark-one-main', 'page-has-heading-one', 'region'])
    .analyze();
  expect(
    results.violations.map(
      violation =>
        `${violation.id}: ${violation.nodes.map(node => node.target.join(' ')).join(', ')}`,
    ),
  ).toEqual([]);
  await page.keyboard.press('Tab');
  await expect(card.getByRole('button', {name: /^Copy /})).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(link).toBeFocused();
  // On a slow first load the card can still be animating when focus returns,
  // and an Escape pressed then can leave it open. Wait for the card to settle.
  await card.evaluate(async element => {
    // A cancelled animation rejects; the card has settled all the same.
    await Promise.allSettled(
      element
        .getAnimations({subtree: true})
        .map(async animation => animation.finished),
    );
  });
  await page.keyboard.press('Escape');
  await expect(card).not.toBeVisible();
  await expect(link).toBeFocused();
  await expect(link).toHaveAttribute('aria-expanded', 'false');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#comment-1$/);
});

/** Holds the card's chunk until the returned release runs. */
async function holdCardChunk(page: Page): Promise<() => Promise<void>> {
  let release!: () => void;
  const heldChunk = new Promise<void>(resolve => {
    release = resolve;
  });
  await page.route(/TimestampHoverCard[^/]*\.js(?:\?.*)?$/, async route => {
    await heldChunk;
    await route.continue();
  });
  return async () => {
    const chunk = page.waitForResponse(/TimestampHoverCard[^/]*\.js/);
    release();
    await (await chunk).finished();
  };
}

test('a tap on a link before its card loads follows the link and opens no card', async ({
  browser,
}) => {
  const context = await browser.newContext({hasTouch: true, isMobile: true});
  const page = await context.newPage();
  try {
    const release = await holdCardChunk(page);
    await page.goto(
      `${storybook.origin}/iframe.html?id=core-timestamp--linked&viewMode=story`,
    );
    const link = page.locator('#storybook-root a[href]').first();
    // Chromium focuses a tapped link; WebKit does not, so there this case
    // only checks that the tap follows the link.
    await link.tap();
    await expect(page).toHaveURL(/#comment-1$/);
    await release();
    // The card attaches as soon as its chunk runs. Watch the link for a
    // while: it must not open, and expect() would pass before the attach.
    const opened = await page
      .waitForFunction(
        () =>
          document
            .querySelector('#storybook-root a[href]')
            ?.getAttribute('aria-expanded') === 'true',
        null,
        {timeout: 1500},
      )
      .then(
        () => true,
        () => false,
      );
    expect(opened).toBe(false);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  } finally {
    await context.close();
  }
});

for (const input of ['keyboard', 'mouse'] as const) {
  test(`${input} focus on a link before its card loads opens the card when it loads`, async ({
    page,
  }) => {
    const release = await holdCardChunk(page);
    await page.goto(
      `${storybook.origin}/iframe.html?id=core-timestamp--linked&viewMode=story`,
    );
    const link = page.locator('#storybook-root a[href]').first();
    if (input === 'keyboard') {
      // WebKit leaves links out of the Tab order, so the key press first
      // makes the scripted focus count as keyboard focus.
      await page.keyboard.press('Shift');
      await link.focus();
    } else {
      await link.click();
      await expect(page).toHaveURL(/#comment-1$/);
      // WebKit does not focus a clicked link, so it opens no card here.
      test.skip(
        !(await link.evaluate(node => node === document.activeElement)),
        'the browser does not focus a clicked link',
      );
    }
    await release();
    await expect(link).toHaveAttribute('aria-expanded', 'true');
  });
}
