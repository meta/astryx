// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit Timer

/**
 * @file TimerAudit.a11y.chromium.spec.ts
 * @input Exact-head Core/Timer stories across themes, modes, direction and a
 *   320 px viewport, on a fixed browser time that the check moves forward
 * @output Screenshots and fail-closed sensor receipts for the Timer
 *   whole-component audit: the visible duration and its ISO duration, the
 *   reading order, the quiet semantics, the theming target, tabular digits,
 *   the type a Timer takes from its sentence, and the text contrast
 * @position Component-owned audit evidence; CI runs it only for a Timer audit
 *   pull request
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

const OUTPUT = path.resolve('timer-audit-evidence');
const WIDE = {width: 480, height: 240};
const NARROW = {width: 320, height: 480};
// The page reads this fixed time, so every story mounts at the same instant.
const CLOCK_START = new Date('2026-01-05T10:00:00Z').getTime();

type Mode = 'light' | 'dark';
type Theme = 'neutral' | 'gothic' | 'y2k';
type Direction = 'ltr' | 'rtl';

/** The expected reading of one Timer. */
type Reading = {text: string; dateTime: string};

type AuditCase = {
  key: string;
  story: string;
  mode: Mode;
  theme: Theme;
  direction: Direction;
  viewport: {width: number; height: number};
  /** How far the check moves the page's time after mount, in ms. */
  advanceMs: number;
  /** The readings expected after the move, in document order. */
  expected: Reading[];
  /** The Timer takes its type and color from the sentence around it. */
  inheritsType: boolean;
};

const cases: AuditCase[] = [];
function add(
  story: string,
  expected: Reading[],
  options: {
    theme?: Theme;
    direction?: Direction;
    modes?: Mode[];
    isNarrow?: boolean;
    advanceMs?: number;
    label?: string;
  } = {},
) {
  const theme = options.theme ?? 'neutral';
  const direction = options.direction ?? 'ltr';
  for (const mode of options.modes ?? ['light', 'dark']) {
    const parts = [story, options.label ?? ''];
    if (options.isNarrow) {
      parts.push('320');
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
      viewport: options.isNarrow ? NARROW : WIDE,
      advanceMs: options.advanceMs ?? 0,
      expected,
      inheritsType: story === 'waiting-message',
    });
  }
}

add('default', [{text: '0s', dateTime: 'PT0S'}]);
add('default', [{text: '34s', dateTime: 'PT34S'}], {
  advanceMs: 34_000,
  label: 'at-34s',
  modes: ['light'],
});
add('default', [{text: '0s', dateTime: 'PT0S'}], {
  theme: 'gothic',
  modes: ['light'],
});
add('default', [{text: '0s', dateTime: 'PT0S'}], {
  theme: 'y2k',
  modes: ['light'],
});
const formatsAtStart = [
  {text: '1h 02m', dateTime: 'PT3720S'},
  {text: '1:02:33', dateTime: 'PT3753S'},
];
add('formats', formatsAtStart);
add('formats', formatsAtStart, {direction: 'rtl', modes: ['light']});
// One second on, the clock reading moves; the elapsed reading shows minutes.
add(
  'formats',
  [
    {text: '1h 02m', dateTime: 'PT3720S'},
    {text: '1:02:34', dateTime: 'PT3754S'},
  ],
  {advanceMs: 1000, label: 'plus-1s', modes: ['light']},
);
add('earlier-start', [{text: '1m 05s', dateTime: 'PT65S'}], {
  modes: ['light'],
});
add('waiting-message', [{text: '0s', dateTime: 'PT0S'}], {modes: ['light']});
add('waiting-message', [{text: '0s', dateTime: 'PT0S'}], {
  isNarrow: true,
  modes: ['light'],
});

test.describe.configure({retries: 0});
let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

function storyUrl(item: AuditCase) {
  return `${server.origin}/iframe.html?id=core-timer--${item.story}&viewMode=story&globals=colorMode:${item.mode};astryxTheme:${item.theme};direction:${item.direction}`;
}

async function settle(page: Page) {
  await holdMotionStill(page);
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
    function ratio(element: Element) {
      const fg = parse(getComputedStyle(element).color);
      if (fg == null) {
        return null;
      }
      const bg = backdrop(element);
      const top = fg.a < 1 ? over(fg, bg) : fg;
      const [high, low] = [luminance(top), luminance(bg)].sort((x, y) => y - x);
      return round((high + 0.05) / (low + 0.05));
    }
    const scope = document.querySelector('#storybook-root') as HTMLElement;
    const timers = Array.from(scope.querySelectorAll('time')).map(time => {
      const wrapper = time.parentElement as HTMLElement;
      const style = getComputedStyle(time);
      const live = time.closest(
        '[aria-live], [role="status"], [role="log"], [role="timer"]',
      );
      const rect = time.getBoundingClientRect();
      const textNode = Array.from(time.childNodes).find(
        node => node.nodeType === Node.TEXT_NODE,
      );
      const charLeft = (offset: number) => {
        if (textNode == null || (textNode.textContent ?? '').length === 0) {
          return null;
        }
        const range = document.createRange();
        range.setStart(textNode, offset);
        range.setEnd(textNode, offset + 1);
        return round(range.getBoundingClientRect().left);
      };
      const length = textNode?.textContent?.length ?? 0;
      const sentence = wrapper.parentElement as HTMLElement;
      const sentenceStyle = getComputedStyle(sentence);
      return {
        direction: style.direction,
        firstCharLeft: charLeft(0),
        lastCharLeft: length > 1 ? charLeft(length - 1) : null,
        inherits: (
          ['fontSize', 'fontWeight', 'lineHeight', 'color'] as const
        ).map(property => ({
          property,
          time: style[property],
          sentence: sentenceStyle[property],
        })),
        text: time.textContent,
        dateTime: time.getAttribute('datetime'),
        wrapperClasses: Array.from(wrapper.classList).filter(name =>
          name.startsWith('astryx-'),
        ),
        role: time.getAttribute('role'),
        ariaLive: time.getAttribute('aria-live'),
        liveAncestor: live == null ? null : live.outerHTML.slice(0, 120),
        fontVariantNumeric: style.fontVariantNumeric,
        fontSize: style.fontSize,
        fontWeight: style.fontWeight,
        color: style.color,
        ratio: ratio(time),
        box: {width: round(rect.width), height: round(rect.height)},
      };
    });
    return {
      theme: document
        .querySelector('[data-astryx-theme]')
        ?.getAttribute('data-astryx-theme'),
      mode: document.documentElement.getAttribute('data-theme'),
      viewport: {width: innerWidth, height: innerHeight},
      dpr: devicePixelRatio,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      fonts: document.fonts.status,
      storybookError:
        document.querySelector('.sb-show-errordisplay') != null ||
        document.body.classList.contains('sb-show-errordisplay'),
      documentOverflow: round(
        document.documentElement.scrollWidth - innerWidth,
      ),
      timers,
    };
  });
}

test.beforeAll(async () => {
  // A failed case restarts the worker and runs this hook again, so it keeps
  // the receipts that earlier workers wrote.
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
    });
    const page = await context.newPage();
    // The page's time stays fixed and its timers keep running, so a reading
    // does not depend on how long the page takes to load.
    await page.clock.setFixedTime(CLOCK_START);
    const pageErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(String(error)));
    await page.goto(storyUrl(item), {waitUntil: 'load'});
    const times = page.locator('#storybook-root time');
    await times.first().waitFor();
    if (item.advanceMs > 0) {
      await page.clock.setFixedTime(CLOCK_START + item.advanceMs);
    }
    // A moved time shows at the Timer's next tick, within one second.
    for (const [index, want] of item.expected.entries()) {
      await expect(times.nth(index))
        .toHaveText(want.text, {timeout: 2500})
        .catch(() => undefined);
    }
    await settle(page);
    const observed = await observe(page);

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
    check(observed.fonts === 'loaded', `fonts ${observed.fonts}`);
    check(
      observed.documentOverflow <= 0,
      `document scrolls sideways by ${observed.documentOverflow}px`,
    );
    check(
      observed.timers.length === item.expected.length,
      `${observed.timers.length} timers, expected ${item.expected.length}`,
    );
    observed.timers.forEach((timer, index) => {
      const where = `timer ${index}`;
      const want = item.expected[index];
      check(
        timer.text === want?.text,
        `${where} text ${timer.text}, expected ${want?.text}`,
      );
      check(
        timer.dateTime === want?.dateTime,
        `${where} datetime ${timer.dateTime}, expected ${want?.dateTime}`,
      );
      check(timer.role == null, `${where} role ${timer.role}`);
      check(timer.ariaLive == null, `${where} aria-live ${timer.ariaLive}`);
      check(timer.liveAncestor == null, `${where} live ancestor`);
      check(
        timer.wrapperClasses.includes('astryx-timer'),
        `${where} wrapper classes ${timer.wrapperClasses.join(' ')}`,
      );
      check(
        timer.fontVariantNumeric.includes('tabular-nums'),
        `${where} digits ${timer.fontVariantNumeric}`,
      );
      // WCAG 2.2 1.4.3.
      check((timer.ratio ?? 0) >= 4.5, `${where} contrast ${timer.ratio}:1`);
      check(
        timer.direction === item.direction,
        `${where} direction ${timer.direction}, expected ${item.direction}`,
      );
      // Digits and separators keep their left-to-right order in both
      // directions.
      check(
        timer.firstCharLeft != null &&
          timer.lastCharLeft != null &&
          timer.firstCharLeft < timer.lastCharLeft,
        `${where} reading order ${timer.firstCharLeft} / ${timer.lastCharLeft}`,
      );
      if (item.inheritsType) {
        check(
          timer.inherits.every(entry => entry.time === entry.sentence),
          `${where} does not take the sentence's type and color: ${JSON.stringify(timer.inherits)}`,
        );
      }
    });

    const png = await page.screenshot({animations: 'disabled'});
    check(png.length > 1000, 'screenshot is empty');
    const image = `${item.key}.png`;
    const receipt = {
      schemaVersion: 1,
      expected: {
        build: checkoutSha,
        storyId: `core-timer--${item.story}`,
        mode: item.mode,
        theme: item.theme,
        direction: item.direction,
        viewport: item.viewport,
        time: {
          start: new Date(CLOCK_START).toISOString(),
          advanceMs: item.advanceMs,
        },
        readings: item.expected,
        semantics:
          'no role or aria-live on the time element or an ancestor; the astryx-timer target on the Text wrapper; tabular digits; the computed direction of each time element; the first character left of the last',
        inheritsType: item.inheritsType
          ? 'font size, weight, line height and color equal the sentence Text'
          : null,
        contrast: 'the duration text reaches 4.5:1 on its surface',
      },
      observed: {build: storybookSha, ...observed, pageErrors},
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

test.afterAll(() => {
  const receipts = fs
    .readdirSync(OUTPUT)
    .filter(file => file.endsWith('.sensors.json'))
    .map(file => {
      const receipt = JSON.parse(
        fs.readFileSync(path.join(OUTPUT, file), 'utf8'),
      ) as {
        passed: boolean;
        failures: string[];
        expected: {build: string};
      };
      return {
        key: file.replace(/\.sensors\.json$/, ''),
        passed: receipt.passed,
        failures: receipt.failures,
        build: receipt.expected.build,
      };
    })
    // A receipt from another build is left over from an earlier run.
    .filter(receipt => receipt.build === checkoutSha);
  const written = new Set(receipts.map(receipt => receipt.key));
  fs.writeFileSync(
    path.join(OUTPUT, 'manifest.json'),
    `${JSON.stringify(
      {
        build: checkoutSha,
        cases: cases.length,
        missing: cases.map(item => item.key).filter(key => !written.has(key)),
        receipts,
      },
      null,
      2,
    )}\n`,
  );
});
