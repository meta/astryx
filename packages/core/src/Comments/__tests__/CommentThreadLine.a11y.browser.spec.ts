// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/Comments/ ^apps/storybook/stories/CommentParts

/**
 * @file CommentThreadLine.a11y.browser.spec.ts
 * @input The `Core/Comments` "Thread" and "Long Name" stories in a built
 *   Storybook, at a phone width.
 * @output Real-engine proof of the thread line and the avatar column: the
 *   line runs from 4px under one avatar to 4px above the next, straight into
 *   a row without an avatar or a typing row, and not under the reply box;
 *   comment text starts after the avatar column on every row.
 * @position Run with `pnpm test:a11y-contract`. The line is CSS that reads
 *   each comment's next sibling, so only a shipping engine shows it.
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

interface Row {
  isComment: boolean;
  top: number;
  bottom: number;
  avatar: {top: number; bottom: number} | null;
  line: {top: number; bottom: number} | null;
  textStart: number | null;
}

async function rows(page: Page, story: string): Promise<Row[]> {
  await page.setViewportSize({width: 390, height: 800});
  await page.goto(`${storybook.origin}/iframe.html?id=${story}&viewMode=story`);
  await expect(page.getByRole('article').first()).toBeVisible();
  await page.evaluate(async () => document.fonts.ready);
  return page.evaluate(() => {
    const group = document.querySelector('[role="group"]');
    return [...(group?.firstElementChild?.children ?? [])].map(row => {
      const box = row.getBoundingClientRect();
      const before = getComputedStyle(row, '::before');
      const hasLine = before.content !== 'none' && before.content !== 'normal';
      const avatar =
        row instanceof HTMLElement && row.dataset.avatar === 'true'
          ? row.firstElementChild?.getBoundingClientRect()
          : null;
      const header = row.querySelector('time')?.closest('div');
      return {
        isComment: row.tagName === 'ARTICLE',
        top: box.top,
        bottom: box.bottom,
        avatar: avatar ? {top: avatar.top, bottom: avatar.bottom} : null,
        line: hasLine
          ? {
              top: box.top + parseFloat(before.top),
              bottom: box.bottom - parseFloat(before.bottom),
            }
          : null,
        textStart: header
          ? header.getBoundingClientRect().left - box.left
          : null,
      };
    });
  });
}

test('the thread line joins avatars, crosses into rows without one, and ends at the last row', async ({
  page,
}) => {
  const [first, second, noAvatar, typing] = await rows(
    page,
    'core-comments--thread',
  );
  // 4px under each avatar, 4px above the next one.
  expect(first.line?.top).toBeCloseTo((first.avatar?.bottom ?? 0) + 4, 0);
  expect(first.line?.bottom).toBeCloseTo((second.avatar?.top ?? 0) - 4, 0);
  // Into a row without an avatar: across the whole gap, to its top.
  expect(second.line?.bottom).toBeCloseTo(noAvatar.top, 0);
  // A row without an avatar starts its line at its own top, and the line
  // reaches the typing row.
  expect(noAvatar.line?.top).toBeCloseTo(noAvatar.top, 0);
  expect(noAvatar.line?.bottom).toBeCloseTo(typing.top, 0);
  // The last row has no line, so the reply box below gets none.
  expect(typing.isComment).toBe(false);
  expect(typing.line).toBeNull();
  // Comment text starts after the 28px column and its 8px gap, with or
  // without an avatar.
  for (const row of [first, second, noAvatar]) {
    expect(row.textStart).toBeCloseTo(36, 0);
  }
});

test('a long name wraps, and the line still reaches the next avatar', async ({
  page,
}) => {
  const [long, next] = await rows(page, 'core-comments--long-name');
  expect(long.bottom - long.top).toBeGreaterThan(60);
  expect(long.line?.bottom).toBeCloseTo((next.avatar?.top ?? 0) - 4, 0);
  expect(next.line).toBeNull();
});
