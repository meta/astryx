// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit RichTextEditorSelectionToolbar

/**
 * @file RichTextEditorSelectionToolbarAudit.a11y.chromium.spec.ts
 * @input Exact-head "With selection toolbar" RichTextEditor story, driven with
 *   real typing, key presses, a pointer drag and taps: both directions, a
 *   read-only and a disabled editor, and a 390 px touch screen
 * @output Screenshots and fail-closed sensor receipts for the
 *   RichTextEditorSelectionToolbar whole-component audit: the bar's side of
 *   the selection and its flip at the page's top edge, its control order and
 *   arrow keys in both directions, Tab out of it, no bar in a read-only or
 *   disabled editor, and its 44 px touch targets
 * @position Component-owned Night Watch browser evidence; CI runs it only for
 *   a RichTextEditorSelectionToolbar audit pull request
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
  'test-results/rich-text-editor-selection-toolbar-audit-evidence',
);
const STORY = 'richtext-richtexteditor--with-selection-toolbar';
const LINES = [
  'Ship the launch notes today.',
  'The next paragraph stays where it is.',
  'And so does this one.',
];
const CONTROLS = [
  'Bold',
  'Italic',
  'Underline',
  'Strikethrough',
  'Inline code',
  'Link',
];

type Direction = 'ltr' | 'rtl';
type Viewport = {width: number; height: number};
type Check = (condition: boolean, message: string) => void;
type FrameSink = (state: string, observed: unknown) => Promise<void>;

type AuditCase = {
  key: string;
  group: string;
  direction: Direction;
  viewport: Viewport;
  isTouch?: boolean;
  run: (page: Page, check: Check, frame: FrameSink) => Promise<void>;
};

const DESKTOP = {width: 900, height: 600};
const PHONE = {width: 390, height: 640};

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

/** The bar, its controls, the selection, and where focus is. */
async function readBar(page: Page) {
  return page.evaluate(() => {
    const round = (value: number) => Math.round(value * 100) / 100;
    const box = (rect: DOMRect) => ({
      left: round(rect.left),
      right: round(rect.right),
      top: round(rect.top),
      bottom: round(rect.bottom),
      width: round(rect.width),
      height: round(rect.height),
    });
    const editable = document.querySelector(
      '#storybook-root [contenteditable]',
    ) as HTMLElement;
    const toolbar = document.querySelector(
      '[role="toolbar"][aria-label="Selected text"]',
    );
    const selection = document.getSelection();
    const range =
      selection != null && selection.rangeCount > 0
        ? selection.getRangeAt(0)
        : null;
    const active = document.activeElement;
    const nameOf = (element: Element) =>
      element.getAttribute('aria-label') ??
      element.textContent?.trim().slice(0, 40) ??
      element.tagName;
    const bar =
      toolbar == null
        ? null
        : {
            box: box(toolbar.getBoundingClientRect()),
            insideEditable: editable.contains(toolbar),
            controls: [...toolbar.querySelectorAll('button')].map(button => ({
              name: button.getAttribute('aria-label'),
              pressed: button.getAttribute('aria-pressed'),
              box: box(button.getBoundingClientRect()),
            })),
          };
    return {
      bar,
      selection:
        range == null || range.collapsed
          ? null
          : {
              text: selection?.toString(),
              box: box(range.getBoundingClientRect()),
            },
      focus:
        active == null || active === document.body
          ? 'body'
          : active === editable
            ? 'text'
            : toolbar?.contains(active) === true
              ? `bar:${nameOf(active)}`
              : `page:${nameOf(active)}`,
      editable: editable.getAttribute('contenteditable'),
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
}

type Observed = Awaited<ReturnType<typeof readBar>>;

/** Which side of the selection the bar is on. */
function sideOf(observed: Observed) {
  const {bar, selection} = observed;
  if (bar == null || selection == null) {
    return null;
  }
  if (bar.box.bottom <= selection.box.top + 0.5) {
    return 'above';
  }
  return bar.box.top >= selection.box.bottom - 0.5 ? 'below' : 'overlap';
}

/** A shown bar keeps its controls, outside the text and inside the page. */
function checkBar(check: Check, observed: Observed, viewport: Viewport) {
  const bar = observed.bar;
  check(bar != null, 'no bar for a selection with visible text');
  if (bar == null) {
    return;
  }
  check(!bar.insideEditable, 'bar inside the editable text');
  const names = bar.controls.map(control => control.name);
  check(
    JSON.stringify(names) === JSON.stringify(CONTROLS),
    `controls ${JSON.stringify(names)}`,
  );
  check(
    bar.box.left >= -0.5 && bar.box.right <= viewport.width + 0.5,
    `bar ${bar.box.left}..${bar.box.right} leaves the page`,
  );
  check(
    observed.overflow <= 0,
    `page scrolls sideways by ${observed.overflow}px`,
  );
}

async function editor(page: Page) {
  return page.locator('#storybook-root [contenteditable]').first();
}

/** Clicks into the empty editor and types the three lines. */
async function typeLines(page: Page) {
  await (await editor(page)).click();
  for (const [index, line] of LINES.entries()) {
    if (index > 0) {
      await page.keyboard.press('Enter');
    }
    await page.keyboard.type(line);
  }
  await settle(page);
}

/**
 * Puts the page's selection from `anchor` in one line to `focus` in another,
 * as a drag in either direction leaves it; the editor reads it from there.
 */
async function select(
  page: Page,
  anchor: [line: number, offset: number],
  focus: [line: number, offset: number],
) {
  await page.evaluate(
    ({anchor, focus, lines}) => {
      const root = document.querySelector('#storybook-root [contenteditable]');
      const run = (line: number) => {
        const walker = document.createTreeWalker(
          root as Node,
          NodeFilter.SHOW_TEXT,
        );
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (node.textContent === lines[line]) {
            return node;
          }
        }
        throw new Error(`no text run holds line ${line}`);
      };
      document
        .getSelection()
        ?.setBaseAndExtent(run(anchor[0]), anchor[1], run(focus[0]), focus[1]);
    },
    {anchor, focus, lines: LINES},
  );
  await page.waitForTimeout(200);
  await settle(page);
}

const cases: AuditCase[] = [];

cases.push({
  key: 'placement',
  group: 'desktop',
  direction: 'ltr',
  viewport: DESKTOP,
  run: async (page, check, frame) => {
    // Room above the text, so the bar can take either side.
    await page.evaluate(() => {
      document.body.style.paddingTop = '200px';
    });
    await typeLines(page);
    const sides: [string, [number, number], [number, number], string][] = [
      ['one-line', [0, 9], [0, 21], 'above'],
      ['one-line-upward', [0, 21], [0, 9], 'above'],
      ['multi-line-upward', [1, 12], [0, 5], 'above'],
      ['multi-line-downward', [0, 5], [1, 12], 'below'],
    ];
    for (const [state, anchor, focus, expected] of sides) {
      await select(page, anchor, focus);
      const observed = await readBar(page);
      checkBar(check, observed, DESKTOP);
      check(observed.focus === 'text', `${state}: focus ${observed.focus}`);
      const side = sideOf(observed);
      check(side === expected, `${state}: bar ${side}, expected ${expected}`);
      await frame(state, {...observed, side});
    }
  },
});

cases.push({
  key: 'placement-top-edge',
  group: 'desktop',
  direction: 'ltr',
  viewport: DESKTOP,
  run: async (page, check, frame) => {
    await page.evaluate(() => {
      document.body.style.minHeight = '3000px';
    });
    await typeLines(page);
    // The first line at the page's top edge leaves no room above it.
    await page.evaluate(() => {
      const first = document.querySelector(
        '#storybook-root [contenteditable] p',
      );
      window.scrollBy(0, (first?.getBoundingClientRect().top ?? 0) - 4);
    });
    await select(page, [0, 9], [0, 21]);
    const observed = await readBar(page);
    checkBar(check, observed, DESKTOP);
    const side = sideOf(observed);
    check(side === 'below', `bar ${side} a one-line selection at the top edge`);
    check(
      (observed.bar?.box.top ?? -1) >= 0,
      `bar top ${observed.bar?.box.top} above the page`,
    );
    await frame('flipped-below', {...observed, side});
  },
});

for (const direction of ['ltr', 'rtl'] as const) {
  cases.push({
    key: `keyboard-${direction}`,
    group: 'desktop',
    direction,
    viewport: DESKTOP,
    run: async (page, check, frame) => {
      await typeLines(page);
      await select(page, [1, 9], [1, 18]);
      const shown = await readBar(page);
      checkBar(check, shown, DESKTOP);
      // The controls read from the inline start: Bold first, Link last.
      const xs = shown.bar?.controls.map(control => control.box.left) ?? [];
      const ordered = xs.every((x, index) =>
        index === 0
          ? true
          : direction === 'ltr'
            ? x > xs[index - 1]
            : x < xs[index - 1],
      );
      check(xs.length === CONTROLS.length && ordered, `control x ${xs}`);
      await page.keyboard.press('Alt+F10');
      await settle(page);
      const entered = await readBar(page);
      check(entered.focus === 'bar:Bold', `Alt+F10 focus ${entered.focus}`);
      await frame('alt-f10', entered);
      // The arrow toward the inline end moves to the next control.
      const forward = direction === 'ltr' ? 'ArrowRight' : 'ArrowLeft';
      const back = direction === 'ltr' ? 'ArrowLeft' : 'ArrowRight';
      await page.keyboard.press(forward);
      const next = (await readBar(page)).focus;
      check(next === 'bar:Italic', `${forward} from Bold: ${next}`);
      await page.keyboard.press(back);
      const previous = (await readBar(page)).focus;
      check(previous === 'bar:Bold', `${back} from Italic: ${previous}`);
      await page.keyboard.press('Escape');
      await settle(page);
      const escaped = await readBar(page);
      check(escaped.focus === 'text', `Escape focus ${escaped.focus}`);
      check(
        escaped.selection?.text === 'paragraph',
        `Escape kept ${JSON.stringify(escaped.selection?.text)}`,
      );
      check(escaped.bar != null, 'bar hid on Escape');
      await frame('escape', escaped);
    },
  });
}

cases.push({
  key: 'keyboard-tab-out',
  group: 'desktop',
  direction: 'ltr',
  viewport: DESKTOP,
  run: async (page, check, frame) => {
    // A control after the editor, as a page has.
    await page.evaluate(() => {
      const after = document.createElement('button');
      after.textContent = 'After the editor';
      document.querySelector('#storybook-root')?.append(after);
    });
    await typeLines(page);
    await page.keyboard.press('Shift+Home');
    await settle(page);
    await page.keyboard.press('Alt+F10');
    await page.keyboard.press('Tab');
    await settle(page);
    const out = await readBar(page);
    check(
      out.focus === 'page:After the editor',
      `focus after Tab from the bar: ${out.focus}`,
    );
    check(out.bar == null, 'bar stays after focus left the editor');
    await frame('tab-out', out);
    await page.keyboard.press('Shift+Tab');
    await settle(page);
    const back = await readBar(page);
    check(back.focus === 'text', `focus after Shift+Tab: ${back.focus}`);
    check(
      back.selection?.text === LINES[2],
      `selection after Shift+Tab: ${JSON.stringify(back.selection?.text)}`,
    );
    check(back.bar != null, 'no bar after Shift+Tab back to the selection');
    await frame('shift-tab-back', back);
  },
});

for (const prop of ['isReadOnly', 'isDisabled'] as const) {
  cases.push({
    key: `no-bar-${prop === 'isReadOnly' ? 'read-only' : 'disabled'}`,
    group: 'desktop',
    direction: 'ltr',
    viewport: DESKTOP,
    run: async (page, check, frame) => {
      await typeLines(page);
      await page.evaluate(
        ({prop, story}) => {
          (
            window as unknown as {
              __STORYBOOK_ADDONS_CHANNEL__: {
                emit: (event: string, payload: unknown) => void;
              };
            }
          ).__STORYBOOK_ADDONS_CHANNEL__.emit('updateStoryArgs', {
            storyId: story,
            updatedArgs: {[prop]: true},
          });
        },
        {prop, story: STORY},
      );
      await page
        .locator('#storybook-root [contenteditable="false"]')
        .first()
        .waitFor();
      await settle(page);
      // A person drags over words: the text takes focus and the selection.
      const line = (await editor(page)).locator('p').nth(1);
      const box = await line.boundingBox();
      check(box != null, 'second line not rendered');
      if (box != null) {
        await page.mouse.move(box.x + 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x + 120, box.y + box.height / 2, {
          steps: 8,
        });
        await page.mouse.up();
      }
      await page.waitForTimeout(300);
      await settle(page);
      const observed = await readBar(page);
      check(observed.editable === 'false', `editable ${observed.editable}`);
      check(observed.focus === 'text', `focus ${observed.focus}`);
      check(observed.selection != null, 'the drag selected nothing');
      check(observed.bar == null, 'a bar shows in a non-editable editor');
      await frame('drag-selection', observed);
    },
  });
}

cases.push({
  key: 'touch-390',
  group: 'touch',
  direction: 'ltr',
  viewport: PHONE,
  isTouch: true,
  run: async (page, check, frame) => {
    await (await editor(page)).tap();
    await page.keyboard.type(LINES[0]);
    await select(page, [0, 9], [0, 21]);
    const shown = await readBar(page);
    checkBar(check, shown, PHONE);
    await frame('selection', shown);
    // A finger 7 px outside Bold's box, inside its 44 px target, presses it.
    const bold = shown.bar?.controls.find(control => control.name === 'Bold');
    check(bold != null, 'no Bold control');
    if (bold != null) {
      check(
        bold.box.height < 44 - 14,
        `Bold is ${bold.box.height}px tall, so 7 px outside does not test the band`,
      );
      await page.touchscreen.tap(
        (bold.box.left + bold.box.right) / 2,
        bold.box.top - 7,
      );
      await page.waitForTimeout(300);
      await settle(page);
    }
    const pressed = await readBar(page);
    const after = pressed.bar?.controls.find(
      control => control.name === 'Bold',
    );
    check(after?.pressed === 'true', `Bold pressed ${after?.pressed}`);
    const bolded = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          '#storybook-root [contenteditable] strong, #storybook-root [contenteditable] b',
        ),
      ].map(element => element.textContent),
    );
    check(
      JSON.stringify(bolded) === JSON.stringify(['launch notes']),
      `bold text ${JSON.stringify(bolded)}`,
    );
    await frame('tap-beside-bold', {...pressed, bolded});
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
  await page.emulateMedia({colorScheme: 'light', reducedMotion: 'reduce'});
  const pageErrors: string[] = [];
  const onError = (error: Error) => pageErrors.push(String(error));
  page.on('pageerror', onError);
  const url = `${server.origin}/iframe.html?id=${STORY}&viewMode=story&globals=colorMode:light;astryxTheme:neutral;direction:${item.direction}`;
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
    await (await editor(page)).waitFor();
    await settle(page);
    sensors = await pageSensors(page);
    check(!sensors.storybookError, 'storybook error display');
    check(sensors.mode === 'light', `mode ${sensors.mode}`);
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
    component: 'RichTextEditorSelectionToolbar',
    build: storybookSha,
    checkout: checkoutSha,
    story: STORY,
    mode: 'light',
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
test('selection toolbar audit', async ({browser}) => {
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
