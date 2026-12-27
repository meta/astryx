// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit Timestamp

/**
 * @file TimestampAudit.a11y.chromium.spec.ts
 * @input Exact-head Core/Timestamp stories across themes, modes, direction,
 *   reduced motion, a touch screen and a 320 px viewport, in UTC, on a fixed
 *   browser clock
 * @output Screenshots and fail-closed sensor receipts for the Timestamp
 *   whole-component audit: the visible text and its ISO instant per format,
 *   the relative name, the tab stop, the theming target, the open card's rows
 *   and copy buttons, the link's look, focus indicators, contrast, and axe on
 *   the open card
 * @position Component-owned audit evidence; CI runs it only for a Timestamp
 *   audit pull request
 */

import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

const OUTPUT = path.resolve('test-results/timestamp-audit-evidence');
const WIDE = {width: 640, height: 480};
const PHONE = {width: 390, height: 844};
const NARROW = {width: 320, height: 640};
// A fixed wall clock in UTC, so every relative phrase and absolute text is
// known before the page renders.
const CLOCK = new Date('2026-03-25T14:00:00Z');

type Mode = 'light' | 'dark';
type Theme = 'neutral' | 'gothic' | 'y2k';
type Direction = 'ltr' | 'rtl';
/**
 * What the check does before it reads the page: nothing, Tab to the first
 * tab stop, point at the first link, focus the first link from the keyboard,
 * or tap the first timestamp.
 */
type Action = 'rest' | 'tab' | 'hover-link' | 'focus-link' | 'tap';

type AuditCase = {
  key: string;
  story: string;
  args?: string;
  mode: Mode;
  theme: Theme;
  direction: Direction;
  isTouch: boolean;
  isReducedMotion: boolean;
  viewport: {width: number; height: number};
  action: Action;
  /** The visible text of every time element, in document order. */
  texts: string[];
  /** The card's row count after the action; 0 means no card shows. */
  cardRows?: number;
  /** Copy buttons in the open card. */
  copyButtons?: number;
};

const cases: AuditCase[] = [];
function add(
  story: string,
  texts: string[],
  options: Partial<Omit<AuditCase, 'story' | 'texts' | 'key'>> & {
    modes?: Mode[];
    label?: string;
  } = {},
) {
  const theme = options.theme ?? 'neutral';
  const direction = options.direction ?? 'ltr';
  const isTouch = options.isTouch ?? false;
  const isReducedMotion = options.isReducedMotion ?? true;
  const viewport = options.viewport ?? (isTouch ? PHONE : WIDE);
  const action = options.action ?? 'rest';
  for (const mode of options.modes ?? ['light', 'dark']) {
    const parts = [story, options.label ?? '', action === 'rest' ? '' : action];
    if (isTouch) {
      parts.push('touch');
    }
    if (viewport === NARROW) {
      parts.push('320');
    }
    if (!isReducedMotion) {
      parts.push('motion');
    }
    parts.push(theme);
    if (direction === 'rtl') {
      parts.push('rtl');
    }
    cases.push({
      key: `${parts.filter(Boolean).join('-')}-${mode}`,
      story,
      args: options.args,
      mode,
      theme,
      direction,
      isTouch,
      isReducedMotion,
      viewport,
      action,
      texts,
      cardRows: options.cardRows,
      copyButtons: options.copyButtons,
    });
  }
}

const RELATIVE = [
  'now',
  '2 minutes ago',
  '1 hour ago',
  'yesterday',
  '3 days ago',
  '3 months ago',
  '2 years ago',
];
const ALL_FORMATS = [
  '1 hour ago',
  'Feb 19, 2026',
  'February 19, 2026',
  'Thu, Feb 19, 2026',
  'Feb 19, 2026, 5:00 PM',
  '5:00 PM',
  '2026-02-19',
  '2026-02-19 17:00:00',
  '17:00:00',
];

add('default', ['2 hours ago']);
add('default', ['1774440000'], {
  args: 'format:unix_seconds',
  label: 'unix-seconds',
  modes: ['light'],
});
add('relative-format', RELATIVE);
add('relative-format', RELATIVE, {action: 'tab', cardRows: 1, copyButtons: 1});
add('relative-format', RELATIVE, {
  action: 'tab',
  cardRows: 1,
  copyButtons: 1,
  isReducedMotion: false,
  modes: ['light'],
});
add('relative-format', RELATIVE, {
  action: 'tab',
  cardRows: 1,
  copyButtons: 1,
  theme: 'gothic',
  modes: ['light'],
});
add('relative-format', RELATIVE, {
  action: 'tab',
  cardRows: 1,
  copyButtons: 1,
  theme: 'y2k',
  modes: ['light'],
});
add('relative-format', RELATIVE, {
  action: 'tab',
  cardRows: 1,
  copyButtons: 1,
  direction: 'rtl',
  modes: ['light'],
});
add('relative-format', RELATIVE, {
  action: 'tap',
  isTouch: true,
  modes: ['light'],
});
add(
  'relative-short-format',
  ['now', '2m ago', '1h ago', '1d ago', '3d ago', '3mo ago', '2y ago'],
  {modes: ['light']},
);
add('all-formats', ALL_FORMATS);
add('date-time-with-timezone', ['Feb 19, 2026, 5:00 PM UTC'], {
  modes: ['light'],
});
add(
  'explicit-time-zone',
  [
    'Feb 19, 2026, 5:00 PM UTC',
    'Feb 19, 2026, 9:00 AM PST',
    'Feb 20, 2026, 2:00 AM GMT+9',
  ],
  {modes: ['light']},
);
add('copyable-hover-card', ['1 month ago', 'Feb 19, 2026, 5:00 PM'], {
  action: 'tab',
  cardRows: 4,
  copyButtons: 0,
});
add('copyable-hover-card', ['1 month ago', 'Feb 19, 2026, 5:00 PM'], {
  action: 'tab',
  cardRows: 4,
  copyButtons: 0,
  viewport: NARROW,
  modes: ['light'],
});
add('copyable-hover-card', ['1 month ago', 'Feb 19, 2026, 5:00 PM'], {
  action: 'tab',
  cardRows: 4,
  copyButtons: 0,
  direction: 'rtl',
  modes: ['light'],
});
add('per-entry-copyable', ['1 month ago', '1 month ago', '1 month ago'], {
  action: 'tab',
  cardRows: 3,
  copyButtons: 1,
  modes: ['light'],
});
const LINKED = ['5m ago', '3 hours ago', 'Mar 21, 2026'];
add('linked', LINKED);
add('linked', LINKED, {action: 'hover-link', cardRows: 1, modes: ['light']});
add('linked', LINKED, {action: 'focus-link', cardRows: 1, modes: ['light']});
add('linked', LINKED, {
  action: 'tap',
  isTouch: true,
  cardRows: 0,
  modes: ['light'],
});

test.describe.configure({retries: 0});
let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

function storyUrl(item: AuditCase) {
  const args = item.args == null ? '' : `&args=${item.args}`;
  return `${server.origin}/iframe.html?id=core-timestamp--${item.story}&viewMode=story${args}&globals=colorMode:${item.mode};astryxTheme:${item.theme};direction:${item.direction}`;
}

async function settle(page: Page, isReducedMotion: boolean) {
  // holdMotionStill also emulates reduced motion, so a motion case skips it
  // and the screenshot stops animations instead.
  if (isReducedMotion) {
    await holdMotionStill(page);
  }
  await page.evaluate(async () => document.fonts.ready);
  await page.evaluate(
    async () =>
      new Promise<void>(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

async function observe(page: Page) {
  return page.evaluate(() => {
    const round = (value: number) => Math.round(value * 100) / 100;
    type RGBA = {r: number; g: number; b: number; a: number};
    function parse(color: string): RGBA | null {
      const rgb = color.match(/rgba?\(([^)]+)\)/);
      if (rgb != null) {
        const [r, g, b, a = 1] = rgb[1].split(/[ ,/]+/).map(Number);
        return {r, g, b, a};
      }
      // Chromium writes some computed colors as color(srgb r g b / a).
      const srgb = color.match(/color\(srgb ([^)]+)\)/);
      if (srgb != null) {
        const [r, g, b, a = 1] = srgb[1].split(/[ /]+/).map(Number);
        return {r: r * 255, g: g * 255, b: b * 255, a};
      }
      return null;
    }
    function over(top: RGBA, bottom: RGBA): RGBA {
      return {
        r: top.r * top.a + bottom.r * (1 - top.a),
        g: top.g * top.a + bottom.g * (1 - top.a),
        b: top.b * top.a + bottom.b * (1 - top.a),
        a: 1,
      };
    }
    function backdrop(element: Element | null): RGBA {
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
    function contrast(foreground: string, element: Element | null) {
      const fg = parse(foreground);
      if (fg == null) {
        return null;
      }
      const bg = backdrop(element);
      const top = fg.a < 1 ? over(fg, bg) : fg;
      const [high, low] = [luminance(top), luminance(bg)].sort((x, y) => y - x);
      return round((high + 0.05) / (low + 0.05));
    }
    function box(element: Element) {
      const rect = element.getBoundingClientRect();
      return {
        x: round(rect.x),
        y: round(rect.y),
        width: round(rect.width),
        height: round(rect.height),
      };
    }
    function focusIndicator(element: Element) {
      const style = getComputedStyle(element);
      return {
        outlineStyle: style.outlineStyle,
        outlineWidth: style.outlineWidth,
        outlineColor: style.outlineColor,
        outlineOffset: style.outlineOffset,
        boxShadow: style.boxShadow,
        outlineContrast:
          style.outlineStyle === 'none'
            ? null
            : contrast(style.outlineColor, element.parentElement),
      };
    }
    const scope = document.querySelector('#storybook-root') as HTMLElement;
    const times = Array.from(scope.querySelectorAll('time')).map(time => {
      const target = time.closest('.astryx-timestamp');
      const link = time.closest('a[href]');
      const style = getComputedStyle(time);
      return {
        text: time.textContent,
        dateTime: time.getAttribute('datetime'),
        dir: time.getAttribute('dir'),
        ariaLabel: time.getAttribute('aria-label'),
        tabIndex: time.getAttribute('tabindex'),
        ariaControls: time.getAttribute('aria-controls'),
        ariaHaspopup: time.getAttribute('aria-haspopup'),
        ariaExpanded: time.getAttribute('aria-expanded'),
        targetFormat: target?.getAttribute('data-format') ?? null,
        targetType: target?.getAttribute('data-type') ?? null,
        targetColor: target?.getAttribute('data-color') ?? null,
        color: style.color,
        fontSize: style.fontSize,
        ratio: contrast(style.color, time),
        box: box(time),
        link:
          link == null
            ? null
            : {
                href: link.getAttribute('href'),
                color: getComputedStyle(link).color,
                textDecorationLine: getComputedStyle(link).textDecorationLine,
                ariaHaspopup: link.getAttribute('aria-haspopup'),
                ariaExpanded: link.getAttribute('aria-expanded'),
                ariaControls: link.getAttribute('aria-controls'),
                tabIndex: link.getAttribute('tabindex'),
              },
        wrapperColor: target == null ? null : getComputedStyle(target).color,
      };
    });
    const active = document.activeElement;
    const focused =
      active == null || active === document.body
        ? null
        : {
            tag: active.tagName.toLowerCase(),
            matchesFocusVisible: active.matches(':focus-visible'),
            ...focusIndicator(active),
          };
    // The trigger that names an open card: the focused element, else the
    // first time or link in the story that names one (a hovered link).
    const trigger = active?.hasAttribute('aria-controls')
      ? active
      : scope.querySelector('[aria-controls]');
    const controls =
      trigger?.getAttribute('aria-controls')?.split(/\s+/).pop() ?? null;
    const cardElement =
      controls == null ? null : document.getElementById(controls);
    const isCardShown =
      cardElement != null &&
      cardElement.getBoundingClientRect().width > 0 &&
      getComputedStyle(cardElement).visibility !== 'hidden';
    const visibleCards = Array.from(
      document.querySelectorAll('[role="dialog"]'),
    ).filter(element => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    }).length;
    const card =
      cardElement == null || !isCardShown
        ? null
        : {
            name: cardElement.getAttribute('aria-label'),
            role: cardElement.getAttribute('role'),
            box: box(cardElement),
            rows: Array.from(cardElement.querySelectorAll('dl > div')).map(
              row => {
                const dt = row.querySelector('dt');
                const dd = row.querySelector('dd');
                const value = dd?.querySelector('span[dir]') ?? dd;
                const dtHidden =
                  dt == null ? true : dt.getBoundingClientRect().width <= 1;
                return {
                  label: dt?.textContent ?? null,
                  labelHidden: dtHidden,
                  labelBox: dt == null || dtHidden ? null : box(dt),
                  labelRatio:
                    dt == null || dtHidden
                      ? null
                      : contrast(getComputedStyle(dt).color, dt),
                  value: value?.textContent ?? null,
                  valueRatio:
                    value == null
                      ? null
                      : contrast(getComputedStyle(value).color, value),
                  valueBox: value == null ? null : box(value),
                };
              },
            ),
            copyButtons: Array.from(cardElement.querySelectorAll('button')).map(
              button => ({
                name: button.getAttribute('aria-label'),
                box: box(button),
                className: button.className
                  .split(/\s+/)
                  .filter(name => name.startsWith('astryx-'))
                  .join(' '),
              }),
            ),
          };
    return {
      theme: document
        .querySelector('[data-astryx-theme]')
        ?.getAttribute('data-astryx-theme'),
      mode: document.documentElement.getAttribute('data-theme'),
      direction: getComputedStyle(scope.querySelector('div[dir]') ?? scope)
        .direction,
      viewport: {width: innerWidth, height: innerHeight},
      dpr: devicePixelRatio,
      coarse: matchMedia('(pointer: coarse)').matches,
      hover: matchMedia('(hover: hover)').matches,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      fonts: document.fonts.status,
      // Zero in winter and summer: the page runs in UTC.
      timeZoneOffsets: [
        new Date('2026-01-15T12:00:00Z').getTimezoneOffset(),
        new Date('2026-07-15T12:00:00Z').getTimezoneOffset(),
      ],
      url: location.href,
      storybookError:
        document.querySelector('.sb-show-errordisplay') != null ||
        document.body.classList.contains('sb-show-errordisplay'),
      documentOverflow: round(
        document.documentElement.scrollWidth - innerWidth,
      ),
      times,
      focused,
      card,
      visibleCards,
    };
  });
}

const RELATIVE_FORMATS = new Set(['relative', 'relative_short']);

test.beforeAll(async () => {
  // A failed case restarts the worker and runs this hook again, so it keeps
  // the receipts that earlier cases wrote.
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
      reducedMotion: item.isReducedMotion ? 'reduce' : 'no-preference',
      hasTouch: item.isTouch,
      isMobile: item.isTouch,
      timezoneId: 'UTC',
      locale: 'en-US',
    });
    const page = await context.newPage();
    await page.clock.install({time: CLOCK});
    const pageErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(String(error)));
    // The card's lazy chunk loads at mount; wait for it, so the action meets
    // an attached card.
    await page.goto(storyUrl(item), {waitUntil: 'networkidle'});
    await page.locator('#storybook-root time').first().waitFor();
    await settle(page, item.isReducedMotion);

    const firstLink = page.locator('#storybook-root a[href]').first();
    const firstTime = page.locator('#storybook-root time').first();
    if (item.action === 'tab') {
      await page.keyboard.press('Tab');
      await expect(firstTime).toBeFocused();
    } else if (item.action === 'hover-link') {
      await firstLink.hover();
    } else if (item.action === 'focus-link') {
      // WebKit-style platforms leave links out of the Tab order, so the
      // check focuses the link after a key press, as keyboard focus.
      await page.keyboard.press('Shift');
      await firstLink.focus();
    } else if (item.action === 'tap') {
      await (item.story === 'linked' ? firstLink : firstTime).tap();
    }
    if (item.action !== 'rest') {
      // Let the card's open delay pass on the installed clock.
      await page.clock.runFor(1000);
      if ((item.cardRows ?? 0) > 0) {
        await expect(page.locator('[role="dialog"] dl').first()).toBeVisible();
      }
    }
    await settle(page, item.isReducedMotion);
    const observed = await observe(page);

    let axeViolations: string[] = [];
    if (observed.card != null) {
      // A story is a page fragment with no landmarks or heading.
      const results = await new AxeBuilder({page})
        .disableRules(['landmark-one-main', 'page-has-heading-one', 'region'])
        .analyze();
      axeViolations = results.violations.map(
        violation =>
          `${violation.id}: ${violation.nodes.map(node => node.target.join(' ')).join(', ')}`,
      );
    }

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
    check(
      observed.direction === item.direction,
      `direction ${observed.direction}`,
    );
    check(observed.dpr === 2, `dpr ${observed.dpr}`);
    check(
      observed.reducedMotion === item.isReducedMotion,
      `reduced motion ${observed.reducedMotion}`,
    );
    check(
      observed.coarse === item.isTouch,
      `coarse pointer ${observed.coarse}, expected ${item.isTouch}`,
    );
    check(observed.fonts === 'loaded', `fonts ${observed.fonts}`);
    check(
      observed.timeZoneOffsets.every(offset => offset === 0),
      `time zone offsets ${observed.timeZoneOffsets.join(', ')}`,
    );
    check(
      observed.documentOverflow <= 0,
      `document scrolls sideways by ${observed.documentOverflow}px`,
    );
    check(
      observed.times.length === item.texts.length,
      `${observed.times.length} times, expected ${item.texts.length}`,
    );
    observed.times.forEach((time, index) => {
      const where = `time ${index}`;
      check(
        time.text === item.texts[index],
        `${where} text ${JSON.stringify(time.text)}, expected ${JSON.stringify(item.texts[index])}`,
      );
      // AR1: the instant in ISO 8601.
      check(
        time.dateTime != null &&
          /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(time.dateTime),
        `${where} datetime ${time.dateTime}`,
      );
      // FR1: the target reflects the resolved format beside type and color.
      check(time.targetFormat != null, `${where} has no timestamp target`);
      check(time.targetType != null, `${where} target has no data-type`);
      check(time.targetColor != null, `${where} target has no data-color`);
      const isRelative = RELATIVE_FORMATS.has(time.targetFormat ?? '');
      // FR5, AR2: a relative name starts with the visible words, then the
      // full date; absolute output adds no name.
      if (isRelative) {
        check(
          (time.ariaLabel ?? '').startsWith(`${time.text}, `) &&
            /\d{4}/.test(time.ariaLabel ?? ''),
          `${where} relative name ${JSON.stringify(time.ariaLabel)}`,
        );
      } else {
        check(
          time.ariaLabel == null,
          `${where} absolute name ${time.ariaLabel}`,
        );
      }
      // FR6, FR11, AR3: one tab stop while a card is attached, on the link
      // when there is one; the time role takes no popup attributes.
      check(time.ariaHaspopup == null, `${where} aria-haspopup on the time`);
      check(time.ariaExpanded == null, `${where} aria-expanded on the time`);
      if (time.link != null) {
        check(
          time.tabIndex == null,
          `${where} time inside a link is a tab stop`,
        );
        // FR11: the link takes the text color and has no underline at rest.
        check(
          time.link.color === time.wrapperColor,
          `${where} link color ${time.link.color} vs ${time.wrapperColor}`,
        );
      } else if (isRelative) {
        check(time.tabIndex === '0', `${where} tabindex ${time.tabIndex}`);
      }
      // Text reaches 4.5:1 on its surface (WCAG 2.2 1.4.3).
      check((time.ratio ?? 0) >= 4.5, `${where} contrast ${time.ratio}:1`);
    });

    const firstLinkState = observed.times[0]?.link ?? null;
    if (item.story === 'linked') {
      if (item.action === 'hover-link') {
        check(
          firstLinkState?.textDecorationLine === 'underline',
          `hovered link decoration ${firstLinkState?.textDecorationLine}`,
        );
      } else if (item.action !== 'tap') {
        check(
          firstLinkState?.textDecorationLine === 'none',
          `link decoration ${firstLinkState?.textDecorationLine}`,
        );
      }
      if (item.action === 'tap') {
        // On touch a tap follows the link and opens no card.
        check(
          observed.url.endsWith('#comment-1'),
          `tap did not follow the link: ${observed.url}`,
        );
      }
    }
    if (item.action === 'tab' || item.action === 'focus-link') {
      check(observed.focused != null, 'nothing focused');
      check(
        observed.focused?.matchesFocusVisible === true,
        'focused element does not match :focus-visible',
      );
      // WCAG 2.2 2.4.7: keyboard focus shows an indicator.
      check(
        observed.focused?.outlineStyle !== 'none' ||
          (observed.focused?.boxShadow ?? 'none') !== 'none',
        'focused element paints no focus indicator',
      );
    }
    if (item.cardRows != null) {
      if (item.cardRows === 0) {
        check(
          observed.visibleCards === 0,
          `${observed.visibleCards} cards show`,
        );
      } else {
        const card = observed.card;
        check(card != null, 'no open card named by the trigger');
        check(card?.name === 'Timestamp details', `card name ${card?.name}`);
        check(
          card?.rows.length === item.cardRows,
          `${card?.rows.length} card rows, expected ${item.cardRows}`,
        );
        card?.rows.forEach((row, index) => {
          check(
            (row.label ?? '') !== '',
            `row ${index} has no name (FR7: a description list holds name-value groups)`,
          );
          check(
            (row.valueRatio ?? 0) >= 4.5,
            `row ${index} value contrast ${row.valueRatio}:1`,
          );
          if (!row.labelHidden) {
            check(
              (row.labelRatio ?? 0) >= 4.5,
              `row ${index} label contrast ${row.labelRatio}:1`,
            );
            // The label leads the value in the page's direction.
            const labelX = row.labelBox?.x ?? 0;
            const valueX = row.valueBox?.x ?? 0;
            check(
              item.direction === 'rtl' ? labelX > valueX : labelX < valueX,
              `row ${index} label at ${labelX}, value at ${valueX} (${item.direction})`,
            );
          }
        });
        if (item.copyButtons != null) {
          check(
            card?.copyButtons.length === item.copyButtons,
            `${card?.copyButtons.length} copy buttons, expected ${item.copyButtons}`,
          );
        }
        card?.copyButtons.forEach((button, index) => {
          check(
            (button.name ?? '').startsWith('Copy '),
            `copy button ${index} name ${button.name}`,
          );
          check(
            button.className.includes('astryx-timestamp-copy-button'),
            `copy button ${index} target ${button.className}`,
          );
          // WCAG 2.2 2.5.8: a 24 px square fits the target.
          check(
            button.box.width >= 24 && button.box.height >= 24,
            `copy button ${index} is ${button.box.width}x${button.box.height}`,
          );
        });
        check(
          axeViolations.length === 0,
          `axe on the open card: ${axeViolations.join(' | ')}`,
        );
      }
    }

    const png = await page.screenshot({animations: 'disabled'});
    check(png.length > 1000, 'screenshot is empty');
    const image = `${item.key}.png`;
    const receipt = {
      schemaVersion: 1,
      expected: {
        build: checkoutSha,
        storyId: `core-timestamp--${item.story}`,
        args: item.args ?? null,
        mode: item.mode,
        theme: item.theme,
        direction: item.direction,
        isTouch: item.isTouch,
        isReducedMotion: item.isReducedMotion,
        viewport: item.viewport,
        clock: CLOCK.toISOString(),
        timeZone: 'UTC',
        action: item.action,
        texts: item.texts,
        cardRows: item.cardRows ?? null,
        copyButtons: item.copyButtons ?? null,
      },
      observed: {build: storybookSha, ...observed, pageErrors, axeViolations},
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
