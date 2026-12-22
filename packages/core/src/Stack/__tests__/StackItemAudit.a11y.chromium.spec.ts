// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit StackItem

/**
 * @file StackItemAudit.a11y.chromium.spec.ts
 * @input Exact-head Stack stories with StackItem children: static and fill
 *   items, equal fill items, and cross-axis self-alignment, in light and dark
 *   and both directions
 * @output Screenshots and fail-closed sensor receipts for the StackItem
 *   whole-component audit
 * @position Component-owned browser evidence for the StackItem audit; CI runs
 *   it only for a StackItem audit pull request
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

const EVIDENCE = path.resolve('test-results/stack-item-audit-evidence');
const STORIES = {
  fill: 'core-stack--stack-item-fill-size',
  equal: 'core-stack--stack-item-equal-fill',
  cross: 'core-stack--stack-item-cross-align-self',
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
    const root = document.querySelector('#storybook-root .astryx-stack-item');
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

/** The first stack in the story root, the space inside it, and its items. */
async function readLayout(page: Page) {
  return page.evaluate(() => {
    const stack = document.querySelector<HTMLElement>(
      '#storybook-root .astryx-stack',
    );
    if (stack == null) {
      return null;
    }
    const box = (r: DOMRect) => ({
      left: r.left,
      right: r.right,
      top: r.top,
      bottom: r.bottom,
      width: r.width,
      height: r.height,
    });
    const style = getComputedStyle(stack);
    const rect = stack.getBoundingClientRect();
    const inner = {
      left:
        rect.left +
        parseFloat(style.borderLeftWidth) +
        parseFloat(style.paddingLeft),
      right:
        rect.right -
        parseFloat(style.borderRightWidth) -
        parseFloat(style.paddingRight),
      top:
        rect.top +
        parseFloat(style.borderTopWidth) +
        parseFloat(style.paddingTop),
      bottom:
        rect.bottom -
        parseFloat(style.borderBottomWidth) -
        parseFloat(style.paddingBottom),
    };
    const items = Array.from(stack.children).map(child => {
      const element = child as HTMLElement;
      const itemStyle = getComputedStyle(element);
      // The width the item takes with no flex sizing: a hidden copy that the
      // stack does not lay out.
      const copy = element.cloneNode(true) as HTMLElement;
      copy.style.position = 'absolute';
      copy.style.visibility = 'hidden';
      copy.style.width = 'max-content';
      stack.appendChild(copy);
      const naturalWidth = copy.getBoundingClientRect().width;
      copy.remove();
      return {
        isItem: element.classList.contains('astryx-stack-item'),
        size: element.getAttribute('data-size'),
        role: element.getAttribute('role'),
        tabIndex: element.getAttribute('tabindex'),
        flexGrow: itemStyle.flexGrow,
        flexShrink: itemStyle.flexShrink,
        minWidth: itemStyle.minWidth,
        minHeight: itemStyle.minHeight,
        alignSelf: itemStyle.alignSelf,
        box: box(element.getBoundingClientRect()),
        naturalWidth,
      };
    });
    return {
      columnGap: parseFloat(style.columnGap),
      inner,
      items,
    };
  });
}

type Layout = NonNullable<Awaited<ReturnType<typeof readLayout>>>;
type Item = Layout['items'][number];

const near = (a: number, b: number) => Math.abs(a - b) <= SLACK;

/**
 * Every child is a StackItem. It adds no role or tab stop and resets its
 * minimum size to zero. The story has exactly `count` items.
 */
function checkItems(check: Check, layout: Layout, count: number, what: string) {
  check(
    layout.items.length === count,
    `${what}: ${layout.items.length} items, expected ${count}`,
  );
  layout.items.forEach((item, index) => {
    check(item.isItem, `${what}: child ${index} has no stack-item target`);
    check(item.role == null, `${what}: item ${index} role ${item.role}`);
    check(
      item.tabIndex == null,
      `${what}: item ${index} tabindex ${item.tabIndex}`,
    );
    check(
      item.minWidth === '0px',
      `${what}: item ${index} min-width ${item.minWidth}`,
    );
    check(
      item.minHeight === '0px',
      `${what}: item ${index} min-height ${item.minHeight}`,
    );
  });
}

/** The items follow each other in the reading direction, one gap apart, from the inline start. */
function checkRow(
  check: Check,
  layout: Layout,
  direction: Direction,
  what: string,
) {
  const items = layout.items;
  const first = items[0];
  check(
    first != null &&
      (direction === 'ltr'
        ? near(first.box.left, layout.inner.left)
        : near(first.box.right, layout.inner.right)),
    `${what}: the first item is not at the inline start (${direction})`,
  );
  for (let i = 1; i < items.length; i++) {
    const [prev, next] = [items[i - 1].box, items[i].box];
    const gap =
      direction === 'ltr' ? next.left - prev.right : prev.left - next.right;
    check(
      near(gap, layout.columnGap),
      `${what}: item ${i} is ${gap}px after, gap ${layout.columnGap}`,
    );
  }
}

const spaceWidth = (layout: Layout) => layout.inner.right - layout.inner.left;
const spaceHeight = (layout: Layout) => layout.inner.bottom - layout.inner.top;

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

// Static, fill, static: the static items keep their natural width and the
// fill item takes the rest of the row.
add('fill', async (page, check, frame, direction) => {
  const layout = await readLayout(page);
  check(layout != null, 'no stack');
  if (layout != null) {
    checkItems(check, layout, 3, 'fill');
    checkRow(check, layout, direction, 'fill');
    const [start, fill, end] = layout.items as (Item | undefined)[];
    if (start != null && fill != null && end != null) {
      check(
        start.size === 'static' &&
          fill.size === 'fill' &&
          end.size === 'static',
        `data-size ${start.size}, ${fill.size}, ${end.size}`,
      );
      for (const [item, what] of [
        [start, 'start'],
        [end, 'end'],
      ] as const) {
        check(item.flexGrow === '0', `${what}: flex-grow ${item.flexGrow}`);
        check(
          item.flexShrink === '0',
          `${what}: flex-shrink ${item.flexShrink}`,
        );
        check(
          near(item.box.width, item.naturalWidth),
          `${what}: width ${item.box.width}, natural width ${item.naturalWidth}`,
        );
      }
      check(fill.flexGrow === '1', `fill: flex-grow ${fill.flexGrow}`);
      const rest =
        spaceWidth(layout) -
        start.box.width -
        end.box.width -
        2 * layout.columnGap;
      check(
        near(fill.box.width, rest),
        `fill: width ${fill.box.width}, the rest is ${rest}`,
      );
      check(
        fill.box.width > start.box.width,
        'fill: not wider than a static item',
      );
    }
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {layout, axe});
});

// Three fill items share the row equally.
add('equal', async (page, check, frame, direction) => {
  const layout = await readLayout(page);
  check(layout != null, 'no stack');
  if (layout != null) {
    checkItems(check, layout, 3, 'equal');
    checkRow(check, layout, direction, 'equal');
    const share =
      (spaceWidth(layout) - (layout.items.length - 1) * layout.columnGap) /
      layout.items.length;
    layout.items.forEach((item, index) => {
      check(item.size === 'fill', `item ${index} data-size ${item.size}`);
      check(
        near(item.box.width, share),
        `item ${index} width ${item.box.width}, share ${share}`,
      );
    });
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {layout, axe});
});

// crossAlignSelf start, center, end and stretch place each item on the block
// axis of a horizontal stack; the row order mirrors in right-to-left.
add('cross', async (page, check, frame, direction) => {
  const layout = await readLayout(page);
  check(layout != null, 'no stack');
  if (layout != null) {
    checkItems(check, layout, 4, 'cross');
    checkRow(check, layout, direction, 'cross');
    const [start, center, end, stretch] = layout.items as (Item | undefined)[];
    const {inner} = layout;
    if (start != null) {
      check(
        start.alignSelf === 'flex-start',
        `start: align-self ${start.alignSelf}`,
      );
      check(
        near(start.box.top, inner.top),
        `start: top ${start.box.top}, inner ${inner.top}`,
      );
      check(
        start.box.height < spaceHeight(layout) - SLACK,
        'start: fills the cross axis',
      );
    }
    if (center != null) {
      check(
        center.alignSelf === 'center',
        `center: align-self ${center.alignSelf}`,
      );
      const mid = (inner.top + inner.bottom) / 2;
      check(
        near((center.box.top + center.box.bottom) / 2, mid),
        'center: not centred',
      );
    }
    if (end != null) {
      check(end.alignSelf === 'flex-end', `end: align-self ${end.alignSelf}`);
      check(
        near(end.box.bottom, inner.bottom),
        `end: bottom ${end.box.bottom}, inner ${inner.bottom}`,
      );
    }
    if (stretch != null) {
      check(
        stretch.alignSelf === 'stretch',
        `stretch: align-self ${stretch.alignSelf}`,
      );
      check(
        near(stretch.box.height, spaceHeight(layout)),
        `stretch: height ${stretch.box.height}`,
      );
    }
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {layout, axe});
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
      .locator('#storybook-root .astryx-stack-item')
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
    component: 'StackItem',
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
