// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^apps/storybook/stories/Comments\.stories\.tsx$

/**
 * @file CommentList.a11y.chromium.spec.ts
 * @input The built Lab/Comments composer-before-the-list story in real
 *   Chromium: a CommentList on its own, with a CommentComposer as its first
 *   child
 * @output Evidence that a list on its own is a labelled log: a posted comment
 *   reaches a screen reader once, through the log, and the viewer's typing in
 *   the composer reaches none
 * @position Browser binding for the list's log. It records every DOM change
 *   with the live setting that decides whether a screen reader hears it.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

const STORY = 'core-comments--composer-before-the-list';
const DRAFT = 'A draft nobody hears';

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => {
  await storybook?.close();
});

interface HeardChange {
  /** The live setting that decides: the nearest aria-live or live role. */
  readonly live: string;
  /** Whether the change is in the shared announcement channel's region. */
  readonly channel: boolean;
  readonly text: string;
}

/** Starts recording the text each DOM change adds, with its live setting. */
async function record(page: Page): Promise<void> {
  await page.evaluate(() => {
    const liveOf = (element: Element | null): string => {
      const container = element?.closest(
        '[aria-live], [role="log"], [role="status"], [role="alert"]',
      );
      if (container == null) {
        return 'none';
      }
      return (
        container.getAttribute('aria-live') ??
        (container.getAttribute('role') === 'alert' ? 'assertive' : 'polite')
      );
    };
    const changes: HeardChange[] = [];
    (window as unknown as {heard: HeardChange[]}).heard = changes;
    new MutationObserver(mutations => {
      for (const mutation of mutations) {
        const element =
          mutation.target instanceof Element
            ? mutation.target
            : mutation.target.parentElement;
        const text =
          mutation.type === 'characterData'
            ? (mutation.target.textContent ?? '')
            : Array.from(mutation.addedNodes)
                .map(node => node.textContent ?? '')
                .join('');
        if (text.trim() === '') {
          continue;
        }
        changes.push({
          live: liveOf(element),
          channel: element?.closest('[data-astryx-live-region]') != null,
          text,
        });
      }
    }).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });
}

/** The changes a screen reader would speak: those not in a live-off part. */
async function spoken(page: Page): Promise<HeardChange[]> {
  const heard = await page.evaluate(
    () => (window as unknown as {heard: HeardChange[]}).heard,
  );
  return heard.filter(
    change => change.live !== 'off' && change.live !== 'none',
  );
}

test('a list on its own announces a posted comment once and the viewer’s typing never', async ({
  page,
}) => {
  await page.goto(`${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`);
  const log = page.getByRole('log', {name: 'Threads in Comments'});
  await expect(log).toBeVisible();
  const input = page.getByRole('textbox', {name: 'Write a comment…'});
  await expect(input).toBeVisible();
  await record(page);

  await input.click();
  await page.keyboard.type(DRAFT);
  await expect(input).toHaveText(DRAFT);
  expect(await spoken(page)).toEqual([]);

  await page.keyboard.press('Enter');
  await expect(log.getByText(DRAFT)).toBeVisible();
  await expect(input).toHaveText('');
  const heard = (await spoken(page)).filter(change =>
    change.text.includes(DRAFT),
  );
  expect(heard).toHaveLength(1);
  expect(heard[0]).toMatchObject({live: 'polite', channel: false});
});
