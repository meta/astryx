// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit Slider

/**
 * @file SliderAudit.a11y.chromium.spec.ts
 * @input Exact-head Slider stories: single, range, marks, vertical,
 *   disabled, disabled with a reason, status, formatted text value, the
 *   pressed thumb and the Butter theme, in light and dark and both directions
 * @output Screenshots and fail-closed sensor receipts for the Slider
 *   whole-component audit
 * @position Component-owned Night Watch browser evidence; CI runs it only for
 *   a Slider audit pull request
 */
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import {
  expect,
  test,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';
import {resetAuditEvidence} from '@astryxdesign/a11y-spec/evidence';

const EVIDENCE = path.resolve('test-results/slider-audit-evidence');
const STORIES = {
  single: 'core-slider--default',
  keyboard: 'core-slider--default',
  range: 'core-slider--range',
  marks: 'core-slider--with-marks',
  vertical: 'core-slider--vertical-orientation',
  disabled: 'core-slider--disabled',
  reason: 'core-slider--disabled-with-message',
  status: 'core-slider--with-status',
  text: 'core-slider--with-format-value',
  pressed: 'core-slider--pressed-state',
  theme: 'core-slider--default',
} as const;

type Group = keyof typeof STORIES;
type Mode = 'light' | 'dark';
/** The Storybook default theme, and Butter for the non-default theme case. */
type Theme = 'neutral' | 'butter';
type Direction = 'ltr' | 'rtl';
type Check = (condition: boolean, message: string) => void;
type FrameSink = (state: string, observed: unknown) => Promise<void>;

type AuditCase = {
  key: string;
  group: Group;
  mode: Mode;
  theme: Theme;
  direction: Direction;
  run: (
    page: Page,
    check: Check,
    frame: FrameSink,
    direction: Direction,
  ) => Promise<void>;
};

const VIEWPORT = {width: 900, height: 700};

test.describe.configure({retries: 0});

let OUTPUT = EVIDENCE;
let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

/** The part of Storybook's preview this spec reads: the story render's phase. */
interface StorybookPreviewWindow extends Window {
  __STORYBOOK_PREVIEW__?: {currentRender?: {phase?: string}};
}

async function settle(page: Page) {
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
    const root = document.querySelector('#storybook-root .astryx-slider');
    return {
      mode:
        document.documentElement.getAttribute('data-theme') ??
        document.documentElement.style.getPropertyValue('color-scheme'),
      direction: root == null ? null : getComputedStyle(root).direction,
      viewport: {width: innerWidth, height: innerHeight},
      dpr: devicePixelRatio,
      fonts: document.fonts.status,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      forcedColors: matchMedia('(forced-colors: active)').matches,
      finePointer: matchMedia('(pointer: fine)').matches,
      storybookError: document.body.classList.contains('sb-show-errordisplay'),
    };
  });
}

async function checkAxe(page: Page, check: Check) {
  // A value tooltip that is still fading in has half-blended colors, which
  // axe reads as low contrast. Let finite animations end first.
  await page.evaluate(async () => {
    await Promise.allSettled(
      document
        .getAnimations()
        .filter(
          animation =>
            animation.effect?.getComputedTiming().endTime !== Infinity,
        )
        .map(async animation => animation.finished),
    );
  });
  const results = await new AxeBuilder({page})
    .include('body')
    .exclude('#storybook-docs')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const violations = results.violations.flatMap(violation =>
    violation.nodes.map(
      node =>
        `${violation.id} ${node.target.join(' ')}: ${node.failureSummary}`,
    ),
  );
  check(violations.length === 0, `axe: ${violations.join(' | ')}`);
  check(results.passes.length > 0, 'axe checked nothing');
  return {violations, passes: results.passes.length};
}

/**
 * A thumb's ARIA, box, focus state, paint, and its contrast against the
 * unfilled track and the surface behind the slider.
 */
async function readThumb(thumb: Locator) {
  return thumb.evaluate(element => {
    const parse = (value: string) => {
      const m = /rgba?\(([^)]+)\)/.exec(value);
      if (m == null) {
        return null;
      }
      const [r, g, b, a = '1'] = m[1].split(/[\s,/]+/).filter(Boolean);
      return [Number(r), Number(g), Number(b), Number(a)];
    };
    const over = (top: number[], under: number[]) =>
      top
        .slice(0, 3)
        .map((channel, i) => channel * top[3] + under[i] * (1 - top[3]))
        .concat(1);
    const luminance = (rgb: number[]) => {
      const [r, g, b] = rgb.slice(0, 3).map(v => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: number[], b: number[]) => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
    };
    // The first painted ancestor background is the surface the slider sits on.
    let surface = [255, 255, 255, 1];
    for (let node = element.parentElement; node != null;) {
      const paint = parse(getComputedStyle(node).backgroundColor);
      if (paint != null && paint[3] > 0) {
        surface = paint[3] < 1 ? over(paint, [255, 255, 255, 1]) : paint;
        break;
      }
      node = node.parentElement;
    }
    const control = element.closest('.astryx-slider-control');
    const track = control?.querySelector('.astryx-slider-track');
    const thumbPaint = parse(getComputedStyle(element).backgroundColor);
    const trackPaint =
      track == null ? null : parse(getComputedStyle(track).backgroundColor);
    const thumbColor = thumbPaint == null ? null : over(thumbPaint, surface);
    const trackColor = trackPaint == null ? null : over(trackPaint, surface);
    const rect = element.getBoundingClientRect();
    const controlRect = control?.getBoundingClientRect();
    const style = getComputedStyle(element);
    return {
      role: element.getAttribute('role'),
      name: element.getAttribute('aria-label'),
      labelledBy: element.getAttribute('aria-labelledby'),
      describedBy: element.getAttribute('aria-describedby'),
      tabIndex: element.tabIndex,
      valueNow: element.getAttribute('aria-valuenow'),
      valueMin: element.getAttribute('aria-valuemin'),
      valueMax: element.getAttribute('aria-valuemax'),
      valueText: element.getAttribute('aria-valuetext'),
      orientation: element.getAttribute('aria-orientation'),
      disabled: element.getAttribute('aria-disabled'),
      invalid: element.getAttribute('aria-invalid'),
      focused: element === document.activeElement,
      focusVisible: element.matches(':focus-visible'),
      outline: {style: style.outlineStyle, width: style.outlineWidth},
      cursor: style.cursor,
      background: style.backgroundColor,
      backgroundImage: style.backgroundImage,
      box: {
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
      },
      control:
        controlRect == null
          ? null
          : {width: controlRect.width, height: controlRect.height},
      contrast:
        thumbColor == null || trackColor == null
          ? null
          : {
              thumbTrack: ratio(thumbColor, trackColor),
              thumbSurface: ratio(thumbColor, surface),
            },
    };
  });
}

type Thumb = Awaited<ReturnType<typeof readThumb>>;

function checkThumb(check: Check, thumb: Thumb, what: string) {
  check(thumb.role === 'slider', `${what} role ${thumb.role}`);
  check(
    (thumb.name ?? '') !== '' || (thumb.labelledBy ?? '') !== '',
    `${what} has no name`,
  );
  check(thumb.tabIndex === 0, `${what} tabIndex ${thumb.tabIndex}`);
  check(
    thumb.valueMin != null && thumb.valueMax != null && thumb.valueNow != null,
    `${what} value properties ${thumb.valueMin} ${thumb.valueNow} ${thumb.valueMax}`,
  );
  // A slider is one spatially selected target: its control, not the thumb.
  check(
    thumb.control != null && thumb.control.height >= 20,
    `${what} control ${JSON.stringify(thumb.control)}`,
  );
}

function checkContrast(check: Check, thumb: Thumb, what: string) {
  check(
    thumb.contrast != null && thumb.contrast.thumbTrack >= 3,
    `${what} thumb against track ${thumb.contrast?.thumbTrack}`,
  );
  check(
    thumb.contrast != null && thumb.contrast.thumbSurface >= 3,
    `${what} thumb against surface ${thumb.contrast?.thumbSurface}`,
  );
}

/** Moves focus off whatever holds it, so Tab starts at the document. */
async function blurActive(page: Page) {
  await page.evaluate(() =>
    (document.activeElement as HTMLElement | null)?.blur(),
  );
}

async function tabTo(page: Page, target: Locator) {
  await blurActive(page);
  for (let step = 0; step < 20; step++) {
    await page.keyboard.press('Tab');
    if (await target.evaluate(node => node === document.activeElement)) {
      return true;
    }
  }
  return false;
}

async function visibleTooltip(page: Page) {
  return page.evaluate(() => {
    const tooltip = Array.from(
      document.querySelectorAll('[role="tooltip"]'),
    ).find(node => {
      const r = node.getBoundingClientRect();
      return (
        getComputedStyle(node).visibility !== 'hidden' &&
        r.width > 0 &&
        r.height > 0
      );
    });
    return tooltip == null
      ? null
      : {id: tooltip.id, text: (tooltip.textContent ?? '').trim()};
  });
}

/**
 * Waits until a visible tooltip is fully opaque: it, its ancestors and its
 * subtree have opacity 1 and no running animation. axe reads a fading
 * tooltip's blended colors as low contrast.
 */
async function waitForOpaqueTooltip(page: Page) {
  await page.waitForFunction(() => {
    const tooltip = Array.from(
      document.querySelectorAll<HTMLElement>('[role="tooltip"]'),
    ).find(node => {
      const r = node.getBoundingClientRect();
      return (
        getComputedStyle(node).visibility !== 'hidden' &&
        r.width > 0 &&
        r.height > 0
      );
    });
    if (tooltip == null) {
      return false;
    }
    for (
      let node: Element | null = tooltip;
      node != null;
      node = node.parentElement
    ) {
      if (getComputedStyle(node).opacity !== '1') {
        return false;
      }
    }
    return tooltip
      .getAnimations({subtree: true})
      .every(animation => animation.playState !== 'running');
  });
}

/** The first visible tooltip within two seconds, or null. */
async function waitForTooltip(page: Page) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const tip = await visibleTooltip(page);
    if (tip != null) {
      return tip;
    }
    await page.waitForTimeout(100);
  }
  return null;
}

const cases: AuditCase[] = [];

function add(
  group: Group,
  run: AuditCase['run'],
  options: {theme?: Theme} = {},
): void {
  for (const mode of ['light', 'dark'] as const) {
    for (const direction of ['ltr', 'rtl'] as const) {
      cases.push({
        key: `${group}__${mode}__${direction}`,
        group,
        mode,
        theme: options.theme ?? 'neutral',
        direction,
        run,
      });
    }
  }
}

// Single: one named slider thumb with its value properties; rest, hover and
// keyboard focus; the value tooltip on focus; contrast.
add('single', async (page, check, frame) => {
  const thumb = page.getByRole('slider', {name: 'Volume'});
  const rest = await readThumb(thumb);
  checkThumb(check, rest, 'thumb');
  check(rest.orientation === 'horizontal', `orientation ${rest.orientation}`);
  check(
    rest.valueMin === '0' && rest.valueMax === '100' && rest.valueNow === '50',
    `values ${rest.valueMin} ${rest.valueNow} ${rest.valueMax}`,
  );
  checkContrast(check, rest, 'rest');
  const axe = await checkAxe(page, check);
  await frame('rest', {thumb: rest, axe});

  const box = await thumb.boundingBox();
  check(box != null, 'no thumb box');
  if (box != null) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await settle(page);
    const hover = await readThumb(thumb);
    check(hover.background !== rest.background, 'hover paints nothing');
    check(hover.cursor === 'grab', `hover cursor ${hover.cursor}`);
    check(hover.valueNow === '50', `hover moved the value ${hover.valueNow}`);
    await frame('hover', {thumb: hover});
    await page.mouse.move(0, 0);
  }

  check(await tabTo(page, thumb), 'Tab never reached the thumb');
  await settle(page);
  const focus = await readThumb(thumb);
  check(focus.focused && focus.focusVisible, 'thumb is not focus-visible');
  check(
    focus.outline.style !== 'none' &&
      Number.parseFloat(focus.outline.width) >= 2,
    `focus outline ${focus.outline.style} ${focus.outline.width}`,
  );
  const tip = await waitForTooltip(page);
  check(tip?.text === '50', `value tooltip ${JSON.stringify(tip)}`);
  await frame('focus', {thumb: focus, tooltip: tip});
});

// Keyboard: arrows follow the painted track, Page steps ten, Home and End go
// to the bounds.
add('keyboard', async (page, check, frame, direction) => {
  const thumb = page.getByRole('slider', {name: 'Volume'});
  check(await tabTo(page, thumb), 'Tab never reached the thumb');
  const now = async () => (await readThumb(thumb)).valueNow;
  const steps: Record<string, string | null> = {};
  await page.keyboard.press('ArrowRight');
  steps.ArrowRight = await now();
  check(
    steps.ArrowRight === (direction === 'ltr' ? '51' : '49'),
    `ArrowRight ${steps.ArrowRight} (${direction})`,
  );
  await page.keyboard.press('ArrowLeft');
  steps.ArrowLeft = await now();
  check(steps.ArrowLeft === '50', `ArrowLeft ${steps.ArrowLeft}`);
  await page.keyboard.press('ArrowUp');
  steps.ArrowUp = await now();
  check(steps.ArrowUp === '51', `ArrowUp ${steps.ArrowUp}`);
  await page.keyboard.press('PageUp');
  steps.PageUp = await now();
  check(steps.PageUp === '61', `PageUp ${steps.PageUp}`);
  await page.keyboard.press('Home');
  steps.Home = await now();
  check(steps.Home === '0', `Home ${steps.Home}`);
  await page.keyboard.press('End');
  steps.End = await now();
  check(steps.End === '100', `End ${steps.End}`);
  await settle(page);
  await frame('end', {steps});
});

// Range: two named thumbs bound the fill; each moves alone.
add('range', async (page, check, frame, direction) => {
  const thumbs = page.getByRole('slider');
  check((await thumbs.count()) === 2, `${await thumbs.count()} thumbs`);
  const lower = await readThumb(thumbs.nth(0));
  const upper = await readThumb(thumbs.nth(1));
  checkThumb(check, lower, 'lower');
  checkThumb(check, upper, 'upper');
  check(lower.name !== upper.name, `thumb names ${lower.name} / ${upper.name}`);
  check(
    lower.valueNow === '20' && upper.valueNow === '80',
    `values ${lower.valueNow} ${upper.valueNow}`,
  );
  check(
    direction === 'ltr'
      ? lower.box.right <= upper.box.left
      : lower.box.left >= upper.box.right,
    `the lower thumb is not at the inline start (${direction})`,
  );
  const axe = await checkAxe(page, check);
  await frame('rest', {lower, upper, axe});
});

// Marks: tick labels sit below the control and run in the reading direction.
add('marks', async (page, check, frame, direction) => {
  const marks = await page.evaluate(() => {
    const control = document.querySelector(
      '#storybook-root .astryx-slider-control',
    );
    const controlBox = control?.getBoundingClientRect();
    return ['0', '25', '50', '75', '100'].map(text => {
      const label = Array.from(
        document.querySelectorAll('#storybook-root .astryx-slider *'),
      ).find(
        node =>
          node.children.length === 0 &&
          (node.textContent ?? '').trim() === text &&
          node.closest('[role="slider"],[role="tooltip"]') == null,
      );
      const r = label?.getBoundingClientRect();
      return r == null || controlBox == null
        ? null
        : {
            text,
            center: r.left + r.width / 2,
            top: r.top,
            below: controlBox.bottom,
          };
    });
  });
  check(
    marks.every(mark => mark != null),
    'a mark label is missing',
  );
  const found = marks.filter(
    (mark): mark is NonNullable<typeof mark> => mark != null,
  );
  check(
    found.every(mark => mark.top >= mark.below - 1),
    'a mark label is not below the control',
  );
  const centers = found.map(mark => mark.center);
  check(
    centers.every((c, i) =>
      i === 0
        ? true
        : direction === 'ltr'
          ? c > centers[i - 1]
          : c < centers[i - 1],
    ),
    `mark labels out of reading order (${direction})`,
  );
  const axe = await checkAxe(page, check);
  await frame('rest', {marks: found, axe});
});

// Vertical: ArrowUp and ArrowRight increase in both directions.
add('vertical', async (page, check, frame) => {
  const thumb = page.getByRole('slider', {name: 'Volume'});
  const rest = await readThumb(thumb);
  checkThumb(check, rest, 'thumb');
  check(rest.orientation === 'vertical', `orientation ${rest.orientation}`);
  check(await tabTo(page, thumb), 'Tab never reached the thumb');
  await page.keyboard.press('ArrowUp');
  const up = (await readThumb(thumb)).valueNow;
  await page.keyboard.press('ArrowRight');
  const right = (await readThumb(thumb)).valueNow;
  check(up === '51' && right === '52', `ArrowUp ${up}, ArrowRight ${right}`);
  // The value tooltip's layer can load after the key press, so its fade can
  // start after any wait for running animations.
  await waitForOpaqueTooltip(page);
  const axe = await checkAxe(page, check);
  await frame('focus', {thumb: rest, up, right, axe});
});

// Disabled: a Tab stop with aria-disabled; keys and hover change nothing.
add('disabled', async (page, check, frame) => {
  const thumb = page.getByRole('slider', {name: 'Volume'});
  const rest = await readThumb(thumb);
  checkThumb(check, rest, 'thumb');
  check(rest.disabled === 'true', `aria-disabled ${rest.disabled}`);
  check(await tabTo(page, thumb), 'Tab never reached the disabled thumb');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('End');
  const keyed = await readThumb(thumb);
  check(keyed.valueNow === '50', `a key moved the value ${keyed.valueNow}`);
  await blurActive(page);
  const box = await thumb.boundingBox();
  check(box != null, 'no thumb box');
  if (box != null) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await settle(page);
    const hover = await readThumb(thumb);
    check(hover.background === rest.background, 'disabled hover paints');
    check(hover.cursor === 'default', `disabled cursor ${hover.cursor}`);
    await page.mouse.move(0, 0);
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {thumb: rest, axe});
});

// Disabled with a reason: keyboard focus shows the reason, and the thumb's
// description carries it.
add('reason', async (page, check, frame) => {
  const thumb = page.getByRole('slider', {name: 'Volume'});
  check(await tabTo(page, thumb), 'Tab never reached the disabled thumb');
  await settle(page);
  const tip = await waitForTooltip(page);
  const focus = await readThumb(thumb);
  check(
    tip?.text === 'Volume is locked while sharing your screen',
    `reason tooltip ${JSON.stringify(tip)}`,
  );
  const described = await thumb.evaluate(element =>
    (element.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .filter(Boolean)
      .map(id => (document.getElementById(id)?.textContent ?? '').trim())
      .join(' '),
  );
  check(
    described.includes('Volume is locked while sharing your screen'),
    `thumb described by "${described}"`,
  );
  await frame('focus', {thumb: focus, tooltip: tip});
});

// Status: the error slider is invalid; each message describes its thumb.
add('status', async (page, check, frame) => {
  const rows: unknown[] = [];
  for (const [name, message, invalid] of [
    ['CPU Usage', 'CPU usage is critically high', 'true'],
    ['Memory', 'Memory usage is moderate', null],
    ['Disk', 'Disk usage is healthy', null],
  ] as const) {
    const thumb = page.getByRole('slider', {name});
    const state = await readThumb(thumb);
    const described = await thumb.evaluate(element =>
      (element.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .filter(Boolean)
        .map(id => (document.getElementById(id)?.textContent ?? '').trim())
        .join(' '),
    );
    check(state.invalid === invalid, `${name} aria-invalid ${state.invalid}`);
    check(described.includes(message), `${name} described by "${described}"`);
    rows.push({name, invalid: state.invalid, described});
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {rows, axe});
});

// Formatted value: aria-valuetext carries the story formatter's `°F` text.
add('text', async (page, check, frame) => {
  const thumbs = page.getByRole('slider');
  const first = await readThumb(thumbs.first());
  checkThumb(check, first, 'thumb');
  check(
    first.valueNow != null && first.valueText === `${first.valueNow}°F`,
    `aria-valuetext ${first.valueText} for ${first.valueNow}`,
  );
  const axe = await checkAxe(page, check);
  await frame('rest', {thumb: first, axe});
});

// Pressed: a press on a thumb paints the pressed overlay and changes no value.
add('pressed', async (page, check, frame) => {
  const thumb = page.getByRole('slider', {name: 'Volume — press and drag'});
  const rest = await readThumb(thumb);
  const box = await thumb.boundingBox();
  if (box == null) {
    check(false, 'no thumb box');
    return;
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await settle(page);
  const pressed = await readThumb(thumb);
  check(
    pressed.backgroundImage !== rest.backgroundImage &&
      pressed.backgroundImage !== 'none',
    `pressed overlay ${pressed.backgroundImage}`,
  );
  check(
    pressed.valueNow === rest.valueNow,
    `a press moved the value ${rest.valueNow} -> ${pressed.valueNow}`,
  );
  await frame('pressed', {rest, pressed});
  await page.mouse.up();
  await page.mouse.move(0, 0);
});

// Non-default theme: the Butter theme reaches the thumb and the track.
add(
  'theme',
  async (page, check, frame) => {
    const thumb = page.getByRole('slider', {name: 'Volume'});
    const rest = await readThumb(thumb);
    checkThumb(check, rest, 'thumb');
    checkContrast(check, rest, 'Butter rest');
    // The Neutral theme's accent thumb (light, dark). Storybook falls back to
    // Neutral for an unknown theme.
    check(
      !['rgb(27, 27, 27)', 'rgb(241, 241, 241)'].includes(rest.background),
      `the thumb paints ${rest.background}, not Butter's accent`,
    );
    const targets = await page.evaluate(() =>
      [
        'astryx-slider',
        'astryx-slider-control',
        'astryx-slider-track',
        'astryx-slider-thumb',
      ].map(
        name => document.querySelectorAll(`#storybook-root .${name}`).length,
      ),
    );
    check(
      targets.every(count => count === 1),
      `targets ${targets.join(' ')}`,
    );
    const axe = await checkAxe(page, check);
    await frame('rest', {thumb: rest, targets, axe});
  },
  {theme: 'butter'},
);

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
  const story = STORIES[item.group];
  await page.setViewportSize(VIEWPORT);
  await page.mouse.move(0, 0);
  await page.emulateMedia({
    colorScheme: item.mode,
    reducedMotion: 'reduce',
    forcedColors: 'none',
  });
  const pageErrors: string[] = [];
  const onError = (error: Error) => pageErrors.push(String(error));
  page.on('pageerror', onError);
  const url = `${server.origin}/iframe.html?id=${story}&viewMode=story&globals=colorMode:${item.mode};astryxTheme:${item.theme};direction:${item.direction}`;
  const failures: string[] = [];
  const check: Check = (condition, message) => {
    if (!condition) {
      failures.push(message);
    }
  };
  let sensors: Awaited<ReturnType<typeof pageSensors>> | null = null;
  const frames: {
    state: string;
    observed: unknown;
    file: string;
    sha256: string;
  }[] = [];
  const frame: FrameSink = async (state, observed) => {
    const clip = await page.evaluate(() => {
      const boxes = [
        document.querySelector('#storybook-root'),
        ...document.querySelectorAll('[role="tooltip"]'),
      ]
        .filter((node): node is Element => node != null)
        .map(node => node.getBoundingClientRect())
        .filter(box => box.width > 0 && box.height > 0);
      if (boxes.length === 0) {
        return undefined;
      }
      const left = Math.max(0, Math.min(...boxes.map(b => b.left)) - 8);
      const top = Math.max(0, Math.min(...boxes.map(b => b.top)) - 8);
      const right = Math.min(
        innerWidth,
        Math.max(...boxes.map(b => b.right)) + 8,
      );
      const bottom = Math.min(
        innerHeight,
        Math.max(...boxes.map(b => b.bottom)) + 8,
      );
      return {x: left, y: top, width: right - left, height: bottom - top};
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
  try {
    await page.goto(url, {waitUntil: 'load'});
    await page
      .locator('#storybook-root .astryx-slider')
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
    check(
      sensors.direction === item.direction,
      `direction ${sensors.direction}`,
    );
    check(sensors.dpr === 2, `dpr ${sensors.dpr}`);
    check(sensors.fonts === 'loaded', `fonts ${sensors.fonts}`);
    check(sensors.reducedMotion, 'reduced motion is not set');
    check(!sensors.forcedColors, 'forced colors are active');
    check(sensors.finePointer, 'the primary pointer is not fine');
    await item.run(page, check, frame, item.direction);
  } catch (error) {
    check(false, `run threw: ${String(error)}`);
  }
  page.off('pageerror', onError);
  check(pageErrors.length === 0, `page errors: ${pageErrors.join(' | ')}`);
  const receipt = {
    component: 'Slider',
    build: storybookSha,
    checkout: checkoutSha,
    story,
    mode: item.mode,
    theme: item.theme,
    direction: item.direction,
    viewport: VIEWPORT,
    reducedMotion: 'reduce',
    forcedColors: false,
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

for (const group of [...new Set(cases.map(item => item.group))]) {
  test(group, async ({browser}) => {
    test.setTimeout(240_000);
    const context = await browser.newContext({deviceScaleFactor: 2});
    try {
      const page = await context.newPage();
      const failures: string[] = [];
      for (const item of cases.filter(c => c.group === group)) {
        failures.push(...(await runCase(page, item)));
      }
      expect(failures).toEqual([]);
    } finally {
      await context.close();
    }
  });
}
