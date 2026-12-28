// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/SideNav/ ^packages/core/src/TopNav/ ^packages/core/src/NavItem/ ^apps/storybook/stories/SideNav ^apps/storybook/stories/TopNav

/**
 * @file NavForcedColors.a11y.chromium.spec.ts
 * @input The built SideNav "Selected Rows" and TopNav "Drawer Items" stories
 *   in real Chromium with forced colors emulated, light and dark palettes
 * @output Browser evidence that a selected nav item's label reads against its
 *   Highlight fill: its text pixels differ from the pixels behind them, as do
 *   the icon's and an endContent Badge's, for a truncated label and a
 *   disabled one too (in SideNav and in TopNav's drawer), and a collapsed
 *   rail's selected row paints Highlight
 * @position Regression proof for the selected label's forced colors (Chromium
 *   only: Chromium paints a Canvas backplate behind text, which hid the label)
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';
// @ts-expect-error -- pngjs ships no declarations; runtime support is pinned.
import {PNG} from 'pngjs';

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => {
  await storybook?.close();
});

type Box = {x: number; y: number; width: number; height: number};
type Part = {box: Box; color: number[]};

const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map(value => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/**
 * The WCAG contrast between a part's own color and the color most of its
 * box shows, which is what sits behind it. A part whose color never shows in
 * its box (painted over, or the same color as behind it) reads 1.
 */
async function contrastIn(page: Page, part: Part | null): Promise<number> {
  if (part == null || part.box.width < 1 || part.box.height < 1) {
    return 1;
  }
  const png = PNG.sync.read(await page.screenshot({clip: part.box}));
  const counts = new Map<string, number>();
  for (let i = 0; i < png.data.length; i += 4) {
    const key = `${png.data[i]},${png.data[i + 1]},${png.data[i + 2]}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const behind = ranked[0][0].split(',').map(Number);
  const own = part.color;
  const shows = ranked.some(([key]) => {
    const color = key.split(',').map(Number);
    return (
      color.every((value, i) => Math.abs(value - own[i]) < 40) &&
      color.some((value, i) => value !== behind[i])
    );
  });
  if (!shows) {
    return 1;
  }
  const [hi, lo] = [luminance(own), luminance(behind)].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
}

/** The boxes of a selected item's label text, icon and Badge. */
async function partsOf(
  page: Page,
  selector: string,
): Promise<{label: Part | null; icon: Part | null; badge: Part | null}> {
  const item = page.locator(`${selector} [aria-current="page"]`).first();
  await item.waitFor();
  return item.evaluate(element => {
    const colorOf = (node: Element) =>
      (getComputedStyle(node).color.match(/[\d.]+/g) ?? [])
        .slice(0, 3)
        .map(Number);
    const part = (rect: DOMRect | null, node: Element | null | undefined) =>
      rect == null || node == null
        ? null
        : {
            box: {x: rect.x, y: rect.y, width: rect.width, height: rect.height},
            color: colorOf(node),
          };
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let text: Node | null = walker.nextNode();
    while (text != null && (text.textContent ?? '').trim() === '') {
      text = walker.nextNode();
    }
    let label: DOMRect | null = null;
    if (text?.parentElement != null) {
      // Only the part of the text its element shows (a truncated label).
      const range = document.createRange();
      range.selectNodeContents(text);
      const words = range.getBoundingClientRect();
      const shown = text.parentElement.getBoundingClientRect();
      const left = Math.max(words.left, shown.left);
      const right = Math.min(words.right, shown.right);
      label = new DOMRect(left, words.top, right - left, words.height);
    }
    const svg = element.querySelector('svg');
    const row = element.closest('li') ?? element;
    const badge = [...row.querySelectorAll('span')].find(
      span => span.textContent === '12' && span.children.length === 0,
    );
    return {
      label: part(label, text?.parentElement),
      icon: part(svg?.getBoundingClientRect() ?? null, svg),
      badge: part(badge?.getBoundingClientRect() ?? null, badge),
    };
  });
}

async function open(page: Page, story: string, colorScheme: 'light' | 'dark') {
  await page.emulateMedia({forcedColors: 'active', colorScheme});
  await page.goto(`${storybook.origin}/iframe.html?id=${story}&viewMode=story`);
  await page.evaluate(async () => document.fonts.ready);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`a selected item's label, icon and Badge, and a truncated selected label, read on the Highlight fill, ${colorScheme} palette`, async ({
    page,
  }) => {
    await open(page, 'core-sidenav--selected-rows', colorScheme);
    const parts = await partsOf(page, '[data-testid="selected-end-content"]');
    expect(await contrastIn(page, parts.label), 'label').toBeGreaterThan(3);
    expect(await contrastIn(page, parts.icon), 'icon').toBeGreaterThan(3);
    expect(await contrastIn(page, parts.badge), 'badge').toBeGreaterThan(3);
    const truncated = await partsOf(page, '[data-testid="selected-truncated"]');
    expect(
      await contrastIn(page, truncated.label),
      'truncated label',
    ).toBeGreaterThan(3);
  });

  for (const [name, story, selector] of [
    [
      'SideNav',
      'core-sidenav--selected-rows',
      '[data-testid="selected-disabled"]',
    ],
    [
      'TopNav drawer',
      'core-topnav--drawer-items',
      '[data-testid="drawer-disabled"]',
    ],
  ] as const) {
    test(`a selected, disabled item's label reads in HighlightText, ${name}, ${colorScheme} palette`, async ({
      page,
    }) => {
      await open(page, story, colorScheme);
      const parts = await partsOf(page, selector);
      const highlightText = await page.evaluate(() => {
        const probe = document.createElement('span');
        probe.style.color = 'HighlightText';
        document.body.append(probe);
        const color = getComputedStyle(probe).color;
        probe.remove();
        return (color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
      });
      expect(parts.label?.color).toEqual(highlightText);
      expect(await contrastIn(page, parts.label)).toBeGreaterThan(3);
    });
  }

  test(`a collapsed rail's selected row paints Highlight and its icon reads, ${colorScheme} palette`, async ({
    page,
  }) => {
    await open(page, 'core-sidenav--selected-rows', colorScheme);
    const item = page
      .locator('[data-testid="selected-collapsed"] [aria-current="page"]')
      .first();
    await item.waitFor();
    const highlight = await page.evaluate(() => {
      const probe = document.createElement('span');
      probe.style.backgroundColor = 'Highlight';
      document.body.append(probe);
      const color = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return color;
    });
    const fill = await item.evaluate(
      element => getComputedStyle(element).backgroundColor,
    );
    expect(fill.replace(/,\s*[\d.]+\)$/, ')').replace('rgba', 'rgb')).toBe(
      highlight.replace(/,\s*[\d.]+\)$/, ')').replace('rgba', 'rgb'),
    );
    const parts = await partsOf(page, '[data-testid="selected-collapsed"]');
    expect(await contrastIn(page, parts.icon)).toBeGreaterThan(3);
  });

  test(`a selected TopNav item in the drawer reads on its Highlight fill, ${colorScheme} palette`, async ({
    page,
  }) => {
    await open(page, 'core-topnav--drawer-items', colorScheme);
    const parts = await partsOf(page, '[data-testid="drawer-items"]');
    expect(await contrastIn(page, parts.label)).toBeGreaterThan(3);
  });
}
