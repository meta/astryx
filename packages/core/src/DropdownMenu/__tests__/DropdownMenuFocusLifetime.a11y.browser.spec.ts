// Copyright (c) Meta Platforms, Inc. and affiliates.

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

async function mount(page: Page): Promise<Locator> {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-dropdownmenu--custom-trigger&viewMode=story`,
  );
  const trigger = page.getByRole('button', {name: 'More actions'});
  await expect(trigger).toBeVisible();
  return trigger;
}

for (const readiness of ['early', 'ready'] as const) {
  test(`Escape preserves trigger focus after ${readiness} menu opening`, async ({
    page,
  }, testInfo) => {
    const trigger = await mount(page);
    for (let cycle = 0; cycle < 10; cycle++) {
      if (readiness === 'ready') {
        await trigger.focus();
        await page.keyboard.press('ArrowDown');
        await expect(
          page.getByRole('menuitem', {name: 'Rename'}),
        ).toBeFocused();
      } else {
        await trigger.click();
      }
      const menu = page.getByRole('menu');
      await expect(menu).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
      await expect(trigger).toBeFocused();
      await page.evaluate(
        async () =>
          new Promise<void>(resolve =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
      await expect(trigger).toBeFocused();
    }
    await testInfo.attach(`${readiness}-escape-focus`, {
      body: await page.screenshot({
        path: testInfo.outputPath('escape-focus.png'),
      }),
      contentType: 'image/png',
    });
  });
}
