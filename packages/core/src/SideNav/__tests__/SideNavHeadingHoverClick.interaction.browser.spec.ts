// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SideNavHeadingHoverClick.interaction.browser.spec.ts
 * @input The built `Core/SideNav` "Header with Menu" story in an expanded
 *   rail, driven by a real mouse
 * @output Real-browser proof of `component:SideNavHeading` FR5's click guard:
 *   a click on the heading soon after a hover opened its menu keeps the menu
 *   open, and a later click closes it for good. The open panel covers the
 *   heading, so those clicks land on the panel's heading row, which jsdom
 *   cannot hit-test, and the hiding panel's own leave is real only here.
 * @position Browser proof; the unit cases are in SideNavHeading.test.tsx
 */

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

// The project emulates a phone; the hover-open needs a mouse.
test.use({
  isMobile: false,
  hasTouch: false,
  viewport: {width: 1280, height: 800},
});

async function hoverOpen(page: Page) {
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
  return trigger;
}

// Records every value the trigger reports from now on.
async function clickAndRecord(page: Page, trigger: Locator) {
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
  return page.evaluate(
    () => (window as unknown as {expandedValues: string[]}).expandedValues,
  );
}

test('a click soon after a hover-open keeps the expanded heading menu open', async ({
  page,
}) => {
  const trigger = await hoverOpen(page);
  const values = await clickAndRecord(page, trigger);
  expect(values).not.toContain('false');
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
});

test('a click after the click guard closes the expanded heading menu and it stays closed', async ({
  page,
}) => {
  const trigger = await hoverOpen(page);
  // Past the click guard, the click on the panel's heading row closes the
  // menu. The pointer stays still over the heading as the panel hides.
  await page.waitForTimeout(700);
  const values = await clickAndRecord(page, trigger);
  expect(values).toEqual(['false']);
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});
