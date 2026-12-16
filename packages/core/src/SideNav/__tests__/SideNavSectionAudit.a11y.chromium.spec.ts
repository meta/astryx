// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit SideNavSection

/**
 * @file SideNavSectionAudit.a11y.chromium.spec.ts
 * @input Exact-head SideNav stories that render SideNavSection groups: visible
 *   headers, a header with end content, a hidden header, the collapsed rail,
 *   and a header with a subtitle, in light and dark and both directions
 * @output Screenshots and fail-closed sensor receipts for the SideNavSection
 *   whole-component audit
 * @position Component-owned Night Watch browser evidence; CI runs it only for
 *   a SideNavSection audit pull request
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

const EVIDENCE = path.resolve('test-results/side-nav-section-audit-evidence');
const STORIES = {
  section: 'core-sidenav--default',
  'end-content': 'core-sidenav--section-end-content',
  hidden: 'core-sidenav--hidden-section-header',
  rail: 'core-sidenav--collapsible-sidebar',
  subtitle: 'core-sidenav--section-subtitle',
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

/** A section's group, title, subtitle and end content, and their boxes. */
async function readSection(page: Page, name: string) {
  const group = page.getByRole('group', {name, exact: true});
  if ((await group.count()) !== 1) {
    return null;
  }
  return group.evaluate(element => {
    const box = (node: Element | null | undefined) => {
      if (node == null) {
        return null;
      }
      const r = node.getBoundingClientRect();
      return {
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      };
    };
    const labelId = element.getAttribute('aria-labelledby');
    const title = labelId == null ? null : document.getElementById(labelId);
    const titleColumn = title?.parentElement ?? null;
    const subtitle =
      titleColumn == null
        ? null
        : (Array.from(titleColumn.children).find(node => node !== title) ??
          null);
    const header = titleColumn?.parentElement ?? null;
    const end =
      header == null
        ? null
        : (Array.from(header.children).find(node => node !== titleColumn) ??
          null);
    const firstItem = element.querySelector('a, button');
    const titleStyle = title == null ? null : getComputedStyle(title);
    return {
      role: element.getAttribute('role'),
      targeted: element.classList.contains('astryx-side-nav-section'),
      title: (title?.textContent ?? '').trim(),
      titleBox: box(title),
      titleColor: titleStyle?.color ?? null,
      titleSize: titleStyle?.fontSize ?? null,
      subtitle: (subtitle?.textContent ?? '').trim(),
      subtitleBox: box(subtitle),
      endBox: box(end),
      endText: (end?.textContent ?? '').trim(),
      firstItemBox: box(firstItem),
      groupBox: box(element),
    };
  });
}

type Section = NonNullable<Awaited<ReturnType<typeof readSection>>>;

/** A visually hidden header is clipped to at most one pixel. */
function isHidden(section: Section) {
  const b = section.titleBox;
  return b == null || b.width <= 1 || b.height <= 1;
}

function checkVisibleHeader(check: Check, section: Section, what: string) {
  check(section.role === 'group', `${what} role ${section.role}`);
  check(section.targeted, `${what} has no side-nav-section target`);
  check(!isHidden(section), `${what} header is hidden`);
  if (section.titleBox != null && section.firstItemBox != null) {
    check(
      section.titleBox.bottom <= section.firstItemBox.top + 1,
      `${what} header is not above its items`,
    );
  } else {
    check(false, `${what} has no title box or no item`);
  }
}

/** End content sits at the inline end of the title. */
function checkEndAfterTitle(
  check: Check,
  section: Section,
  direction: Direction,
  what: string,
) {
  if (section.endBox == null || section.titleBox == null) {
    check(false, `${what} has no end content or no title`);
    return;
  }
  check(
    direction === 'ltr'
      ? section.endBox.left >= section.titleBox.right - 1
      : section.endBox.right <= section.titleBox.left + 1,
    `${what} end content is not at the inline end of the title (${direction})`,
  );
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

// Visible headers: each section is a group named by its title, which sits
// above its items.
add('section', async (page, check, frame) => {
  const main = await readSection(page, 'Main');
  const documents = await readSection(page, 'Documents');
  check(main != null, 'no group named "Main"');
  check(documents != null, 'no group named "Documents"');
  if (main != null) {
    checkVisibleHeader(check, main, 'Main');
  }
  if (documents != null) {
    checkVisibleHeader(check, documents, 'Documents');
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {main, documents, axe});
});

// End content: after the title, at the inline end of the header.
add('end-content', async (page, check, frame, direction) => {
  const projects = await readSection(page, 'Projects');
  check(projects != null, 'no group named "Projects"');
  if (projects != null) {
    checkVisibleHeader(check, projects, 'Projects');
    check(projects.endText === '12', `end content "${projects.endText}"`);
    checkEndAfterTitle(check, projects, direction, 'Projects');
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {projects, axe});
});

// A hidden header: not painted, still the group's name.
add('hidden', async (page, check, frame) => {
  const main = await readSection(page, 'Main navigation');
  check(main != null, 'the hidden header does not name the group');
  if (main != null) {
    check(main.role === 'group', `role ${main.role}`);
    check(isHidden(main), 'the hidden header is painted');
    check(main.title === 'Main navigation', `title "${main.title}"`);
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {main, axe});
});

// The collapsed rail: every header is hidden and still names its group.
add('rail', async (page, check, frame) => {
  const expanded = await readSection(page, 'Main');
  check(
    expanded != null && !isHidden(expanded),
    'the expanded rail hides the header',
  );
  await page.getByRole('button', {name: 'Collapse sidebar'}).click();
  await page.mouse.move(0, 0);
  await settle(page);
  for (const name of ['Main', 'Settings']) {
    const section = await readSection(page, name);
    check(section != null, `collapsed rail: no group named "${name}"`);
    if (section != null) {
      check(
        isHidden(section),
        `collapsed rail: the "${name}" header is painted`,
      );
    }
  }
  const axe = await checkAxe(page, check);
  await frame('collapsed', {axe});
});

// Title, subtitle and end content together.
add('subtitle', async (page, check, frame, direction) => {
  const recent = await readSection(page, 'Recent');
  check(recent != null, 'no group named "Recent"');
  if (recent != null) {
    checkVisibleHeader(check, recent, 'Recent');
    check(recent.subtitle === 'Last 7 days', `subtitle "${recent.subtitle}"`);
    if (recent.subtitleBox != null && recent.titleBox != null) {
      check(
        recent.subtitleBox.top >= recent.titleBox.bottom - 1,
        'the subtitle is not below the title',
      );
      check(
        direction === 'ltr'
          ? Math.abs(recent.subtitleBox.left - recent.titleBox.left) <= 1
          : Math.abs(recent.subtitleBox.right - recent.titleBox.right) <= 1,
        `the subtitle does not share the title's inline start (${direction})`,
      );
    } else {
      check(false, 'no subtitle box');
    }
    checkEndAfterTitle(check, recent, direction, 'Recent');
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {recent, axe});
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
    component: 'SideNavSection',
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
