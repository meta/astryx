// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SideNavSectionHiddenEndContent.a11y.chromium.spec.ts
 * @input The built Storybook's `Core/SideNav` hidden-header end content
 *   stories: a section with a button in `endContent` whose header is hidden by
 *   `isHeaderHidden` or by a collapsed rail, between two rows
 * @output Real-Chromium proof of `component:SideNavSection` FR3: while the
 *   header is hidden, its end content stays rendered but Tab never reaches it
 *   and the accessibility tree does not contain it; the group keeps its name
 * @position Testing; the unit cases are in SideNav.test.tsx
 *
 * SYNC: When modified, update the FR3 Verification row in SideNavSection.spec.md.
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

let storybook: StaticServer;

test.beforeAll(async () => {
  storybook = await serveStorybook(DEFAULT_STORYBOOK_DIR);
});

test.afterAll(async () => {
  await storybook?.close();
});

for (const story of [
  'core-sidenav--hidden-header-end-content-action',
  'core-sidenav--collapsed-rail-end-content-action',
]) {
  test(`Tab skips the end content of a hidden section header (${story})`, async ({
    page,
  }) => {
    await page.goto(
      `${storybook.origin}/iframe.html?id=${story}&viewMode=story`,
    );
    const alpha = page.getByRole('link', {name: 'Alpha'});
    await alpha.waitFor();

    const action = page.locator('button', {hasText: 'Add project'});
    await expect(action).toHaveCount(1);
    await expect(page.getByRole('group', {name: 'Projects'})).toHaveCount(1);

    // Playwright's role queries ignore `inert`, so read Chromium's own
    // accessibility tree.
    const cdp = await page.context().newCDPSession(page);
    const {nodes} = (await cdp.send('Accessibility.getFullAXTree')) as {
      nodes: {ignored: boolean; name?: {value?: unknown}}[];
    };
    const exposed = nodes.filter(
      node => !node.ignored && node.name?.value === 'Add project',
    );
    expect(exposed).toEqual([]);

    await alpha.focus();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', {name: 'Beacon'})).toBeFocused();
    await expect(action).not.toBeFocused();

    await page.keyboard.press('Shift+Tab');
    await expect(alpha).toBeFocused();
  });
}
