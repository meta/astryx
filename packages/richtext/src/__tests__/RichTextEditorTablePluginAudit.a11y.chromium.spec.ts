// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit RichTextEditorTablePlugin

/**
 * @file RichTextEditorTablePluginAudit.a11y.chromium.spec.ts
 * @input Exact-head "With Table" and "With Link Popover Plugin In Wide Table"
 *   RichTextEditor stories, driven with real clicks and key presses: left to
 *   right and right to left, on a desktop and a 390 px phone
 * @output Screenshots and fail-closed sensor receipts for the
 *   RichTextEditorTablePlugin whole-component audit: column order in each
 *   direction, arrow keys between cells, Tab inside a cell and Escape then
 *   Tab out of the editor, and a wide table that scrolls in its own wrapper to
 *   the caret without scrolling the page
 * @position Component-owned Night Watch browser evidence; CI runs it only for
 *   a RichTextEditorTablePlugin audit pull request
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
  'test-results/rich-text-editor-table-plugin-audit-evidence',
);
const WITH_TABLE = 'richtext-richtexteditor--with-table';
const WIDE = 'richtext-richtexteditor--with-link-popover-plugin-in-wide-table';

type Direction = 'ltr' | 'rtl';
type Mode = 'light' | 'dark';
type Viewport = {width: number; height: number};
type Check = (condition: boolean, message: string) => void;
type FrameSink = (state: string, observed: unknown) => Promise<void>;

type AuditCase = {
  key: string;
  group: string;
  story: string;
  direction: Direction;
  mode: Mode;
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

/**
 * Every table on the page: its host, its wrapper's scroll state, and each
 * row's cells with their text, spans and horizontal edges. Also where focus
 * and the caret are.
 */
async function readTables(page: Page) {
  return page.evaluate(() => {
    const round = (value: number) => Math.round(value * 100) / 100;
    const selection = document.getSelection();
    const anchor = selection?.anchorNode ?? null;
    const anchorElement =
      anchor == null
        ? null
        : anchor instanceof Element
          ? anchor
          : anchor.parentElement;
    const caretCell = anchorElement?.closest('td, th') ?? null;
    const range =
      selection != null && selection.rangeCount > 0
        ? selection.getRangeAt(0)
        : null;
    const caretRect = range?.getClientRects()[0] ?? null;
    // The right edge of the last glyph before the caret. At a soft wrap, End
    // puts the caret after the line's trailing space, which hangs past the
    // text, so the caret itself can sit a few pixels beyond the visible text.
    let glyphRight: number | null = null;
    if (range != null && anchor?.nodeType === Node.TEXT_NODE) {
      const text = anchor.textContent ?? '';
      let end = range.startOffset;
      while (end > 0 && /\s/.test(text[end - 1])) {
        end -= 1;
      }
      if (end > 0) {
        const glyph = document.createRange();
        glyph.setStart(anchor, end - 1);
        glyph.setEnd(anchor, end);
        glyphRight = glyph.getBoundingClientRect().right;
      }
    }
    const active = document.activeElement;
    const tables = [
      ...document.querySelectorAll<HTMLTableElement>('#storybook-root table'),
    ].map(table => {
      const wrapper = table.parentElement as HTMLElement;
      const wrapperBox = wrapper.getBoundingClientRect();
      const host = table.closest('[contenteditable]');
      return {
        host:
          host == null
            ? 'none'
            : host.getAttribute('contenteditable') === 'true'
              ? 'editor'
              : 'view',
        label:
          table
            .closest('.astryx-rich-text-editor')
            ?.parentElement?.querySelector('label')
            ?.textContent?.trim() ?? null,
        wrapper: {
          tag: wrapper.tagName,
          overflowX: getComputedStyle(wrapper).overflowX,
          scrollLeft: round(wrapper.scrollLeft),
          scrollWidth: wrapper.scrollWidth,
          clientWidth: wrapper.clientWidth,
          left: round(wrapperBox.left),
          right: round(wrapperBox.right),
        },
        rows: [...table.rows].map(row =>
          [...row.cells].map(cell => {
            const box = cell.getBoundingClientRect();
            return {
              tag: cell.tagName.toLowerCase(),
              text: cell.textContent ?? '',
              colSpan: cell.colSpan,
              rowSpan: cell.rowSpan,
              background: getComputedStyle(cell).backgroundColor,
              left: round(box.left),
              right: round(box.right),
              hasCaret: cell === caretCell,
            };
          }),
        ),
      };
    });
    const editables = [
      ...document.querySelectorAll('#storybook-root [contenteditable="true"]'),
    ];
    return {
      tables,
      caret:
        caretCell == null
          ? null
          : {
              text: caretCell.textContent ?? '',
              offset: selection?.anchorOffset ?? null,
              collapsed: selection?.isCollapsed ?? null,
              x: caretRect == null ? null : round(caretRect.left),
              glyphRight: glyphRight == null ? null : round(glyphRight),
            },
      focus:
        active == null || active === document.body
          ? 'body'
          : editables.includes(active)
            ? 'editor'
            : `page:${active.tagName.toLowerCase()}`,
      pageOverflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
}

type Observed = Awaited<ReturnType<typeof readTables>>;

/** Clicks into the cell that holds `text`, then puts the caret at its end. */
async function caretAtEnd(page: Page, text: string) {
  const cell = page
    .locator('#storybook-root [contenteditable="true"] :is(td, th)')
    .filter({hasText: text})
    .first();
  await cell.click();
  await page.evaluate(wanted => {
    const cells = document.querySelectorAll(
      '#storybook-root [contenteditable="true"] :is(td, th)',
    );
    for (const each of cells) {
      if (each.textContent?.includes(wanted)) {
        const walker = document.createTreeWalker(each, NodeFilter.SHOW_TEXT);
        let last: Node | null = null;
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          last = node;
        }
        if (last != null) {
          document
            .getSelection()
            ?.collapse(last, last.textContent?.length ?? 0);
        }
        return;
      }
    }
    throw new Error(`no editable cell holds "${wanted}"`);
  }, text);
  await page.waitForTimeout(150);
  await settle(page);
}

async function press(page: Page, key: string) {
  await page.keyboard.press(key);
  await page.waitForTimeout(60);
  await settle(page);
}

/** The first table's header row, as the reader sees it from left to right. */
function headerOrder(observed: Observed) {
  const header = observed.tables[0]?.rows[0] ?? [];
  return [...header]
    .sort((a, b) => a.left - b.left)
    .map(cell => cell.text.trim());
}

const HEADERS = ['Step', 'Owner', 'Due'];

const cases: AuditCase[] = [];

cases.push({
  key: 'cells-ltr',
  group: 'desktop',
  story: WITH_TABLE,
  direction: 'ltr',
  mode: 'light',
  viewport: DESKTOP,
  run: async (page, check, frame) => {
    const initial = await readTables(page);
    check(initial.tables.length === 1, `${initial.tables.length} tables`);
    const order = headerOrder(initial);
    check(
      JSON.stringify(order) === JSON.stringify(HEADERS),
      `columns left to right ${JSON.stringify(order)}`,
    );
    check(
      initial.tables[0]?.wrapper.tag === 'DIV',
      `table wrapper ${initial.tables[0]?.wrapper.tag}`,
    );
    await frame('table', {...initial, order});

    await caretAtEnd(page, 'Step');
    await press(page, 'ArrowRight');
    const right = await readTables(page);
    check(
      right.caret?.text === 'Owner',
      `ArrowRight from the end of Step: caret in ${JSON.stringify(right.caret)}`,
    );
    await press(page, 'ArrowDown');
    const down = await readTables(page);
    check(
      down.caret?.text === 'Ana',
      `ArrowDown from Owner: caret in ${JSON.stringify(down.caret)}`,
    );
    await frame('arrow-keys', {right: right.caret, down: down.caret});

    // Tab keeps its editor meaning in a cell: focus and the caret stay.
    await press(page, 'Tab');
    const tabbed = await readTables(page);
    check(tabbed.focus === 'editor', `Tab in a cell: focus ${tabbed.focus}`);
    check(
      tabbed.caret?.text.replace(/\t/g, '') === 'Ana',
      `Tab in a cell moved the caret to ${JSON.stringify(tabbed.caret)}`,
    );
    await frame('tab-in-cell', tabbed);

    // No keyboard trap: Escape, then Tab, leaves the editor from a cell.
    await press(page, 'Escape');
    await press(page, 'Tab');
    const left = await readTables(page);
    check(
      left.focus !== 'editor',
      `Escape then Tab from a cell: focus ${left.focus}`,
    );
    await frame('escape-tab-out', {focus: left.focus});
  },
});

cases.push({
  key: 'cells-rtl',
  group: 'desktop',
  story: WITH_TABLE,
  direction: 'rtl',
  mode: 'light',
  viewport: DESKTOP,
  run: async (page, check, frame) => {
    const initial = await readTables(page);
    const order = headerOrder(initial);
    check(
      JSON.stringify(order) === JSON.stringify([...HEADERS].reverse()),
      `columns left to right ${JSON.stringify(order)}`,
    );
    check(initial.pageOverflow <= 0, `page overflow ${initial.pageOverflow}`);
    await frame('table', {...initial, order});

    // Recorded, not asserted: an arrow key at the edge of a left-to-right
    // word in a right-to-left table.
    await caretAtEnd(page, 'Step');
    await press(page, 'ArrowLeft');
    const arrowLeft = (await readTables(page)).caret;
    await caretAtEnd(page, 'Step');
    await press(page, 'ArrowRight');
    const arrowRight = (await readTables(page)).caret;
    await caretAtEnd(page, 'Owner');
    await press(page, 'ArrowDown');
    const down = await readTables(page);
    check(
      down.caret?.text === 'Ana',
      `ArrowDown from Owner: caret in ${JSON.stringify(down.caret)}`,
    );
    check(down.focus === 'editor', `focus ${down.focus}`);
    await frame('arrow-keys', {
      fromEndOfStep: {arrowLeft, arrowRight},
      down: down.caret,
    });
  },
});

for (const direction of ['ltr', 'rtl'] as const) {
  cases.push({
    key: `wide-${direction}`,
    group: 'phone',
    story: WIDE,
    direction,
    mode: 'light',
    viewport: PHONE,
    isTouch: true,
    run: async (page, check, frame) => {
      const initial = await readTables(page);
      const wrapper = initial.tables[0]?.wrapper;
      check(
        wrapper != null && wrapper.scrollWidth > wrapper.clientWidth,
        `wrapper does not scroll: ${JSON.stringify(wrapper)}`,
      );
      check(
        wrapper?.overflowX === 'auto' || wrapper?.overflowX === 'scroll',
        `wrapper overflow-x ${wrapper?.overflowX}`,
      );
      check(initial.pageOverflow <= 0, `page overflow ${initial.pageOverflow}`);
      // The first column starts at the wrapper's inline start.
      const first = initial.tables[0]?.rows[0]?.[0];
      if (first != null && wrapper != null) {
        check(
          direction === 'ltr'
            ? Math.abs(first.left - wrapper.left) <= 2
            : Math.abs(first.right - wrapper.right) <= 2,
          `first column ${first.left}..${first.right} not at the inline start of ${wrapper.left}..${wrapper.right}`,
        );
      }
      await frame('initial', initial);
      if (direction === 'rtl') {
        return;
      }

      // The caret reaches the last column from the keyboard, and the
      // wrapper scrolls to show it while the page stays put.
      await caretAtEnd(page, 'Layout');
      let reached = await readTables(page);
      for (let presses = 0; presses < 90; presses += 1) {
        if (reached.caret?.text.startsWith('Waiting on') === true) {
          break;
        }
        await page.keyboard.press('ArrowRight');
        reached = await readTables(page);
      }
      check(
        reached.caret?.text.startsWith('Waiting on') === true,
        `caret never reached the last column: ${JSON.stringify(reached.caret)}`,
      );
      // End takes the caret to the end of the cell's first line, past the
      // wrapper's visible edge before the wrapper scrolls.
      await press(page, 'End');
      reached = await readTables(page);
      const table = reached.tables[0];
      const glyphRight = reached.caret?.glyphRight ?? null;
      check(
        table != null && table.wrapper.scrollLeft > 0,
        `wrapper scrollLeft ${table?.wrapper.scrollLeft}`,
      );
      check(
        glyphRight != null &&
          table != null &&
          glyphRight > table.wrapper.left &&
          glyphRight <= table.wrapper.right + 1,
        `last glyph before the caret ends at ${glyphRight}, outside the wrapper ${table?.wrapper.left}..${table?.wrapper.right}`,
      );
      check(reached.pageOverflow <= 0, `page overflow ${reached.pageOverflow}`);
      await frame('caret-in-last-column', reached);
    },
  });
}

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
  const url = `${server.origin}/iframe.html?id=${item.story}&viewMode=story&globals=colorMode:${item.mode};astryxTheme:neutral;direction:${item.direction}`;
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
    await page.locator('#storybook-root table').first().waitFor();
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
    component: 'RichTextEditorTablePlugin',
    build: storybookSha,
    checkout: checkoutSha,
    story: item.story,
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
test('table plugin audit', async ({browser}) => {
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
        // A fresh page per case, so one case's edits never reach the next.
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
