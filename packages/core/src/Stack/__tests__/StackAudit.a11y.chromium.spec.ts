// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit Stack

/**
 * @file StackAudit.a11y.chromium.spec.ts
 * @input Exact-head Stack stories: a vertical and a horizontal stack, vertical
 *   alignment, per-edge padding, wrapping, and a scrolling stack, in light and
 *   dark and both directions
 * @output Screenshots and fail-closed sensor receipts for the Stack
 *   whole-component audit
 * @position Component-owned Night Watch browser evidence; CI runs it only for
 *   a Stack audit pull request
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

const EVIDENCE = path.resolve('test-results/stack-audit-evidence');
const STORIES = {
  vertical: 'core-stack--default',
  horizontal: 'core-stack--horizontal',
  alignment: 'core-stack--vertical-alignments',
  padding: 'core-stack--padding-per-edge',
  wrap: 'core-stack--wrapping',
  scroll: 'core-stack--scrollable',
} as const;

type Mode = 'light' | 'dark';
/** Every case runs in the Storybook default theme. */
type Theme = 'neutral';
type Direction = 'ltr' | 'rtl';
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
  run: (
    page: Page,
    check: Check,
    frame: FrameSink,
    direction: Direction,
  ) => Promise<void>;
};

const DESKTOP = {width: 900, height: 700};
/** Rounding slack for a layout read, in CSS pixels. */
const SLACK = 1;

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
    const root = document.querySelector('#storybook-root .astryx-stack');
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

/** Every stack in the story root: its computed layout and its children's boxes. */
async function readStacks(page: Page) {
  return page.evaluate(() =>
    Array.from(
      document.querySelectorAll<HTMLElement>('#storybook-root .astryx-stack'),
    ).map(element => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      const box = (r: DOMRect) => ({
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      });
      return {
        direction: element.getAttribute('data-direction'),
        role: element.getAttribute('role'),
        tabIndex: element.getAttribute('tabindex'),
        display: style.display,
        flexDirection: style.flexDirection,
        flexWrap: style.flexWrap,
        overflowY: style.overflowY,
        rowGap: parseFloat(style.rowGap),
        columnGap: parseFloat(style.columnGap),
        padding: {
          left: parseFloat(style.paddingLeft),
          right: parseFloat(style.paddingRight),
          top: parseFloat(style.paddingTop),
          bottom: parseFloat(style.paddingBottom),
        },
        border: {
          left: parseFloat(style.borderLeftWidth),
          right: parseFloat(style.borderRightWidth),
          top: parseFloat(style.borderTopWidth),
        },
        scroll: {
          scrollHeight: element.scrollHeight,
          clientHeight: element.clientHeight,
        },
        box: box(rect),
        children: Array.from(element.children).map(child =>
          box(child.getBoundingClientRect()),
        ),
        spacing: (() => {
          const probe = document.createElement('div');
          element.appendChild(probe);
          const read = (step: string) => {
            probe.style.width = `var(--spacing-${step})`;
            return probe.getBoundingClientRect().width;
          };
          const values = {
            '1': read('1'),
            '2': read('2'),
            '6': read('6'),
          };
          probe.remove();
          return values;
        })(),
      };
    }),
  );
}

type StackRead = Awaited<ReturnType<typeof readStacks>>[number];

const near = (a: number, b: number) => Math.abs(a - b) <= SLACK;

/** The children follow each other on the main axis, one gap apart. */
function checkFlow(
  check: Check,
  stack: StackRead,
  direction: Direction,
  what: string,
) {
  const kids = stack.children;
  check(kids.length >= 2, `${what}: ${kids.length} children`);
  for (let i = 1; i < kids.length; i++) {
    const [prev, next] = [kids[i - 1], kids[i]];
    if (stack.flexDirection === 'column') {
      check(
        near(next.top - prev.bottom, stack.rowGap),
        `${what}: child ${i} is ${next.top - prev.bottom}px below, gap ${stack.rowGap}`,
      );
    } else {
      const gap =
        direction === 'ltr' ? next.left - prev.right : prev.left - next.right;
      check(
        near(gap, stack.columnGap),
        `${what}: child ${i} is ${gap}px after (${direction}), gap ${stack.columnGap}`,
      );
    }
  }
}

function checkNoSemantics(check: Check, stack: StackRead, what: string) {
  check(stack.display === 'flex', `${what}: display ${stack.display}`);
  check(stack.role == null, `${what}: role ${stack.role}`);
  check(stack.tabIndex == null, `${what}: tabindex ${stack.tabIndex}`);
}

const cases: AuditCase[] = [];

function add(group: keyof typeof STORIES, run: AuditCase['run']): void {
  for (const mode of ['light', 'dark'] as const) {
    for (const direction of ['ltr', 'rtl'] as const) {
      cases.push({
        key: `${group}__${mode}__${direction}`,
        group,
        mode,
        theme: 'neutral',
        direction,
        viewport: DESKTOP,
        run,
      });
    }
  }
}

// A vertical stack: a column whose children sit one gap apart.
add('vertical', async (page, check, frame, direction) => {
  const [stack] = await readStacks(page);
  check(stack != null, 'no stack');
  if (stack != null) {
    checkNoSemantics(check, stack, 'vertical');
    check(stack.direction === 'vertical', `data-direction ${stack.direction}`);
    check(stack.flexDirection === 'column', `flex ${stack.flexDirection}`);
    check(near(stack.rowGap, stack.spacing['2']), `gap ${stack.rowGap}`);
    checkFlow(check, stack, direction, 'vertical');
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {stack, axe});
});

// A horizontal stack: a row that starts at the inline start.
add('horizontal', async (page, check, frame, direction) => {
  const [stack] = await readStacks(page);
  check(stack != null, 'no stack');
  if (stack != null) {
    checkNoSemantics(check, stack, 'horizontal');
    check(stack.flexDirection === 'row', `flex ${stack.flexDirection}`);
    const first = stack.children[0];
    check(
      first != null &&
        (direction === 'ltr'
          ? near(first.left, stack.box.left + stack.padding.left)
          : near(first.right, stack.box.right - stack.padding.right)),
      `the first child is not at the inline start (${direction})`,
    );
    checkFlow(check, stack, direction, 'horizontal');
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {stack, axe});
});

// Vertical hAlign: start, center and end place the children on the cross axis,
// mirrored in right-to-left.
add('alignment', async (page, check, frame, direction) => {
  const stacks = await readStacks(page);
  check(stacks.length >= 3, `${stacks.length} stacks`);
  const [start, center, end] = stacks;
  const inner = (s: StackRead) => ({
    left: s.box.left + s.border.left + s.padding.left,
    right: s.box.right - s.border.right - s.padding.right,
  });
  // A stretched child sits at the start, the centre and the end at once, so
  // each child must also be narrower than the space inside its stack.
  const checkNarrow = (s: StackRead, what: string) => {
    const space = inner(s).right - inner(s).left;
    for (const kid of s.children) {
      check(kid.width < space - SLACK, `${what}: a child fills the stack`);
    }
  };
  for (const [s, what] of [
    [start, 'start'],
    [center, 'center'],
    [end, 'end'],
  ] as const) {
    if (s != null) {
      checkNarrow(s, what);
    }
  }
  if (start != null) {
    for (const kid of start.children) {
      check(
        direction === 'ltr'
          ? near(kid.left, inner(start).left)
          : near(kid.right, inner(start).right),
        `start: a child is not at the inline start (${direction})`,
      );
    }
  }
  if (center != null) {
    const mid = (inner(center).left + inner(center).right) / 2;
    for (const kid of center.children) {
      check(
        near((kid.left + kid.right) / 2, mid),
        'center: a child is not centred',
      );
    }
  }
  if (end != null) {
    for (const kid of end.children) {
      check(
        direction === 'ltr'
          ? near(kid.right, inner(end).right)
          : near(kid.left, inner(end).left),
        `end: a child is not at the inline end (${direction})`,
      );
    }
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {stacks, axe});
});

// Per-edge padding: padding 6, block start 1, inline end 2; the inline end is
// on the right in left-to-right and on the left in right-to-left.
add('padding', async (page, check, frame, direction) => {
  const [stack] = await readStacks(page);
  check(stack != null, 'no stack');
  if (stack != null) {
    const {spacing, padding} = stack;
    const inlineEnd = direction === 'ltr' ? padding.right : padding.left;
    const inlineStart = direction === 'ltr' ? padding.left : padding.right;
    check(near(padding.top, spacing['1']), `block start ${padding.top}`);
    check(near(padding.bottom, spacing['6']), `block end ${padding.bottom}`);
    check(near(inlineEnd, spacing['2']), `inline end ${inlineEnd}`);
    check(near(inlineStart, spacing['6']), `inline start ${inlineStart}`);
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {stack, axe});
});

// Wrapping: a horizontal stack too narrow for its children breaks the row.
add('wrap', async (page, check, frame) => {
  const [stack] = await readStacks(page);
  check(stack != null, 'no stack');
  if (stack != null) {
    check(stack.flexWrap === 'wrap', `flex-wrap ${stack.flexWrap}`);
    const tops = new Set(stack.children.map(kid => Math.round(kid.top)));
    check(tops.size >= 2, `children sit on ${tops.size} row(s)`);
    const left = stack.box.left + stack.border.left + stack.padding.left;
    const right = stack.box.right - stack.border.right - stack.padding.right;
    for (const kid of stack.children) {
      check(
        kid.left >= left - SLACK && kid.right <= right + SLACK,
        'a child overflows the space inside the stack',
      );
    }
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {stack, axe});
});

// A scrolling stack scrolls its own overflow.
add('scroll', async (page, check, frame) => {
  const [stack] = await readStacks(page);
  check(stack != null, 'no stack');
  if (stack != null) {
    check(stack.overflowY === 'auto', `overflow ${stack.overflowY}`);
    check(near(stack.box.height, 160), `height ${stack.box.height}`);
    check(
      stack.scroll.scrollHeight > stack.scroll.clientHeight,
      'the stack does not overflow',
    );
  }
  const scrolled = await page.evaluate(() => {
    const element = document.querySelector<HTMLElement>(
      '#storybook-root .astryx-stack',
    );
    if (element == null) {
      return null;
    }
    element.scrollTop = 40;
    return element.scrollTop;
  });
  check(scrolled != null && scrolled > 0, `scrollTop ${scrolled}`);
  const axe = await checkAxe(page, check);
  await frame('scrolled', {stack, scrolled, axe});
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
      .locator('#storybook-root .astryx-stack')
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
    check(sensors.theme === item.theme, `theme ${sensors.theme}`);
    check(
      sensors.direction === item.direction,
      `direction ${sensors.direction}`,
    );
    check(sensors.dpr === 2, `dpr ${sensors.dpr}`);
    check(sensors.fonts === 'loaded', `fonts ${sensors.fonts}`);
    check(sensors.reducedMotion, 'reduced motion is not set');
    check(!sensors.forcedColors, 'forced colors are active');
    await item.run(page, check, frame, item.direction);
  } catch (error) {
    check(false, `run threw: ${String(error)}`);
  }
  page.off('pageerror', onError);
  check(pageErrors.length === 0, `page errors: ${pageErrors.join(' | ')}`);
  const receipt = {
    component: 'Stack',
    build: storybookSha,
    checkout: checkoutSha,
    story,
    mode: item.mode,
    theme: item.theme,
    direction: item.direction,
    viewport: item.viewport,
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
