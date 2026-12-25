// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit RichTextEditorLinkPopoverPlugin

/**
 * @file RichTextEditorLinkPopoverPluginAudit.a11y.chromium.spec.ts
 * @input Exact-head "With Link Popover Plugin" RichTextEditor story, driven
 *   with real clicks, taps and key presses: light and dark, both directions,
 *   a 320 px touch screen, Alt+F10, Tab, Enter, Space and Escape
 * @output Screenshots and fail-closed sensor receipts for the
 *   RichTextEditorLinkPopoverPlugin whole-component audit: the popover's
 *   group, names and target sizes, its place under the link in both
 *   directions, Edit from the keyboard, Tab out of the popover, and touch
 * @position Component-owned Night Watch browser evidence; CI runs it only for
 *   a RichTextEditorLinkPopoverPlugin audit pull request
 */

import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  expect,
  test,
  type BrowserContextOptions,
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
  'test-results/rich-text-editor-link-popover-plugin-audit-evidence',
);
const STORY = 'richtext-richtexteditor--with-link-popover-plugin';
const LINK_TEXT = 'the release notes';
const ADDRESS = 'example.com/docs/release-notes';
const DETAIL_CONTROLS = ['Open in new tab', 'Edit link', 'Remove link'];

type Mode = 'light' | 'dark';
type Direction = 'ltr' | 'rtl';
type Viewport = {width: number; height: number};
type Check = (condition: boolean, message: string) => void;
type FrameSink = (state: string, observed: unknown) => Promise<void>;

type AuditCase = {
  key: string;
  group: string;
  mode: Mode;
  direction: Direction;
  viewport: Viewport;
  isTouch?: boolean;
  run: (page: Page, check: Check, frame: FrameSink) => Promise<void>;
};

const DESKTOP = {width: 900, height: 600};
// Wide enough that the popover fits at the link's start edge in both
// directions. At 900 px a right-to-left start-aligned popover would cross the
// layer's viewport gutter, so the layer aligns it to the end instead.
const WIDE = {width: 1280, height: 800};
const NARROW = {width: 320, height: 640};

test.describe.configure({retries: 0});

let OUTPUT = EVIDENCE;
let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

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
  return page.evaluate(() => ({
    mode: document.documentElement.getAttribute('data-theme'),
    direction: getComputedStyle(
      document.querySelector('#storybook-root [contenteditable]') as Element,
    ).direction,
    viewport: {width: innerWidth, height: innerHeight},
    dpr: devicePixelRatio,
    coarse: matchMedia('(pointer: coarse)').matches,
    fonts: document.fonts.status,
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    storybookError: document.body.classList.contains('sb-show-errordisplay'),
  }));
}

/** The popover, its controls, the link it is for, and where focus is. */
async function readPopover(page: Page) {
  return page.evaluate(
    ({linkText}) => {
      const round = (value: number) => Math.round(value * 100) / 100;
      const box = (element: Element) => {
        const rect = element.getBoundingClientRect();
        return {
          left: round(rect.left),
          right: round(rect.right),
          top: round(rect.top),
          bottom: round(rect.bottom),
          width: round(rect.width),
          height: round(rect.height),
        };
      };
      const editable = document.querySelector(
        '#storybook-root [contenteditable="true"]',
      ) as HTMLElement;
      const link = [...editable.querySelectorAll('a')].find(
        anchor => anchor.textContent === linkText,
      );
      const group = document.querySelector('[role="group"][aria-label="Link"]');
      const active = document.activeElement;
      const nameOf = (element: Element) => {
        const labelledBy = (element.getAttribute('aria-labelledby') ?? '')
          .split(' ')
          .map(id => document.getElementById(id)?.textContent ?? '')
          .join(' ')
          .trim();
        const forLabel = element.id
          ? document.querySelector(`label[for="${element.id}"]`)?.textContent
          : null;
        return (
          element.getAttribute('aria-label') ||
          labelledBy ||
          forLabel ||
          (element.textContent ?? '').trim()
        );
      };
      return {
        link: link == null ? null : box(link),
        overflow: (document.scrollingElement?.scrollWidth ?? 0) - innerWidth,
        popover:
          group == null
            ? null
            : {
                box: box(group),
                insideEditable: group.closest('[contenteditable]') != null,
                besideEditable:
                  group
                    .closest('[popover]')
                    ?.parentElement?.querySelector('[contenteditable]') ===
                  editable,
                controls: [
                  ...group.querySelectorAll('a[href], button, input'),
                ].map(control => ({
                  tag: control.tagName.toLowerCase(),
                  name: nameOf(control),
                  box: box(control),
                })),
              },
        focus:
          active == null || active === document.body
            ? 'body'
            : active === editable
              ? 'text'
              : group?.contains(active)
                ? `popover:${nameOf(active)}`
                : `page:${nameOf(active)}`,
      };
    },
    {linkText: LINK_TEXT},
  );
}

type Popover = Awaited<ReturnType<typeof readPopover>>;

/** The details every shown popover keeps: a named group of named controls. */
function checkDetails(check: Check, observed: Popover, viewport: Viewport) {
  const popover = observed.popover;
  check(popover != null, 'no popover for the caret in a link');
  if (popover == null || observed.link == null) {
    return;
  }
  check(!popover.insideEditable, 'popover inside the editable text');
  check(popover.besideEditable, 'popover is not beside the editable text');
  const names = popover.controls.map(control => control.name);
  check(
    JSON.stringify(names) === JSON.stringify([ADDRESS, ...DETAIL_CONTROLS]),
    `controls ${JSON.stringify(names)}`,
  );
  for (const control of popover.controls) {
    // The address shares Open in new tab's action, a 24 px target beside it
    // (WCAG 2.2 2.5.8, the equivalent exception).
    if (control.tag !== 'a') {
      check(
        control.box.width >= 24 && control.box.height >= 24,
        `${control.name} is ${control.box.width}x${control.box.height}`,
      );
    }
  }
  check(
    popover.box.top >= observed.link.bottom - 1,
    `popover top ${popover.box.top} above the link bottom ${observed.link.bottom}`,
  );
  check(
    popover.box.left >= -0.5 && popover.box.right <= viewport.width + 0.5,
    `popover ${popover.box.left}..${popover.box.right} leaves the page`,
  );
  check(
    observed.overflow <= 0,
    `page scrolls sideways by ${observed.overflow}px`,
  );
}

async function caretInLink(page: Page) {
  await page
    .locator('#storybook-root [contenteditable="true"] a', {hasText: LINK_TEXT})
    .click();
  await settle(page);
}

/** Alt+F10 into the popover, then Tab until `name` has focus. */
async function focusControl(page: Page, name: string) {
  await page.keyboard.press('Alt+F10');
  for (let step = 0; step < 4; step += 1) {
    if ((await readPopover(page)).focus === `popover:${name}`) {
      return true;
    }
    await page.keyboard.press('Tab');
  }
  return (await readPopover(page)).focus === `popover:${name}`;
}

const cases: AuditCase[] = [];

for (const direction of ['ltr', 'rtl'] as const) {
  for (const mode of ['light'] as const) {
    cases.push({
      key: `details-${direction}-${mode}`,
      group: 'details',
      mode,
      direction,
      viewport: WIDE,
      run: async (page, check, frame) => {
        await caretInLink(page);
        const observed = await readPopover(page);
        checkDetails(check, observed, WIDE);
        if (observed.popover != null && observed.link != null) {
          // The popover starts at the link's start edge: its left edge in
          // left-to-right text, its right edge in right-to-left text.
          const offset =
            direction === 'ltr'
              ? observed.popover.box.left - observed.link.left
              : observed.link.right - observed.popover.box.right;
          check(
            Math.abs(offset) <= 2,
            `popover start is ${offset}px from the link start`,
          );
        }
        await frame('caret-in-link', observed);
      },
    });
  }
}

for (const key of ['Enter', 'Space'] as const) {
  cases.push({
    key: `keyboard-edit-${key.toLowerCase()}`,
    group: 'keyboard',
    mode: 'light',
    direction: 'ltr',
    viewport: DESKTOP,
    run: async (page, check, frame) => {
      await caretInLink(page);
      check(await focusControl(page, 'Edit link'), 'Tab never reached Edit');
      await page.keyboard.press(key);
      await settle(page);
      // Edit from the keyboard shows the link form with focus in its field,
      // as a click on Edit and Cmd/Ctrl+K do.
      const editing = await readPopover(page);
      check(
        editing.focus === 'popover:URL',
        `focus after ${key} on Edit: ${editing.focus}`,
      );
      const names = editing.popover?.controls.map(control => control.name);
      check(
        JSON.stringify(names) ===
          JSON.stringify(['URL', 'Update link', 'Remove link', 'Cancel']),
        `form controls ${JSON.stringify(names)}`,
      );
      await frame('form', editing);
      await page.keyboard.press('Escape');
      await settle(page);
      const closed = await readPopover(page);
      check(closed.focus === 'text', `focus after Escape: ${closed.focus}`);
      check(
        closed.popover?.controls[0]?.name === ADDRESS,
        'Escape did not give back the link details',
      );
      await frame('escape', closed);
    },
  });
}

cases.push({
  key: 'keyboard-tab-out',
  group: 'keyboard',
  mode: 'light',
  direction: 'ltr',
  viewport: DESKTOP,
  run: async (page, check, frame) => {
    // A control after the editor, as a page has.
    await page.evaluate(() => {
      const after = document.createElement('button');
      after.textContent = 'After the editor';
      document.querySelector('#storybook-root')?.append(after);
    });
    await caretInLink(page);
    check(await focusControl(page, 'Remove link'), 'Tab never reached Remove');
    await page.keyboard.press('Tab');
    await settle(page);
    const observed = await readPopover(page);
    check(
      observed.focus === 'page:After the editor',
      `focus after Tab past Remove: ${observed.focus}`,
    );
    check(observed.popover == null, 'popover stays after focus left');
    await frame('tab-out', observed);
  },
});

cases.push({
  key: 'touch-320',
  group: 'touch',
  mode: 'light',
  direction: 'ltr',
  viewport: NARROW,
  isTouch: true,
  run: async (page, check, frame) => {
    await page
      .locator('#storybook-root [contenteditable="true"] a', {
        hasText: LINK_TEXT,
      })
      .tap();
    await page.waitForTimeout(500);
    await settle(page);
    const observed = await readPopover(page);
    checkDetails(check, observed, NARROW);
    await frame('tap-link', observed);
    await page.getByRole('button', {name: 'Edit link'}).tap();
    await page.waitForTimeout(500);
    await settle(page);
    const editing = await readPopover(page);
    check(
      editing.focus === 'popover:URL',
      `focus after a tap on Edit: ${editing.focus}`,
    );
    check(
      editing.overflow <= 0,
      `page scrolls sideways by ${editing.overflow}px`,
    );
    await frame('tap-edit', editing);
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
  await page.setViewportSize(item.viewport);
  await page.emulateMedia({colorScheme: item.mode, reducedMotion: 'reduce'});
  const pageErrors: string[] = [];
  const onError = (error: Error) => pageErrors.push(String(error));
  page.on('pageerror', onError);
  const url = `${server.origin}/iframe.html?id=${STORY}&viewMode=story&globals=colorMode:${item.mode};astryxTheme:neutral;direction:${item.direction}`;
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
    const screenshot = await page.screenshot({animations: 'disabled'});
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
      .locator('#storybook-root [contenteditable="true"]')
      .first()
      .waitFor();
    await settle(page);
    sensors = await pageSensors(page);
    check(!sensors.storybookError, 'storybook error display');
    check(sensors.mode === item.mode, `mode ${sensors.mode}`);
    check(
      sensors.direction === item.direction,
      `direction ${sensors.direction}`,
    );
    check(sensors.dpr === 2, `dpr ${sensors.dpr}`);
    check(
      sensors.coarse === (item.isTouch ?? false),
      `coarse pointer ${sensors.coarse}`,
    );
    check(sensors.fonts === 'loaded', `fonts ${sensors.fonts}`);
    check(sensors.reducedMotion, 'reduced motion not emulated');
    await item.run(page, check, frame);
  } catch (error) {
    check(false, `run threw: ${String(error)}`);
  }
  page.off('pageerror', onError);
  check(pageErrors.length === 0, `page errors: ${pageErrors.join(' | ')}`);
  const receipt = {
    component: 'RichTextEditorLinkPopoverPlugin',
    build: storybookSha,
    checkout: checkoutSha,
    story: STORY,
    mode: item.mode,
    theme: 'neutral',
    direction: item.direction,
    viewport: item.viewport,
    isTouch: item.isTouch ?? false,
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

// One test runs every case, so a failing case never restarts the worker and
// empties the receipts that earlier cases wrote.
test('link popover audit', async ({browser}) => {
  const failures: string[] = [];
  for (const group of [...new Set(cases.map(item => item.group))]) {
    const groupCases = cases.filter(item => item.group === group);
    const isTouch = groupCases.some(item => item.isTouch);
    const options: BrowserContextOptions = {
      deviceScaleFactor: 2,
      hasTouch: isTouch,
      isMobile: isTouch,
    };
    const context = await browser.newContext(options);
    try {
      for (const item of groupCases) {
        // A fresh page per case, so a control one case adds never reaches
        // the next.
        const page = await context.newPage();
        failures.push(...(await runCase(page, item)));
        await page.close();
      }
    } finally {
      await context.close();
    }
  }
  expect(failures).toEqual([]);
});
