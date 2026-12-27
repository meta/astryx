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

interface HeldFrames {
  pending: () => number;
  release: () => Promise<void>;
}
type FrameWindow = Window & {heldMenuFocusFrames?: HeldFrames};

async function mount(page: Page): Promise<Locator> {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-dropdownmenu--custom-trigger&viewMode=story`,
  );
  const trigger = page.getByRole('button', {name: 'More actions'});
  await expect(trigger).toBeVisible();
  return trigger;
}

async function holdFrames(page: Page) {
  await page.evaluate(() => {
    const request = window.requestAnimationFrame.bind(window);
    const cancel = window.cancelAnimationFrame.bind(window);
    const pending = new Map<number, FrameRequestCallback>();
    let nextId = 1_000_000;
    window.requestAnimationFrame = callback => {
      pending.set(++nextId, callback);
      return nextId;
    };
    window.cancelAnimationFrame = id => {
      if (!pending.delete(id)) {
        cancel(id);
      }
    };
    (window as FrameWindow).heldMenuFocusFrames = {
      pending: () => pending.size,
      release: async () => {
        window.requestAnimationFrame = request;
        window.cancelAnimationFrame = cancel;
        await new Promise<void>(resolve =>
          request(time => {
            for (const [id, callback] of [...pending]) {
              if (pending.delete(id)) {
                callback(time);
              }
            }
            resolve();
          }),
        );
      },
    };
  });
}

test('closing before initial focus resets ArrowUp intent for the next assistive-technology activation', async ({
  page,
}, testInfo) => {
  const trigger = await mount(page);
  await trigger.focus();
  await holdFrames(page);
  try {
    await page.keyboard.press('ArrowUp');
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    expect(
      await page.evaluate(
        () => (window as FrameWindow).heldMenuFocusFrames?.pending() ?? 0,
      ),
    ).toBeGreaterThan(0);
    await expect(trigger).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    // Native click() produces the detail-zero activation sent by assistive technology.
    await trigger.evaluate(element => (element as HTMLButtonElement).click());
    await expect(menu).toBeVisible();
    await page.evaluate(async () => {
      const held = (window as FrameWindow).heldMenuFocusFrames;
      if (held == null) {
        throw new Error('No held focus frames to release');
      }
      await held.release();
    });
    await expect(page.getByRole('menuitem', {name: 'Rename'})).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    await testInfo.attach('early-close-return-focus', {
      body: await page.screenshot({
        path: testInfo.outputPath('escape-focus.png'),
      }),
      contentType: 'image/png',
    });
  } finally {
    await page.evaluate(async () =>
      (window as FrameWindow).heldMenuFocusFrames?.release(),
    );
  }
});
