// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/SideNav core/TopNav core/SegmentedControl ^packages/core/src/NavItem/navItemStyles ^apps/storybook/stories/(SideNav|TopNav|SegmentedControl)\.stories

/**
 * @file NavigationSelectionWeight.a11y.chromium.spec.ts
 * @input SideNav and TopNav in both modes; Segmented Control in light mode
 * @output Selection weights and rendered navigation fill and text contrast
 * @position Regression test for shared selection weights and fills
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';
import {compositeOver, contrastRatio} from '../../theme/contrast';
import {parseColor, type RGBA} from '../../utils/color';

function paintedSelectionFill(fill: string, backgrounds: string[]): RGBA {
  const selected = parseColor(fill);
  if (!selected) {
    throw new Error(`Cannot resolve selection fill: ${fill}`);
  }
  if (selected.a === 1) {
    return selected;
  }
  const layers: RGBA[] = [];
  for (const background of backgrounds) {
    const layer = parseColor(background);
    if (!layer) {
      throw new Error(`Cannot resolve selection backdrop: ${background}`);
    }
    if (layer.a === 1) {
      const backdrop = layers.reduceRight(
        (painted, overlay) => compositeOver(overlay, painted),
        layer,
      );
      return compositeOver(selected, backdrop);
    }
    layers.push(layer);
  }
  throw new Error('Expected an opaque backdrop in the navigation story');
}

const examples = [
  {
    story: 'core-sidenav--default',
    role: 'link',
    selected: 'Dashboard',
    unselected: 'Analytics',
  },
  {
    story: 'core-topnav--default',
    role: 'link',
    selected: 'Home',
    unselected: 'Products',
  },
  {
    story: 'core-segmentedcontrol--default',
    role: 'radio',
    selected: 'Grid',
    unselected: 'List',
  },
] as const;

// A segment's weights and checked state do not depend on the color mode, so
// its example runs in one mode. The nav examples also check the fill.
const modesFor = (role: string) =>
  role === 'radio' ? (['light'] as const) : (['light', 'dark'] as const);

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => storybook?.close());

test.use({viewport: {width: 1280, height: 800}});

for (const {story, role, selected, unselected} of examples) {
  for (const mode of modesFor(role)) {
    test(`${story} uses regular and semibold selection weights in ${mode}`, async ({
      page,
    }) => {
      await page.goto(
        `${storybook.origin}/iframe.html?id=${story}&viewMode=story&globals=colorMode:${mode};astryxTheme:neutral`,
      );
      await holdMotionStill(page);
      await expect(page.locator('html')).toHaveCSS('color-scheme', mode);
      const current = page.getByRole(role, {name: selected, exact: true});
      const other = page.getByRole(role, {name: unselected, exact: true});
      await expect(current).toBeVisible();
      await expect(other).toBeVisible();
      if (role === 'radio') {
        await expect(current).toBeChecked();
        await expect(other).not.toBeChecked();
      } else {
        await expect(current).toHaveAttribute('aria-current', 'page');
        await expect(other).not.toHaveAttribute('aria-current', 'page');
        const {mutedAccent, ink, backgrounds} = await current.evaluate(
          element => {
            const swatch = document.createElement('span');
            swatch.hidden = true;
            swatch.style.backgroundColor = 'var(--color-accent-muted)';
            element.append(swatch);
            const mutedAccent = getComputedStyle(swatch).backgroundColor;
            swatch.remove();
            const backgrounds: string[] = [];
            for (
              let parent = element.parentElement;
              parent;
              parent = parent.parentElement
            ) {
              backgrounds.push(getComputedStyle(parent).backgroundColor);
            }
            return {
              mutedAccent,
              ink: getComputedStyle(element).color,
              backgrounds,
            };
          },
        );
        expect(
          contrastRatio(ink, paintedSelectionFill(mutedAccent, backgrounds)),
        ).toBeGreaterThanOrEqual(4.5);
        await expect(current).toHaveCSS('background-color', mutedAccent);
        await expect(other).not.toHaveCSS('background-color', mutedAccent);
        await current.hover();
        await expect(current).toHaveCSS('background-color', mutedAccent);
      }
      await expect(current).toHaveCSS('font-weight', '600');
      await expect(other).toHaveCSS('font-weight', '400');
      await test.info().attach(`${story} in ${mode}`, {
        body: await page.locator('#storybook-root').screenshot(),
        contentType: 'image/png',
      });
    });
  }
}
