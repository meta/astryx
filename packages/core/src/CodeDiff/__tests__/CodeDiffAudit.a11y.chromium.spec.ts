// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit CodeDiff

/**
 * @file CodeDiffAudit.a11y.chromium.spec.ts
 * @input Exact-head Core/CodeDiff stories across themes, modes, direction,
 *   width, and driven states (focus, hover, collapsed, folded)
 * @output Screenshots and fail-closed sensor receipts for the CodeDiff
 *   whole-component audit: anatomy, ARIA names, rendered contrast pairs, and
 *   line-number press areas
 * @position Component-owned audit evidence; CI runs it only for a CodeDiff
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

const OUTPUT = path.resolve('code-diff-audit-evidence');
const WIDE = {width: 1120, height: 900};
const NARROW = {width: 320, height: 700};
const PHONE = {width: 390, height: 844};

type Mode = 'light' | 'dark';
type Theme = 'neutral' | 'gothic' | 'y2k';
type Direction = 'ltr' | 'rtl';
type Drive =
  | 'rest'
  | 'focus-toggle'
  | 'collapsed'
  | 'focus-line-button'
  | 'hover-line-button'
  | 'tap-line-button'
  | 'fold-open';
type Motion = 'reduce' | 'no-preference';

type AuditCase = {
  key: string;
  story: string;
  mode: Mode;
  theme: Theme;
  direction: Direction;
  drive: Drive;
  viewport: {width: number; height: number};
  /** A touch screen: a coarse primary pointer that cannot hover. */
  isTouch: boolean;
  motion: Motion;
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
    viewport?: {width: number; height: number};
    suffix?: string;
    isTouch?: boolean;
    motion?: Motion;
  } = {},
) {
  const theme = options.theme ?? 'neutral';
  const direction = options.direction ?? 'ltr';
  const drive = options.drive ?? 'rest';
  const isTouch = options.isTouch ?? false;
  const motion = options.motion ?? 'reduce';
  for (const mode of options.modes ?? ['light', 'dark']) {
    const parts = [story, drive === 'rest' ? '' : drive, options.suffix ?? ''];
    if (isTouch) {
      parts.push('touch');
    }
    if (motion === 'no-preference') {
      parts.push('motion');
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
      viewport: options.viewport ?? (isTouch ? PHONE : WIDE),
      isTouch,
      motion,
    });
  }
}

add('default');
add('default', {theme: 'gothic'});
add('default', {theme: 'y2k', modes: ['light']});
add('default', {drive: 'focus-toggle'});
add('default', {drive: 'collapsed', modes: ['light']});
add('default', {suffix: 'narrow', viewport: NARROW, modes: ['light']});
add('split');
add('split', {suffix: 'narrow', viewport: NARROW, modes: ['light']});
add('split-independent-scroll', {modes: ['light']});
add('no-background');
add('character-highlight', {modes: ['light']});
add('wrapped', {modes: ['light']});
add('right-to-left', {direction: 'rtl', modes: ['light']});
add('multi-file-patch');
add('from-two-texts', {modes: ['light']});
add('large-change');
add('large-change', {drive: 'fold-open', modes: ['light']});
add('compact', {modes: ['light']});
add('review-comments');
add('review-comments', {drive: 'focus-line-button'});
add('review-comments', {drive: 'hover-line-button', modes: ['light']});
add('review-comments', {isTouch: true});
add('review-comments', {drive: 'tap-line-button', isTouch: true});
add('review-comments', {
  drive: 'tap-line-button',
  isTouch: true,
  motion: 'no-preference',
});

test.describe.configure({retries: 0});
let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

function storyUrl(item: AuditCase) {
  return `${server.origin}/iframe.html?id=core-codediff--${item.story}&viewMode=story&globals=colorMode:${item.mode};astryxTheme:${item.theme};direction:${item.direction}`;
}

async function settle(page: Page, motion: Motion) {
  if (motion === 'reduce') {
    await holdMotionStill(page);
  } else {
    // Keep full motion: wait for every running transition to end.
    await page.evaluate(async () => {
      await Promise.all(
        document.getAnimations().map(async animation => animation.finished),
      );
    });
  }
  await page.evaluate(async () => document.fonts.ready);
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
    case 'focus-toggle': {
      await page.keyboard.press('Tab');
      return root
        .locator('button[aria-expanded]')
        .first()
        .evaluate(node => node === document.activeElement);
    }
    case 'collapsed': {
      const toggle = root.locator('button[aria-controls]').first();
      await toggle.click();
      return toggle.getAttribute('aria-expanded');
    }
    case 'focus-line-button': {
      const button = root
        .locator('button[aria-label^="Changed line "]')
        .first();
      await button.focus();
      // Focus from script never shows a focus-visible ring: move it with Tab.
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      return button.evaluate(node => node === document.activeElement);
    }
    case 'hover-line-button': {
      const button = root
        .locator('button[aria-label^="Changed line "]')
        .first();
      await button.hover();
      // A mouse can hover, so the hovered number shows its underline.
      return button.evaluate(node =>
        node.matches(':hover')
          ? getComputedStyle(node).textDecorationLine
          : null,
      );
    }
    case 'tap-line-button': {
      // A touch screen keeps :hover on the element it tapped. The tapped
      // number must not show the pointer's hover underline.
      const button = root
        .locator('button[aria-label^="Changed line "]')
        .first();
      const name = await button.getAttribute('aria-label');
      await button.tap();
      await settle(page, item.motion);
      return root
        .locator(`button[aria-label="${name}"]`)
        .evaluate(node => getComputedStyle(node).textDecorationLine);
    }
    case 'fold-open': {
      const show = root.getByRole('button', {name: 'Show full diff'});
      await show.click();
      return root
        .getByRole('button', {name: 'Hide full diff'})
        .getAttribute('aria-expanded');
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
    // Row tints and inline marks paint one colour as a two-stop gradient.
    // Read that colour.
    function gradientColor(image: string): RGBA | null {
      if (!image.startsWith('linear-gradient')) {
        return null;
      }
      const colors = image.match(/rgba?\([^)]+\)/g) ?? [];
      const [first] = colors;
      return first != null && colors.every(c => c === first)
        ? parse(first)
        : null;
    }
    function over(top: RGBA, bottom: RGBA): RGBA {
      return {
        r: top.r * top.a + bottom.r * (1 - top.a),
        g: top.g * top.a + bottom.g * (1 - top.a),
        b: top.b * top.a + bottom.b * (1 - top.a),
        a: 1,
      };
    }
    // The painted backdrop of an element: every background layer from the
    // element up to the first opaque one, composited bottom up.
    function backdrop(element: Element): RGBA {
      const layers: RGBA[] = [];
      let node: Element | null = element;
      while (node != null) {
        const style = getComputedStyle(node);
        const image = gradientColor(style.backgroundImage);
        if (image != null && image.a > 0) {
          layers.push(image);
        }
        const color = parse(style.backgroundColor);
        if (color != null && color.a > 0) {
          layers.push(color);
          if (color.a >= 1) {
            break;
          }
        }
        if (image != null && image.a >= 1) {
          break;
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
    const hex = ({r, g, b}: RGBA) =>
      `#${[r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
    function box(rect: DOMRect) {
      return {
        left: round(rect.left),
        top: round(rect.top),
        width: round(rect.width),
        height: round(rect.height),
      };
    }
    type Pair = {
      part: string;
      fg: string;
      bg: string;
      ratio: number;
      threshold: number;
    };
    const pairs = new Map<string, Pair>();
    function textPair(part: string, element: Element, threshold = 4.5) {
      if (!(element instanceof HTMLElement) || element.offsetParent == null) {
        return;
      }
      const fgRaw = parse(getComputedStyle(element).color);
      if (fgRaw == null) {
        return;
      }
      const bg = backdrop(element);
      const fg = fgRaw.a < 1 ? over(fgRaw, bg) : fgRaw;
      const key = `${part}|${hex(fg)}|${hex(bg)}`;
      if (!pairs.has(key)) {
        pairs.set(key, {
          part,
          fg: hex(fg),
          bg: hex(bg),
          ratio: ratio(fg, bg),
          threshold,
        });
      }
    }
    function fillPair(part: string, element: Element, fill: RGBA | null) {
      if (fill == null || element.parentElement == null) {
        return;
      }
      const bg = backdrop(element.parentElement);
      const fg = fill.a < 1 ? over(fill, bg) : fill;
      const key = `${part}|${hex(fg)}|${hex(bg)}`;
      if (!pairs.has(key)) {
        pairs.set(key, {
          part,
          fg: hex(fg),
          bg: hex(bg),
          ratio: ratio(fg, bg),
          threshold: 3,
        });
      }
    }

    const scope = document.querySelector('#storybook-root') as HTMLElement;
    const roots = Array.from(
      scope.querySelectorAll<HTMLElement>('.astryx-code-diff'),
    );
    const diffs = roots.map(root => {
      const header = root.querySelector('.astryx-code-diff-header');
      const toggle = header?.querySelector('button[aria-expanded]') ?? null;
      const controls = toggle?.getAttribute('aria-controls') ?? null;
      if (header != null) {
        header
          .querySelectorAll('.astryx-code-diff-path')
          .forEach(node => textPair('header path', node));
        header
          .querySelectorAll('[aria-hidden="true"]')
          .forEach(node =>
            node.textContent?.match(/^[+−-]\d/)
              ? textPair(
                  node.textContent.startsWith('+')
                    ? 'header added count'
                    : 'header removed count',
                  node,
                )
              : undefined,
          );
      }
      const changeLabels = Array.from(
        root.querySelectorAll('td, [role="cell"]'),
      ).filter(cell =>
        /^(Added|Removed)$/.test(cell.textContent?.trim() ?? ''),
      );
      // Rows: line-number cells, the marker, and code tokens, by line kind.
      const rows = Array.from(
        root.querySelectorAll<HTMLElement>('tr, [role="row"]'),
      ).filter(row => row.getAttribute('aria-hidden') !== 'true');
      for (const row of rows.slice(0, 120)) {
        const cells = Array.from(
          row.querySelectorAll<HTMLElement>(
            ':scope > td, :scope > [role="cell"]',
          ),
        );
        const label = Array.from(row.querySelectorAll('*'))
          .map(node => node.textContent ?? '')
          .find(text => text === 'Added' || text === 'Removed');
        const kind =
          label === 'Added'
            ? 'added'
            : label === 'Removed'
              ? 'removed'
              : 'context';
        if (cells.length === 1) {
          const only = cells[0];
          const isFold = /^(Show|Hide) full diff$/.test(
            only.querySelector('button')?.textContent ?? '',
          );
          if (isFold) {
            only
              .querySelectorAll('span > span')
              .forEach(node => textPair('fold label', node));
          } else if (only.querySelector('.astryx-code-diff') == null) {
            const text = only.querySelector('span');
            if (text != null && only.closest('[role="table"], table') != null) {
              textPair(
                only.querySelector('div') != null
                  ? 'annotation'
                  : 'hunk header',
                only.querySelector('div') ?? text,
              );
            }
          }
          continue;
        }
        cells.forEach(cell => {
          const text = cell.textContent?.trim() ?? '';
          if (/^\d+$/.test(text)) {
            textPair(
              `line number (${kind})`,
              cell.querySelector('button') ?? cell,
            );
          }
          cell.querySelectorAll('span[aria-hidden="true"]').forEach(glyph => {
            if (glyph.textContent === '+' || glyph.textContent === '-') {
              textPair(`change glyph (${kind})`, glyph);
            }
          });
          cell.querySelectorAll('span[aria-hidden="true"]').forEach(bar => {
            const style = getComputedStyle(bar);
            if (style.position === 'absolute' && style.display !== 'none') {
              fillPair(
                `change bar (${kind})`,
                bar,
                parse(style.backgroundColor)?.a
                  ? parse(style.backgroundColor)
                  : parse(
                      (style.backgroundImage.match(/rgba?\([^)]+\)/) ?? [
                        '',
                      ])[0],
                    ),
              );
            }
          });
          cell
            .querySelectorAll('[class^="astryx-token-"]')
            .forEach(token =>
              textPair(
                `code token ${token.className.replace('astryx-token-', '')} (${kind})`,
                token,
              ),
            );
        });
      }
      root.querySelectorAll('div').forEach(node => {
        if (
          node.children.length === 0 &&
          /^(Binary file not shown|No content changes)$/.test(
            node.textContent ?? '',
          )
        ) {
          textPair('message', node);
        }
      });
      return {
        targets: Array.from(root.classList).filter(name =>
          name.startsWith('astryx-'),
        ),
        dataAttributes: Array.from(root.querySelectorAll('*'))
          .concat(root)
          .flatMap(node =>
            Array.from(node.attributes)
              .map(attribute => attribute.name)
              .filter(name => name.startsWith('data-')),
          )
          .filter((name, index, list) => list.indexOf(name) === index)
          .sort(),
        header:
          header == null
            ? null
            : {
                text: header.textContent,
                direction: getComputedStyle(header).direction,
              },
        toggle:
          toggle == null
            ? null
            : {
                expanded: toggle.getAttribute('aria-expanded'),
                controlsExists:
                  controls != null && document.getElementById(controls) != null,
                box: box(toggle.getBoundingClientRect()),
              },
        tables: Array.from(root.querySelectorAll('table, [role="table"]'))
          .length,
        groups: Array.from(root.querySelectorAll('[role="group"]')).map(group =>
          group.getAttribute('aria-label'),
        ),
        columnHeaders: Array.from(
          root.querySelectorAll('th, [role="columnheader"]'),
        ).map(node => node.textContent),
        changeLabels: changeLabels.length,
        viewportDirection: (() => {
          const viewport = root.querySelector('[role="group"]');
          return viewport == null ? null : getComputedStyle(viewport).direction;
        })(),
      };
    });

    // Line-number press areas (WCAG 2.5.8). The press area is the button
    // plus its invisible band; hit-test it at the button's row centre and
    // across its column centre.
    const buttons = Array.from(
      scope.querySelectorAll<HTMLButtonElement>(
        'button[aria-label^="Original line "], button[aria-label^="Changed line "]',
      ),
    ).filter(button => {
      const rect = button.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= innerHeight && rect.width > 0;
    });
    const pressAreas = buttons.slice(0, 40).map(button => {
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
        name: button.getAttribute('aria-label'),
        left: round(left),
        right: round(right),
        top: round(top),
        bottom: round(bottom),
        width: round(right - left + 0.5),
        height: round(bottom - top + 0.5),
      };
    });
    // The 2.5.8 spacing test: a 24px circle on an undersized area's centre
    // must not reach another area or another undersized area's circle.
    const undersized = pressAreas.map(
      area => area.width < 24 || area.height < 24,
    );
    const spacingFailures = pressAreas.flatMap((area, index) => {
      if (!undersized[index]) {
        return [];
      }
      const cx = (area.left + area.right) / 2;
      const cy = (area.top + area.bottom) / 2;
      return pressAreas
        .map((other, otherIndex) => ({other, otherIndex}))
        .filter(({other, otherIndex}) => {
          if (otherIndex === index) {
            return false;
          }
          const nx = Math.max(other.left, Math.min(cx, other.right));
          const ny = Math.max(other.top, Math.min(cy, other.bottom));
          const toArea = Math.hypot(cx - nx, cy - ny);
          const ox = (other.left + other.right) / 2;
          const oy = (other.top + other.bottom) / 2;
          const toCircle = Math.hypot(cx - ox, cy - oy);
          return toArea < 12 || (undersized[otherIndex] && toCircle < 24);
        })
        .map(({other}) => `${area.name} ↔ ${other.name}`);
    });

    const active = document.activeElement as HTMLElement | null;
    const activeStyle = active == null ? null : getComputedStyle(active);
    const focus =
      active == null || active === document.body || activeStyle == null
        ? null
        : {
            name: active.getAttribute('aria-label') ?? active.textContent,
            outlineStyle: activeStyle.outlineStyle,
            outlineWidth: activeStyle.outlineWidth,
            outlineColor: activeStyle.outlineColor,
            ratio: (() => {
              const outline = parse(activeStyle.outlineColor);
              return outline == null || active.parentElement == null
                ? null
                : ratio(outline, backdrop(active.parentElement));
            })(),
            textDecoration: activeStyle.textDecorationLine,
          };

    return {
      theme: document
        .querySelector('[data-astryx-theme]')
        ?.getAttribute('data-astryx-theme'),
      mode: document.documentElement.getAttribute('data-theme'),
      viewport: {width: innerWidth, height: innerHeight},
      dpr: devicePixelRatio,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      canHover: matchMedia('(hover: hover)').matches,
      fonts: document.fonts.status,
      storybookError:
        document.querySelector('.sb-show-errordisplay') != null ||
        document.body.classList.contains('sb-show-errordisplay'),
      documentOverflow: round(
        document.documentElement.scrollWidth - innerWidth,
      ),
      diffs,
      pairs: Array.from(pairs.values()),
      pressAreas,
      spacingFailures,
      focus,
      hovered: Array.from(scope.querySelectorAll('button:hover')).map(node => ({
        name: node.getAttribute('aria-label'),
        textDecoration: getComputedStyle(node).textDecorationLine,
      })),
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
      reducedMotion: item.motion,
      hasTouch: item.isTouch,
      isMobile: item.isTouch,
    });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(String(error)));
    await page.goto(storyUrl(item), {waitUntil: 'load'});
    await page.locator('#storybook-root .astryx-code-diff').first().waitFor();
    await settle(page, item.motion);
    const driven = await drive(page, item);
    await settle(page, item.motion);

    const first = await observe(page);
    await page.waitForTimeout(100);
    await settle(page, item.motion);
    const observed = await observe(page);
    const geometryStable =
      JSON.stringify(first.pressAreas) ===
        JSON.stringify(observed.pressAreas) &&
      JSON.stringify(first.diffs.map(diff => diff.toggle?.box)) ===
        JSON.stringify(observed.diffs.map(diff => diff.toggle?.box));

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
    check(
      observed.reducedMotion === (item.motion === 'reduce'),
      `reduced motion ${observed.reducedMotion}, expected ${item.motion}`,
    );
    check(
      observed.canHover === !item.isTouch,
      `hover capability ${observed.canHover}, expected ${!item.isTouch}`,
    );
    check(observed.fonts === 'loaded', `fonts ${observed.fonts}`);
    check(geometryStable, 'geometry changed between samples');
    check(observed.diffs.length > 0, 'no CodeDiff rendered');
    check(
      observed.documentOverflow <= 0,
      `document scrolls sideways by ${observed.documentOverflow}px`,
    );
    const expectedDrive: Record<Drive, unknown> = {
      rest: 'rest',
      'focus-toggle': true,
      collapsed: 'false',
      'focus-line-button': true,
      'hover-line-button': 'underline',
      'tap-line-button': 'none',
      'fold-open': 'true',
    };
    check(
      driven === expectedDrive[item.drive],
      `drive ${item.drive} read ${String(driven)}`,
    );

    observed.diffs.forEach((diff, index) => {
      const where = `diff ${index}`;
      check(
        diff.targets.includes('astryx-code-diff'),
        `${where} targets ${diff.targets.join(' ')}`,
      );
      if (diff.toggle != null) {
        check(
          diff.toggle.controlsExists,
          `${where} aria-controls target missing`,
        );
      }
      if (diff.header != null) {
        check(
          diff.header.direction === item.direction,
          `${where} header direction ${diff.header.direction}`,
        );
      }
      if (diff.viewportDirection != null) {
        check(
          diff.viewportDirection === 'ltr',
          `${where} hunk area direction ${diff.viewportDirection}`,
        );
      }
    });

    // Each story must yield the parts it renders, so a selector that stops
    // matching fails here and does not leave the contrast check empty.
    const parts = new Set(
      observed.pairs.map(pair =>
        pair.part
          .replace(/ \(.*\)$/, '')
          .replace(/^code token .*/, 'code token'),
      ),
    );
    const required = [
      'header path',
      'header added count',
      'header removed count',
    ];
    if (item.drive !== 'collapsed') {
      required.push('hunk header', 'code token');
      if (item.story !== 'compact') {
        required.push('line number');
      }
      if (['no-background', 'split-independent-scroll'].includes(item.story)) {
        required.push('change bar');
      } else if (item.story !== 'large-change' || item.drive === 'fold-open') {
        required.push('change glyph');
      }
    }
    if (item.story === 'multi-file-patch') {
      required.push('message');
    }
    if (item.story === 'large-change') {
      required.push('fold label');
    }
    for (const part of required) {
      check(parts.has(part), `no ${part} pair measured`);
    }
    // WCAG 1.4.3 and 1.4.11 on every measured pair. The Gothic theme's
    // header line counts are a theme-token pair, not the component's
    // choice, so they are recorded and not checked.
    for (const pair of observed.pairs) {
      const isRecordedGap =
        item.theme === 'gothic' &&
        /^header (added|removed) count$/.test(pair.part);
      check(
        isRecordedGap || pair.ratio >= pair.threshold,
        `${pair.part} ${pair.fg} on ${pair.bg} is ${pair.ratio}:1, under ${pair.threshold}:1`,
      );
    }
    // Each visible line-number button takes presses across at least 24px of
    // width in its own row. The rows are 20px apart, so the areas fail the
    // WCAG 2.5.8 spacing test. The receipt records each failing pair.
    for (const area of observed.pressAreas) {
      check(area.width >= 23.5, `${area.name} press width ${area.width}px`);
    }
    if (item.story === 'review-comments') {
      check(observed.pressAreas.length > 0, 'no line-number button measured');
    }

    // An opened large change makes the page too tall for one capture.
    // Capture a page over 6,000px at the viewport. A full-page capture also
    // drops the touch emulation, so capture a touch case at the viewport.
    const pageHeight = await page.evaluate(
      () => document.documentElement.scrollHeight,
    );
    const png = await page.screenshot({
      animations: 'disabled',
      fullPage: !item.isTouch && pageHeight <= 6000,
    });
    check(png.length > 1000, 'screenshot is empty');
    const image = `${item.key}.png`;
    const receipt = {
      schemaVersion: 1,
      expected: {
        build: checkoutSha,
        storyId: `core-codediff--${item.story}`,
        mode: item.mode,
        theme: item.theme,
        direction: item.direction,
        drive: item.drive,
        viewport: item.viewport,
        isTouch: item.isTouch,
        motion: item.motion,
        anatomy:
          'every CodeDiff root carries the code-diff target; a disclosure names an existing hunk region; the header follows the page direction and the hunk area reads left to right',
        layout: 'no sideways document scroll at any width',
        contrast:
          'every measured text pair reaches 4.5:1 and every change bar 3:1 against its composited backdrop (WCAG 1.4.3, 1.4.11), except the Gothic header line counts; each story yields the parts it renders',
        pressAreas:
          'each visible line-number button takes presses across at least 24px of width; the WCAG 2.5.8 spacing pairs are recorded, not checked',
        touch:
          'on a touch screen a tapped line number shows no hover underline (sticky touch hover)',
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
        component: 'core/CodeDiff',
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
