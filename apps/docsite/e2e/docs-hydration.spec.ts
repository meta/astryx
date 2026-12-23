// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file docs-hydration.spec.ts
 * @input Production docs pages with linked guidance and interactive themes,
 *   with hydration held then released
 * @output Regression proof that each page hydrates its server HTML and does
 *   not render it again
 * @position Docsite browser tests; the Vitest suite reads server markup and
 *   does not hydrate a page
 */

import {expect, test} from '@playwright/test';
import {expectTooltipsLive} from './liveTooltips';

const BRAND_GUIDE = 'make-astryx-match-your-brand';

for (const topic of [
  'elevation',
  'layout',
  BRAND_GUIDE,
  'principles',
  'styling-libraries',
  'typography',
]) {
  test(`/docs/${topic} keeps its server HTML when it hydrates`, async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    let resumeHydration = () => {};
    const hydration = new Promise<void>(resolve => {
      resumeHydration = resolve;
    });
    await page.route('**/_next/**/*.js*', async route => {
      await hydration;
      await route.continue();
    });

    try {
      await page.goto(`/docs/${topic}`, {waitUntil: 'domcontentloaded'});
      const main = page.locator('#astryx-app-shell-main');
      // The title, an element of the article's server HTML.
      const title = main.getByRole('heading', {level: 1});
      await expect(title).toBeVisible();
      const serverTitle = await title.elementHandle();

      resumeHydration();
      // The article is live when its heading controls answer with their
      // tooltips.
      await expectTooltipsLive(
        page,
        main.getByRole('button', {name: /^Copy link to/}).first(),
      );

      // A page that React renders again gets new elements. A visitor then
      // loses scroll position and focus.
      const isServerTitleInPage = await serverTitle?.evaluate(
        element => element.isConnected,
      );
      expect(isServerTitleInPage).toBe(true);
      expect(pageErrors).toEqual([]);
    } finally {
      resumeHydration();
    }
  });
}

// Hold just the topic script. The header can respond while the guide still
// shows server HTML, which is when an urgent context update can replace it.
const TOPIC_SCRIPT = /\/docs\/(?:%5B|\[)topic(?:%5D|\])\/page-[^/?]+\.js/i;

test('the brand guide keeps its forms when the site mode changes before hydration', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (
      message.type() === 'error' &&
      /hydrat|react\.dev\/errors\/418/i.test(message.text())
    ) {
      errors.push(message.text());
    }
  });
  await page.emulateMedia({colorScheme: 'dark'});
  const gate = Promise.withResolvers<void>();
  let held = false;
  await page.route(TOPIC_SCRIPT, async route => {
    held = true;
    await gate.promise;
    await route.continue();
  });
  try {
    await page.goto(`/docs/${BRAND_GUIDE}`, {waitUntil: 'domcontentloaded'});
    const nav = page.getByRole('navigation', {name: 'Astryx navigation'});
    const toggle = nav.getByRole('button', {name: 'Switch to light mode'});
    await expectTooltipsLive(page, toggle);
    expect(held).toBe(true);

    const main = page.locator('#astryx-app-shell-main');
    const save = main
      .locator('[data-astryx-theme="soft-studio"]')
      .getByRole('button', {name: 'Save', exact: true});
    await expect(save).toHaveCSS('background-color', 'rgb(155, 133, 255)');
    const cards = await main.locator('.astryx-card').elementHandles();
    expect(cards).toHaveLength(4);
    await expect(main.locator('button .lucide-sun:visible')).toHaveCount(3);

    await toggle.click();
    gate.resolve();
    await expect(save).toHaveCSS('background-color', 'rgb(91, 60, 196)');
    await expect(main.locator('button .lucide-moon:visible')).toHaveCount(3);
    await expect(
      main.getByRole('button', {name: 'Switch to dark mode'}),
    ).toHaveCount(3);
    await save.click();
    await expect(
      main.getByText('Changes saved in this example only.'),
    ).toBeVisible();
    for (const card of cards) {
      expect(await card.evaluate(element => element.isConnected)).toBe(true);
    }
    expect(errors).toEqual([]);
  } finally {
    gate.resolve();
  }
});

test('an autofill badge beside Billing contact does not replace the guide during hydration', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const gate = Promise.withResolvers<void>();
  await page.route('**/_next/**/*.js*', async route => {
    await gate.promise;
    await route.continue();
  });
  try {
    await page.goto(`/docs/${BRAND_GUIDE}`, {waitUntil: 'domcontentloaded'});
    const main = page.locator('#astryx-app-shell-main');
    await expect(main.getByText('Billing contact', {exact: true})).toHaveCount(
      2,
    );
    const cards = await main.locator('.astryx-card').elementHandles();
    expect(cards).toHaveLength(4);

    // Password managers can decorate both server HTML and newly added fields.
    await main.evaluate(root => {
      let id = 0;
      function decorate() {
        for (const input of root.querySelectorAll('input[type="email"]')) {
          if (input.hasAttribute('data-keeper-lock-id')) {
            continue;
          }
          const lock = document.createElement('keeper-lock');
          lock.id = `k-${++id}`;
          input.setAttribute('data-keeper-lock-id', lock.id);
          input.after(lock);
        }
      }
      decorate();
      new MutationObserver(decorate).observe(root, {
        childList: true,
        subtree: true,
      });
    });
    gate.resolve();
    const contacts = main.getByRole('textbox', {name: 'Billing contact'});
    await expect(contacts).toHaveCount(2);
    await expect(main.locator('input[type="email"] + keeper-lock')).toHaveCount(
      2,
    );
    await contacts.last().fill('team@example.com');
    await main.getByRole('button', {name: 'Reset', exact: true}).last().click();
    await expect(contacts.last()).toHaveValue('billing@example.com');
    for (const card of cards) {
      expect(await card.evaluate(element => element.isConnected)).toBe(true);
    }
    expect(errors).toEqual([]);
  } finally {
    gate.resolve();
  }
});
