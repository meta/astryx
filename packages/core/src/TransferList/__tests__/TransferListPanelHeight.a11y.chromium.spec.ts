// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TransferListPanelHeight.a11y.chromium.spec.ts
 * @input The checked-in Core/TransferList › Default story in a built
 *   Storybook, at a desktop width where the panels sit side by side
 * @output Real-engine evidence that the panel-height variables apply when a
 *   theme sets them on the `transfer-list` target and when the list's own
 *   style sets them, and that a value on an ancestor does not reach them
 * @position Browser binding for TransferList's panel-height variables. jsdom
 *   resolves no cascade, so only a shipping engine shows which value wins
 */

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
test.afterAll(async () => {
  await storybook?.close();
});

const MAX = '--transfer-list-panel-max-block-size';

test.use({viewport: {width: 1280, height: 800}});

test.beforeEach(async ({page}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-transferlist--default&viewMode=story`,
  );
  await page.locator('.astryx-transfer-list').first().waitFor();
});

/** The computed max block size of the first panel's scrolling body. */
async function panelMaxBlockSize(page: Page): Promise<string> {
  return page.evaluate(() => {
    const panel = document.querySelector(
      '.astryx-transfer-list [role="group"]',
    );
    const body = Array.from(panel?.querySelectorAll('*') ?? []).find(
      element => getComputedStyle(element).maxBlockSize !== 'none',
    );
    if (body == null) {
      throw new Error('The panel body is missing');
    }
    return getComputedStyle(body).maxBlockSize;
  });
}

test('a theme rule on the transfer-list target sets the panel height', async ({
  page,
}) => {
  expect(await panelMaxBlockSize(page)).toBe('320px');
  await page.addStyleTag({
    content: `@layer astryx-theme { .astryx-transfer-list { ${MAX}: 6rem; } }`,
  });
  expect(await panelMaxBlockSize(page)).toBe('96px');
});

test("the list's own style sets the panel height", async ({page}) => {
  await page.evaluate(name => {
    document
      .querySelector<HTMLElement>('.astryx-transfer-list')
      ?.style.setProperty(name, '7rem');
  }, MAX);
  expect(await panelMaxBlockSize(page)).toBe('112px');
});

test('a value on an ancestor does not reach the panels', async ({page}) => {
  await page.evaluate(name => {
    document
      .querySelector<HTMLElement>('.astryx-transfer-list')
      ?.parentElement?.style.setProperty(name, '6rem');
  }, MAX);
  expect(await panelMaxBlockSize(page)).toBe('320px');
});
