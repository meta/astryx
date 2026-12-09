// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ToastDeferredViewport.interaction.browser.spec.ts
 * @input The deferred Toast story, whose page has no static import of the
 *   toast viewport, with the viewport chunk's first request failed
 * @output Tests that a failed viewport load loses no toast: the toast waits,
 *   and the next try loads the viewport and shows it, in Chromium. In WebKit
 *   the error names no URL, so the browser keeps the failed module and the
 *   toast stays hidden until reload: a known gap, skipped here.
 * @position A browser keeps a native module whose fetch failed in its module
 *   map. A mocked loader cannot show that, so this runs against the real
 *   chunk request.
 */
import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import {openStory, withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

test('a toast shown after the viewport chunk failed to load waits and then shows', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'WebKit names no URL in a failed import, so the viewport stays hidden until reload (component:Toast FR16 gap).',
  );
  const failed: string[] = [];
  await page.route(/ToastViewport[^/]*\.js(\?.*)?$/, async route => {
    if (failed.length === 0) {
      failed.push(route.request().url());
      await route.abort('failed');
      return;
    }
    await route.continue();
  });
  await openStory(page, storybook(), 'core-toast-deferred--first-toast');
  // The idle preload asks for the viewport chunk first, and that request fails.
  await expect.poll(() => failed.length, {timeout: 10_000}).toBe(1);
  await page.getByRole('button', {name: 'Show toast'}).click();
  await expect(page.getByText('Saved')).toBeVisible({timeout: 10_000});
});
