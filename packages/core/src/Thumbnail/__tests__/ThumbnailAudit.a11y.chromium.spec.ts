// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit Thumbnail

/**
 * @file ThumbnailAudit.a11y.chromium.spec.ts
 * @input Exact-head Core/Thumbnail stories across themes, modes, direction,
 *   pointer, and driven states (keyboard focus on Open and Remove, hover)
 * @output Screenshots and fail-closed sensor receipts for the Thumbnail
 *   whole-component audit: group and button names, focus indicators, the
 *   remove press area, the remove position, and the placeholder contrast
 * @position Component-owned audit evidence; CI runs it only for a Thumbnail
 *   audit pull request
 */

import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

const OUTPUT = path.resolve('thumbnail-audit-evidence');
const WIDE = {width: 640, height: 400};
const PHONE = {width: 390, height: 844};

type Mode = 'light' | 'dark';
type Theme = 'neutral' | 'gothic' | 'y2k';
type Direction = 'ltr' | 'rtl';
type Drive = 'rest' | 'focus-open' | 'focus-remove' | 'hover';

type AuditCase = {
  key: string;
  story: string;
  mode: Mode;
  theme: Theme;
  direction: Direction;
  drive: Drive;
  /** A touch screen: a coarse primary pointer that cannot hover. */
  isTouch: boolean;
  viewport: {width: number; height: number};
};

type AuditReceipt = {
  passed: boolean;
  expected: Record<string, unknown>;
  failures: string[];
};

const cases: AuditCase[] = [];
function add(
  story: string,
  options: {
    theme?: Theme;
    direction?: Direction;
    modes?: Mode[];
    drive?: Drive;
    isTouch?: boolean;
  } = {},
) {
  const theme = options.theme ?? 'neutral';
  const direction = options.direction ?? 'ltr';
  const drive = options.drive ?? 'rest';
  const isTouch = options.isTouch ?? false;
  for (const mode of options.modes ?? ['light', 'dark']) {
    const parts = [story, drive === 'rest' ? '' : drive];
    if (isTouch) {
      parts.push('touch');
    }
    parts.push(theme);
    if (direction === 'rtl') {
      parts.push('rtl');
    }
    cases.push({
      key: `${parts.filter(Boolean).join('-')}-${mode}`,
      story,
      mode,
      theme,
      direction,
      drive,
      isTouch,
      viewport: isTouch ? PHONE : WIDE,
    });
  }
}

add('default');
add('default', {theme: 'gothic', modes: ['light']});
add('default', {theme: 'y2k', modes: ['light']});
add('with-label');
add('with-remove');
add('with-remove', {direction: 'rtl', modes: ['light']});
add('remove-on-hover', {modes: ['light']});
add('remove-on-hover', {drive: 'hover', modes: ['light']});
add('remove-on-hover', {isTouch: true, modes: ['light']});
add('clickable', {drive: 'focus-open'});
add('clickable-with-remove');
add('clickable-with-remove', {drive: 'focus-open'});
add('clickable-with-remove', {drive: 'focus-remove'});
add('clickable-with-remove', {
  drive: 'focus-remove',
  theme: 'y2k',
  modes: ['light'],
});
add('clickable-with-remove', {isTouch: true});
add('loading');
add('uploading');
add('placeholder');
add('placeholder', {theme: 'gothic', modes: ['light']});
add('disabled');
add('with-caption', {modes: ['light']});

test.describe.configure({retries: 0});
let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

function storyUrl(item: AuditCase) {
  return `${server.origin}/iframe.html?id=core-thumbnail--${item.story}&viewMode=story&globals=colorMode:${item.mode};astryxTheme:${item.theme};direction:${item.direction}`;
}

async function settle(page: Page) {
  await holdMotionStill(page);
  await page.evaluate(async () => document.fonts.ready);
  await page.evaluate(async () => {
    await Promise.all(
      Array.from(document.images).map(async image =>
        image.complete ? null : image.decode().catch(() => null),
      ),
    );
  });
  await page.evaluate(
    async () =>
      new Promise<void>(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await page.waitForTimeout(40);
}

async function drive(page: Page, item: AuditCase) {
  const root = page.locator('#storybook-root');
  switch (item.drive) {
    case 'rest':
      return 'rest';
    case 'focus-open': {
      // Keyboard focus shows the focus-visible ring, so move it with Tab.
      await page.keyboard.press('Tab');
      return root
        .locator('button[aria-label^="Open "]')
        .first()
        .evaluate(node => node === document.activeElement);
    }
    case 'focus-remove': {
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      return root
        .locator('button[aria-label^="Remove "]')
        .first()
        .evaluate(node => node === document.activeElement);
    }
    case 'hover': {
      const thumbnail = root.locator('.astryx-thumbnail').first();
      await thumbnail.hover();
      return thumbnail.evaluate(node => node.matches(':hover'));
    }
  }
}

async function observe(page: Page) {
  return page.evaluate(() => {
    const round = (value: number) => Math.round(value * 100) / 100;
    type RGBA = {r: number; g: number; b: number; a: number};
    function parse(color: string): RGBA | null {
      const match = color.match(/rgba?\(([^)]+)\)/);
      if (match == null) {
        return null;
      }
      const [r, g, b, a = 1] = match[1].split(/[ ,/]+/).map(Number);
      return {r, g, b, a};
    }
    function over(top: RGBA, bottom: RGBA): RGBA {
      return {
        r: top.r * top.a + bottom.r * (1 - top.a),
        g: top.g * top.a + bottom.g * (1 - top.a),
        b: top.b * top.a + bottom.b * (1 - top.a),
        a: 1,
      };
    }
    function backdrop(element: Element): RGBA {
      const layers: RGBA[] = [];
      let node: Element | null = element;
      while (node != null) {
        const color = parse(getComputedStyle(node).backgroundColor);
        if (color != null && color.a > 0) {
          layers.push(color);
          if (color.a >= 1) {
            break;
          }
        }
        node = node.parentElement;
      }
      let result: RGBA = {r: 255, g: 255, b: 255, a: 1};
      for (const layer of layers.reverse()) {
        result = over(layer, result);
      }
      return result;
    }
    function luminance({r, g, b}: RGBA) {
      const channel = (value: number) => {
        const c = value / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    }
    function ratio(a: RGBA, b: RGBA) {
      const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return round((high + 0.05) / (low + 0.05));
    }
    function box(rect: DOMRect) {
      return {
        left: round(rect.left),
        top: round(rect.top),
        right: round(rect.right),
        bottom: round(rect.bottom),
        width: round(rect.width),
        height: round(rect.height),
      };
    }
    // The press area of a button: hit-test outward from its centre.
    function pressArea(button: HTMLElement) {
      const rect = button.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const hits = (x: number, y: number) => {
        const hit = document.elementFromPoint(x, y);
        return hit === button || button.contains(hit);
      };
      let left = cx;
      while (hits(left - 0.5, cy) && left > cx - 40) {
        left -= 0.5;
      }
      let right = cx;
      while (hits(right + 0.5, cy) && right < cx + 40) {
        right += 0.5;
      }
      let top = cy;
      while (hits(cx, top - 0.5) && top > cy - 40) {
        top -= 0.5;
      }
      let bottom = cy;
      while (hits(cx, bottom + 0.5) && bottom < cy + 40) {
        bottom += 0.5;
      }
      return {
        width: round(right - left + 0.5),
        height: round(bottom - top + 0.5),
      };
    }
    const hasOutline = (element: Element) => {
      const style = getComputedStyle(element);
      return (
        style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0
      );
    };

    const scope = document.querySelector('#storybook-root') as HTMLElement;
    const thumbnails = Array.from(
      scope.querySelectorAll<HTMLElement>('.astryx-thumbnail'),
    ).map(root => {
      const container = root.firstElementChild as HTMLElement;
      const open = root.querySelector<HTMLElement>(
        'button[aria-label^="Open "]',
      );
      const remove = root.querySelector<HTMLElement>(
        'button[aria-label^="Remove "]',
      );
      const image = root.querySelector('img');
      // The placeholder glyph, not the upload spinner or the remove icon.
      const placeholder = root.querySelector(
        'svg[viewBox="0 0 24 24"][fill="currentColor"]',
      );
      const removeRect = remove?.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      return {
        role: root.getAttribute('role'),
        name: root.getAttribute('aria-label'),
        dataAttributes: Array.from(root.attributes)
          .map(attribute => attribute.name)
          .filter(name => name.startsWith('data-'))
          .sort(),
        box: box(root.getBoundingClientRect()),
        container: {
          box: box(containerRect),
          outline: hasOutline(container),
        },
        image:
          image == null
            ? null
            : {
                alt: image.getAttribute('alt'),
                role: image.getAttribute('role'),
                hidden: image.getAttribute('aria-hidden'),
                loaded: image.complete && image.naturalWidth > 0,
              },
        placeholder:
          placeholder == null ||
          placeholder.closest('button[aria-label^="Remove "]')
            ? null
            : {
                ratio: (() => {
                  const fg = parse(getComputedStyle(placeholder).color);
                  return fg == null
                    ? null
                    : ratio(
                        fg.a < 1 ? over(fg, backdrop(placeholder)) : fg,
                        backdrop(placeholder),
                      );
                })(),
              },
        open:
          open == null
            ? null
            : {
                name: open.getAttribute('aria-label'),
                disabled: open.getAttribute('aria-disabled'),
                outline: hasOutline(open),
              },
        remove:
          remove == null || removeRect == null
            ? null
            : {
                name: remove.getAttribute('aria-label'),
                disabled: remove.getAttribute('aria-disabled'),
                outline: hasOutline(remove),
                opacity: Number(
                  getComputedStyle(remove.parentElement as Element).opacity,
                ),
                box: box(removeRect),
                pressArea: pressArea(remove),
                insetStart: round(
                  getComputedStyle(root).direction === 'rtl'
                    ? containerRect.right - removeRect.right
                    : removeRect.left - containerRect.left,
                ),
                insetTop: round(removeRect.top - containerRect.top),
                insetBottom: round(containerRect.bottom - removeRect.bottom),
                insetEnd: round(
                  getComputedStyle(root).direction === 'rtl'
                    ? removeRect.left - containerRect.left
                    : containerRect.right - removeRect.right,
                ),
              },
      };
    });
    const active = document.activeElement;
    return {
      theme: document
        .querySelector('[data-astryx-theme]')
        ?.getAttribute('data-astryx-theme'),
      mode: document.documentElement.getAttribute('data-theme'),
      viewport: {width: innerWidth, height: innerHeight},
      dpr: devicePixelRatio,
      canHover: matchMedia('(hover: hover)').matches,
      coarse: matchMedia('(pointer: coarse)').matches,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      fonts: document.fonts.status,
      storybookError:
        document.querySelector('.sb-show-errordisplay') != null ||
        document.body.classList.contains('sb-show-errordisplay'),
      documentOverflow: round(
        document.documentElement.scrollWidth - innerWidth,
      ),
      active:
        active == null || active === document.body
          ? null
          : active.getAttribute('aria-label'),
      tooltipShown: Array.from(
        document.querySelectorAll('[role="tooltip"]'),
      ).some(node => (node as HTMLElement).checkVisibility?.() ?? false),
      thumbnails,
    };
  });
}

test.beforeAll(async () => {
  fs.mkdirSync(OUTPUT, {recursive: true});
  checkoutSha = execFileSync('git', ['rev-parse', 'HEAD'], {
    encoding: 'utf8',
  }).trim();
  const expected = process.env.ASTRYX_HEAD_SHA;
  if (expected && expected !== checkoutSha) {
    throw new Error(
      `checkout ${checkoutSha} does not match expected head ${expected}`,
    );
  }
  server = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
  const response = await fetch(`${server.origin}/astryx-build-sha.txt`);
  if (!response.ok) {
    throw new Error(`Storybook build has no SHA stamp (${response.status})`);
  }
  storybookSha = (await response.text()).trim();
  if (storybookSha !== checkoutSha) {
    throw new Error(
      `Storybook ${storybookSha} does not match checkout ${checkoutSha}`,
    );
  }
});

test.afterAll(async () => {
  await server?.close();
});

for (const item of cases) {
  test(item.key, async ({browser}) => {
    const context = await browser.newContext({
      viewport: item.viewport,
      deviceScaleFactor: 2,
      colorScheme: item.mode,
      reducedMotion: 'reduce',
      hasTouch: item.isTouch,
      isMobile: item.isTouch,
    });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(String(error)));
    await page.goto(storyUrl(item), {waitUntil: 'load'});
    await page.locator('#storybook-root .astryx-thumbnail').first().waitFor();
    await settle(page);
    const driven = await drive(page, item);
    await settle(page);

    const first = await observe(page);
    await page.waitForTimeout(100);
    await settle(page);
    const observed = await observe(page);
    const geometryStable =
      JSON.stringify(first.thumbnails.map(thumb => thumb.box)) ===
      JSON.stringify(observed.thumbnails.map(thumb => thumb.box));

    const failures: string[] = [];
    const check = (condition: boolean, message: string) => {
      if (!condition) {
        failures.push(message);
      }
    };

    check(storybookSha === checkoutSha, 'storybook build mismatch');
    check(pageErrors.length === 0, `page errors: ${pageErrors.join(' | ')}`);
    check(!observed.storybookError, 'storybook error display');
    check(observed.theme === item.theme, `theme ${observed.theme}`);
    check(observed.mode === item.mode, `mode ${observed.mode}`);
    check(observed.dpr === 2, `dpr ${observed.dpr}`);
    check(observed.reducedMotion, 'reduced motion not applied');
    check(
      observed.canHover === !item.isTouch,
      `hover capability ${observed.canHover}, expected ${!item.isTouch}`,
    );
    check(observed.fonts === 'loaded', `fonts ${observed.fonts}`);
    check(geometryStable, 'geometry changed between samples');
    check(observed.thumbnails.length > 0, 'no Thumbnail rendered');
    check(
      observed.documentOverflow <= 0,
      `document scrolls sideways by ${observed.documentOverflow}px`,
    );
    const expectedDrive: Record<Drive, unknown> = {
      rest: 'rest',
      'focus-open': true,
      'focus-remove': true,
      hover: true,
    };
    check(
      driven === expectedDrive[item.drive],
      `drive ${item.drive} read ${String(driven)}`,
    );

    observed.thumbnails.forEach((thumb, index) => {
      const where = `thumbnail ${index} (${thumb.name})`;
      // A 64px square preview.
      check(thumb.box.width === 64, `${where} width ${thumb.box.width}`);
      check(
        thumb.container.box.width === thumb.container.box.height,
        `${where} image container is not square`,
      );
      // A named group.
      check(thumb.role === 'group', `${where} role ${thumb.role}`);
      check((thumb.name ?? '').length > 0, `${where} has no group name`);
      // An image with alt is exposed; one without is decorative.
      if (thumb.image != null && thumb.image.alt === '') {
        check(
          thumb.image.role === 'presentation' && thumb.image.hidden === 'true',
          `${where} unnamed image is not decorative`,
        );
      }
      if (thumb.open != null) {
        check(
          thumb.open.name === `Open ${thumb.name}`,
          `${where} open name ${thumb.open.name}`,
        );
        // Open draws no ring of its own.
        check(!thumb.open.outline, `${where} Open draws its own outline`);
      }
      if (thumb.remove != null) {
        check(
          thumb.remove.name === `Remove ${thumb.name}`,
          `${where} remove name ${thumb.remove.name}`,
        );
        // Remove sits at the top inline-end corner.
        check(
          thumb.remove.insetEnd < thumb.remove.insetStart,
          `${where} remove is not at the inline end (${thumb.remove.insetStart} / ${thumb.remove.insetEnd})`,
        );
        check(
          thumb.remove.insetTop < thumb.remove.insetBottom,
          `${where} remove is not at the top (${thumb.remove.insetTop} / ${thumb.remove.insetBottom})`,
        );
        // A shown Remove takes presses across 24 x 24 (WCAG 2.2 2.5.8).
        if (thumb.remove.opacity > 0) {
          check(
            thumb.remove.pressArea.width >= 24 &&
              thumb.remove.pressArea.height >= 24,
            `${where} remove press area ${thumb.remove.pressArea.width} x ${thumb.remove.pressArea.height}`,
          );
        }
      }
      // A meaningful glyph on its surface reaches 3:1 (WCAG 2.2 1.4.11).
      if (thumb.placeholder?.ratio != null) {
        check(
          thumb.placeholder.ratio >= 3,
          `${where} placeholder glyph ${thumb.placeholder.ratio}:1`,
        );
      }
    });

    // Open's ring is the container's outline, and Remove draws its own.
    // The container also outlines Remove today. The receipt records this
    // ring, and the check does not fail on it.
    const focused = observed.thumbnails[0];
    if (item.drive === 'focus-open') {
      check(focused.container.outline, 'container shows no ring for Open');
    }
    if (item.drive === 'focus-remove') {
      check(focused.remove?.outline === true, 'Remove shows no ring');
    }
    // A hover-revealed Remove shows on hover and under a coarse
    // pointer, and stays in the tab order at rest.
    if (item.story === 'remove-on-hover') {
      // The drive hovers the first thumbnail only.
      const revealed = (observed.thumbnails[0].remove?.opacity ?? 0) > 0;
      const shouldReveal = item.drive === 'hover' || item.isTouch;
      check(
        revealed === shouldReveal,
        `remove reveal ${revealed}, expected ${shouldReveal}`,
      );
    }

    const png = await page.screenshot({animations: 'disabled'});
    check(png.length > 1000, 'screenshot is empty');
    const image = `${item.key}.png`;
    const receipt = {
      schemaVersion: 1,
      expected: {
        build: checkoutSha,
        storyId: `core-thumbnail--${item.story}`,
        mode: item.mode,
        theme: item.theme,
        direction: item.direction,
        drive: item.drive,
        isTouch: item.isTouch,
        viewport: item.viewport,
        anatomy:
          'each thumbnail is a 64px named group with a square image container; Open and Remove are named for the group; an image without alt is decorative',
        focus:
          'keyboard focus on Open shows the container ring and no ring on Open; on Remove, Remove shows its ring (the container ring is recorded)',
        remove:
          'Remove sits at the top inline-end corner; a shown Remove takes presses across at least 24 x 24 px; a hover-revealed Remove shows on hover and on a touch screen',
        contrast: 'the placeholder glyph reaches 3:1 on its surface',
      },
      observed: {
        build: storybookSha,
        ...observed,
        driven,
        geometryStable,
        pageErrors,
      },
      image: {
        file: image,
        sha256: createHash('sha256').update(png).digest('hex'),
        width: png.readUInt32BE(16),
        height: png.readUInt32BE(20),
      },
      failures,
      passed: failures.length === 0,
    };
    fs.writeFileSync(path.join(OUTPUT, image), png);
    fs.writeFileSync(
      path.join(OUTPUT, `${item.key}.sensors.json`),
      `${JSON.stringify(receipt, null, 2)}\n`,
    );
    await context.close();
    expect(failures).toEqual([]);
  });
}

test('manifest is complete', async () => {
  const receiptFiles = fs
    .readdirSync(OUTPUT)
    .filter(file => file.endsWith('.sensors.json'));
  const receipts = receiptFiles.map(
    (file): AuditReceipt =>
      JSON.parse(
        fs.readFileSync(path.join(OUTPUT, file), 'utf8'),
      ) as AuditReceipt,
  );
  fs.writeFileSync(
    path.join(OUTPUT, 'manifest.json'),
    `${JSON.stringify(
      {
        schemaVersion: 1,
        component: 'core/Thumbnail',
        build: checkoutSha,
        frames: cases.map(item => ({
          key: item.key,
          image: `${item.key}.png`,
          receipt: `${item.key}.sensors.json`,
        })),
      },
      null,
      2,
    )}\n`,
  );
  expect(receiptFiles).toHaveLength(cases.length);
  expect(
    receipts
      .filter(receipt => receipt.expected.build !== checkoutSha)
      .map(receipt => receipt.expected),
  ).toEqual([]);
  expect(
    receipts
      .filter(receipt => !receipt.passed)
      .map(receipt => ({frame: receipt.expected, failures: receipt.failures})),
  ).toEqual([]);
});
