// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ToastDismissWhileOpening.interaction.browser.spec.ts
 * @input The ErrorPersists story, whose toast stays until it is dismissed, on
 *   a phone page, in Chromium and WebKit, with and without reduced motion.
 * @output Tests that a toast dismissed while its row opens leaves no row
 *   behind: when the row mounts, as its entrance starts, and one frame after.
 * @position A dismissal during the entrance can find the row still collapsed.
 *   The browser then starts no collapse, so the row cannot wait for one.
 */
import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {openStory, withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

test.use({
  viewport: {width: 390, height: 844},
  isMobile: true,
  hasTouch: true,
});

type Moment =
  | 'when its row mounts'
  | 'as its entrance starts'
  | 'one frame after its entrance starts';

/**
 * Dismisses the next toast at a moment of its entrance. A mutation observer
 * runs before the next frame, so a dismissal when the row mounts comes before
 * the entrance starts.
 */
async function dismissNextToast(page: Page, moment: Moment): Promise<void> {
  await page.evaluate(when => {
    const dismissButton = (row: Element) =>
      [...row.querySelectorAll<HTMLElement>('button')].find(
        button => button.getAttribute('aria-label') === 'Dismiss notification',
      );
    const dismiss = (row: Element) => {
      document.documentElement.dataset.toastDismissed = 'true';
      dismissButton(row)?.click();
    };
    const observer = new MutationObserver(() => {
      const row = document.querySelector('[data-toast-id]');
      if (row == null || dismissButton(row) == null) {
        return;
      }
      observer.disconnect();
      if (when === 'when its row mounts') {
        dismiss(row);
        return;
      }
      let isArmed = true;
      row.addEventListener('transitionrun', event => {
        if (
          !isArmed ||
          event.target !== row ||
          (event as TransitionEvent).propertyName !== 'grid-template-rows'
        ) {
          return;
        }
        isArmed = false;
        if (when === 'as its entrance starts') {
          dismiss(row);
          return;
        }
        requestAnimationFrame(() => dismiss(row));
      });
    });
    observer.observe(document.body, {childList: true, subtree: true});
  }, moment);
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  for (const moment of [
    'when its row mounts',
    'as its entrance starts',
    'one frame after its entrance starts',
  ] as const) {
    test(`a toast dismissed ${moment} leaves no row behind (reduced motion: ${reducedMotion})`, async ({
      page,
    }) => {
      await page.emulateMedia({reducedMotion});
      await openStory(page, storybook(), 'core-toast--error-persists');
      await dismissNextToast(page, moment);
      await page.getByRole('button', {name: 'Trigger error'}).click();

      await expect(page.locator('html')).toHaveAttribute(
        'data-toast-dismissed',
        'true',
      );
      await expect(page.locator('[data-toast-id]')).toHaveCount(0);
    });
  }
}
