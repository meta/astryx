// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit ToggleButton

/**
 * @file ToggleButtonAudit.a11y.chromium.spec.ts
 * @input Exact-head Core/ToggleButton stories across modes, themes,
 *   direction, forced colors, a touch screen and a 320 px viewport
 * @output Screenshots and fail-closed sensor receipts for the ToggleButton
 *   whole-component audit: pressed state, name, target size, keyboard
 *   operation and focus, a stable name across a press, a stable outer size,
 *   no automatic tooltip, the cut-label tooltip, forced-colors pressed paint,
 *   touch and disabled operation
 * @position Component-owned audit evidence; CI runs it only for a
 *   ToggleButton audit pull request
 */

import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  expect,
  test,
  type Browser,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

const OUTPUT = path.resolve('test-results/togglebutton-audit-evidence');
const WIDE = {width: 800, height: 600};
const PHONE = {width: 390, height: 844};
const NARROW = {width: 320, height: 640};

type Mode = 'light' | 'dark';
type Theme = 'neutral' | 'gothic' | 'y2k';
type Direction = 'ltr' | 'rtl';

type Setup = {
  story: string;
  mode?: Mode;
  theme?: Theme;
  direction?: Direction;
  viewport?: {width: number; height: number};
  isTouch?: boolean;
  isForcedColors?: boolean;
};

type Resolved = Required<Setup>;

const LONG_LABEL = 'Weekly revenue and retention summary for every region';

test.describe.configure({retries: 0});
let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

function resolve(setup: Setup): Resolved {
  const isTouch = setup.isTouch ?? false;
  return {
    story: setup.story,
    mode: setup.mode ?? 'light',
    theme: setup.theme ?? 'neutral',
    direction: setup.direction ?? 'ltr',
    viewport: setup.viewport ?? (isTouch ? PHONE : WIDE),
    isTouch,
    isForcedColors: setup.isForcedColors ?? false,
  };
}

function caseKey(setup: Resolved, label: string) {
  const parts = [setup.story, label];
  if (setup.isTouch) {
    parts.push('touch');
  }
  if (setup.viewport === NARROW) {
    parts.push('320');
  }
  if (setup.isForcedColors) {
    parts.push('forced');
  }
  parts.push(setup.theme);
  if (setup.direction === 'rtl') {
    parts.push('rtl');
  }
  parts.push(setup.mode);
  return parts.filter(Boolean).join('-');
}

async function open(browser: Browser, setup: Resolved) {
  const context = await browser.newContext({
    viewport: setup.viewport,
    deviceScaleFactor: 2,
    colorScheme: setup.mode,
    reducedMotion: 'reduce',
    forcedColors: setup.isForcedColors ? 'active' : 'none',
    hasTouch: setup.isTouch,
    isMobile: setup.isTouch,
    locale: 'en-US',
  });
  const page = await context.newPage();
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(String(error)));
  await page.goto(
    `${server.origin}/iframe.html?id=core-togglebutton--${setup.story}&viewMode=story&globals=colorMode:${setup.mode};astryxTheme:${setup.theme};direction:${setup.direction}`,
    {waitUntil: 'networkidle'},
  );
  await page.locator('#storybook-root button').first().waitFor();
  await settle(page);
  return {context, page, pageErrors};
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

/** What the page shows: sensors plus every toggle and visible tooltip. */
async function observe(page: Page) {
  return page.evaluate(() => {
    const round = (value: number) => Math.round(value * 100) / 100;
    const box = (element: Element) => {
      const rect = element.getBoundingClientRect();
      return {
        x: round(rect.x),
        y: round(rect.y),
        width: round(rect.width),
        height: round(rect.height),
      };
    };
    const isShown = (element: Element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        style.visibility !== 'hidden' &&
        style.display !== 'none' &&
        Number(style.opacity) > 0
      );
    };
    const toggles = Array.from(
      document.querySelectorAll('#storybook-root .astryx-toggle-button'),
    ).map(element => {
      const button = element as HTMLButtonElement;
      const shown = Array.from(button.querySelectorAll('span')).find(
        span =>
          span.closest('[aria-hidden="true"]') == null &&
          span.children.length === 0 &&
          (span.textContent ?? '').trim() !== '',
      );
      return {
        name: button.getAttribute('aria-label'),
        pressed: button.getAttribute('aria-pressed'),
        reflected: button.getAttribute('data-is-pressed'),
        size: button.getAttribute('data-size'),
        busy: button.getAttribute('aria-busy'),
        disabled: button.getAttribute('aria-disabled'),
        nativeDisabled: button.disabled,
        box: box(button),
        background: getComputedStyle(button).backgroundColor,
        // The hover and press overlays paint as a background image over the
        // surface color.
        overlay: getComputedStyle(button).backgroundImage,
        label:
          shown == null
            ? null
            : {
                text: (shown.textContent ?? '').trim(),
                fontWeight: Number(getComputedStyle(shown).fontWeight),
                textOverflow: getComputedStyle(shown).textOverflow,
                isCut: shown.scrollWidth > shown.clientWidth,
              },
      };
    });
    const tooltips = Array.from(document.querySelectorAll('[role="tooltip"]'))
      .filter(isShown)
      .map(tooltip => (tooltip.textContent ?? '').trim());
    const active = document.activeElement;
    const scope = document.querySelector('#storybook-root') as HTMLElement;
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
      forcedColors: matchMedia('(forced-colors: active)').matches,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      fonts: document.fonts.status,
      storybookError:
        document.querySelector('.sb-show-errordisplay') != null ||
        document.body.classList.contains('sb-show-errordisplay'),
      documentOverflow: round(
        document.documentElement.scrollWidth - innerWidth,
      ),
      toggles,
      tooltips,
      focused:
        active == null || active === document.body
          ? null
          : {
              name: active.getAttribute('aria-label'),
              isToggle: active.classList.contains('astryx-toggle-button'),
              matchesFocusVisible: active.matches(':focus-visible'),
              outlineStyle: getComputedStyle(active).outlineStyle,
              outlineWidth: getComputedStyle(active).outlineWidth,
            },
    };
  });
}

type Observed = Awaited<ReturnType<typeof observe>>;

function sensorFailures(
  setup: Resolved,
  observed: Observed,
  pageErrors: string[],
) {
  const failures: string[] = [];
  const check = (condition: boolean, message: string) => {
    if (!condition) {
      failures.push(message);
    }
  };
  check(storybookSha === checkoutSha, 'storybook build mismatch');
  check(pageErrors.length === 0, `page errors: ${pageErrors.join(' | ')}`);
  check(!observed.storybookError, 'storybook error display');
  check(observed.theme === setup.theme, `theme ${observed.theme}`);
  check(observed.mode === setup.mode, `mode ${observed.mode}`);
  check(
    observed.direction === setup.direction,
    `direction ${observed.direction}`,
  );
  check(observed.dpr === 2, `dpr ${observed.dpr}`);
  check(observed.reducedMotion, 'reduced motion not emulated');
  check(
    observed.coarse === setup.isTouch,
    `coarse pointer ${observed.coarse}, expected ${setup.isTouch}`,
  );
  check(
    observed.forcedColors === setup.isForcedColors,
    `forced colors ${observed.forcedColors}`,
  );
  check(observed.fonts === 'loaded', `fonts ${observed.fonts}`);
  check(observed.toggles.length > 0, 'no toggle rendered');
  return failures;
}

/** The contract every rendered toggle keeps in every case. */
function toggleFailures(observed: Observed) {
  const failures: string[] = [];
  observed.toggles.forEach((toggle, index) => {
    const where = `toggle ${index} (${toggle.name})`;
    // AR1, FR12: the pressed state is exposed and reflected as one value.
    if (toggle.pressed !== 'true' && toggle.pressed !== 'false') {
      failures.push(`${where} aria-pressed ${toggle.pressed}`);
    }
    if (toggle.reflected !== toggle.pressed) {
      failures.push(
        `${where} data-is-pressed ${toggle.reflected} beside aria-pressed ${toggle.pressed}`,
      );
    }
    // FR13, AR2: a non-empty label names it.
    if ((toggle.name ?? '').trim() === '') {
      failures.push(`${where} has no name`);
    }
    // AR5 through component:Button: a 24 px square fits (WCAG 2.2 2.5.8).
    if (toggle.box.width < 24 || toggle.box.height < 24) {
      failures.push(`${where} is ${toggle.box.width}x${toggle.box.height}`);
    }
    // FR7 through component:Button: a disabled toggle stays focusable.
    if (toggle.nativeDisabled) {
      failures.push(`${where} is natively disabled`);
    }
  });
  return failures;
}

async function record(
  page: Page,
  key: string,
  setup: Resolved,
  expected: Record<string, unknown>,
  observed: Observed,
  pageErrors: string[],
  failures: string[],
) {
  const png = await page.screenshot({animations: 'disabled'});
  if (png.length <= 1000) {
    failures.push('screenshot is empty');
  }
  const image = `${key}.png`;
  const receipt = {
    schemaVersion: 1,
    expected: {
      build: checkoutSha,
      storyId: `core-togglebutton--${setup.story}`,
      mode: setup.mode,
      theme: setup.theme,
      direction: setup.direction,
      viewport: setup.viewport,
      isTouch: setup.isTouch,
      isForcedColors: setup.isForcedColors,
      ...expected,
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
    path.join(OUTPUT, `${key}.sensors.json`),
    `${JSON.stringify(receipt, null, 2)}\n`,
  );
}

async function tabTo(page: Page, name: string) {
  for (let step = 0; step < 12; step += 1) {
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() =>
      document.activeElement?.getAttribute('aria-label'),
    );
    if (focused === name) {
      return true;
    }
  }
  return false;
}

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

// Rest: every toggle in the story keeps the shared contract.
const REST: Setup[] = [
  {story: 'standalone'},
  {story: 'standalone', mode: 'dark'},
  {story: 'standalone', theme: 'gothic'},
  {story: 'with-label'},
  {story: 'with-label', mode: 'dark'},
  {story: 'with-label', theme: 'y2k'},
  {story: 'sizes'},
  {story: 'sizes', mode: 'dark'},
  {story: 'disabled'},
  {story: 'loading'},
  {story: 'group-single'},
  {story: 'group-single', direction: 'rtl'},
  {story: 'colored-icon-toolbar'},
  {story: 'colored-icon-toolbar', mode: 'dark'},
];

for (const partial of REST) {
  const setup = resolve(partial);
  const key = caseKey(setup, 'rest');
  test(key, async ({browser}) => {
    const {context, page, pageErrors} = await open(browser, setup);
    const observed = await observe(page);
    const failures = [
      ...sensorFailures(setup, observed, pageErrors),
      ...toggleFailures(observed),
    ];
    if (setup.story === 'loading') {
      // FR4 through component:Button: a loading toggle reports busy.
      if (observed.toggles[0]?.busy !== 'true') {
        failures.push(`loading toggle aria-busy ${observed.toggles[0]?.busy}`);
      }
    }
    if (setup.story === 'disabled') {
      if (observed.toggles[0]?.disabled !== 'true') {
        failures.push(
          `disabled toggle aria-disabled ${observed.toggles[0]?.disabled}`,
        );
      }
    }
    if (setup.story === 'sizes') {
      // FR10, family:buttons FR7: each size is its own height and an
      // icon-only toggle is square.
      const heights = observed.toggles.map(toggle => toggle.box.height);
      if (!(heights[0] < heights[1] && heights[1] < heights[2])) {
        failures.push(`sm/md/lg heights ${heights.join('/')}`);
      }
      observed.toggles.forEach(toggle => {
        if (Math.abs(toggle.box.width - toggle.box.height) > 0.5) {
          failures.push(
            `icon-only ${toggle.size} is ${toggle.box.width}x${toggle.box.height}`,
          );
        }
      });
    }
    await record(
      page,
      key,
      setup,
      {action: 'rest'},
      observed,
      pageErrors,
      failures,
    );
    await context.close();
    expect(failures).toEqual([]);
  });
}

// AR5, FR2: Tab reaches the toggle with a visible ring; Space and Enter turn
// it on and off; focus and the name stay.
for (const mode of ['light', 'dark'] as const) {
  const setup = resolve({story: 'standalone', mode});
  const key = caseKey(setup, 'keyboard');
  test(key, async ({browser}) => {
    const {context, page, pageErrors} = await open(browser, setup);
    const failures: string[] = [];
    const reached = await tabTo(page, 'Bold');
    if (!reached) {
      failures.push('Tab never reached the toggle');
    }
    const focused = await observe(page);
    if (focused.focused?.matchesFocusVisible !== true) {
      failures.push('keyboard focus does not match :focus-visible');
    }
    if (
      focused.focused?.outlineStyle === 'none' ||
      Number.parseFloat(focused.focused?.outlineWidth ?? '0') <= 0
    ) {
      failures.push('keyboard focus paints no outline');
    }
    await page.keyboard.press('Space');
    await settle(page);
    const afterSpace = await observe(page);
    if (afterSpace.toggles[0]?.pressed !== 'true') {
      failures.push(
        `Space left aria-pressed ${afterSpace.toggles[0]?.pressed}`,
      );
    }
    if (afterSpace.focused?.name !== 'Bold') {
      failures.push(`focus after Space on ${afterSpace.focused?.name}`);
    }
    await page.keyboard.press('Enter');
    await settle(page);
    const afterEnter = await observe(page);
    if (afterEnter.toggles[0]?.pressed !== 'false') {
      failures.push(
        `Enter left aria-pressed ${afterEnter.toggles[0]?.pressed}`,
      );
    }
    // Screenshot the focused, pressed state.
    await page.keyboard.press('Space');
    await settle(page);
    const observed = await observe(page);
    failures.push(
      ...sensorFailures(setup, observed, pageErrors),
      ...toggleFailures(observed),
    );
    if (observed.toggles[0]?.name !== 'Bold') {
      failures.push(`name after presses ${observed.toggles[0]?.name}`);
    }
    await record(
      page,
      key,
      setup,
      {action: 'Tab, Space, Enter, Space', pressed: 'true', focused: 'Bold'},
      observed,
      pageErrors,
      failures,
    );
    await context.close();
    expect(failures).toEqual([]);
  });
}

// B2, B4: hover paints a state over the rest surface, and a held press shows
// the pressed state's feedback before release.
for (const mode of ['light', 'dark'] as const) {
  const setup = resolve({story: 'with-label', mode});
  const key = caseKey(setup, 'hover-active');
  test(key, async ({browser}) => {
    const {context, page, pageErrors} = await open(browser, setup);
    const failures: string[] = [];
    const rest = await observe(page);
    await page.getByRole('button', {name: 'Active'}).hover();
    await settle(page);
    const hovered = await observe(page);
    if (
      hovered.toggles[0]?.background === rest.toggles[0]?.background &&
      hovered.toggles[0]?.overlay === rest.toggles[0]?.overlay
    ) {
      failures.push(
        `hover paints the rest surface ${rest.toggles[0]?.background} ${rest.toggles[0]?.overlay}`,
      );
    }
    await record(
      page,
      `${key}-hover`,
      setup,
      {action: 'hover', pressed: 'false', rest: rest.toggles[0]},
      hovered,
      pageErrors,
      [...failures],
    );
    await page.mouse.down();
    await settle(page);
    const observed = await observe(page);
    failures.push(
      ...sensorFailures(setup, observed, pageErrors),
      ...toggleFailures(observed),
    );
    await record(
      page,
      key,
      setup,
      {action: 'hover, then hold the pointer down', rest: rest.toggles[0]},
      observed,
      pageErrors,
      failures,
    );
    await page.mouse.up();
    await context.close();
    expect(failures).toEqual([]);
  });
}

// FR8, FR7 through family:buttons: pressing keeps the outer size, and the
// visible label turns heavier.
test('with-label-press-neutral-light', async ({browser}) => {
  const setup = resolve({story: 'with-label'});
  const {context, page, pageErrors} = await open(browser, setup);
  const before = await observe(page);
  await page.getByRole('button', {name: 'Active'}).click();
  await page.mouse.move(0, 0);
  await settle(page);
  const observed = await observe(page);
  const failures = [
    ...sensorFailures(setup, observed, pageErrors),
    ...toggleFailures(observed),
  ];
  const [was, now] = [before.toggles[0], observed.toggles[0]];
  if (now?.pressed !== 'true') {
    failures.push(`click left aria-pressed ${now?.pressed}`);
  }
  if (
    Math.abs((was?.box.width ?? 0) - (now?.box.width ?? -1)) > 0.5 ||
    Math.abs((was?.box.height ?? 0) - (now?.box.height ?? -1)) > 0.5
  ) {
    failures.push(
      `outer size ${was?.box.width}x${was?.box.height} -> ${now?.box.width}x${now?.box.height}`,
    );
  }
  if (!((now?.label?.fontWeight ?? 0) > (was?.label?.fontWeight ?? 0))) {
    failures.push(
      `label weight ${was?.label?.fontWeight} -> ${now?.label?.fontWeight}`,
    );
  }
  await record(
    page,
    'with-label-press-neutral-light',
    setup,
    {action: 'click', pressed: 'true', before: was},
    observed,
    pageErrors,
    failures,
  );
  await context.close();
  expect(failures).toEqual([]);
});

// The label on a toggle does not change when its state changes (WAI-ARIA APG
// button pattern; toggle-button.name.stable-across-change).
test('notification-toggle-press-neutral-light', async ({browser}) => {
  const setup = resolve({story: 'notification-toggle'});
  const {context, page, pageErrors} = await open(browser, setup);
  const before = await observe(page);
  await page.locator('#storybook-root button').first().click();
  await page.mouse.move(0, 0);
  await settle(page);
  const observed = await observe(page);
  const failures = [
    ...sensorFailures(setup, observed, pageErrors),
    ...toggleFailures(observed),
  ];
  if (observed.toggles[0]?.pressed !== 'true') {
    failures.push(`click left aria-pressed ${observed.toggles[0]?.pressed}`);
  }
  if (observed.toggles[0]?.name !== before.toggles[0]?.name) {
    failures.push(
      `name changed from ${JSON.stringify(before.toggles[0]?.name)} to ${JSON.stringify(observed.toggles[0]?.name)} on press`,
    );
  }
  await record(
    page,
    'notification-toggle-press-neutral-light',
    setup,
    {action: 'click', pressed: 'true', name: before.toggles[0]?.name},
    observed,
    pageErrors,
    failures,
  );
  await context.close();
  expect(failures).toEqual([]);
});

// AR4: an icon-only toggle without `tooltip` shows no tooltip on hover or on
// keyboard focus; FR15's cut-label tooltip is for a labelled toggle only.
test('standalone-no-tooltip-neutral-light', async ({browser}) => {
  const setup = resolve({story: 'standalone'});
  const {context, page, pageErrors} = await open(browser, setup);
  const failures: string[] = [];
  await page.getByRole('button', {name: 'Bold'}).hover();
  await page.waitForTimeout(1500);
  const hovered = await observe(page);
  if (hovered.tooltips.length > 0) {
    failures.push(`hover shows a tooltip: ${hovered.tooltips.join(' | ')}`);
  }
  await page.mouse.move(0, 0);
  await tabTo(page, 'Bold');
  await page.waitForTimeout(1500);
  const observed = await observe(page);
  if (observed.tooltips.length > 0) {
    failures.push(`focus shows a tooltip: ${observed.tooltips.join(' | ')}`);
  }
  failures.push(
    ...sensorFailures(setup, observed, pageErrors),
    ...toggleFailures(observed),
  );
  await record(
    page,
    'standalone-no-tooltip-neutral-light',
    setup,
    {action: 'hover 1.5 s, then Tab and wait 1.5 s', tooltips: []},
    observed,
    pageErrors,
    failures,
  );
  await context.close();
  expect(failures).toEqual([]);
});

// FR15, R1: at 320 px the group stays inside the page, the long label ends in
// an ellipsis, and keyboard focus on it shows the full label in a tooltip.
const CUT: Setup[] = [
  {story: 'group-narrow-long-label', viewport: NARROW},
  {story: 'group-narrow-long-label', viewport: NARROW, mode: 'dark'},
  {story: 'group-narrow-long-label', viewport: NARROW, direction: 'rtl'},
];
for (const partial of CUT) {
  const setup = resolve(partial);
  const key = caseKey(setup, 'cut-label');
  test(key, async ({browser}) => {
    const {context, page, pageErrors} = await open(browser, setup);
    const failures: string[] = [];
    const rest = await observe(page);
    const long = rest.toggles.find(toggle => toggle.name === LONG_LABEL);
    if (long?.label?.textOverflow !== 'ellipsis' || !long.label.isCut) {
      failures.push(
        `long label not cut with an ellipsis: ${JSON.stringify(long?.label)}`,
      );
    }
    if (rest.documentOverflow > 0) {
      failures.push(`page scrolls sideways by ${rest.documentOverflow}px`);
    }
    if (!(await tabTo(page, LONG_LABEL))) {
      failures.push('Tab never reached the long toggle');
    }
    await expect
      .poll(async () => (await observe(page)).tooltips, {timeout: 5000})
      .toContain(LONG_LABEL)
      .catch(() => failures.push('keyboard focus shows no full-label tooltip'));
    const observed = await observe(page);
    failures.push(
      ...sensorFailures(setup, observed, pageErrors),
      ...toggleFailures(observed),
    );
    await record(
      page,
      key,
      setup,
      {action: 'Tab to the long toggle', tooltip: LONG_LABEL},
      observed,
      pageErrors,
      failures,
    );
    await context.close();
    expect(failures).toEqual([]);
  });
}

// FR8, AR3: under forced colors a pressed toggle paints Highlight and an
// unpressed one does not.
test('with-label-forced-neutral-light', async ({browser}) => {
  const setup = resolve({story: 'with-label', isForcedColors: true});
  const {context, page, pageErrors} = await open(browser, setup);
  const highlight = await page.evaluate(() => {
    const probe = document.createElement('div');
    probe.style.cssText =
      'forced-color-adjust:none;background-color:Highlight;width:1px;height:1px';
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  });
  const before = await observe(page);
  await page.getByRole('button', {name: 'Active'}).click();
  await page.mouse.move(0, 0);
  await settle(page);
  const observed = await observe(page);
  const failures = [
    ...sensorFailures(setup, observed, pageErrors),
    ...toggleFailures(observed),
  ];
  if (observed.toggles[0]?.pressed !== 'true') {
    failures.push(`click left aria-pressed ${observed.toggles[0]?.pressed}`);
  }
  if (observed.toggles[0]?.background !== highlight) {
    failures.push(
      `pressed background ${observed.toggles[0]?.background}, Highlight is ${highlight}`,
    );
  }
  if (before.toggles[0]?.background === highlight) {
    failures.push('the unpressed toggle already paints Highlight');
  }
  await record(
    page,
    'with-label-forced-neutral-light',
    setup,
    {action: 'click', pressed: 'true', highlight, before: before.toggles[0]},
    observed,
    pageErrors,
    failures,
  );
  await context.close();
  expect(failures).toEqual([]);
});

// Touch: a tap turns the toggle on and shows no tooltip.
test('standalone-tap-touch-neutral-light', async ({browser}) => {
  const setup = resolve({story: 'standalone', isTouch: true});
  const {context, page, pageErrors} = await open(browser, setup);
  await page.getByRole('button', {name: 'Bold'}).tap();
  await page.waitForTimeout(1000);
  await settle(page);
  const observed = await observe(page);
  const failures = [
    ...sensorFailures(setup, observed, pageErrors),
    ...toggleFailures(observed),
  ];
  if (observed.toggles[0]?.pressed !== 'true') {
    failures.push(`tap left aria-pressed ${observed.toggles[0]?.pressed}`);
  }
  if (observed.tooltips.length > 0) {
    failures.push(`tap shows a tooltip: ${observed.tooltips.join(' | ')}`);
  }
  if (observed.documentOverflow > 0) {
    failures.push(`page scrolls sideways by ${observed.documentOverflow}px`);
  }
  await record(
    page,
    'standalone-tap-touch-neutral-light',
    setup,
    {action: 'tap', pressed: 'true'},
    observed,
    pageErrors,
    failures,
  );
  await context.close();
  expect(failures).toEqual([]);
});

// FR7: a disabled toggle stays in the tab order and neither a click nor
// Space changes it.
test('disabled-operate-neutral-light', async ({browser}) => {
  const setup = resolve({story: 'disabled'});
  const {context, page, pageErrors} = await open(browser, setup);
  const failures: string[] = [];
  if (!(await tabTo(page, 'Disabled toggle'))) {
    failures.push('Tab never reached the disabled toggle');
  }
  await page.keyboard.press('Space');
  await page.locator('#storybook-root button').first().click({force: true});
  await settle(page);
  const observed = await observe(page);
  failures.push(
    ...sensorFailures(setup, observed, pageErrors),
    ...toggleFailures(observed),
  );
  if (observed.toggles[0]?.pressed !== 'false') {
    failures.push(
      `disabled toggle aria-pressed ${observed.toggles[0]?.pressed}`,
    );
  }
  if (observed.focused?.name !== 'Disabled toggle') {
    failures.push(`focus on ${observed.focused?.name}`);
  }
  await record(
    page,
    'disabled-operate-neutral-light',
    setup,
    {action: 'Tab, Space, click', pressed: 'false', focused: 'Disabled toggle'},
    observed,
    pageErrors,
    failures,
  );
  await context.close();
  expect(failures).toEqual([]);
});
