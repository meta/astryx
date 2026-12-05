// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit StatusDot

/**
 * @file StatusDotAudit.a11y.chromium.spec.ts
 * @input Exact-head StatusDot stories: every tone, the pulse, a dot with an
 *   icon, and dots with a tooltip, in light and dark
 * @output Screenshots and fail-closed sensor receipts for the StatusDot
 *   whole-component audit
 * @position Component-owned browser evidence for the StatusDot audit; CI runs
 *   it only for a StatusDot audit pull request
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

const EVIDENCE = path.resolve('test-results/status-dot-audit-evidence');
const STORIES = {
  tones: 'core-statusdot--variants',
  forced: 'core-statusdot--variants',
  pulse: 'core-statusdot--pulsing',
  still: 'core-statusdot--pulsing',
  icon: 'core-statusdot--with-icon',
  tooltip: 'core-statusdot--with-tooltip',
  host: 'core-statusdot--inside-a-control',
} as const;

type Mode = 'light' | 'dark';
/** Every case runs in the Storybook default theme. */
type Theme = 'neutral';
type Direction = 'ltr' | 'rtl';
type Motion = 'reduce' | 'no-preference';
type Viewport = {width: number; height: number};
type Check = (condition: boolean, message: string) => void;
type FrameSink = (state: string, observed: unknown) => Promise<void>;

type AuditCase = {
  key: string;
  group: keyof typeof STORIES;
  mode: Mode;
  theme: Theme;
  direction: Direction;
  viewport: Viewport;
  motion: Motion;
  forcedColors: boolean;
  run: (page: Page, check: Check, frame: FrameSink) => Promise<void>;
};

const DESKTOP = {width: 900, height: 700};
/** WCAG 2.2 1.4.11 non-text contrast. */
const NON_TEXT_CONTRAST = 3;

test.describe.configure({retries: 0});

let OUTPUT = EVIDENCE;
let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

/** The part of Storybook's preview this spec reads: the story render's phase. */
interface StorybookPreviewWindow extends Window {
  __STORYBOOK_PREVIEW__?: {currentRender?: {phase?: string}};
}

async function settle(page: Page, motion: Motion) {
  // A still frame needs the motion held; the pulse case reads the running
  // animation, so it keeps it.
  if (motion === 'reduce') {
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

async function pageSensors(page: Page) {
  return page.evaluate(() => {
    const root = document.querySelector('#storybook-root .astryx-status-dot');
    return {
      theme: document
        .querySelector('[data-astryx-theme]')
        ?.getAttribute('data-astryx-theme'),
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

/** Every dot in the story root: attributes, box, paint, the tokens it should resolve to, and its backdrop. */
async function readDots(page: Page) {
  return page.evaluate(() => {
    const resolve = (host: Element, value: string) => {
      const probe = document.createElement('span');
      probe.style.color = value;
      host.appendChild(probe);
      const resolved = getComputedStyle(probe).color;
      probe.remove();
      return resolved;
    };
    const backdrop = (element: Element) => {
      for (
        let node: Element | null = element.parentElement;
        node != null;
        node = node.parentElement
      ) {
        const color = getComputedStyle(node).backgroundColor;
        if (color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') {
          return color;
        }
      }
      return getComputedStyle(document.documentElement).backgroundColor;
    };
    const tokens: Record<string, [string, string]> = {
      success: ['--color-icon-success', '--color-background-surface'],
      warning: ['--color-icon-warning', '--color-background-surface'],
      error: ['--color-icon-error', '--color-background-surface'],
      accent: ['--color-accent', '--color-on-accent'],
      neutral: ['--color-icon-secondary', '--color-background-surface'],
    };
    return Array.from(
      document.querySelectorAll<HTMLElement>(
        '#storybook-root .astryx-status-dot',
      ),
    ).map(element => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      const variant = element.getAttribute('data-variant') ?? '';
      const [plate, ink] = tokens[variant] ?? ['', ''];
      const wrapper = element.firstElementChild as HTMLElement | null;
      const animation = element.getAnimations()[0];
      const keyframes =
        animation?.effect instanceof KeyframeEffect
          ? animation.effect.getKeyframes().map(frame => frame.opacity)
          : [];
      return {
        variant,
        role: element.getAttribute('role'),
        label: element.getAttribute('aria-label'),
        describedBy: element.getAttribute('aria-describedby'),
        tabIndex: element.tabIndex,
        tabindexAttribute: element.getAttribute('tabindex'),
        box: {width: rect.width, height: rect.height},
        display: style.display,
        parentDisplay: element.parentElement
          ? getComputedStyle(element.parentElement).display
          : null,
        flexShrink: style.flexShrink,
        radius: style.borderTopLeftRadius,
        background: style.backgroundColor,
        ink: style.color,
        expectedBackground: plate ? resolve(element, `var(${plate})`) : null,
        expectedInk: ink ? resolve(element, `var(${ink})`) : null,
        backdrop: backdrop(element),
        outline: {
          style: style.outlineStyle,
          width: style.outlineWidth,
          color: style.outlineColor,
        },
        animation: {
          name: style.animationName,
          duration: style.animationDuration,
          timing: style.animationTimingFunction,
          iterations: style.animationIterationCount,
          keyframes,
        },
        children: element.children.length,
        wrapper:
          wrapper == null
            ? null
            : {
                hidden: wrapper.getAttribute('aria-hidden'),
                width: wrapper.getBoundingClientRect().width,
                height: wrapper.getBoundingClientRect().height,
                color: getComputedStyle(wrapper).color,
              },
      };
    });
  });
}

type Dot = Awaited<ReturnType<typeof readDots>>[number];

/** Chromium's own accessibility tree: each exposed node's role, name and exposed children. */
async function readAxTree(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  try {
    const {nodes} = (await cdp.send('Accessibility.getFullAXTree')) as {
      nodes: {
        nodeId: string;
        ignored: boolean;
        role?: {value?: string};
        name?: {value?: string};
        childIds?: string[];
      }[];
    };
    const exposed = new Map(
      nodes.filter(node => !node.ignored).map(node => [node.nodeId, node]),
    );
    return [...exposed.values()].map(node => ({
      role: node.role?.value ?? null,
      name: node.name?.value ?? null,
      exposedChildren: (node.childIds ?? []).filter(id => exposed.has(id))
        .length,
    }));
  } finally {
    await cdp.detach();
  }
}

type AxNode = Awaited<ReturnType<typeof readAxTree>>[number];

/** The exposed image node that Chromium names `label`. */
function axImage(tree: AxNode[], label: string) {
  return tree.find(node => node.role === 'image' && node.name === label);
}

/** sRGB relative luminance of a computed `rgb()` or `rgba()` color. */
function luminance(color: string): number {
  const parts = color
    .match(/[\d.]+/g)
    ?.slice(0, 3)
    .map(Number) ?? [0, 0, 0];
  const [r, g, b] = parts.map(value => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** The dot box, target, image role and name, and no tab stop. */
function checkDot(check: Check, dot: Dot, label: string, what: string) {
  check(dot.role === 'img', `${what}: role ${dot.role}`);
  check(dot.label === label, `${what}: name ${dot.label}`);
  check(
    dot.tabindexAttribute == null,
    `${what}: tabindex ${dot.tabindexAttribute}`,
  );
  check(dot.tabIndex === -1, `${what}: in the tab order (${dot.tabIndex})`);
  check(
    dot.box.width === 8 && dot.box.height === 8,
    `${what}: box ${dot.box.width}x${dot.box.height}`,
  );
  // A flex parent blockifies its children, so inline-flex computes to flex.
  const blockified = /flex|grid/.test(dot.parentDisplay ?? '');
  check(
    dot.display === (blockified ? 'flex' : 'inline-flex'),
    `${what}: display ${dot.display} in a ${dot.parentDisplay} parent`,
  );
  check(dot.flexShrink === '0', `${what}: flex-shrink ${dot.flexShrink}`);
  const radius = dot.radius.endsWith('%')
    ? (parseFloat(dot.radius) / 100) * dot.box.width
    : parseFloat(dot.radius);
  check(radius >= dot.box.width / 2, `${what}: radius ${dot.radius}`);
}

const TONES = [
  ['success', 'Positive'],
  ['warning', 'Warning'],
  ['error', 'Negative'],
  ['accent', 'Info'],
  ['neutral', 'Neutral'],
] as const;

const cases: AuditCase[] = [];

function add(
  group: keyof typeof STORIES,
  run: AuditCase['run'],
  options: {
    directions?: ReadonlyArray<Direction>;
    motion?: Motion;
    forcedColors?: boolean;
    modes?: ReadonlyArray<Mode>;
  } = {},
): void {
  for (const mode of options.modes ?? (['light', 'dark'] as const)) {
    for (const direction of options.directions ?? (['ltr'] as const)) {
      cases.push({
        key: `${group}__${mode}__${direction}`,
        group,
        mode,
        theme: 'neutral',
        direction,
        viewport: DESKTOP,
        motion: options.motion ?? 'reduce',
        forcedColors: options.forcedColors ?? false,
        run,
      });
    }
  }
}

// Every tone: an 8px round image named by its label, no tab stop, painted
// from its plate and ink tokens; the three status plates hold 3:1 against the
// page.
add(
  'tones',
  async (page, check, frame) => {
    const dots = await readDots(page);
    check(dots.length === TONES.length, `${dots.length} dots`);
    TONES.forEach(([variant, label], index) => {
      const dot = dots[index];
      if (dot == null) {
        return;
      }
      checkDot(check, dot, label, variant);
      check(dot.variant === variant, `${variant}: data-variant ${dot.variant}`);
      check(
        dot.background === dot.expectedBackground,
        `${variant}: plate ${dot.background}, token ${dot.expectedBackground}`,
      );
      check(
        dot.ink === dot.expectedInk,
        `${variant}: ink ${dot.ink}, token ${dot.expectedInk}`,
      );
      check(dot.children === 0, `${variant}: ${dot.children} children`);
      if (
        variant === 'success' ||
        variant === 'warning' ||
        variant === 'error'
      ) {
        const ratio = contrast(dot.background, dot.backdrop);
        check(
          ratio >= NON_TEXT_CONTRAST,
          `${variant}: plate ${ratio.toFixed(2)}:1 against ${dot.backdrop}`,
        );
      }
    });
    const tree = await readAxTree(page);
    for (const [, label] of TONES) {
      check(
        axImage(tree, label) != null,
        `accessibility tree: no image named "${label}"`,
      );
    }
    const axe = await checkAxe(page, check);
    await frame('rest', {dots, tree, axe});
  },
  {directions: ['ltr', 'rtl']},
);

// Forced colors: the three status dots keep a solid 1px outline.
add(
  'forced',
  async (page, check, frame) => {
    const dots = await readDots(page);
    check(dots.length === TONES.length, `${dots.length} dots`);
    for (const dot of dots) {
      if (
        dot.variant === 'success' ||
        dot.variant === 'warning' ||
        dot.variant === 'error'
      ) {
        check(
          dot.outline.style === 'solid',
          `${dot.variant}: outline ${dot.outline.style}`,
        );
        check(
          dot.outline.width === '1px',
          `${dot.variant}: outline width ${dot.outline.width}`,
        );
      }
    }
    await frame('forced-colors', {dots});
  },
  {forcedColors: true, modes: ['light']},
);

// The pulse runs: opacity 1, 0.5, 1 over 2 seconds, ease-in-out, without end.
add(
  'pulse',
  async (page, check, frame) => {
    const dots = await readDots(page);
    check(dots.length === 3, `${dots.length} dots`);
    for (const dot of dots) {
      const {animation} = dot;
      check(animation.name !== 'none', `${dot.variant}: no animation`);
      check(
        animation.duration === '2s',
        `${dot.variant}: duration ${animation.duration}`,
      );
      check(
        animation.timing === 'ease-in-out',
        `${dot.variant}: timing ${animation.timing}`,
      );
      check(
        animation.iterations === 'infinite',
        `${dot.variant}: iterations ${animation.iterations}`,
      );
      check(
        JSON.stringify(animation.keyframes) ===
          JSON.stringify(['1', '0.5', '1']),
        `${dot.variant}: keyframes ${JSON.stringify(animation.keyframes)}`,
      );
    }
    await frame('pulsing', {dots});
  },
  {motion: 'no-preference', modes: ['light']},
);

// Reduced motion stops the pulse; the dots keep their name and paint.
add('still', async (page, check, frame) => {
  const dots = await readDots(page);
  check(dots.length === 3, `${dots.length} dots`);
  for (const dot of dots) {
    check(
      dot.animation.name === 'none',
      `${dot.variant}: animation ${dot.animation.name}`,
    );
    check(dot.role === 'img' && dot.label != null, `${dot.variant}: unnamed`);
  }
  const axe = await checkAxe(page, check);
  await frame('reduced-motion', {dots, axe});
});

// An icon fills the 8px field, paints in the dot's ink, and stays out of the
// accessibility tree.
add('icon', async (page, check, frame) => {
  const dots = await readDots(page);
  check(dots.length === 2, `${dots.length} dots`);
  for (const [dot, label] of [
    [dots[0], 'Verified'],
    [dots[1], 'Featured'],
  ] as const) {
    if (dot == null) {
      continue;
    }
    checkDot(check, dot, label, label);
    check(dot.children === 1, `${label}: ${dot.children} children`);
    check(dot.wrapper?.hidden === 'true', `${label}: icon not hidden`);
    check(
      dot.wrapper?.width === 8 && dot.wrapper?.height === 8,
      `${label}: icon field ${dot.wrapper?.width}x${dot.wrapper?.height}`,
    );
    check(
      dot.wrapper?.color === dot.expectedInk,
      `${label}: icon ink ${dot.wrapper?.color}, token ${dot.expectedInk}`,
    );
  }
  const tree = await readAxTree(page);
  for (const label of ['Verified', 'Featured']) {
    const node = axImage(tree, label);
    check(node != null, `accessibility tree: no image named "${label}"`);
    check(
      node?.exposedChildren === 0,
      `accessibility tree: "${label}" exposes ${node?.exposedChildren} children`,
    );
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {dots, tree, axe});
});

// A standalone dot with a tooltip keeps its image role and name, is one tab
// stop, and shows the tooltip on hover and on keyboard focus.
add('tooltip', async (page, check, frame) => {
  const dots = await readDots(page);
  check(dots.length === 4, `${dots.length} dots`);
  const labels = ['Online', 'Away', 'Offline', 'Unknown'];
  dots.forEach((dot, index) => {
    check(
      dot.role === 'img' && dot.label === labels[index],
      `${dot.variant}: role ${dot.role}, name ${dot.label}`,
    );
  });
  const tree = await readAxTree(page);
  for (const label of labels) {
    check(
      axImage(tree, label) != null,
      `accessibility tree: no image named "${label}"`,
    );
  }
  const first = page.locator('#storybook-root .astryx-status-dot').first();
  await first.hover();
  const tooltip = page.getByRole('tooltip');
  await tooltip.waitFor({state: 'visible', timeout: 5_000}).catch(() => {});
  const shown = await tooltip.isVisible().catch(() => false);
  const text = shown ? (await tooltip.innerText()).trim() : null;
  check(shown && text === 'Online', `hover: tooltip ${text}`);
  await frame('hover', {dots, tree, tooltip: text});
  await page.mouse.move(0, 0);
  dots.forEach(dot => {
    check(
      dot.tabindexAttribute === '0' && dot.role === 'img',
      `${dot.variant}: tabindex ${dot.tabindexAttribute}, role ${dot.role}`,
    );
  });
  check(
    !tree.some(node => node.role === 'button'),
    'accessibility tree: a dot is exposed as a button',
  );
  await page.locator('body').click({position: {x: 1, y: 1}});
  await page.keyboard.press('Tab');
  // The browser's computed role and name for the focused element, as a
  // screen reader gets them on focus.
  const focused = (await page.locator(':focus').ariaSnapshot()).trim();
  check(focused === '- img "Online"', `Tab: focus on ${focused}`);
  await tooltip.waitFor({state: 'visible', timeout: 5_000}).catch(() => {});
  const onFocus = (await tooltip.isVisible().catch(() => false))
    ? (await tooltip.innerText()).trim()
    : null;
  check(onFocus === 'Online', `focus: tooltip ${onFocus}`);
  await frame('focus', {focused, tooltip: onFocus});
});

// Inside a button, link, or menu item, a dot adds no tab stop and its tooltip
// text joins the control's accessible name in the browser's tree.
add('host', async (page, check, frame) => {
  const dots = await readDots(page);
  check(dots.length === 3, `${dots.length} dots`);
  dots.forEach(dot => {
    check(
      dot.tabindexAttribute == null && dot.role === 'img',
      `${dot.label}: tabindex ${dot.tabindexAttribute}, role ${dot.role}`,
    );
  });
  const tree = await readAxTree(page);
  const named = (role: string, name: string) =>
    tree.some(node => node.role === role && node.name === name);
  check(
    named('button', 'Ana Busy In a meeting'),
    'accessibility tree: no button named "Ana Busy In a meeting"',
  );
  check(
    named('menuitem', 'Ben Online'),
    'accessibility tree: no menu item named "Ben Online"',
  );
  check(
    named('link', 'Cleo Offline Back Monday'),
    'accessibility tree: no link named "Cleo Offline Back Monday"',
  );
  const axe = await checkAxe(page, check);
  await frame('rest', {dots, tree, axe});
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
  const story = STORIES[item.group];
  await page.setViewportSize(item.viewport);
  // The pointer position survives navigation; park it so it cannot hover the
  // next story.
  await page.mouse.move(0, 0);
  await page.emulateMedia({
    colorScheme: item.mode,
    reducedMotion: item.motion,
    forcedColors: item.forcedColors ? 'active' : 'none',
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
      const root = document.querySelector('#storybook-root');
      const box = root?.getBoundingClientRect();
      if (box == null || box.width === 0 || box.height === 0) {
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
      .locator('#storybook-root .astryx-status-dot')
      .first()
      .waitFor({timeout: 15_000});
    await page.waitForFunction(
      () =>
        (window as StorybookPreviewWindow).__STORYBOOK_PREVIEW__?.currentRender
          ?.phase === 'finished',
    );
    await settle(page, item.motion);
    sensors = await pageSensors(page);
    check(!sensors.storybookError, 'storybook error display');
    check(sensors.mode === item.mode, `mode ${sensors.mode}`);
    check(sensors.theme === item.theme, `theme ${sensors.theme}`);
    check(
      sensors.direction === item.direction,
      `direction ${sensors.direction}`,
    );
    check(sensors.dpr === 2, `dpr ${sensors.dpr}`);
    check(sensors.fonts === 'loaded', `fonts ${sensors.fonts}`);
    check(
      sensors.reducedMotion === (item.motion === 'reduce'),
      `reduced motion ${sensors.reducedMotion}`,
    );
    check(
      sensors.forcedColors === item.forcedColors,
      `forced colors ${sensors.forcedColors}`,
    );
    await item.run(page, check, frame);
  } catch (error) {
    check(false, `run threw: ${String(error)}`);
  }
  page.off('pageerror', onError);
  check(pageErrors.length === 0, `page errors: ${pageErrors.join(' | ')}`);
  const receipt = {
    component: 'StatusDot',
    build: storybookSha,
    checkout: checkoutSha,
    story,
    mode: item.mode,
    theme: item.theme,
    direction: item.direction,
    viewport: item.viewport,
    reducedMotion: item.motion,
    forcedColors: item.forcedColors,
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
