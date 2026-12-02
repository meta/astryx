// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SideNavHeadingHoverClick.interaction.browser.spec.ts
 * @input The built `Core/SideNav` "Header with Menu" story in an expanded
 *   rail, driven by a real mouse
 * @output Real-browser proof of `component:SideNavHeading` FR5's click guard:
 *   a click on the heading soon after a hover opened its menu keeps the menu
 *   open. The open panel covers the heading, so that click lands on the
 *   panel's heading row, which jsdom cannot hit-test.
 * @position Browser proof; the unit cases are in SideNavHeading.test.tsx
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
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

// The project emulates a phone; the hover-open needs a mouse.
test.use({
  isMobile: false,
  hasTouch: false,
  viewport: {width: 1280, height: 800},
});

test('a click soon after a hover-open keeps the expanded heading menu open', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-sidenav--with-header-menu&viewMode=story`,
  );
  const trigger = page.getByRole('button', {name: /Open menu/});
  const subheading = page.getByText('Business Account').first();
  await subheading.waitFor();
  const box = await subheading.boundingBox();
  if (box == null) {
    throw new Error('The subheading has no box');
  }
  const point = {x: box.x + box.width / 2, y: box.y + box.height / 2};

  // Start outside the heading, as a person's pointer does, then move in.
  await page.mouse.move(10, 10);
  await page.waitForTimeout(100);
  await page.mouse.move(point.x, point.y, {steps: 5});
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');

  // Record every value the trigger reports from the click on.
  await trigger.evaluate(element => {
    const values: string[] = [];
    (window as unknown as {expandedValues: string[]}).expandedValues = values;
    new MutationObserver(() => {
      values.push(element.getAttribute('aria-expanded') ?? '');
    }).observe(element, {attributes: true, attributeFilter: ['aria-expanded']});
  });
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(400);

  const values = await page.evaluate(
    () => (window as unknown as {expandedValues: string[]}).expandedValues,
  );
  expect(values).not.toContain('false');
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
});
