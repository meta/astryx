// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit InputClearButton

/**
 * @file InputClearButtonAudit.a11y.chromium.spec.ts
 * @input Exact-head clearable TextInput, Selector and DateInput stories, in
 *   light and dark; TextInput also right to left and under forced colors, and
 *   TextInput and Selector under a coarse pointer
 * @output Screenshots and fail-closed sensor receipts for the
 *   InputClearButton whole-component audit
 * @position Component-owned browser evidence for the InputClearButton audit;
 *   CI runs it only for an InputClearButton audit pull request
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
import {resetAuditEvidence} from '@astryxdesign/a11y-spec/evidence';

const EVIDENCE = path.resolve('test-results/input-clear-button-audit-evidence');

/** Each field story and the contextual name its clear button carries. */
const STORIES = {
  textinput: {id: 'core-textinput--clearable', name: 'Clear Search'},
  selector: {id: 'core-selector--clearable', name: 'Clear Fruit'},
  dateinput: {id: 'core-dateinput--clearable', name: 'Clear Event date'},
} as const;

type Mode = 'light' | 'dark';
type Direction = 'ltr' | 'rtl';
type Check = (condition: boolean, message: string) => void;
type FrameSink = (state: string, observed: unknown) => Promise<void>;

type AuditCase = {
  key: string;
  story: keyof typeof STORIES;
  mode: Mode;
  direction: Direction;
  width: number;
  forcedColors: boolean;
  /** The system color scheme, when it differs from the page's color mode. */
  systemScheme?: Mode;
  coarse: boolean;
  run: (
    page: Page,
    item: AuditCase,
    check: Check,
    frame: FrameSink,
  ) => Promise<void>;
};

/** WCAG 2.2 1.4.11 non-text contrast, for the glyph and the focus outline. */
const NON_TEXT_CONTRAST = 3;
/** WCAG 2.2 2.5.8 minimum target, in CSS px. */
const MIN_TARGET = 24;
/** The glyph button's own box, in CSS px. */
const BUTTON_BOX = 20;
/** Sub-pixel layout tolerance, in CSS px. */
const EPSILON = 0.6;

test.describe.configure({retries: 0});

let OUTPUT = EVIDENCE;
let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

interface StorybookPreviewWindow extends Window {
  __STORYBOOK_PREVIEW__?: {currentRender?: {phase?: string}};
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

async function pageSensors(page: Page) {
  return page.evaluate(() => {
    const button = document.querySelector(
      '#storybook-root .astryx-input-clear-button',
    );
    return {
      theme: document
        .querySelector('[data-astryx-theme]')
        ?.getAttribute('data-astryx-theme'),
      mode:
        document.documentElement.getAttribute('data-theme') ??
        document.documentElement.style.getPropertyValue('color-scheme'),
      direction: button == null ? null : getComputedStyle(button).direction,
      viewport: {width: innerWidth, height: innerHeight},
      dpr: devicePixelRatio,
      fonts: document.fonts.status,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      forcedColors: matchMedia('(forced-colors: active)').matches,
      coarsePointer: matchMedia('(pointer: coarse)').matches,
      storybookError: document.body.classList.contains('sb-show-errordisplay'),
    };
  });
}

async function checkAxe(page: Page, check: Check) {
  const results = await new AxeBuilder({page})
    .include('#storybook-root')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const violations = results.violations.flatMap(violation =>
    violation.nodes.map(node => `${violation.id} ${node.target.join(' ')}`),
  );
  check(violations.length === 0, `axe: ${violations.join(' | ')}`);
  check(results.passes.length > 0, 'axe checked nothing');
  return {violations, passes: results.passes.length};
}

/**
 * The clear button and its glyph: semantics, targets, box, paint, and the
 * surface the glyph and the focus outline draw on.
 */
async function readButton(page: Page) {
  return page.evaluate(() => {
    // Only rgb() and rgba() are read; any other form leaves the surface
    // unread, and the contrast check fails on it.
    const parse = (color: string): number[] | null => {
      const match = /^rgba?\(([^)]+)\)$/.exec(color.trim());
      if (match == null) {
        return null;
      }
      const values = match[1]
        .split(/[\s,/]+/)
        .filter(Boolean)
        .map(Number);
      return values.length === 3 ? [...values, 1] : values;
    };
    const resolve = (host: Element, value: string) => {
      const span = document.createElement('span');
      span.style.color = value;
      host.appendChild(span);
      const resolved = getComputedStyle(span).color;
      span.remove();
      return resolved;
    };
    // Composites every translucent ancestor background over the first opaque
    // one, so the surface is the color the glyph is drawn on.
    const surface = (element: Element): string => {
      const layers: number[][] = [];
      let base: number[] | null = null;
      for (let node = element.parentElement; node; node = node.parentElement) {
        const color = parse(getComputedStyle(node).backgroundColor);
        if (color == null) {
          return 'unreadable';
        }
        if (color[3] >= 1) {
          base = color;
          break;
        }
        if (color[3] > 0) {
          layers.push(color);
        }
      }
      base ??= parse(resolve(element, 'Canvas'));
      if (base == null) {
        return 'unreadable';
      }
      let [r, g, b] = base;
      for (const [lr, lg, lb, la] of layers.reverse()) {
        r = lr * la + r * (1 - la);
        g = lg * la + g * (1 - la);
        b = lb * la + b * (1 - la);
      }
      return `rgb(${r}, ${g}, ${b})`;
    };
    const buttons = Array.from(
      document.querySelectorAll<HTMLButtonElement>(
        '#storybook-root .astryx-input-clear-button',
      ),
    );
    const button = buttons[0];
    const glyph = button.querySelector('.astryx-input-clear-icon');
    const style = getComputedStyle(button);
    const box = button.getBoundingClientRect();
    const field = button.parentElement?.getBoundingClientRect();
    const described = (button.getAttribute('aria-describedby') ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .map(id => document.getElementById(id)?.textContent ?? '');
    const tooltips = Array.from(
      document.querySelectorAll<HTMLElement>('[role="tooltip"]'),
    )
      .filter(
        tooltip =>
          tooltip.matches(':popover-open') &&
          tooltip.getBoundingClientRect().width > 0,
      )
      .map(tooltip => tooltip.textContent?.trim() ?? '');
    return {
      count: buttons.length,
      tag: button.tagName,
      type: button.type,
      name: button.getAttribute('aria-label'),
      described,
      targets: button.className
        .split(/\s+/)
        .filter(name => name.startsWith('astryx-')),
      glyphTargets: (glyph?.getAttribute('class') ?? '')
        .split(/\s+/)
        .filter(name => name.startsWith('astryx-')),
      glyphHidden: glyph?.getAttribute('aria-hidden'),
      glyphColor: glyph == null ? null : getComputedStyle(glyph).color,
      surface: surface(button),
      backgroundImage: style.backgroundImage,
      cursor: style.cursor,
      outline: {
        style: style.outlineStyle,
        width: parseFloat(style.outlineWidth),
        color: style.outlineColor,
      },
      box: {
        left: box.left,
        right: box.right,
        width: box.width,
        height: box.height,
      },
      field: field == null ? null : {left: field.left, right: field.right},
      focused: document.activeElement === button,
      focusVisible: button.matches(':focus-visible'),
      tooltips,
    };
  });
}

/** The channels of an `rgb()` or `rgba()` color, or null for any other form. */
function channels(color: string): number[] | null {
  const match = /^rgba?\(([^)]+)\)$/.exec(color.trim());
  if (match == null) {
    return null;
  }
  const values = match[1]
    .split(/[\s,/]+/)
    .filter(Boolean)
    .map(Number);
  return values.length === 3 ? [...values, 1] : values;
}

/**
 * WCAG contrast of `foreground` composited over the opaque `backdrop`; 0 when
 * either color cannot be read, so the check fails.
 */
function contrast(foreground: string, backdrop: string) {
  const back = channels(backdrop);
  const fore = channels(foreground);
  if (back == null || fore == null) {
    return 0;
  }
  const [br, bg, bb] = back;
  const [fr, fg, fb, fa] = fore;
  const mix = (f: number, b: number) => f * fa + b * (1 - fa);
  const luminance = (r: number, g: number, b: number) => {
    const linear = (value: number) => {
      const v = value / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  };
  const a = luminance(mix(fr, br), mix(fg, bg), mix(fb, bb));
  const b = luminance(br, bg, bb);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** The focusable element before the clear button, so Tab lands on it. */
async function focusBeforeButton(page: Page) {
  await page.evaluate(() => {
    const button = document.querySelector(
      '#storybook-root .astryx-input-clear-button',
    );
    const focusables = Array.from(
      document.querySelectorAll<HTMLElement>(
        '#storybook-root input, #storybook-root button, #storybook-root [tabindex]:not([tabindex="-1"])',
      ),
    ).filter(element => element.getClientRects().length > 0);
    const index = focusables.indexOf(button as HTMLElement);
    focusables[index - 1]?.focus();
  });
}

function checkRest(
  item: AuditCase,
  rest: Awaited<ReturnType<typeof readButton>>,
  check: Check,
) {
  const expected = STORIES[item.story].name;
  check(rest.count === 1, `clear buttons ${rest.count}`);
  check(
    rest.tag === 'BUTTON' && rest.type === 'button',
    `element ${rest.tag} ${rest.type}`,
  );
  check(rest.name === expected, `name ${rest.name}`);
  check(
    rest.described.length === 0,
    `description ${JSON.stringify(rest.described)}`,
  );
  check(
    rest.targets.includes('astryx-input-clear-button') &&
      rest.targets.includes('astryx-button'),
    `button targets ${rest.targets.join(' ')}`,
  );
  check(
    rest.glyphTargets.includes('astryx-input-clear-icon'),
    `glyph targets ${rest.glyphTargets.join(' ')}`,
  );
  check(rest.glyphHidden === 'true', `glyph aria-hidden ${rest.glyphHidden}`);
  check(
    Math.abs(rest.box.width - BUTTON_BOX) < EPSILON &&
      Math.abs(rest.box.height - BUTTON_BOX) < EPSILON,
    `box ${rest.box.width}x${rest.box.height}`,
  );
  const glyph =
    rest.glyphColor == null ? 0 : contrast(rest.glyphColor, rest.surface);
  check(
    glyph >= NON_TEXT_CONTRAST,
    `glyph contrast ${glyph.toFixed(2)} (${rest.glyphColor} on ${rest.surface})`,
  );
  if (rest.field != null) {
    const toEnd =
      item.direction === 'ltr'
        ? rest.field.right - rest.box.right
        : rest.box.left - rest.field.left;
    const toStart =
      item.direction === 'ltr'
        ? rest.box.left - rest.field.left
        : rest.field.right - rest.box.right;
    check(toEnd < toStart, `not at the inline end: ${toEnd} vs ${toStart}`);
  }
  return {glyphContrast: Number(glyph.toFixed(2))};
}

async function interact(
  page: Page,
  item: AuditCase,
  check: Check,
  frame: FrameSink,
) {
  const button = page
    .locator('#storybook-root .astryx-input-clear-button')
    .first();
  const rest = await readButton(page);
  const restResult = checkRest(item, rest, check);
  await frame('rest', {...rest, ...restResult});

  await button.hover();
  await expect
    .poll(async () => (await readButton(page)).tooltips, {timeout: 5_000})
    .toEqual(['Clear'])
    .catch(() => {});
  const hover = await readButton(page);
  check(
    JSON.stringify(hover.tooltips) === '["Clear"]',
    `hover tooltip ${JSON.stringify(hover.tooltips)}`,
  );
  check(
    /rgba\([^)]*,\s*0?\.\d+\)/.test(hover.backgroundImage),
    `hover overlay ${hover.backgroundImage}`,
  );
  check(hover.cursor === 'pointer', `hover cursor ${hover.cursor}`);
  check(
    hover.described.length === 0,
    `hover description ${JSON.stringify(hover.described)}`,
  );
  await frame('hover', hover);
  await page.mouse.move(0, 0);
  await expect
    .poll(async () => (await readButton(page)).tooltips, {timeout: 5_000})
    .toEqual([])
    .catch(() => {});
  // A tooltip still open from the hover would pass the focus check below.
  const closed = (await readButton(page)).tooltips;
  check(
    closed.length === 0,
    `hover tooltip did not close: ${closed.join(', ')}`,
  );

  await focusBeforeButton(page);
  await page.keyboard.press('Tab');
  await expect
    .poll(async () => (await readButton(page)).tooltips, {timeout: 5_000})
    .toEqual(['Clear'])
    .catch(() => {});
  const focus = await readButton(page);
  check(
    focus.focused && focus.focusVisible,
    `keyboard focus ${focus.focused} ${focus.focusVisible}`,
  );
  check(
    JSON.stringify(focus.tooltips) === '["Clear"]',
    `focus tooltip ${JSON.stringify(focus.tooltips)}`,
  );
  check(
    focus.described.length === 0,
    `focus description ${JSON.stringify(focus.described)}`,
  );
  check(
    focus.outline.style === 'solid' && focus.outline.width >= 2,
    `outline ${JSON.stringify(focus.outline)}`,
  );
  const outline = contrast(focus.outline.color, focus.surface);
  check(
    outline >= NON_TEXT_CONTRAST,
    `outline contrast ${outline.toFixed(2)} (${focus.outline.color} on ${focus.surface})`,
  );
  const axe = await checkAxe(page, check);
  await frame('focus', {
    ...focus,
    outlineContrast: Number(outline.toFixed(2)),
    axe,
  });

  await page.keyboard.press('Enter');
  await page
    .locator('#storybook-root .astryx-input-clear-button')
    .waitFor({state: 'detached', timeout: 5_000})
    .catch(() => {});
  const after = await page.evaluate(() => ({
    clearShown:
      document.querySelector('#storybook-root .astryx-input-clear-button') !=
      null,
    active: document.activeElement?.tagName ?? null,
    activeInRoot:
      document
        .querySelector('#storybook-root')
        ?.contains(document.activeElement) ?? false,
  }));
  check(!after.clearShown, 'Enter did not clear');
  check(
    after.active !== 'BODY' && after.activeInRoot,
    `focus after clear ${after.active}`,
  );
  await frame('cleared', after);
}

const cases: AuditCase[] = [];
for (const story of Object.keys(STORIES) as (keyof typeof STORIES)[]) {
  for (const mode of ['light', 'dark'] as const) {
    cases.push({
      key: `${story}__${mode}__ltr`,
      story,
      mode,
      direction: 'ltr',
      width: 900,
      forcedColors: false,
      coarse: false,
      run: interact,
    });
  }
}
cases.push({
  key: 'textinput__light__rtl',
  story: 'textinput',
  mode: 'light',
  direction: 'rtl',
  width: 900,
  forcedColors: false,
  coarse: false,
  run: interact,
});
for (const [mode, systemScheme] of [
  ['light', 'light'],
  ['light', 'dark'],
  ['dark', 'dark'],
  ['dark', 'light'],
] as const) {
  const key = `textinput__forced__${mode}-page__${systemScheme}-palette`;
  cases.push({
    key,
    story: 'textinput',
    mode,
    direction: 'ltr',
    width: 900,
    forcedColors: true,
    systemScheme,
    coarse: false,
    run: async (page, item, check, frame) => {
      const rest = await readButton(page);
      const result = checkRest(item, rest, check);
      await focusBeforeButton(page);
      await page.keyboard.press('Tab');
      const focus = await readButton(page);
      check(
        focus.focused && focus.focusVisible,
        `keyboard focus ${focus.focused}`,
      );
      const outline = contrast(focus.outline.color, focus.surface);
      check(
        outline >= NON_TEXT_CONTRAST,
        `forced outline contrast ${outline.toFixed(2)} (${focus.outline.color} on ${focus.surface})`,
      );
      await frame('focus', {
        ...focus,
        ...result,
        outlineContrast: Number(outline.toFixed(2)),
      });
    },
  });
}
for (const story of ['textinput', 'selector'] as const) {
  cases.push({
    key: `${story}__light__coarse-390`,
    story,
    mode: 'light',
    direction: 'ltr',
    width: 390,
    forcedColors: false,
    coarse: true,
    run: async (page, item, check, frame) => {
      const rest = await readButton(page);
      const result = checkRest(item, rest, check);
      const button = page
        .locator('#storybook-root .astryx-input-clear-button')
        .first();
      // Button writes the touch band's insets from script after layout; the
      // scan waits for them, and a missing band then fails the size check.
      await expect
        .poll(
          async () =>
            button.evaluate(element =>
              (element as HTMLElement).style.getPropertyValue(
                '--astryx-hit-inset-top',
              ),
            ),
          {timeout: 5_000},
        )
        .not.toBe('')
        .catch(() => {});
      const band = await button.evaluate(element => {
        const box = element.getBoundingClientRect();
        const hits = (x: number, y: number) => {
          const hit = document.elementFromPoint(x, y);
          return hit != null && element.contains(hit);
        };
        const span = (
          points: number[],
          at: (d: number) => [number, number],
        ) => {
          const inside = points.filter(d => hits(...at(d)));
          return inside.length === 0
            ? 0
            : Math.max(...inside) - Math.min(...inside) + 1;
        };
        const offsets = Array.from({length: 61}, (_, i) => i - 20);
        return {
          width: span(offsets, d => [box.left + d, box.top + box.height / 2]),
          height: span(offsets, d => [box.left + box.width / 2, box.top + d]),
        };
      });
      check(
        band.width >= MIN_TARGET && band.height >= MIN_TARGET,
        `coarse target ${band.width}x${band.height}`,
      );
      await frame('rest', {...rest, ...result, band});
    },
  });
}

test.beforeAll(async () => {
  OUTPUT = resetAuditEvidence(EVIDENCE, test.info());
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

async function runCase(page: Page, item: AuditCase) {
  const story = STORIES[item.story].id;
  await page.setViewportSize({width: item.width, height: 700});
  await page.mouse.move(0, 0);
  await page.emulateMedia({
    colorScheme: item.systemScheme ?? item.mode,
    reducedMotion: 'reduce',
    forcedColors: item.forcedColors ? 'active' : 'none',
  });
  const pageErrors: string[] = [];
  const onError = (error: Error) => pageErrors.push(String(error));
  page.on('pageerror', onError);
  const failures: string[] = [];
  const check: Check = (condition, message) => {
    if (!condition) {
      failures.push(message);
    }
  };
  const frames: {
    state: string;
    observed: unknown;
    file: string;
    sha256: string;
  }[] = [];
  const frame: FrameSink = async (state, observed) => {
    const clip = await page.evaluate(() => {
      const box = document
        .querySelector('#storybook-root')
        ?.getBoundingClientRect();
      if (box == null || box.width === 0 || box.height === 0) {
        return undefined;
      }
      const top = Math.max(0, box.top - 8);
      return {
        x: Math.max(0, box.left - 8),
        y: top,
        width: Math.min(innerWidth, box.right + 8) - Math.max(0, box.left - 8),
        height: Math.min(innerHeight, box.bottom + 48) - top,
      };
    });
    const screenshot = await page.screenshot({clip, animations: 'disabled'});
    const file = `${item.key}__${state}.png`;
    fs.writeFileSync(path.join(OUTPUT, file), screenshot);
    frames.push({
      state,
      observed,
      file,
      sha256: createHash('sha256').update(screenshot).digest('hex'),
    });
  };
  let sensors: Awaited<ReturnType<typeof pageSensors>> | null = null;
  try {
    await page.goto(
      `${server.origin}/iframe.html?id=${story}&viewMode=story&globals=colorMode:${item.mode};astryxTheme:neutral;direction:${item.direction}`,
      {waitUntil: 'load'},
    );
    await page
      .locator('#storybook-root .astryx-input-clear-button')
      .first()
      .waitFor({timeout: 15_000});
    await page.waitForFunction(
      () =>
        (window as StorybookPreviewWindow).__STORYBOOK_PREVIEW__?.currentRender
          ?.phase === 'finished',
    );
    await settle(page);
    sensors = await pageSensors(page);
    check(!sensors.storybookError, 'storybook error display');
    check(sensors.mode === item.mode, `mode ${sensors.mode}`);
    check(sensors.theme === 'neutral', `theme ${sensors.theme}`);
    check(
      sensors.direction === item.direction,
      `direction ${sensors.direction}`,
    );
    check(sensors.dpr === 2, `dpr ${sensors.dpr}`);
    check(sensors.fonts === 'loaded', `fonts ${sensors.fonts}`);
    check(sensors.reducedMotion, 'reduced motion');
    check(
      sensors.forcedColors === item.forcedColors,
      `forced colors ${sensors.forcedColors}`,
    );
    check(
      sensors.coarsePointer === item.coarse,
      `coarse pointer ${sensors.coarsePointer}`,
    );
    await item.run(page, item, check, frame);
  } catch (error) {
    check(false, `run threw: ${String(error)}`);
  }
  page.off('pageerror', onError);
  check(pageErrors.length === 0, `page errors: ${pageErrors.join(' | ')}`);
  const receipt = {
    component: 'InputClearButton',
    build: storybookSha,
    checkout: checkoutSha,
    story,
    mode: item.mode,
    direction: item.direction,
    viewport: {width: item.width, height: 700},
    reducedMotion: 'reduce',
    forcedColors: item.forcedColors,
    systemScheme: item.systemScheme ?? item.mode,
    coarsePointer: item.coarse,
    sensors,
    pageErrors,
    frames,
    passed: failures.length === 0,
    failures,
  };
  fs.writeFileSync(
    path.join(OUTPUT, `${item.key}.json`),
    `${JSON.stringify(receipt, null, 2)}\n`,
  );
  return failures.map(failure => `${item.key}: ${failure}`);
}

for (const pointer of ['fine', 'coarse'] as const) {
  test(`${pointer} pointer`, async ({browser}) => {
    test.setTimeout(240_000);
    const context = await browser.newContext({
      deviceScaleFactor: 2,
      hasTouch: pointer === 'coarse',
    });
    try {
      const page = await context.newPage();
      if (pointer === 'coarse') {
        const session = await context.newCDPSession(page);
        await session.send('Emulation.setTouchEmulationEnabled', {
          enabled: true,
          maxTouchPoints: 5,
        });
      }
      const failures: string[] = [];
      for (const item of cases.filter(
        c => c.coarse === (pointer === 'coarse'),
      )) {
        failures.push(...(await runCase(page, item)));
      }
      expect(failures).toEqual([]);
    } finally {
      await context.close();
    }
  });
}
