// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/HoverCard

/**
 * @file HoverCardRenderTrigger.a11y.chromium.spec.ts
 * @input Built Storybook, the HoverCard `renderTrigger` story: a Link in a
 *   byline spaced by `* + *`, and a disabled Button
 * @output Real-browser proof that the caller's control keeps the row's
 *   spacing, exposes the card's state in Chromium's accessibility tree, takes
 *   focus back when Escape closes the card, and that a disabled Button opens
 *   its card on focus only
 * @position Browser evidence for `component:HoverCard` FR2 and FR3 with
 *   `renderTrigger`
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
test.afterAll(async () => storybook?.close());

async function openStory(page: Page) {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-hovercard--render-trigger&viewMode=story`,
  );
  await page.getByRole('link', {name: 'Ruby Cheung'}).waitFor();
}

type AxNode = {
  role?: {value?: string};
  name?: {value?: string};
  properties?: {name: string; value: {value?: unknown}}[];
  ignored?: boolean;
};

/** The `expanded` state Chromium's accessibility tree gives a named node. */
async function axExpanded(page: Page, role: string, name: string) {
  const cdp = await page.context().newCDPSession(page);
  const {nodes} = (await cdp.send(
    'Accessibility.getFullAXTree',
  )) as unknown as {
    nodes: AxNode[];
  };
  await cdp.detach();
  const node = nodes.find(
    candidate =>
      candidate.ignored !== true &&
      candidate.role?.value === role &&
      candidate.name?.value === name,
  );
  expect(node, `${role} "${name}" in the accessibility tree`).toBeDefined();
  return node?.properties?.find(property => property.name === 'expanded')?.value
    .value;
}

test('a link trigger keeps its byline spacing and exposes the card state', async ({
  page,
}) => {
  await openStory(page);
  const bylineGaps = async () =>
    page.evaluate(() => {
      const links = [
        ...document.querySelectorAll<HTMLElement>('[data-testid="byline"] a'),
      ].map(link => link.getBoundingClientRect());
      return [links[1].left - links[0].right, links[2].left - links[1].right];
    });
  const closed = await bylineGaps();
  expect(Math.abs(closed[0] - closed[1])).toBeLessThan(0.5);
  expect(await axExpanded(page, 'link', 'Ruby Cheung')).toBe(false);

  await page.getByRole('link', {name: 'Ruby Cheung'}).hover();
  const card = page.getByRole('dialog', {name: 'Ruby Cheung'});
  await expect(card).toBeVisible();
  // The open card renders outside the row, so the gaps stay the same.
  const open = await bylineGaps();
  expect(Math.abs(open[0] - closed[0])).toBeLessThan(0.5);
  expect(Math.abs(open[1] - closed[1])).toBeLessThan(0.5);
  expect(await axExpanded(page, 'link', 'Ruby Cheung')).toBe(true);
  await expect(page.getByRole('link', {name: 'Ruby Cheung'})).toHaveAttribute(
    'aria-controls',
    (await card.getAttribute('id')) ?? '',
  );
});

test('Escape from inside the card returns focus to the link without reopening it', async ({
  page,
}) => {
  await openStory(page);
  await page.getByRole('link', {name: 'Alex Kim'}).focus();
  await page.keyboard.press('Tab');
  const ruby = page.getByRole('link', {name: 'Ruby Cheung'});
  await expect(ruby).toBeFocused();
  const card = page.getByRole('dialog', {name: 'Ruby Cheung'});
  await expect(card).toBeVisible();
  await page.getByRole('button', {name: 'Message'}).focus();
  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
  await expect(ruby).toBeFocused();
  await page.waitForTimeout(600);
  await expect(card).toBeHidden();
});

test('a disabled Button opens its card on focus, not on hover', async ({
  page,
}) => {
  await openStory(page);
  const follow = page.getByRole('button', {name: 'Follow'});
  await follow.hover();
  await page.waitForTimeout(600);
  const card = page.getByRole('dialog', {name: 'Why is Follow off?'});
  await expect(card).toBeHidden();
  await follow.focus();
  await expect(card).toBeVisible();
});
