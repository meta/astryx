// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/theme/Theme ^packages/core/src/reset.css ^apps/storybook/stories/ThemeColorScheme

/**
 * @file ThemeColorScheme.a11y.chromium.spec.ts
 * @input The Core/Themes/ColorScheme story in a built Storybook, with the
 *   toolbar theme set to none, in Chromium
 * @output Real-engine proof that a system Theme takes the scheme of the page
 *   root, so a host that forces the root dark gets dark inside the Theme and
 *   from `useTheme()`; that the root follows the reader's preference with
 *   reset.css, and that without it a root that names no scheme stays light
 *   unless the page's color-scheme meta names dark, in the CSS and in
 *   `useTheme()`;
 *   that a system Theme under a Theme that forces light follows the reader's
 *   preference; and that a root Theme that forces dark keeps the page dark
 * @position Run with `pnpm test:a11y-contract`. Which scheme an element
 *   resolves in needs a real engine.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

const STORY = 'core-themes-colorscheme--cases';
const FORCED_ROOT_STORY = 'core-themes-colorscheme--forced-root';
const TOAST_STORY = 'core-themes-colorscheme--toast-under-forced';
const LIGHT = 'rgb(1, 2, 3)';
const DARK = 'rgb(4, 5, 6)';

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => {
  await storybook?.close();
});

/**
 * Open the story. Storybook pins the page root and the story's frame to the
 * toolbar's scheme; that is taken away, so the root is what reset.css and the
 * host make it. A host scheme arrives in a style element, or with `hostLink`
 * in a linked stylesheet that applies when it loads.
 */
async function openStory(
  page: Page,
  {
    story = STORY,
    withoutReset = false,
    hostScheme,
    hostLink = false,
  }: {
    story?: string;
    withoutReset?: boolean;
    hostScheme?: string;
    hostLink?: boolean;
  } = {},
): Promise<void> {
  await page.goto(
    `${storybook.origin}/iframe.html?id=${story}&viewMode=story&globals=astryxTheme:none`,
  );
  await page.locator('[data-probe]').first().waitFor();
  await page.evaluate(
    ({withoutReset: dropReset, hostScheme: forced, hostLink: linked}) => {
      document.documentElement.style.removeProperty('color-scheme');
      for (const element of document.querySelectorAll<HTMLElement>(
        '[style*="color-scheme"]',
      )) {
        element.style.removeProperty('color-scheme');
      }
      for (const style of Array.from(document.querySelectorAll('style'))) {
        if (
          /^\s*:root\s*\{\s*color-scheme:\s*light;?\s*\}\s*$/.test(
            style.textContent ?? '',
          )
        ) {
          style.remove();
        }
      }
      if (dropReset) {
        for (const sheet of Array.from(document.styleSheets)) {
          const text = Array.from(sheet.cssRules, rule => rule.cssText).join(
            '\n',
          );
          // reset.css: its box-sizing rule for every element.
          if (text.includes(':where(*)') && text.includes('box-sizing')) {
            sheet.disabled = true;
          }
        }
      }
      if (forced != null && linked) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = `data:text/css,${encodeURIComponent(`:root { color-scheme: ${forced}; }`)}`;
        document.head.append(link);
      } else if (forced != null) {
        const style = document.createElement('style');
        style.textContent = `:root { color-scheme: ${forced}; }`;
        document.head.append(style);
      }
    },
    {withoutReset, hostScheme, hostLink},
  );
}

/** Each probe's colour: LIGHT or DARK, the scheme it resolves in. */
async function schemes(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() =>
    Object.fromEntries(
      Array.from(document.querySelectorAll('[data-probe]'), element => [
        element.getAttribute('data-probe') ?? '',
        getComputedStyle(element).color,
      ]),
    ),
  );
}

/** The mode `useTheme()` reports at each probe. */
async function hookModes(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() =>
    Object.fromEntries(
      Array.from(document.querySelectorAll('[data-probe]'), element => [
        element.getAttribute('data-probe') ?? '',
        element.getAttribute('data-hook-mode') ?? '',
      ]),
    ),
  );
}

test.describe('the reader prefers light', () => {
  test.use({colorScheme: 'light'});

  test('a system Theme takes a dark scheme a host forces on the page root', async ({
    page,
  }) => {
    await openStory(page, {hostScheme: 'dark'});
    expect(await schemes(page)).toEqual({
      'root-system': DARK,
      'forced-light': LIGHT,
      'system-under-light': LIGHT,
      'system-under-system': DARK,
    });
    // useTheme() reads the host's root as the CSS does, once the host's
    // stylesheet arrives.
    await expect
      .poll(async () => hookModes(page))
      .toEqual({
        'root-system': 'dark',
        'forced-light': 'light',
        'system-under-light': 'light',
        'system-under-system': 'dark',
      });
  });

  test('useTheme() reads a dark scheme a host links after the page drew', async ({
    page,
  }) => {
    await openStory(page, {hostScheme: 'dark', hostLink: true});
    await expect
      .poll(async () => hookModes(page))
      .toEqual({
        'root-system': 'dark',
        'forced-light': 'light',
        'system-under-light': 'light',
        'system-under-system': 'dark',
      });
    expect(await schemes(page)).toEqual({
      'root-system': DARK,
      'forced-light': LIGHT,
      'system-under-light': LIGHT,
      'system-under-system': DARK,
    });
  });

  test('a root Theme that forces dark keeps the page dark', async ({page}) => {
    await openStory(page, {story: FORCED_ROOT_STORY});
    expect(
      await page.evaluate(
        () => getComputedStyle(document.documentElement).colorScheme,
      ),
    ).toBe('dark');
    expect(await schemes(page)).toEqual({page: DARK, 'forced-root': DARK});
  });

  test('with no host scheme, a system Theme is light', async ({page}) => {
    await openStory(page);
    expect(await schemes(page)).toEqual({
      'root-system': LIGHT,
      'forced-light': LIGHT,
      'system-under-light': LIGHT,
      'system-under-system': LIGHT,
    });
  });
});

test.describe('the reader prefers dark', () => {
  test.use({colorScheme: 'dark'});

  test('with reset.css, a system Theme is dark, and dark again under a forced light Theme', async ({
    page,
  }) => {
    await openStory(page);
    expect(await schemes(page)).toEqual({
      'root-system': DARK,
      'forced-light': LIGHT,
      'system-under-light': DARK,
      'system-under-system': DARK,
    });
  });

  test('without reset.css, on a root that names no scheme, a system Theme matches the light page', async ({
    page,
  }) => {
    await openStory(page, {withoutReset: true});
    expect(
      await page.evaluate(
        () => getComputedStyle(document.documentElement).colorScheme,
      ),
    ).toBe('normal');
    // Under a Theme that forces light, a system Theme follows the reader.
    expect(await schemes(page)).toEqual({
      'root-system': LIGHT,
      'forced-light': LIGHT,
      'system-under-light': DARK,
      'system-under-system': LIGHT,
    });
    await expect
      .poll(async () => hookModes(page))
      .toEqual({
        'root-system': 'light',
        'forced-light': 'light',
        'system-under-light': 'dark',
        'system-under-system': 'light',
      });
  });

  test('without reset.css, a page whose color-scheme meta names both schemes is dark, in the CSS and in useTheme()', async ({
    page,
  }) => {
    await openStory(page, {withoutReset: true});
    await page.evaluate(() => {
      const meta = document.createElement('meta');
      meta.name = 'color-scheme';
      meta.content = 'light dark';
      document.head.append(meta);
    });
    expect(await schemes(page)).toEqual({
      'root-system': DARK,
      'forced-light': LIGHT,
      'system-under-light': DARK,
      'system-under-system': DARK,
    });
    await expect
      .poll(async () => hookModes(page))
      .toEqual({
        'root-system': 'dark',
        'forced-light': 'light',
        'system-under-light': 'dark',
        'system-under-system': 'dark',
      });
  });
});

/**
 * The scheme the Theme that draws a toast resolves in: LIGHT or DARK. The
 * toast's own surface is inverted, so the probe goes on that Theme's wrapper.
 */
async function toastScheme(page: Page): Promise<string> {
  await page.getByRole('button', {name: 'Show toast'}).click();
  const toast = page.getByText('toast-under-dark').first();
  await toast.waitFor();
  return toast.evaluate(element => {
    const probe = document.createElement('span');
    probe.style.color = 'light-dark(rgb(1, 2, 3), rgb(4, 5, 6))';
    (element.closest('[data-astryx-theme]') ?? document.body).append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
}

test.describe('a host that forces dark on the root and on its body', () => {
  test.use({colorScheme: 'light'});

  test("a root system Theme keeps the host's dark scheme", async ({page}) => {
    await openStory(page, {hostScheme: 'dark'});
    await page.evaluate(() => document.body.setAttribute('data-theme', 'dark'));
    expect((await schemes(page))['root-system']).toBe(DARK);
  });
});

for (const reader of ['light', 'dark'] as const) {
  test.describe(`a ${reader} reader`, () => {
    test.use({colorScheme: reader});

    test("a toast shown from a system Theme inside a forced dark one takes that system Theme's scheme", async ({
      page,
    }) => {
      await openStory(page, {story: TOAST_STORY});
      const expected = reader === 'light' ? LIGHT : DARK;
      expect((await schemes(page))['system-under-dark']).toBe(expected);
      expect(await toastScheme(page)).toBe(expected);
    });
  });
}
