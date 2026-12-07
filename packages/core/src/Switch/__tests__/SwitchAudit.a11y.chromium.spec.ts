// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit Switch

/**
 * @file SwitchAudit.a11y.chromium.spec.ts
 * @input Exact-head Switch stories driven through states, sizes, the thumb
 *   shape under a squared radius, forced colors, focus, hover, the disabled
 *   reason, busy, status, label placement, and a narrow viewport
 * @output Screenshots and fail-closed sensor receipts for the Switch
 *   whole-component audit
 * @position Component-owned browser evidence; CI runs it only for a Switch
 *   audit pull request
 */

import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import {
  expect,
  test,
  type BrowserContextOptions,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {resetAuditEvidence} from '@astryxdesign/a11y-spec/evidence';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

const EVIDENCE = path.resolve('switch-audit-evidence');
// This copy's evidence folder, set in beforeAll (one per --repeat-each copy).
let OUTPUT = EVIDENCE;
const WIDE = {width: 1024, height: 900};
const NARROW = {width: 320, height: 900};
const NON_TEXT_CONTRAST = 3;

type Mode = 'light' | 'dark';
type Direction = 'ltr' | 'rtl';
type Check = (passed: boolean, message: string) => void;
type Observe = (page: Page, check: Check) => Promise<Record<string, unknown>>;

type AuditCase = {
  key: string;
  story: string;
  args?: string;
  mode: Mode;
  direction: Direction;
  viewport: {width: number; height: number};
  context: BrowserContextOptions;
  observe: Observe;
};

type AuditReceipt = {passed: boolean; failures: string[]; key: string};

type Rgba = {r: number; g: number; b: number; a: number};
// The contrast helpers PAGE_HELPERS installs on the page. `parse` returns
// null for a value it cannot read, so a check never passes on a guess.
type Helpers = {
  parse: (value: string) => Rgba | null;
  over: (top: Rgba, bottom: Rgba) => Rgba;
  ratio: (a: Rgba, b: Rgba) => number;
  backdrop: (el: Element) => Rgba;
};

type TrackReading = {
  checked: boolean;
  disabled: boolean;
  size: string | null;
  track: string;
  thumb: string;
  trackRatio: number;
  thumbRatio: number;
  trackRadius: string;
  thumbRadius: string;
  thumbBox: {width: number; height: number};
  startGap: number;
  endGap: number;
  opacity: string;
};

const cases: AuditCase[] = [];
function add(
  key: string,
  story: string,
  observe: Observe,
  options: {
    args?: string;
    modes?: Mode[];
    directions?: Direction[];
    viewport?: {width: number; height: number};
    context?: BrowserContextOptions;
  } = {},
) {
  for (const mode of options.modes ?? ['light', 'dark']) {
    for (const direction of options.directions ?? ['ltr']) {
      cases.push({
        key: `${key}-${mode}-${direction}`,
        story,
        args: options.args,
        mode,
        direction,
        viewport: options.viewport ?? WIDE,
        context: options.context ?? {},
        observe,
      });
    }
  }
}

/** Axe on the story root, WCAG 2.2 A and AA rules. */
async function axe(page: Page) {
  const results = await new AxeBuilder({page})
    .include('#storybook-root')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return results.violations.flatMap(violation =>
    violation.nodes.map(
      node => `${violation.id}: ${node.target.join(' ')} ${node.html}`,
    ),
  );
}

// Contrast helpers, evaluated in the page. Alpha is composited over the
// nearest opaque ancestor background before every ratio.
const PAGE_HELPERS = `
window.__switchAudit = (() => {
  const parse = value => {
    const text = String(value);
    let m = text.match(/^rgba?\\(([^)]+)\\)$/);
    if (m) {
      const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
      return {r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1};
    }
    m = text.match(/^color\\(srgb ([^)]+)\\)$/);
    if (m) {
      const p = m[1].split(/[ /]+/).filter(Boolean).map(Number);
      return {r: p[0] * 255, g: p[1] * 255, b: p[2] * 255, a: p.length > 3 ? p[3] : 1};
    }
    return null;
  };
  const over = (top, bottom) => ({
    r: top.r * top.a + bottom.r * (1 - top.a),
    g: top.g * top.a + bottom.g * (1 - top.a),
    b: top.b * top.a + bottom.b * (1 - top.a),
    a: 1,
  });
  const lum = c => {
    const f = v => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
  };
  const backdrop = el => {
    for (let node = el; node; node = node.parentElement) {
      const c = parse(getComputedStyle(node).backgroundColor);
      if (c && c.a === 1) return c;
    }
    return {r: 255, g: 255, b: 255, a: 1};
  };
  return {parse, over, ratio, backdrop};
})();
`;

/** Every track in the story, with its paint, contrast and thumb geometry. */
async function readTracks(page: Page): Promise<TrackReading[]> {
  return page.evaluate(() => {
    const h = (window as unknown as {__switchAudit: Helpers}).__switchAudit;
    return Array.from(
      document.querySelectorAll<HTMLElement>('.astryx-switch'),
    ).map(track => {
      const thumb = track.querySelector('.astryx-switch-thumb') as HTMLElement;
      const trackStyle = getComputedStyle(track);
      const thumbStyle = getComputedStyle(thumb);
      const surface = h.backdrop(track.parentElement as Element);
      const trackPaint = h.parse(trackStyle.backgroundColor);
      const thumbPaint = h.parse(thumbStyle.backgroundColor);
      const trackColor = trackPaint ? h.over(trackPaint, surface) : null;
      const thumbColor =
        thumbPaint && trackColor ? h.over(thumbPaint, trackColor) : null;
      const trackBox = track.getBoundingClientRect();
      const thumbBox = thumb.getBoundingClientRect();
      const rtl = trackStyle.direction === 'rtl';
      return {
        checked: track.hasAttribute('data-checked'),
        disabled: track.hasAttribute('data-disabled'),
        size: track.getAttribute('data-size'),
        track: trackStyle.backgroundColor,
        thumb: thumbStyle.backgroundColor,
        trackRatio: trackColor ? h.ratio(trackColor, surface) : 0,
        thumbRatio: thumbColor && trackColor ? h.ratio(thumbColor, trackColor) : 0,
        trackRadius: trackStyle.borderRadius,
        thumbRadius: thumbStyle.borderRadius,
        thumbBox: {width: thumbBox.width, height: thumbBox.height},
        startGap: rtl
          ? trackBox.right - thumbBox.right
          : thumbBox.left - trackBox.left,
        endGap: rtl
          ? thumbBox.left - trackBox.left
          : trackBox.right - thumbBox.right,
        opacity: trackStyle.opacity,
      };
    });
  });
}

// States: off, on, disabled off and on, and described, in both directions
// (FR1, FR4, FR7, FR10, FR16, AR1). The on track and its thumb hold 3:1; the
// off track is the gray palette tint, recorded rather than checked (see the
// pull request's Needs Review).
add(
  'states',
  'all-variations',
  async (page, check) => {
    const tracks = await readTracks(page);
    const inputs = await page.evaluate(() =>
      Array.from(
        document.querySelectorAll<HTMLInputElement>('input[role="switch"]'),
      ).map(input => ({
        name: input.labels?.[0]?.textContent?.trim() ?? null,
        checked: input.checked,
        ariaDisabled: input.getAttribute('aria-disabled'),
        htmlName: input.getAttribute('name'),
        form: input.getAttribute('form'),
        tabIndex: input.tabIndex,
        nativeDisabled: input.disabled,
      })),
    );
    check(tracks.length === 5, `five switches, saw ${tracks.length}`);
    const expected = [
      {checked: false, disabled: false},
      {checked: true, disabled: false},
      {checked: false, disabled: true},
      {checked: true, disabled: true},
      {checked: false, disabled: false},
    ];
    tracks.forEach((track, index) => {
      const want = expected[index];
      check(
        track.checked === want.checked && track.disabled === want.disabled,
        `switch ${index}: checked ${track.checked}, disabled ${track.disabled}`,
      );
      check(
        inputs[index]?.checked === want.checked,
        `switch ${index}: input checked ${inputs[index]?.checked}`,
      );
      // At rest the thumb sits at the inline end when on, the start when off,
      // with the start gap equal to the thumb's distance from the track's top
      // and bottom (FR10, FR14).
      const atEnd = track.endGap < track.startGap;
      check(
        atEnd === want.checked,
        `switch ${index}: thumb at the ${atEnd ? 'end' : 'start'}`,
      );
      // FR16: a circle at a 50% radius on a square box.
      check(
        track.thumbRadius === '50%' &&
          Math.abs(track.thumbBox.width - track.thumbBox.height) < 0.5,
        `switch ${index}: thumb ${track.thumbRadius} ${track.thumbBox.width}x${track.thumbBox.height}`,
      );
      if (want.checked && !want.disabled) {
        check(
          track.trackRatio >= NON_TEXT_CONTRAST,
          `on track ${track.trackRatio.toFixed(2)}:1 on the surface`,
        );
        check(
          track.thumbRatio >= NON_TEXT_CONTRAST,
          `thumb ${track.thumbRatio.toFixed(2)}:1 on the on track`,
        );
      }
      check(
        track.opacity === (want.disabled ? '0.5' : '1'),
        `switch ${index}: opacity ${track.opacity}`,
      );
    });
    inputs.forEach((input, index) => {
      const disabled = expected[index]?.disabled;
      check(
        input.tabIndex === 0 && !input.nativeDisabled,
        `switch ${index}: focusable`,
      );
      check(
        disabled
          ? input.ariaDisabled === 'true' &&
              input.htmlName == null &&
              input.form === ''
          : input.ariaDisabled == null,
        `switch ${index}: disabled ${input.ariaDisabled} name ${input.htmlName} form ${input.form}`,
      );
    });
    const violations = await axe(page);
    check(violations.length === 0, `axe: ${violations.join('; ')}`);
    return {tracks, inputs, axe: violations};
  },
  {directions: ['ltr', 'rtl']},
);

// Sizes: sm is 32x20 and md 40x24, on and off, with a round thumb (FR16 and
// the size concept).
for (const size of ['sm', 'md'] as const) {
  for (const on of [false, true]) {
    add(
      `size-${size}-${on ? 'on' : 'off'}`,
      'default',
      async (page, check) => {
        const [track] = await readTracks(page);
        const box = await page
          .locator('.astryx-switch')
          .first()
          .boundingBox();
        const want = size === 'sm' ? {w: 32, h: 20} : {w: 40, h: 24};
        check(
          track?.size === size,
          `track reflects size ${track?.size}, expected ${size}`,
        );
        check(
          box != null &&
            Math.abs(box.width - want.w) < 0.5 &&
            Math.abs(box.height - want.h) < 0.5,
          `track ${box?.width}x${box?.height}, expected ${want.w}x${want.h}`,
        );
        check(track?.checked === on, `checked ${track?.checked}`);
        check(
          track?.thumbRadius === '50%' &&
            Math.abs(track.thumbBox.width - track.thumbBox.height) < 0.5,
          `thumb ${track?.thumbRadius} ${track?.thumbBox.width}x${track?.thumbBox.height}`,
        );
        // At rest the thumb is as far from the track's end as from its top.
        const gap = on ? track?.endGap : track?.startGap;
        const vertical =
          track && box ? (box.height - track.thumbBox.height) / 2 : NaN;
        check(
          gap != null && Math.abs(gap - vertical) < 0.6,
          `end gap ${gap} vs vertical gap ${vertical}`,
        );
        return {track, box};
      },
      {args: `size:${size};value:!${on}`, modes: ['light']},
    );
  }
}

// A theme that squares pills through --radius-full squares the track and
// keeps a round thumb (FR16).
add(
  'squared-radius',
  'all-variations',
  async (page, check) => {
    await page.evaluate(() => {
      for (const track of document.querySelectorAll<HTMLElement>(
        '.astryx-switch',
      )) {
        track.style.setProperty('--radius-full', '0px');
      }
    });
    await page.waitForTimeout(40);
    const tracks = await readTracks(page);
    check(tracks.length === 5, `five switches, saw ${tracks.length}`);
    for (const [index, track] of tracks.entries()) {
      check(
        track.trackRadius === '0px',
        `switch ${index}: track radius ${track.trackRadius}`,
      );
      check(
        track.thumbRadius === '50%',
        `switch ${index}: thumb radius ${track.thumbRadius}`,
      );
    }
    return {tracks};
  },
  {modes: ['light']},
);

// Forced colors in all four page and palette combinations: off and on stay
// distinct (Highlight track when on) and the thumb shows on its track, at rest
// and under hover (FR11, AR3).
for (const palette of ['light', 'dark'] as const) {
  add(
    `forced-${palette}-palette`,
    'all-variations',
    async (page, check) => {
      const rest = await readTracks(page);
      const box = await page.locator('.astryx-switch').nth(1).boundingBox();
      if (box) {
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      } else {
        check(false, 'the on track has no box');
      }
      await page.waitForTimeout(80);
      const hovered = (await readTracks(page))[1];
      const [off, on] = rest;
      check(
        off != null && on != null && off.track !== on.track,
        `off ${off?.track} and on ${on?.track} differ`,
      );
      for (const [index, track] of rest.entries()) {
        check(
          track.thumbRatio >= NON_TEXT_CONTRAST,
          `switch ${index}: thumb ${track.thumbRatio.toFixed(2)}:1 on ${track.track}`,
        );
      }
      check(
        hovered != null && hovered.thumbRatio >= NON_TEXT_CONTRAST,
        `hovered thumb ${hovered?.thumbRatio.toFixed(2)}:1 on ${hovered?.track}`,
      );
      return {rest, hovered};
    },
    {context: {forcedColors: 'active', colorScheme: palette}},
  );
}

// Keyboard focus paints the shared focus outline on the track (FR9).
add('focus', 'all-variations', async (page, check) => {
  await page.keyboard.press('Tab');
  const observed = await page.evaluate(() => {
    const h = (window as unknown as {__switchAudit: Helpers}).__switchAudit;
    const input = document.activeElement as HTMLInputElement;
    const track = input.parentElement?.querySelector(
      '.astryx-switch',
    ) as HTMLElement;
    const s = getComputedStyle(track);
    const bg = h.backdrop(track.parentElement as Element);
    const outline = h.parse(s.outlineColor);
    return {
      role: input.getAttribute('role'),
      focusVisible: input.matches(':focus-visible'),
      style: s.outlineStyle,
      width: parseFloat(s.outlineWidth),
      color: s.outlineColor,
      ratio: outline ? h.ratio(h.over(outline, bg), bg) : 0,
    };
  });
  check(observed.role === 'switch', `focus on the switch: ${observed.role}`);
  check(observed.focusVisible, 'focus is :focus-visible');
  check(
    observed.style === 'solid' && observed.width >= 2,
    `solid track outline of 2px or more: ${observed.style} ${observed.width}`,
  );
  check(
    observed.ratio >= NON_TEXT_CONTRAST,
    `outline ${observed.ratio.toFixed(2)}:1 on the page`,
  );
  return observed;
});

// Hover tints the enabled track, and the thumb keeps 3:1 on the hovered on
// track (FR9).
add('hover', 'all-variations', async (page, check) => {
  const before = await readTracks(page);
  const box = await page.locator('.astryx-switch').nth(1).boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  } else {
    check(false, 'the on track has no box');
  }
  await page.waitForTimeout(150);
  const after = await readTracks(page);
  check(
    before[1]?.track !== after[1]?.track,
    `hover tints the on track: ${before[1]?.track} -> ${after[1]?.track}`,
  );
  check(
    (after[1]?.thumbRatio ?? 0) >= NON_TEXT_CONTRAST,
    `thumb ${after[1]?.thumbRatio.toFixed(2)}:1 on the hovered on track`,
  );
  return {rest: before[1], hovered: after[1]};
});

// The disabled reason opens on keyboard focus, describes the switch, and a
// click does not toggle (FR7, AR1, spec:AST-085 FR1, FR2, FR5).
add('disabled-reason', 'disabled-with-message', async (page, check) => {
  await page.keyboard.press('Tab');
  await page.waitForTimeout(400);
  const focused = await page.evaluate(() => {
    const input = document.activeElement as HTMLInputElement;
    const ids = (input.getAttribute('aria-describedby') ?? '').split(' ');
    return {
      role: input.getAttribute('role'),
      describedBy: ids
        .map(id => document.getElementById(id)?.textContent ?? '')
        .join(' | '),
      tooltip: Array.from(document.querySelectorAll('[role="tooltip"]')).some(
        el =>
          el.textContent?.includes('Notifications are turned off org-wide') &&
          el.checkVisibility() &&
          el.getBoundingClientRect().width > 0,
      ),
    };
  });
  const box = await page.locator('.astryx-switch').first().boundingBox();
  if (box) {
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  } else {
    check(false, 'the track has no box');
  }
  const checked = await page
    .locator('input[role="switch"]')
    .evaluate(input => (input as HTMLInputElement).checked);
  check(focused.role === 'switch', 'focus reaches the disabled switch');
  check(
    focused.describedBy.includes('Notifications are turned off org-wide'),
    `the reason describes the switch: ${focused.describedBy}`,
  );
  check(focused.tooltip, 'the reason tooltip shows on keyboard focus');
  check(!checked, 'a click does not toggle a disabled switch');
  return {...focused, checked};
});

// Busy: aria-busy, a spinner in the thumb, focus kept and no toggle (FR3, FR6).
add('busy', 'loading', async (page, check) => {
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  const observed = await page.evaluate(() => {
    const input = document.querySelector<HTMLInputElement>(
      'input[role="switch"]',
    ) as HTMLInputElement;
    const thumb = document.querySelector('.astryx-switch-thumb');
    return {
      busy: input.getAttribute('aria-busy'),
      checked: input.checked,
      focused: document.activeElement === input,
      spinner: (thumb?.children.length ?? 0) > 0,
    };
  });
  check(observed.busy === 'true', `aria-busy ${observed.busy}`);
  check(observed.spinner, 'a spinner sits in the thumb');
  check(observed.focused, 'focus stays on the busy switch');
  check(!observed.checked, 'Space does not toggle a busy switch');
  return observed;
});

// Status: an error sets aria-invalid, and each message describes its switch
// with its status icon (FR3, FR4, FR8).
add('status', 'status-variations', async (page, check) => {
  const observed = await page.evaluate(() =>
    Array.from(
      document.querySelectorAll<HTMLInputElement>('input[role="switch"]'),
    ).map(input => {
      const ids = (input.getAttribute('aria-describedby') ?? '').split(' ');
      const status = ids
        .map(id => document.getElementById(id))
        .find(el => el?.closest('.astryx-field-status'));
      return {
        invalid: input.getAttribute('aria-invalid'),
        message: status?.textContent ?? null,
        icon:
          status?.closest('.astryx-field-status')?.querySelector('svg') !=
          null,
      };
    }),
  );
  const expected = [
    {invalid: 'true', message: 'You must accept the terms to continue'},
    {invalid: null, message: 'This data may be shared with partners'},
    {invalid: null, message: 'Your account is now more secure'},
  ];
  check(observed.length === 3, `three switches, saw ${observed.length}`);
  expected.forEach((want, index) => {
    const seen = observed[index];
    check(
      seen?.invalid === want.invalid,
      `switch ${index}: aria-invalid ${seen?.invalid}`,
    );
    check(
      seen?.message?.includes(want.message) === true,
      `switch ${index}: status message ${seen?.message}`,
    );
    check(seen?.icon === true, `switch ${index}: status icon`);
  });
  const violations = await axe(page);
  check(violations.length === 0, `axe: ${violations.join('; ')}`);
  return {switches: observed, axe: violations};
});

// Label placement: end by default, start before the switch, and spread pushes
// the label to the far edge (label position and spacing concepts, FR1).
add(
  'label-placement',
  'label-position-comparison',
  async (page, check) => {
    const order = await page.evaluate(() =>
      Array.from(
        document.querySelectorAll<HTMLElement>('.astryx-switch-field'),
      ).map(field => {
        const track = field
          .querySelector('.astryx-switch')
          ?.getBoundingClientRect();
        const label = field
          .querySelector('.astryx-switch-label')
          ?.getBoundingClientRect();
        return track && label ? (track.x < label.x ? 'end' : 'start') : null;
      }),
    );
    check(
      order.join() === 'end,start',
      `label positions: ${order.join()}`,
    );
    return {order};
  },
  {modes: ['light']},
);
add(
  'label-spread',
  'label-spacing-spread',
  async (page, check) => {
    const observed = await page.evaluate(() => {
      const field = document.querySelector(
        '.astryx-switch-field',
      ) as HTMLElement;
      const fieldBox = field.getBoundingClientRect();
      const track = field
        .querySelector('.astryx-switch')
        ?.getBoundingClientRect();
      const label = field
        .querySelector('.astryx-switch-label')
        ?.getBoundingClientRect();
      return {
        endGap: track ? fieldBox.right - track.right : NaN,
        labelStart: label ? label.left - fieldBox.left : NaN,
      };
    });
    check(
      Math.abs(observed.endGap) < 1 && Math.abs(observed.labelStart) < 1,
      `spread: label at the start, switch at the end: ${JSON.stringify(observed)}`,
    );
    return observed;
  },
  {modes: ['light']},
);

// At 320px the switches reflow with no horizontal scroll (WCAG 1.4.10).
add(
  'narrow',
  'all-variations',
  async (page, check) => {
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 1,
    );
    check(!overflow, 'no horizontal page scroll at 320px');
    const violations = await axe(page);
    check(violations.length === 0, `axe: ${violations.join('; ')}`);
    return {overflow, axe: violations};
  },
  {viewport: NARROW},
);

test.describe.configure({mode: 'serial', retries: 0});
let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

function storyUrl(item: AuditCase) {
  const args = item.args ? `&args=${item.args}` : '';
  return `${server.origin}/iframe.html?id=core-switch--${item.story}&viewMode=story${args}&globals=colorMode:${item.mode};astryxTheme:neutral;direction:${item.direction}`;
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

for (const item of cases) {
  test(item.key, async ({browser}) => {
    const context = await browser.newContext({
      viewport: item.viewport,
      colorScheme: item.mode,
      reducedMotion: 'reduce',
      deviceScaleFactor: 2,
      ...item.context,
    });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(String(error)));
    await page.addInitScript(PAGE_HELPERS);
    await page.goto(storyUrl(item), {waitUntil: 'load'});
    await page.locator('#storybook-root input[role="switch"]').first().waitFor();
    await holdMotionStill(page);
    await page.evaluate(async () => document.fonts.ready);
    await page.waitForTimeout(40);

    const failures: string[] = [];
    const check: Check = (passed, message) => {
      if (!passed) {
        failures.push(message);
      }
    };
    const sensors = await page.evaluate(() => {
      const field = document.querySelector('#storybook-root .astryx-switch');
      return {
        theme: document
          .querySelector('[data-astryx-theme]')
          ?.getAttribute('data-astryx-theme'),
        mode: document.documentElement.getAttribute('data-theme'),
        direction: field ? getComputedStyle(field).direction : null,
        viewport: {width: innerWidth, height: innerHeight},
        dpr: devicePixelRatio,
        reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
        forcedColors: matchMedia('(forced-colors: active)').matches,
        fonts: document.fonts.status,
        storybookError: document.body.classList.contains(
          'sb-show-errordisplay',
        ),
      };
    });
    let observed: Record<string, unknown> = {};
    try {
      observed = await item.observe(page, check);
    } catch (error) {
      check(false, `observation threw: ${String(error)}`);
    }

    const png = await page.screenshot({animations: 'disabled', fullPage: true});
    const image = `${item.key}.png`;
    const expectedForced = item.context.forcedColors === 'active';
    const sensorsPass =
      storybookSha === checkoutSha &&
      pageErrors.length === 0 &&
      !sensors.storybookError &&
      sensors.theme === 'neutral' &&
      sensors.mode === item.mode &&
      sensors.direction === item.direction &&
      sensors.viewport.width === item.viewport.width &&
      sensors.viewport.height === item.viewport.height &&
      sensors.dpr === 2 &&
      sensors.reducedMotion &&
      sensors.forcedColors === expectedForced &&
      sensors.fonts === 'loaded';
    const receipt = {
      schemaVersion: 1,
      key: item.key,
      expected: {
        build: checkoutSha,
        storyId: `core-switch--${item.story}`,
        args: item.args ?? null,
        theme: 'neutral',
        mode: item.mode,
        direction: item.direction,
        viewport: item.viewport,
        dpr: 2,
        forcedColors: expectedForced,
        colorScheme: item.context.colorScheme ?? item.mode,
      },
      observed: {build: storybookSha, sensors, pageErrors, ...observed},
      image: {
        file: image,
        sha256: createHash('sha256').update(png).digest('hex'),
        width: png.readUInt32BE(16),
        height: png.readUInt32BE(20),
      },
      failures: sensorsPass ? failures : ['sensors', ...failures],
      passed: sensorsPass && failures.length === 0,
    };
    fs.writeFileSync(path.join(OUTPUT, image), png);
    fs.writeFileSync(
      path.join(OUTPUT, `${item.key}.sensors.json`),
      `${JSON.stringify(receipt, null, 2)}\n`,
    );
    await context.close();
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
        component: 'core/Switch',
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
      .filter(receipt => !receipt.passed)
      .map(receipt => `${receipt.key}: ${receipt.failures.join('; ')}`),
  ).toEqual([]);
});
