// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit Skeleton

/**
 * @file SkeletonAudit.a11y.chromium.spec.ts
 * @input Exact-head Skeleton stories: the default block and its radius args,
 *   the shapes and the staggered list, in light and dark, both directions
 *   and the Butter theme, with reduced motion, forced colors and increased
 *   contrast emulated
 * @output Screenshots and fail-closed sensor receipts for the Skeleton
 *   whole-component audit
 * @position Component-owned Night Watch browser evidence; CI runs it only for
 *   a Skeleton audit pull request
 */
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';
import {resetAuditEvidence} from '@astryxdesign/a11y-spec/evidence';

const EVIDENCE = path.resolve('test-results/skeleton-audit-evidence');
const STORIES = {
  default: 'core-skeleton--default',
  radius: 'core-skeleton--default',
  motion: 'core-skeleton--default',
  reduced: 'core-skeleton--default',
  forced: 'core-skeleton--default',
  contrast: 'core-skeleton--default',
  shapes: 'core-skeleton--shapes',
  stagger: 'core-skeleton--staggered-list',
  theme: 'core-skeleton--shapes',
} as const;

type Group = keyof typeof STORIES;
type Mode = 'light' | 'dark';
/** The Storybook default theme, and Butter for the non-default theme case. */
type Theme = 'neutral' | 'butter';
type Direction = 'ltr' | 'rtl';
type Viewport = {width: number; height: number};
type Media = {
  reducedMotion: 'reduce' | 'no-preference';
  forcedColors: 'active' | 'none';
  contrast: 'more' | 'no-preference';
};
type Check = (condition: boolean, message: string) => void;
type FrameSink = (state: string, observed: unknown) => Promise<void>;

type AuditCase = {
  key: string;
  group: Group;
  args: string;
  mode: Mode;
  theme: Theme;
  direction: Direction;
  viewport: Viewport;
  media: Media;
  run: (page: Page, check: Check, frame: FrameSink) => Promise<void>;
};

const DESKTOP = {width: 900, height: 700};
const STILL: Media = {
  reducedMotion: 'reduce',
  forcedColors: 'none',
  contrast: 'no-preference',
};
const MOVING: Media = {...STILL, reducedMotion: 'no-preference'};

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
    const root = document.querySelector('#storybook-root .astryx-skeleton');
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
      moreContrast: matchMedia('(prefers-contrast: more)').matches,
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

/** Every rendered block's attributes, box, paint and animation. */
async function readBlocks(page: Page) {
  return page.evaluate(() => {
    // A probe resolves a token the way the block's own styles resolve it.
    const probe = document.createElement('div');
    // Inside the story's Theme, beside the first block.
    const host =
      document.querySelector('#storybook-root .astryx-skeleton')
        ?.parentElement ?? document.body;
    host.append(probe);
    const resolve = (
      property:
        'backgroundColor' | 'borderTopLeftRadius' | 'transitionDuration',
      value: string,
    ) => {
      probe.style[property] = '';
      probe.style[property] = value;
      return getComputedStyle(probe)[property];
    };
    const tokens = {
      skeleton: resolve('backgroundColor', 'var(--color-skeleton)'),
      textPrimary: resolve('backgroundColor', 'var(--color-text-primary)'),
      grayText: resolve('backgroundColor', 'GrayText'),
      radiusNone: resolve('borderTopLeftRadius', 'var(--radius-none)'),
      radiusInner: resolve('borderTopLeftRadius', 'var(--radius-inner)'),
      radiusElement: resolve('borderTopLeftRadius', 'var(--radius-element)'),
      radiusContainer: resolve(
        'borderTopLeftRadius',
        'var(--radius-container)',
      ),
      radiusFull: resolve('borderTopLeftRadius', 'var(--radius-full)'),
      durationMediumMax: resolve(
        'transitionDuration',
        'var(--duration-medium-max)',
      ),
    };
    const blocks = Array.from(
      document.querySelectorAll<HTMLElement>(
        '#storybook-root .astryx-skeleton',
      ),
    ).map(element => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return {
        tag: element.tagName.toLowerCase(),
        children: element.childNodes.length,
        ariaHidden: element.getAttribute('aria-hidden'),
        box: {
          left: rect.left,
          right: rect.right,
          width: rect.width,
          height: rect.height,
        },
        radius: style.borderTopLeftRadius,
        background: style.backgroundColor,
        opacity: style.opacity,
        animationName: style.animationName,
        animationDuration: style.animationDuration,
        animationDelay: style.animationDelay,
        animationTiming: style.animationTimingFunction,
        animationIterations: style.animationIterationCount,
        animationDirection: style.animationDirection,
      };
    });
    probe.remove();
    return {
      tokens,
      blocks,
    };
  });
}

type Blocks = Awaited<ReturnType<typeof readBlocks>>;

/** A CSS time such as `550ms` or `0.55s`, in milliseconds. */
function ms(value: string): number {
  const time = value.trim();
  return time.endsWith('ms')
    ? Number.parseFloat(time)
    : Number.parseFloat(time) * 1000;
}

/** Chromium's accessibility tree ignores the first block for its aria-hidden. */
async function isHiddenFromAccessibilityTree(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  try {
    const {root} = await cdp.send('DOM.getDocument', {depth: 0});
    const {nodeId} = await cdp.send('DOM.querySelector', {
      nodeId: root.nodeId,
      selector: '#storybook-root .astryx-skeleton',
    });
    const {nodes} = await cdp.send('Accessibility.getPartialAXTree', {
      nodeId,
      fetchRelatives: false,
    });
    // An empty span is also ignored as uninteresting; only the aria-hidden
    // reason proves the attribute does the work.
    return (
      nodes.length > 0 &&
      nodes.every(
        node =>
          node.ignored === true &&
          (node.ignoredReasons ?? []).some(
            reason => reason.name === 'ariaHiddenElement',
          ),
      )
    );
  } finally {
    await cdp.detach();
  }
}

const cases: AuditCase[] = [];

function add(
  group: Group,
  run: AuditCase['run'],
  options: {
    args?: string;
    media?: Media;
    viewport?: Viewport;
    theme?: Theme;
  } = {},
): void {
  for (const mode of ['light', 'dark'] as const) {
    for (const direction of ['ltr', 'rtl'] as const) {
      cases.push({
        key: `${group}__${mode}__${direction}`,
        group,
        args: options.args ?? '',
        mode,
        theme: options.theme ?? 'neutral',
        direction,
        viewport: options.viewport ?? DESKTOP,
        media: options.media ?? STILL,
        run,
      });
    }
  }
}

function only(check: Check, state: Blocks, count: number): boolean {
  check(state.blocks.length === count, `${state.blocks.length} blocks`);
  return state.blocks.length === count;
}

// Default: one childless span, hidden from assistive technology, at its size,
// painting the skeleton color at rest opacity.
add('default', async (page, check, frame) => {
  const state = await readBlocks(page);
  if (!only(check, state, 1)) {
    return;
  }
  const [block] = state.blocks;
  check(block.tag === 'span', `tag ${block.tag}`);
  check(block.children === 0, `${block.children} children`);
  check(block.ariaHidden === 'true', `aria-hidden ${block.ariaHidden}`);
  check(
    await isHiddenFromAccessibilityTree(page),
    'the block is in the accessibility tree',
  );
  check(
    block.box.width === 200 && block.box.height === 20,
    `box ${block.box.width}x${block.box.height}`,
  );
  check(
    block.radius === state.tokens.radiusContainer,
    `radius ${block.radius} vs --radius-container ${state.tokens.radiusContainer}`,
  );
  check(
    block.background === state.tokens.skeleton,
    `paint ${block.background} vs --color-skeleton ${state.tokens.skeleton}`,
  );
  check(block.opacity === '0.25', `opacity ${block.opacity}`);
  const axe = await checkAxe(page, check);
  await frame('rest', {block, tokens: state.tokens, axe});
});

// Radius: each value maps to its token; 3 and 4 share --radius-container.
const RADII = ['none', '0', '1', '2', '3', '4', 'rounded'] as const;
add('radius', async (page, check, frame) => {
  const radii: Record<string, string> = {};
  for (const radius of RADII) {
    const url = page.url().replace(/&args=[^&]*/, '');
    await page.goto(`${url}&args=radius:${radius}`, {waitUntil: 'load'});
    await page.locator('#storybook-root .astryx-skeleton').waitFor();
    await settle(page);
    const state = await readBlocks(page);
    if (!only(check, state, 1)) {
      return;
    }
    radii[radius] = state.blocks[0].radius;
    const expected = {
      none: '0px',
      '0': state.tokens.radiusNone,
      '1': state.tokens.radiusInner,
      '2': state.tokens.radiusElement,
      '3': state.tokens.radiusContainer,
      '4': state.tokens.radiusContainer,
      rounded: state.tokens.radiusFull,
    }[radius];
    check(
      radii[radius] === expected,
      `radius ${radius}: ${radii[radius]} vs ${expected}`,
    );
    if (radius === '1' || radius === 'rounded') {
      await frame(`radius-${radius}`, {radius: radii[radius]});
    }
  }
});

// Motion allowed: the pulse waits 1000 ms, then alternates indefinitely,
// linear, over the medium-max duration.
add(
  'motion',
  async (page, check, frame) => {
    const state = await readBlocks(page);
    if (!only(check, state, 1)) {
      return;
    }
    const [block] = state.blocks;
    check(block.animationName !== 'none', 'no pulse');
    check(
      ms(block.animationDuration) === ms(state.tokens.durationMediumMax),
      `duration ${block.animationDuration} vs --duration-medium-max ${state.tokens.durationMediumMax}`,
    );
    check(ms(block.animationDelay) === 1000, `delay ${block.animationDelay}`);
    check(
      block.animationTiming === 'linear',
      `timing ${block.animationTiming}`,
    );
    check(
      block.animationIterations === 'infinite',
      `iterations ${block.animationIterations}`,
    );
    check(
      block.animationDirection === 'alternate',
      `direction ${block.animationDirection}`,
    );
    await frame('before-pulse', {block, tokens: state.tokens});
    // After the delay the pulse runs and the opacity leaves its rest value.
    await page.waitForTimeout(1250);
    const running = await page.evaluate(() => {
      const element = document.querySelector<HTMLElement>(
        '#storybook-root .astryx-skeleton',
      );
      const animation = element?.getAnimations()[0];
      return {
        playState: animation?.playState ?? null,
        currentTime: Number(animation?.currentTime ?? 0),
        opacity: element == null ? null : getComputedStyle(element).opacity,
      };
    });
    check(running.playState === 'running', `pulse ${running.playState}`);
    check(running.currentTime >= 1000, `pulse time ${running.currentTime}`);
    check(
      running.opacity != null && Number(running.opacity) > 0.25,
      `opacity after the delay ${running.opacity}`,
    );
  },
  {media: MOVING},
);

// Reduced motion: no pulse; the static block stays at rest opacity.
add('reduced', async (page, check, frame) => {
  await page.waitForTimeout(1300);
  const state = await readBlocks(page);
  if (!only(check, state, 1)) {
    return;
  }
  const [block] = state.blocks;
  check(block.animationName === 'none', `pulse ${block.animationName}`);
  check(block.opacity === '0.25', `opacity ${block.opacity}`);
  await frame('after-delay', {block});
});

// Forced colors: GrayText at full opacity with no pulse; with motion allowed
// the pulse still runs.
add(
  'forced',
  async (page, check, frame) => {
    let state = await readBlocks(page);
    if (!only(check, state, 1)) {
      return;
    }
    let [block] = state.blocks;
    check(
      block.background === state.tokens.grayText,
      `paint ${block.background} vs GrayText ${state.tokens.grayText}`,
    );
    check(block.opacity === '1', `opacity ${block.opacity}`);
    await frame('still', {block, tokens: state.tokens});
    await page.emulateMedia({reducedMotion: 'no-preference'});
    await settle(page);
    let sensors = await pageSensors(page);
    check(
      sensors.forcedColors && !sensors.reducedMotion,
      `moving sensors ${JSON.stringify(sensors)}`,
    );
    state = await readBlocks(page);
    [block] = state.blocks;
    check(block.animationName !== 'none', 'no pulse under forced colors');
    check(
      block.background === state.tokens.grayText,
      `moving paint ${block.background}`,
    );
    await page.emulateMedia({reducedMotion: 'reduce', contrast: 'more'});
    await settle(page);
    sensors = await pageSensors(page);
    check(
      sensors.forcedColors && sensors.reducedMotion && sensors.moreContrast,
      `contrast sensors ${JSON.stringify(sensors)}`,
    );
    state = await readBlocks(page);
    [block] = state.blocks;
    check(
      block.background === state.tokens.grayText,
      `increased contrast wins over forced colors: ${block.background}`,
    );
    await frame('with-contrast', {block, sensors});
  },
  {media: {...STILL, forcedColors: 'active'}},
);

// Increased contrast: the fill moves 30% toward the primary text color.
add(
  'contrast',
  async (page, check, frame) => {
    const state = await readBlocks(page);
    if (!only(check, state, 1)) {
      return;
    }
    const [block] = state.blocks;
    const expected = await page.evaluate(
      ([skeleton, text]) => {
        const probe = document.createElement('div');
        probe.style.backgroundColor = `color-mix(in srgb, ${skeleton}, ${text} 30%)`;
        document.body.append(probe);
        const value = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return value;
      },
      [state.tokens.skeleton, state.tokens.textPrimary],
    );
    check(
      block.background === expected,
      `paint ${block.background} vs mix ${expected}`,
    );
    check(
      block.background !== state.tokens.skeleton,
      'increased contrast left the fill unchanged',
    );
    await frame('rest', {block, expected, tokens: state.tokens});
  },
  {media: {...STILL, contrast: 'more'}},
);

// Shapes: rounded, 3, 2 and none, side by side.
add('shapes', async (page, check, frame) => {
  const state = await readBlocks(page);
  if (!only(check, state, 4)) {
    return;
  }
  const radii = state.blocks.map(block => block.radius);
  check(
    radii[0] === state.tokens.radiusFull &&
      radii[1] === state.tokens.radiusContainer &&
      radii[2] === state.tokens.radiusElement &&
      radii[3] === '0px',
    `radii ${radii.join(' ')}`,
  );
  check(
    state.blocks.every(block => block.ariaHidden === 'true'),
    'a block is exposed',
  );
  const axe = await checkAxe(page, check);
  await frame('rest', {radii, axe});
});

// Stagger: each index starts its pulse 100 ms after the previous one.
add(
  'stagger',
  async (page, check, frame) => {
    const state = await readBlocks(page);
    if (!only(check, state, 5)) {
      return;
    }
    const delays = state.blocks.map(block => ms(block.animationDelay));
    check(
      delays.every((delay, index) => delay === 1000 + 100 * index),
      `delays ${delays.join(' ')}`,
    );
    await frame('before-pulse', {delays});
  },
  {media: MOVING},
);

// Non-default theme: Butter's skeleton color and radius tokens reach the
// blocks.
add(
  'theme',
  async (page, check, frame) => {
    const state = await readBlocks(page);
    if (!only(check, state, 4)) {
      return;
    }
    check(
      state.blocks.every(block => block.background === state.tokens.skeleton),
      `paint ${state.blocks.map(block => block.background).join(' ')} vs --color-skeleton ${state.tokens.skeleton}`,
    );
    // The Neutral theme's skeleton color (light, dark) and the base token's
    // (light, dark). Storybook falls back to Neutral for an unknown theme.
    check(
      ![
        'rgb(212, 212, 212)',
        'rgb(82, 82, 82)',
        'rgb(204, 211, 219)',
        'rgb(90, 94, 102)',
      ].includes(state.tokens.skeleton),
      `the skeleton color ${state.tokens.skeleton} is not Butter's`,
    );
    const radii = state.blocks.map(block => block.radius);
    check(
      radii[0] === state.tokens.radiusFull &&
        radii[1] === state.tokens.radiusContainer &&
        radii[2] === state.tokens.radiusElement &&
        radii[3] === '0px',
      `radii ${radii.join(' ')}`,
    );
    const axe = await checkAxe(page, check);
    await frame('rest', {
      radii,
      tokens: state.tokens,
      axe,
    });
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
  await page.setViewportSize(item.viewport);
  await page.mouse.move(0, 0);
  await page.emulateMedia({colorScheme: item.mode, ...item.media});
  const pageErrors: string[] = [];
  const onError = (error: Error) => pageErrors.push(String(error));
  page.on('pageerror', onError);
  const args = item.args === '' ? '' : `&args=${item.args}`;
  const url = `${server.origin}/iframe.html?id=${story}&viewMode=story&globals=colorMode:${item.mode};astryxTheme:${item.theme};direction:${item.direction}${args}`;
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
    // The pulse is cancelled for the capture, so a frame shows the block at
    // its resting opacity.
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
      .locator('#storybook-root .astryx-skeleton')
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
    check(
      sensors.reducedMotion === (item.media.reducedMotion === 'reduce'),
      `reduced motion ${sensors.reducedMotion}`,
    );
    check(
      sensors.forcedColors === (item.media.forcedColors === 'active'),
      `forced colors ${sensors.forcedColors}`,
    );
    check(
      sensors.moreContrast === (item.media.contrast === 'more'),
      `increased contrast ${sensors.moreContrast}`,
    );
    await item.run(page, check, frame);
  } catch (error) {
    check(false, `run threw: ${String(error)}`);
  }
  page.off('pageerror', onError);
  check(pageErrors.length === 0, `page errors: ${pageErrors.join(' | ')}`);
  const receipt = {
    component: 'Skeleton',
    build: storybookSha,
    checkout: checkoutSha,
    story,
    args: item.args,
    mode: item.mode,
    theme: item.theme,
    direction: item.direction,
    viewport: item.viewport,
    media: item.media,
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
