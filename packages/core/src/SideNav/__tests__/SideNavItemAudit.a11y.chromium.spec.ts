// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit SideNavItem

/**
 * @file SideNavItemAudit.a11y.chromium.spec.ts
 * @input Exact-head SideNav stories that render SideNavItem rows: links with
 *   end content, a disabled row, whole-row and split collapsible rows, rows
 *   with actions, the collapsed rail with a leaf and a parent, and the three
 *   row sizes, in light and dark and both directions
 * @output Screenshots and fail-closed sensor receipts for the SideNavItem
 *   whole-component audit
 * @position Component-owned Night Watch browser evidence; CI runs it only for
 *   a SideNavItem audit pull request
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

const EVIDENCE = path.resolve('test-results/side-nav-item-audit-evidence');
const STORIES = {
  link: 'core-sidenav--default',
  disabled: 'core-sidenav--disabled-item',
  collapsible: 'core-sidenav--collapsible-items',
  actions: 'core-sidenav--row-actions',
  rail: 'core-sidenav--collapsible-sidebar',
  sizes: 'core-sidenav--item-sizes',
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

/** A row control's semantics, box, paint and focus state. */
async function readControl(control: Locator) {
  return control.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const row = element.closest('.astryx-side-nav-item') ?? element;
    const rowStyle = getComputedStyle(row);
    const icon = element.querySelector('svg');
    const label = Array.from(element.querySelectorAll('span')).find(
      span => span.children.length === 0 && (span.textContent ?? '') !== '',
    );
    const box = (node: Element | null | undefined) => {
      if (node == null) {
        return null;
      }
      const r = node.getBoundingClientRect();
      return {left: r.left, right: r.right, top: r.top, bottom: r.bottom};
    };
    return {
      tag: element.tagName.toLowerCase(),
      name:
        element.getAttribute('aria-label') ??
        (element.textContent ?? '').trim(),
      current: element.getAttribute('aria-current'),
      disabled: element.getAttribute('aria-disabled'),
      nativeDisabled: (element as HTMLButtonElement).disabled ?? false,
      expanded: element.getAttribute('aria-expanded'),
      controls: element.getAttribute('aria-controls'),
      tabIndex: (element as HTMLElement).tabIndex,
      box: {
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
      },
      icon: box(icon),
      label: box(label),
      cursor: style.cursor,
      rowBackground: rowStyle.backgroundColor,
      rowOverlay: rowStyle.backgroundImage,
      outline: {
        style: style.outlineStyle,
        width: style.outlineWidth,
        color: style.outlineColor,
      },
      rowOutline: {
        style: rowStyle.outlineStyle,
        width: rowStyle.outlineWidth,
      },
      focused: document.activeElement === element,
      focusVisible: element.matches(':focus-visible'),
    };
  });
}

type Control = Awaited<ReturnType<typeof readControl>>;

function checkTarget(check: Check, control: Control, what: string) {
  check(
    control.box.width >= 24 && control.box.height >= 24,
    `${what} target ${control.box.width}x${control.box.height}`,
  );
}

function checkRing(check: Check, control: Control, what: string) {
  check(control.focused, `${what} does not have focus`);
  check(control.focusVisible, `${what} focus is not focus-visible`);
  const ring =
    control.outline.style !== 'none'
      ? control.outline
      : {style: control.rowOutline.style, width: control.rowOutline.width};
  check(
    ring.style !== 'none' && Number.parseFloat(ring.width) >= 2,
    `${what} focus outline ${ring.style} ${ring.width}`,
  );
}

/** The icon sits at the inline start of the label. */
function checkIconStart(
  check: Check,
  control: Control,
  direction: Direction,
  what: string,
) {
  if (control.icon == null || control.label == null) {
    check(false, `${what} has no icon or no label`);
    return;
  }
  check(
    direction === 'ltr'
      ? control.icon.right <= control.label.left + 1
      : control.icon.left >= control.label.right - 1,
    `${what} icon is not at the inline start of its label (${direction})`,
  );
}

function painted(rest: Control, other: Control) {
  return (
    rest.rowBackground !== other.rowBackground ||
    rest.rowOverlay !== other.rowOverlay
  );
}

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

async function activeName(page: Page) {
  return page.evaluate(() => {
    const element = document.activeElement;
    if (element == null) {
      return null;
    }
    return (
      element.getAttribute('aria-label') ?? (element.textContent ?? '').trim()
    );
  });
}

async function groupState(page: Page, id: string | null) {
  if (id == null) {
    return null;
  }
  return page.evaluate(groupId => {
    const group = document.getElementById(groupId);
    if (group == null) {
      return null;
    }
    return {
      role: group.getAttribute('role'),
      hidden: group.getAttribute('aria-hidden'),
      inert: group.hasAttribute('inert'),
      height: group.getBoundingClientRect().height,
    };
  }, id);
}

async function tooltipBox(page: Page, text: string) {
  return page.evaluate(label => {
    const tooltip = Array.from(
      document.querySelectorAll('[role="tooltip"]'),
    ).find(node => (node.textContent ?? '').trim() === label);
    if (tooltip == null) {
      return null;
    }
    const r = tooltip.getBoundingClientRect();
    const visible =
      getComputedStyle(tooltip).visibility !== 'hidden' && r.width > 0;
    return {left: r.left, right: r.right, visible, id: tooltip.id};
  }, text);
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

// Links: the selected page, an icon at the inline start, end content inside
// the link, and rest, hover, press and keyboard focus.
add('link', async (page, check, frame, direction) => {
  const dashboard = page.getByRole('link', {name: 'Dashboard'});
  const projects = page.getByRole('link', {name: /^Projects/});
  const selected = await readControl(dashboard);
  check(
    selected.current === 'page',
    `selected aria-current ${selected.current}`,
  );
  checkIconStart(check, selected, direction, 'selected link');
  checkTarget(check, selected, 'selected link');
  const rest = await readControl(projects);
  check(rest.current == null, `unselected aria-current ${rest.current}`);
  check(painted(rest, selected), 'selected row paints like a rest row');
  const badgeInLink = await projects.evaluate(link =>
    Array.from(link.querySelectorAll('*')).some(
      node => node.children.length === 0 && node.textContent === '3',
    ),
  );
  check(badgeInLink, 'end content is not inside the link');
  const axe = await checkAxe(page, check);
  await frame('rest', {selected, rest, badgeInLink, axe});

  await projects.hover();
  await settle(page);
  const hover = await readControl(projects);
  check(painted(rest, hover), 'hover paints nothing');
  await frame('hover', {hover});

  await page.mouse.down();
  await settle(page);
  const pressed = await readControl(projects);
  check(painted(rest, pressed), 'press paints nothing');
  await frame('pressed', {pressed});
  await page.mouse.move(0, 0);
  await page.mouse.up();

  check(await tabTo(page, projects), 'Tab never reaches the link');
  await settle(page);
  const focus = await readControl(projects);
  checkRing(check, focus, 'link');
  await frame('focus-visible', {focus});
});

// A disabled row: focusable, exposed as disabled, no hover paint and the
// default cursor.
add('disabled', async (page, check, frame) => {
  const disabled = page.getByRole('button', {name: 'Analytics (Coming Soon)'});
  const rest = await readControl(disabled);
  check(rest.tag === 'button', `disabled row is a ${rest.tag}`);
  check(rest.disabled === 'true', `aria-disabled ${rest.disabled}`);
  check(!rest.nativeDisabled, 'disabled row drops its tab stop');
  const axe = await checkAxe(page, check);
  await frame('rest', {rest, axe});

  await disabled.hover({force: true});
  await settle(page);
  const hover = await readControl(disabled);
  check(!painted(rest, hover), 'a disabled row paints a hover state');
  check(hover.cursor === 'default', `disabled cursor ${hover.cursor}`);
  await frame('hover', {hover});
  await page.mouse.move(0, 0);

  check(await tabTo(page, disabled), 'Tab never reaches the disabled row');
  await settle(page);
  const focus = await readControl(disabled);
  checkRing(check, focus, 'disabled row');
  const url = page.url();
  await page.keyboard.press('Enter');
  await settle(page);
  const after = await readControl(disabled);
  check(after.focused, 'Enter on a disabled row moved focus');
  check(page.url() === url, 'Enter on a disabled row navigated');
  await frame('focus-visible', {focus});
});

// Collapsible rows: the whole row toggles without a primary action; with
// `href` the link navigates and a separate named toggle owns the disclosure.
add('collapsible', async (page, check, frame) => {
  const wholeRow = page
    .getByRole('button', {name: 'Settings', exact: true})
    .first();
  const open = await readControl(wholeRow);
  check(open.expanded === 'true', `whole row aria-expanded ${open.expanded}`);
  const openGroup = await groupState(page, open.controls);
  check(openGroup?.role === 'group', 'whole row controls no group');
  check(openGroup?.inert === false, 'expanded group is inert');

  const splitLink = page.getByRole('link', {name: 'Settings', exact: true});
  const link = await readControl(splitLink);
  check(link.expanded == null, `split link aria-expanded ${link.expanded}`);
  // The `href` section comes before the `onClick` one, which repeats the label.
  const collapseToggle = page
    .getByRole('button', {name: 'Collapse Settings'})
    .first();
  const toggle = await readControl(collapseToggle);
  check(toggle.expanded === 'true', `toggle aria-expanded ${toggle.expanded}`);
  checkTarget(check, toggle, 'split toggle');
  const toggleGroup = await groupState(page, toggle.controls);
  check(toggleGroup?.role === 'group', 'split toggle controls no group');
  const expandToggle = page.getByRole('button', {name: 'Expand Documents'});
  const closedToggle = await readControl(expandToggle);
  check(
    closedToggle.expanded === 'false',
    `collapsed toggle aria-expanded ${closedToggle.expanded}`,
  );
  const closedGroup = await groupState(page, closedToggle.controls);
  check(
    closedGroup?.inert === true && closedGroup.hidden === 'true',
    'a collapsed group stays reachable',
  );
  const axe = await checkAxe(page, check);
  await frame('rest', {open, link, toggle, closedToggle, axe});

  check(await tabTo(page, wholeRow), 'Tab never reaches the whole row');
  await page.keyboard.press('Enter');
  await settle(page);
  const shut = await readControl(wholeRow);
  check(shut.expanded === 'false', `Enter left aria-expanded ${shut.expanded}`);
  check(shut.focused, 'focus left the whole row after Enter');
  const shutGroup = await groupState(page, shut.controls);
  check(
    shutGroup?.inert === true && shutGroup.hidden === 'true',
    'a collapsed group stays reachable',
  );
  checkRing(check, shut, 'whole row');
  await frame('whole-row-collapsed', {shut, shutGroup});

  check(await tabTo(page, collapseToggle), 'Tab never reaches the toggle');
  await page.keyboard.press('Enter');
  await settle(page);
  const renamed = page.getByRole('button', {name: 'Expand Settings'}).first();
  const flipped = await readControl(renamed);
  check(flipped.expanded === 'false', 'toggle did not collapse its group');
  check(flipped.focused, 'focus left the toggle after Enter');
  checkRing(check, flipped, 'split toggle');
  check(
    (await readControl(splitLink)).expanded == null,
    'the split link took aria-expanded',
  );
  await frame('split-collapsed', {flipped});
});

// Actions: after the primary element and its toggle, before nested rows, and
// never activating the row.
add('actions', async (page, check, frame) => {
  const alpha = page.getByRole('link', {name: 'Project Alpha'});
  check(await tabTo(page, alpha), 'Tab never reaches Project Alpha');
  const order: (string | null)[] = [await activeName(page)];
  for (let step = 0; step < 3; step++) {
    await page.keyboard.press('Tab');
    order.push(await activeName(page));
  }
  check(
    order[1] === 'Collapse Project Alpha' &&
      order[2] === 'Project Alpha actions' &&
      order[3] === 'Session 1',
    `focus order ${order.join(' > ')}`,
  );
  await alpha.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await settle(page);
  const focus = await readControl(alpha);
  checkRing(check, focus, 'link with actions');
  await frame('focus-visible', {order, focus});

  const toggle = page.getByRole('button', {name: 'Collapse Project Alpha'});
  const before = await readControl(toggle);
  const action = page.getByRole('button', {name: 'Project Alpha actions'});
  checkTarget(check, await readControl(action), 'action');
  const url = page.url();
  await action.click();
  await settle(page);
  check(page.url() === url, 'clicking an action navigated');
  check(
    (await readControl(toggle)).expanded === before.expanded,
    'clicking an action toggled the row',
  );
  await frame('action-open', {});
  await page.keyboard.press('Escape');
  await settle(page);
  const axe = await checkAxe(page, check);
  await frame('rest', {axe});
});

// The collapsed rail: a leaf is an icon-only link with its label in a tooltip
// at the inline end; a parent opens a labelled flyout and Escape returns focus.
add('rail', async (page, check, frame, direction) => {
  await page.getByRole('button', {name: 'Collapse sidebar'}).click();
  await page.mouse.move(0, 0);
  await settle(page);

  const leaf = page.getByRole('link', {name: 'Dashboard'});
  check(await tabTo(page, leaf), 'Tab never reaches the collapsed leaf');
  await settle(page);
  const leafState = await readControl(leaf);
  check(leafState.current === 'page', `leaf aria-current ${leafState.current}`);
  check(leafState.label == null, 'the collapsed leaf shows its label text');
  checkTarget(check, leafState, 'collapsed leaf');
  checkRing(check, leafState, 'collapsed leaf');
  const leafTip = await tooltipBox(page, 'Dashboard');
  check(leafTip?.visible === true, 'no tooltip on the focused leaf');
  if (leafTip != null) {
    check(
      direction === 'ltr'
        ? leafTip.left >= leafState.box.right - 1
        : leafTip.right <= leafState.box.left + 1,
      `leaf tooltip is not at the inline end (${direction})`,
    );
  }
  const leafAxe = await checkAxe(page, check);
  await frame('leaf-focus', {leafState, leafTip, axe: leafAxe});

  const parent = page.getByRole('button', {name: 'Settings', exact: true});
  check(await tabTo(page, parent), 'Tab never reaches the collapsed parent');
  await settle(page);
  const parentState = await readControl(parent);
  check(parentState.current == null, 'the collapsed parent has aria-current');
  checkRing(check, parentState, 'collapsed parent');
  const parentTip = await tooltipBox(page, 'Settings');
  check(parentTip?.visible === true, 'no label on the focused parent');
  await frame('parent-focus', {parentState, parentTip});

  await page.keyboard.press('Enter');
  await settle(page);
  const flyout = page.getByRole('dialog', {name: 'Settings submenu'});
  check(
    await flyout.isVisible(),
    'Enter opened no flyout named "Settings submenu"',
  );
  const inside = await flyout.evaluate(node =>
    node.contains(document.activeElement),
  );
  check(inside, 'focus did not move into the flyout');
  const flyoutBox = await flyout.boundingBox();
  if (flyoutBox != null) {
    check(
      direction === 'ltr'
        ? flyoutBox.x >= parentState.box.right - 1
        : flyoutBox.x + flyoutBox.width <= parentState.box.left + 1,
      `flyout is not at the inline end (${direction})`,
    );
  }
  check(
    (await flyout.getByText('Settings', {exact: true}).count()) > 0,
    'flyout has no parent label header',
  );
  check(
    (await flyout.getByRole('link', {name: 'General'}).count()) === 1,
    'flyout does not list the children',
  );
  const openTip = await tooltipBox(page, 'Settings');
  check(
    openTip?.visible !== true,
    'the label tooltip stays over the open flyout',
  );
  const flyoutAxe = await checkAxe(page, check);
  await frame('flyout-open', {flyoutBox, axe: flyoutAxe});

  await page.keyboard.press('Escape');
  await settle(page);
  check(!(await flyout.isVisible()), 'Escape left the flyout open');
  check(
    await parent.evaluate(node => node === document.activeElement),
    'Escape did not return focus to the trigger',
  );
});

// Sizes: `sm`, `md` and `lg` rows grow in that order.
add('sizes', async (page, check, frame) => {
  const heights: number[] = [];
  for (const name of ['Small row', 'Medium row', 'Large row']) {
    const row = page.getByRole('link', {name});
    const state = await readControl(row);
    checkTarget(check, state, name);
    heights.push(state.box.height);
  }
  check(
    heights[0] < heights[1] && heights[1] < heights[2],
    `row heights ${heights.join(' < ')}`,
  );
  const axe = await checkAxe(page, check);
  await frame('rest', {heights, axe});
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
      const boxes = [
        document.querySelector('#storybook-root'),
        ...document.querySelectorAll('[role="dialog"], [role="menu"]'),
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
    await item.run(page, check, frame, item.direction);
  } catch (error) {
    check(false, `run threw: ${String(error)}`);
  }
  page.off('pageerror', onError);
  check(pageErrors.length === 0, `page errors: ${pageErrors.join(' | ')}`);
  const receipt = {
    component: 'SideNavItem',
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
