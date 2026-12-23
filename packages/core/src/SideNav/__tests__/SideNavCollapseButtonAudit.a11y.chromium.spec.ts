// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit SideNavCollapseButton

/**
 * @file SideNavCollapseButtonAudit.a11y.chromium.spec.ts
 * @input Exact-head SideNav stories with a collapse button: the built-in
 *   footer button and a labelled button outside the nav, in light and dark and
 *   both directions, at 320 px, under forced colors, and with and without a
 *   reduced-motion preference
 * @output Screenshots and fail-closed sensor receipts for the
 *   SideNavCollapseButton whole-component audit
 * @position Component-owned Night Watch browser evidence; CI runs it only for
 *   a SideNavCollapseButton audit pull request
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
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';
import {resetAuditEvidence} from '@astryxdesign/a11y-spec/evidence';

const EVIDENCE = path.resolve(
  'test-results/side-nav-collapse-button-audit-evidence',
);
const FOOTER_STORY = 'core-sidenav--collapsible-sidebar';
const OUTSIDE_STORY = 'core-sidenav--collapse-button-outside';

type Mode = 'light' | 'dark';
/** Every case runs in the Storybook default theme. */
type Theme = 'neutral';
type Direction = 'ltr' | 'rtl';
type Viewport = {width: number; height: number};
type Check = (condition: boolean, message: string) => void;
type FrameSink = (state: string, observed: unknown) => Promise<void>;

type AuditCase = {
  key: string;
  group: string;
  story: string;
  mode: Mode;
  theme: Theme;
  direction: Direction;
  viewport: Viewport;
  reducedMotion?: 'reduce' | 'no-preference';
  /** False keeps the page's own transitions, for the motion cases. */
  still?: boolean;
  forcedColors?: boolean;
  run: (page: Page, check: Check, frame: FrameSink) => Promise<void>;
};

const DESKTOP = {width: 900, height: 700};
const NARROW = {width: 320, height: 568};
const IDENTITY = 'none';
const MIRRORED = 'matrix(-1, 0, 0, 1, 0, 0)';
const TURNED = 'matrix(-1, 0, 0, -1, 0, 0)';

test.describe.configure({retries: 0});

let OUTPUT = EVIDENCE;
let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

/** The part of Storybook's preview this spec reads: the story render's phase. */
interface StorybookPreviewWindow extends Window {
  __STORYBOOK_PREVIEW__?: {currentRender?: {phase?: string}};
}

async function settle(page: Page, still = true) {
  if (still) {
    await holdMotionStill(page);
    // holdMotionStill stops CSS motion only. The Reduce Motion cross-fade runs
    // on the Web Animations API with a copy of the part, so wait until each
    // finite animation ends and its copy is gone. An infinite animation is not
    // waited for, and a finite one that runs past 2 s fails the audit.
    await page.evaluate(async () => {
      const running = document
        .getAnimations()
        .filter(animation =>
          Number.isFinite(
            Number(animation.effect?.getComputedTiming().endTime),
          ),
        )
        .map(async animation => animation.finished.catch(() => undefined));
      const limit = new Promise<never>((_, reject) => {
        setTimeout(() => {
          reject(new Error('settle: an animation still runs after 2 s'));
        }, 2000);
      });
      await Promise.race([Promise.all(running), limit]);
    });
  }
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
    const root = document.querySelector('#storybook-root .astryx-side-nav');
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
      storybookError: document.body.classList.contains('sb-show-errordisplay'),
    };
  });
}

async function checkAxe(page: Page, check: Check) {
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

/** The toggle's name, box, chevron transforms and paint. */
async function readToggle(toggle: Locator) {
  return toggle.evaluate(button => {
    const rect = button.getBoundingClientRect();
    const icon = button.querySelector('.astryx-icon');
    const wrapper = icon?.parentElement ?? null;
    const style = getComputedStyle(button);
    return {
      name: button.getAttribute('aria-label') ?? button.textContent,
      text: (button.textContent ?? '').trim(),
      size: button.getAttribute('data-size'),
      variant: button.getAttribute('data-variant'),
      box: {
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
      },
      // Class names are hashed in the built Storybook, so the footer row is
      // found by geometry: the toggle sits in the nav's bottom row.
      inFooter: (() => {
        const nav = button.closest('.astryx-side-nav');
        if (nav == null) {
          return false;
        }
        const navBottom = nav.getBoundingClientRect().bottom;
        return navBottom - rect.bottom < rect.height * 2;
      })(),
      iconHidden: icon?.closest('[aria-hidden="true"]') != null,
      mirror: wrapper == null ? null : getComputedStyle(wrapper).transform,
      turn: icon == null ? null : getComputedStyle(icon).transform,
      transition:
        icon == null ? null : getComputedStyle(icon).transitionDuration,
      background: style.backgroundColor,
      // Button paints its hover and press overlays as a background image.
      overlay: style.backgroundImage,
      color: icon == null ? null : getComputedStyle(icon).color,
      backdrop: (() => {
        for (
          let node = button.parentElement;
          node != null;
          node = node.parentElement
        ) {
          const color = getComputedStyle(node).backgroundColor;
          if (color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') {
            return color;
          }
        }
        return getComputedStyle(document.body).backgroundColor;
      })(),
      outline: {
        style: style.outlineStyle,
        width: style.outlineWidth,
        color: style.outlineColor,
      },
      focused: document.activeElement === button,
      focusVisible: button.matches(':focus-visible'),
    };
  });
}

type Toggle = Awaited<ReturnType<typeof readToggle>>;

function checkTarget(check: Check, toggle: Toggle, viewport: Viewport) {
  check(
    toggle.box.width >= 24 && toggle.box.height >= 24,
    `target ${toggle.box.width}x${toggle.box.height}`,
  );
  check(
    toggle.box.left >= 0 &&
      toggle.box.right <= viewport.width &&
      toggle.box.top >= 0 &&
      toggle.box.bottom <= viewport.height,
    'toggle outside the viewport',
  );
}

/** A computed transform with its matrix values rounded, so float noise is 0. */
function rounded(transform: string | null) {
  const match = /^matrix\((.*)\)$/.exec(transform ?? '');
  if (match == null) {
    return transform;
  }
  const values = match[1]
    .split(',')
    .map(value => Math.round(Number.parseFloat(value) * 1000) / 1000 || 0);
  return `matrix(${values.join(', ')})`;
}

function checkChevron(
  check: Check,
  toggle: Toggle,
  direction: Direction,
  isCollapsed: boolean,
) {
  check(toggle.iconHidden, 'chevron is not decorative');
  check(
    rounded(toggle.mirror) === (direction === 'rtl' ? MIRRORED : IDENTITY),
    `mirror ${toggle.mirror} in ${direction}`,
  );
  check(
    rounded(toggle.turn) === (isCollapsed ? TURNED : IDENTITY),
    `turn ${toggle.turn} when ${isCollapsed ? 'collapsed' : 'expanded'}`,
  );
}

async function navWidth(page: Page) {
  return page
    .locator('#storybook-root .astryx-side-nav')
    .evaluate(nav => nav.getBoundingClientRect().width);
}

/** Tab from the page start until the locator holds focus. */
async function tabTo(page: Page, target: Locator) {
  await page.locator('body').focus();
  for (let step = 0; step < 40; step++) {
    await page.keyboard.press('Tab');
    if (await target.evaluate(node => node === document.activeElement)) {
      return true;
    }
  }
  return false;
}

/**
 * Right after a collapse starts, while the Reduce Motion cross-fade shows a
 * copy of the old rail: the copy is hidden from assistive technology and
 * takes no focus, so the page still has the navigation landmarks it had. On
 * a runner fast enough that the 200 ms fade ended before this reads the
 * page, there is no copy to check: it says so and checks nothing.
 */
async function checkMidFade(
  page: Page,
  check: Check,
  landmarks: number,
): Promise<string> {
  const fade = await page.evaluate(() => {
    const copies = [
      ...document.querySelectorAll<HTMLElement>('.astryx-side-nav'),
    ].filter(nav => nav.closest('[inert]') != null);
    const focusable = copies.flatMap(copy => [
      ...copy.querySelectorAll<HTMLElement>(
        'a[href], button, input, select, textarea, [tabindex]',
      ),
    ]);
    for (const node of focusable) {
      node.focus();
    }
    return {
      copies: copies.length,
      hidden: copies.every(
        copy => copy.closest('[aria-hidden="true"]') != null,
      ),
      focusTaken: focusable.some(node => node === document.activeElement),
    };
  });
  if (fade.copies === 0) {
    return 'fade ended before check';
  }
  const during = await page.getByRole('navigation').count();
  check(fade.hidden, 'the cross-fade copy is not aria-hidden');
  check(!fade.focusTaken, 'the cross-fade copy takes focus');
  check(
    during === landmarks,
    `${during} navigation landmarks mid-fade (was ${landmarks})`,
  );
  return 'checked';
}

const cases: AuditCase[] = [];

for (const mode of ['light', 'dark'] as const) {
  for (const direction of ['ltr', 'rtl'] as const) {
    cases.push({
      key: `footer__${mode}__${direction}`,
      group: 'footer',
      story: FOOTER_STORY,
      mode,
      theme: 'neutral',
      direction,
      viewport: DESKTOP,
      run: async (page, check, frame) => {
        const expand = page.getByRole('button', {name: 'Collapse sidebar'});
        const rest = await readToggle(expand);
        check(rest.inFooter, 'built-in toggle is not in the footer');
        check(rest.text === '', `visible text "${rest.text}"`);
        check(rest.variant === 'ghost', `variant ${rest.variant}`);
        checkTarget(check, rest, DESKTOP);
        checkChevron(check, rest, direction, false);
        const axe = await checkAxe(page, check);
        await frame('rest', {toggle: rest, axe});

        await expand.hover();
        await settle(page);
        const hover = await readToggle(expand);
        check(
          hover.overlay !== rest.overlay && hover.overlay !== 'none',
          `hover paints nothing (${hover.overlay})`,
        );
        await frame('hover', {toggle: hover});
        await page.mouse.move(0, 0);

        check(await tabTo(page, expand), 'Tab never reaches the toggle');
        await settle(page);
        const focus = await readToggle(expand);
        check(focus.focusVisible, 'focus is not focus-visible');
        check(
          focus.outline.style !== 'none' &&
            Number.parseFloat(focus.outline.width) >= 2,
          `focus outline ${focus.outline.style} ${focus.outline.width}`,
        );
        await frame('focus-visible', {toggle: focus});

        const widthBefore = await navWidth(page);
        const landmarks = await page.getByRole('navigation').count();
        await page.keyboard.press('Enter');
        const midFade = await checkMidFade(page, check, landmarks);
        await settle(page);
        const collapse = page.getByRole('button', {name: 'Expand sidebar'});
        const collapsed = await readToggle(collapse);
        const widthAfter = await navWidth(page);
        check(
          widthAfter < widthBefore,
          `rail did not collapse (${widthBefore} -> ${widthAfter})`,
        );
        check(collapsed.focused, 'focus left the toggle after Enter');
        checkChevron(check, collapsed, direction, true);
        checkTarget(check, collapsed, DESKTOP);
        const collapsedAxe = await checkAxe(page, check);
        await frame('collapsed', {
          toggle: collapsed,
          widthBefore,
          widthAfter,
          axe: collapsedAxe,
          midFade,
        });

        await collapse.hover();
        await page.mouse.down();
        await settle(page);
        await frame('pressed', {toggle: await readToggle(collapse)});
        await page.mouse.up();
        await settle(page);
        const reopened = await readToggle(
          page.getByRole('button', {name: 'Collapse sidebar'}),
        );
        check(
          (await navWidth(page)) === widthBefore,
          'a click did not expand the rail again',
        );
        checkChevron(check, reopened, direction, false);
      },
    });

    cases.push({
      key: `outside__${mode}__${direction}`,
      group: 'outside',
      story: OUTSIDE_STORY,
      mode,
      theme: 'neutral',
      direction,
      viewport: DESKTOP,
      run: async (page, check, frame) => {
        const toggle = page.getByRole('button', {name: 'Toggle sidebar'});
        const rest = await readToggle(toggle);
        check(!rest.inFooter, 'outside toggle is in the nav footer');
        check(rest.text === '', `visible text "${rest.text}"`);
        check(rest.size === 'md', `size ${rest.size}`);
        checkTarget(check, rest, DESKTOP);
        checkChevron(check, rest, direction, false);
        const axe = await checkAxe(page, check);
        await frame('rest', {toggle: rest, axe});

        const widthBefore = await navWidth(page);
        await toggle.click();
        await settle(page);
        const collapsed = await readToggle(
          page.getByRole('button', {name: 'Toggle sidebar'}),
        );
        const widthAfter = await navWidth(page);
        check(
          widthAfter < widthBefore,
          `rail did not collapse (${widthBefore} -> ${widthAfter})`,
        );
        checkChevron(check, collapsed, direction, true);
        await page.mouse.move(0, 0);
        await settle(page);
        const collapsedAxe = await checkAxe(page, check);
        await frame('collapsed', {
          toggle: collapsed,
          widthBefore,
          widthAfter,
          axe: collapsedAxe,
        });
      },
    });
  }
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  cases.push({
    key: `motion__light__ltr__${reducedMotion}`,
    group: 'motion',
    story: FOOTER_STORY,
    mode: 'light',
    theme: 'neutral',
    direction: 'ltr',
    viewport: DESKTOP,
    reducedMotion,
    still: false,
    run: async (page, check, frame) => {
      const toggle = await readToggle(
        page.getByRole('button', {name: 'Collapse sidebar'}),
      );
      const duration = Number.parseFloat(toggle.transition ?? 'NaN');
      check(
        reducedMotion === 'reduce' ? duration === 0 : duration > 0,
        `chevron transition ${toggle.transition} under ${reducedMotion}`,
      );
      await frame('rest', {toggle});
    },
  });
}

cases.push({
  key: 'narrow__light__ltr',
  group: 'narrow',
  story: FOOTER_STORY,
  mode: 'light',
  theme: 'neutral',
  direction: 'ltr',
  viewport: NARROW,
  run: async (page, check, frame) => {
    const toggle = await readToggle(
      page.getByRole('button', {name: 'Collapse sidebar'}),
    );
    checkTarget(check, toggle, NARROW);
    const scroll = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      // The elements that reach past the viewport, to name the overflow.
      overflowing: [...document.querySelectorAll('#storybook-root *')]
        .map(element => ({
          element,
          right: element.getBoundingClientRect().right,
        }))
        .filter(({right}) => right > innerWidth)
        .slice(0, 5)
        .map(({element, right}) => ({
          tag: element.tagName.toLowerCase(),
          className: (element.getAttribute('class') ?? '').slice(0, 80),
          right,
        })),
      nav: document
        .querySelector('#storybook-root .astryx-side-nav')
        ?.getBoundingClientRect().width,
    }));
    // A 260 px rail in a padded story frame can scroll the page at 320 px.
    // That width belongs to SideNav, and below AppShell's mobile breakpoint
    // the toggle renders nothing. The scroll is recorded, not checked.
    await frame('rest', {toggle, scroll});
  },
});

cases.push({
  key: 'forced-colors__light__ltr',
  group: 'forced-colors',
  story: FOOTER_STORY,
  mode: 'light',
  theme: 'neutral',
  direction: 'ltr',
  viewport: DESKTOP,
  forcedColors: true,
  run: async (page, check, frame) => {
    const target = page.getByRole('button', {name: 'Collapse sidebar'});
    check(await tabTo(page, target), 'Tab never reaches the toggle');
    await settle(page);
    const toggle = await readToggle(target);
    check(
      toggle.outline.style !== 'none',
      `no focus outline under forced colors (${toggle.outline.style})`,
    );
    await frame('focus-visible', {toggle});
  },
});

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
  const reducedMotion = item.reducedMotion ?? 'reduce';
  await page.setViewportSize(item.viewport);
  // The pointer position survives navigation; park it so it cannot hover the
  // next story.
  await page.mouse.move(0, 0);
  await page.emulateMedia({
    colorScheme: item.mode,
    reducedMotion,
    forcedColors: item.forcedColors ? 'active' : 'none',
  });
  const pageErrors: string[] = [];
  const onError = (error: Error) => pageErrors.push(String(error));
  page.on('pageerror', onError);
  const url = `${server.origin}/iframe.html?id=${item.story}&viewMode=story&globals=colorMode:${item.mode};astryxTheme:${item.theme};direction:${item.direction}`;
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
      const box = document
        .querySelector('#storybook-root')
        ?.getBoundingClientRect();
      if (box == null) {
        return undefined;
      }
      const left = Math.max(0, box.left - 8);
      const top = Math.max(0, box.top - 8);
      return {
        x: left,
        y: top,
        width: Math.min(innerWidth, box.right + 8) - left,
        height: Math.min(innerHeight, box.bottom + 8) - top,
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
  try {
    await page.goto(url, {waitUntil: 'load'});
    // A missing story fails this receipt instead of stalling the group.
    await page
      .locator('#storybook-root .astryx-side-nav')
      .first()
      .waitFor({timeout: 15_000});
    await page.waitForFunction(
      () =>
        (window as StorybookPreviewWindow).__STORYBOOK_PREVIEW__?.currentRender
          ?.phase === 'finished',
    );
    await settle(page, item.still ?? true);
    sensors = await pageSensors(page);
    check(!sensors.storybookError, 'storybook error display');
    check(sensors.mode === item.mode, `mode ${sensors.mode}`);
    check(
      sensors.direction === item.direction,
      `direction ${sensors.direction}`,
    );
    check(sensors.dpr === 2, `dpr ${sensors.dpr}`);
    check(sensors.fonts === 'loaded', `fonts ${sensors.fonts}`);
    check(
      sensors.reducedMotion === (reducedMotion === 'reduce'),
      `reduced motion ${sensors.reducedMotion}`,
    );
    check(
      sensors.forcedColors === (item.forcedColors ?? false),
      `forced colors ${sensors.forcedColors}`,
    );
    await item.run(page, check, frame);
  } catch (error) {
    check(false, `run threw: ${String(error)}`);
  }
  page.off('pageerror', onError);
  check(pageErrors.length === 0, `page errors: ${pageErrors.join(' | ')}`);
  const receipt = {
    component: 'SideNavCollapseButton',
    build: storybookSha,
    checkout: checkoutSha,
    story: item.story,
    mode: item.mode,
    theme: item.theme,
    direction: item.direction,
    viewport: item.viewport,
    reducedMotion,
    forcedColors: item.forcedColors ?? false,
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
