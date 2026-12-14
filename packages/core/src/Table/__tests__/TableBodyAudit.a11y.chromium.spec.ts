// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit TableBody

/**
 * @file TableBodyAudit.a11y.chromium.spec.ts
 * @input The exact-head Core/Table children-mode stories in a built
 *   Storybook, in light and dark and right to left, and the narrow story on a
 *   phone
 * @output Screenshots and fail-closed sensor receipts for the TableBody
 *   whole-component audit
 * @position Component-owned browser evidence for the TableBody audit; CI runs
 *   it only for a TableBody audit pull request
 */
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import {
  expect,
  test,
  type BrowserContext,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';
import {resetAuditEvidence} from '@astryxdesign/a11y-spec/evidence';

const EVIDENCE = path.resolve('test-results/table-body-audit-evidence');
const STORIES = {
  children: 'core-table--children-mode',
  narrow: 'core-table--children-mode-narrow',
} as const;

type Mode = 'light' | 'dark';
type Direction = 'ltr' | 'rtl';
type Device = 'desktop' | 'phone';
type Check = (condition: boolean, message: string) => void;

type AuditCase = {
  key: string;
  story: keyof typeof STORIES;
  mode: Mode;
  direction: Direction;
  device: Device;
};

const ROOT = '#storybook-root';
const VIEWPORTS: Record<Device, {width: number; height: number}> = {
  desktop: {width: 1180, height: 900},
  phone: {width: 390, height: 844},
};

test.describe.configure({retries: 0});

let OUTPUT = EVIDENCE;
let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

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
    const table = document.querySelector('#storybook-root table');
    return {
      theme: document
        .querySelector('[data-astryx-theme]')
        ?.getAttribute('data-astryx-theme'),
      mode:
        document.documentElement.getAttribute('data-theme') ??
        document.documentElement.style.getPropertyValue('color-scheme'),
      direction: table == null ? null : getComputedStyle(table).direction,
      viewport: {width: innerWidth, height: innerHeight},
      dpr: devicePixelRatio,
      coarse: matchMedia('(pointer: coarse)').matches,
      fonts: document.fonts.status,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      storybookError: document.body.classList.contains('sb-show-errordisplay'),
    };
  });
}

/**
 * Each table's sections: the tag of every child of the table, and for each
 * body section its class, role and inline style, and whether every one of its
 * children is a row.
 */
async function readSections(page: Page) {
  return page.locator(`${ROOT} table`).evaluateAll(tables =>
    tables.map(table => ({
      children: Array.from(table.children).map(child => child.tagName),
      bodies: Array.from(table.querySelectorAll(':scope > tbody')).map(
        body => ({
          classes: Array.from(body.classList),
          role: body.getAttribute('role'),
          style: body.getAttribute('style'),
          rows: body.children.length,
          onlyRows: Array.from(body.children).every(
            child => child.tagName === 'TR',
          ),
        }),
      ),
    })),
  );
}

async function checkAxe(page: Page, check: Check) {
  const results = await new AxeBuilder({page})
    .include('body')
    .exclude('#storybook-docs')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const violations = results.violations.flatMap(violation =>
    violation.nodes.map(node => `${violation.id} ${node.target.join(' ')}`),
  );
  check(violations.length === 0, `axe: ${violations.join(' | ')}`);
  check(results.passes.length > 0, 'axe checked nothing');
  return {violations, passes: results.passes.length};
}

async function checkPage(page: Page, check: Check) {
  const tables = await readSections(page);
  check(tables.length > 0, 'no table');
  for (const [index, table] of tables.entries()) {
    check(
      !table.children.includes('TR'),
      `table ${index + 1} holds a row outside a section: ${table.children.join(',')}`,
    );
    check(
      table.bodies.length === 1,
      `table ${index + 1} bodies ${table.bodies.length}`,
    );
    for (const body of table.bodies) {
      check(
        body.classes.includes('astryx-table-body'),
        `table ${index + 1} body classes ${body.classes.join(' ')}`,
      );
      check(body.role == null, `table ${index + 1} body role ${body.role}`);
      check(body.style == null, `table ${index + 1} body style ${body.style}`);
      check(
        body.rows > 0 && body.onlyRows,
        `table ${index + 1} body rows ${body.rows}, only rows ${body.onlyRows}`,
      );
    }
  }
  // Each table section is a row group in the accessibility tree.
  const groups = await page.locator(ROOT).getByRole('rowgroup').count();
  const sections = await page
    .locator(
      `${ROOT} table > thead, ${ROOT} table > tbody, ${ROOT} table > tfoot`,
    )
    .count();
  check(groups === sections, `row groups ${groups}, sections ${sections}`);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  );
  const axe = await checkAxe(page, check);
  return {tables, groups, sections, overflow, axe};
}

const cases: AuditCase[] = [];
for (const mode of ['light', 'dark'] as const) {
  cases.push(
    {
      key: `children__${mode}__ltr`,
      story: 'children',
      mode,
      direction: 'ltr',
      device: 'desktop',
    },
    {
      key: `narrow__${mode}__phone`,
      story: 'narrow',
      mode,
      direction: 'ltr',
      device: 'phone',
    },
  );
}
cases.push({
  key: 'children__light__rtl',
  story: 'children',
  mode: 'light',
  direction: 'rtl',
  device: 'desktop',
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

async function runCase(context: BrowserContext, item: AuditCase) {
  const story = STORIES[item.story];
  const viewport = VIEWPORTS[item.device];
  const page = await context.newPage();
  await page.setViewportSize(viewport);
  await page.emulateMedia({colorScheme: item.mode, reducedMotion: 'reduce'});
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(String(error)));
  const failures: string[] = [];
  const check: Check = (condition, message) => {
    if (!condition) {
      failures.push(message);
    }
  };
  let sensors: Awaited<ReturnType<typeof pageSensors>> | null = null;
  let observed: unknown = null;
  let frame: {file: string; sha256: string} | null = null;
  try {
    await page.goto(
      `${server.origin}/iframe.html?id=${story}&viewMode=story&globals=colorMode:${item.mode};astryxTheme:neutral;direction:${item.direction}`,
      {waitUntil: 'load'},
    );
    await page.locator(`${ROOT} table`).first().waitFor({timeout: 15_000});
    await page.waitForFunction(
      () =>
        (window as StorybookPreviewWindow).__STORYBOOK_PREVIEW__?.currentRender
          ?.phase === 'finished',
    );
    if (item.device === 'desktop') {
      await page.mouse.move(0, 0);
    }
    await settle(page);
    sensors = await pageSensors(page);
    check(!sensors.storybookError, 'storybook error display');
    check(sensors.mode === item.mode, `mode ${sensors.mode}`);
    check(sensors.theme === 'neutral', `theme ${sensors.theme}`);
    check(
      sensors.direction === item.direction,
      `direction ${sensors.direction}`,
    );
    check(sensors.dpr === 2, `dpr ${sensors.dpr}`);
    check(
      sensors.viewport.width === viewport.width,
      `viewport ${JSON.stringify(sensors.viewport)}`,
    );
    check(
      sensors.coarse === (item.device === 'phone'),
      `coarse pointer ${sensors.coarse}`,
    );
    check(sensors.fonts === 'loaded', `fonts ${sensors.fonts}`);
    check(sensors.reducedMotion, 'reduced motion');
    observed = await checkPage(page, check);
    const screenshot = await page.screenshot({
      animations: 'disabled',
      fullPage: true,
    });
    const file = `${item.key}__rest.png`;
    fs.writeFileSync(path.join(OUTPUT, file), screenshot);
    frame = {
      file,
      sha256: createHash('sha256').update(screenshot).digest('hex'),
    };
  } catch (error) {
    check(false, `run threw: ${String(error)}`);
  }
  check(pageErrors.length === 0, `page errors: ${pageErrors.join(' | ')}`);
  await page.close();
  const receipt = {
    component: 'TableBody',
    build: storybookSha,
    checkout: checkoutSha,
    story,
    mode: item.mode,
    direction: item.direction,
    device: item.device,
    viewport,
    reducedMotion: 'reduce',
    sensors,
    pageErrors,
    observed,
    frame,
    passed: failures.length === 0,
    failures,
  };
  fs.writeFileSync(
    path.join(OUTPUT, `${item.key}.json`),
    `${JSON.stringify(receipt, null, 2)}\n`,
  );
  return failures.map(failure => `${item.key}: ${failure}`);
}

test('table body', async ({browser}) => {
  test.setTimeout(240_000);
  const desktop = await browser.newContext({deviceScaleFactor: 2});
  const phone = await browser.newContext({
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    viewport: VIEWPORTS.phone,
  });
  try {
    const failures: string[] = [];
    for (const item of cases) {
      failures.push(
        ...(await runCase(item.device === 'desktop' ? desktop : phone, item)),
      );
    }
    expect(failures).toEqual([]);
  } finally {
    await desktop.close();
    await phone.close();
  }
});
