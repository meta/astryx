// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SideNavDisabledParent.interaction.browser.spec.ts
 * @input The built SideNav "Disabled Parents" stories, expanded and in a
 *   collapsed rail
 * @output Real-browser evidence that a disabled parent's expand control takes
 *   a real pointer click, while the disabled primary link stays inert
 * @position Browser proof of SideNavItem FR3 for disabled parents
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

function storyUrl(id: string): string {
  return `${storybook.origin}/iframe.html?id=${id}&viewMode=story`;
}

test('a disabled split row collapses by a click on its toggle', async ({
  page,
}) => {
  await page.goto(storyUrl('core-sidenav--disabled-parents'));
  // The toggle's name flips from "Collapse" to "Expand" with its state.
  const toggle = page.getByRole('button', {
    name: /^(collapse|expand) reports$/i,
  });
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('link', {name: 'Weekly'})).toBeHidden();
});

test('a disabled split row keeps its primary inert', async ({page}) => {
  await page.goto(storyUrl('core-sidenav--disabled-parents'));
  const primary = page.getByRole('button', {name: 'Reports', exact: true});
  await expect(primary).toHaveAttribute('aria-disabled', 'true');
  await primary.click({force: true});
  await expect(page).not.toHaveURL(/#reports$/);
});

test('a disabled whole-row parent collapses by a click', async ({page}) => {
  await page.goto(storyUrl('core-sidenav--disabled-parents'));
  const row = page.getByRole('button', {name: 'Projects', exact: true});
  await expect(row).not.toHaveAttribute('aria-disabled', 'true');
  await row.click();
  await expect(row).toHaveAttribute('aria-expanded', 'false');
});

test('a disabled parent opens its flyout by a click in a collapsed rail', async ({
  page,
}) => {
  await page.goto(storyUrl('core-sidenav--disabled-parents-collapsed'));
  await page.getByRole('button', {name: 'Projects', exact: true}).click();
  await expect(page.getByRole('link', {name: 'Website'})).toBeVisible();
});
