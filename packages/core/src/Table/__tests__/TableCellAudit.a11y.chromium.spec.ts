// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit TableCell

/**
 * @file TableCellAudit.a11y.chromium.spec.ts
 * @input Exact-head Table stories that render TableCell in each density, divider, overflow, alignment, container and context-action setup
 * @output Screenshots and fail-closed sensor receipts for the TableCell whole-component audit
 * @position Component-owned browser evidence; CI runs it only for a TableCell audit pull request
 */

import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

const OUTPUT = path.resolve('table-cell-audit-evidence');
const VIEWPORT = {width: 1100, height: 900};

type Mode = 'light' | 'dark';
type Direction = 'ltr' | 'rtl';

type CellReading = {
  text: string;
  target: boolean;
  density: string | null;
  padding: {top: number; end: number; bottom: number; start: number};
  bottomBorder: number;
  endBorder: number;
  whiteSpace: string;
  textOverflow: string;
  verticalAlign: string;
  textStart: number | null;
  box: {start: number; end: number; top: number; bottom: number};
  trigger: {start: number; end: number; top: number; bottom: number} | null;
};

type TableReading = {
  headerTextStart: (number | null)[];
  rows: CellReading[][];
};

type Check = (tables: TableReading[], fail: (message: string) => void) => void;

type AuditCase = {
  key: string;
  story: string;
  mode: Mode;
  direction: Direction;
  check: Check;
};

const near = (a: number | null, b: number | null, tolerance = 0.5) =>
  a != null && b != null && Math.abs(a - b) <= tolerance;

// Expected values come from the story source and the TableCell record, not
// from the page under test.
const DENSITY_PADDING = [
  {density: 'compact', block: 4, inline: 8},
  {density: 'balanced', block: 8, inline: 12},
  {density: 'spacious', block: 12, inline: 16},
];

const checkDensities: Check = (tables, fail) => {
  if (tables.length !== 3) {
    fail(`${tables.length} tables, expected 3`);
  }
  tables.forEach((table, index) => {
    const expected = DENSITY_PADDING[index];
    const cell = table.rows[0]?.[1];
    if (cell == null) {
      return fail(`table ${index}: no inner body cell`);
    }
    if (!cell.target) {
      fail(`table ${index}: no table-cell target`);
    }
    if (cell.density !== expected.density) {
      fail(`table ${index}: density ${cell.density}`);
    }
    const {top, end, bottom, start} = cell.padding;
    if (top !== expected.block || bottom !== expected.block) {
      fail(`table ${index}: block padding ${top}/${bottom}`);
    }
    if (start !== expected.inline || end !== expected.inline) {
      fail(`table ${index}: inline padding ${start}/${end}`);
    }
  });
};

function checkDividers(rowLine: boolean, columnLine: boolean): Check {
  return ([table], fail) => {
    const rows = table?.rows ?? [];
    if (rows.length < 2) {
      return fail('fewer than two body rows');
    }
    rows.forEach((row, r) => {
      if (row.length === 0) {
        fail(`row ${r}: no table-cell cells`);
      }
      const lastRow = r === rows.length - 1;
      row.forEach((cell, c) => {
        const lastCell = c === row.length - 1;
        const bottom = rowLine && !lastRow ? 1 : 0;
        const end = columnLine && !lastCell ? 1 : 0;
        if (cell.bottomBorder !== bottom) {
          fail(`row ${r} cell ${c}: bottom border ${cell.bottomBorder}`);
        }
        if (cell.endBorder !== end) {
          fail(`row ${r} cell ${c}: end border ${cell.endBorder}`);
        }
      });
    });
  };
}

const checkOverflow: Check = (tables, fail) => {
  const [wrap, truncate] = tables;
  for (const cell of wrap?.rows.flat() ?? []) {
    if (cell.whiteSpace !== 'normal') {
      fail(`wrap: ${cell.whiteSpace}`);
    }
  }
  for (const cell of truncate?.rows.flat() ?? []) {
    if (cell.whiteSpace !== 'nowrap' || cell.textOverflow !== 'ellipsis') {
      fail(`truncate: ${cell.whiteSpace} ${cell.textOverflow}`);
    }
  }
  if (!wrap?.rows.flat().length || !truncate?.rows.flat().length) {
    fail('a table has no table-cell cells');
  }
};

const checkVerticalAlign: Check = (tables, fail) => {
  ['middle', 'top', 'bottom'].forEach((align, index) => {
    const cells = tables[index]?.rows.flat() ?? [];
    if (cells.length === 0) {
      fail(`table ${index}: no cells`);
    }
    for (const cell of cells) {
      if (cell.verticalAlign !== align) {
        fail(`table ${index}: vertical-align ${cell.verticalAlign}`);
      }
    }
  });
};

// In both cards the outer edge cells pad to the container's edge rule and the
// inner sides keep the balanced density padding. The edge value itself is the
// container-padding record's to set, so this checks alignment, not a pixel
// value: first-column text starts under its header in every row.
const checkContainerEdges: Check = (tables, fail) => {
  if (tables.length !== 2) {
    fail(`${tables.length} tables, expected 2`);
  }
  tables.forEach((table, index) => {
    const row = table.rows[0] ?? [];
    if (row.length < 3) {
      return fail(`card ${index}: fewer than 3 cells`);
    }
    const first = row[0];
    const last = row[row.length - 1];
    if (first.padding.end !== 12 || last.padding.start !== 12) {
      fail(
        `card ${index}: inner sides ${first.padding.end}/${last.padding.start}`,
      );
    }
    table.rows.forEach((cells, r) => {
      if (!near(cells[0]?.textStart ?? null, table.headerTextStart[0])) {
        fail(
          `card ${index} row ${r}: first column text is not under its header`,
        );
      }
    });
  });
};

// Rows with actions (expandable rows) and rows without them line their text up
// under the same header. The trigger spans the inner cell's full width and
// stays inside it. Its block extent is recorded in the receipt and not
// checked: in a row taller than the cell's content it does not reach the top
// and bottom edges (an open gap in the record).
const checkActionRows: Check = ([table], fail) => {
  const rows = table?.rows ?? [];
  const withActions = rows.filter(row => row[1]?.trigger != null);
  const without = rows.filter(row => row[1] != null && row[1].trigger == null);
  if (withActions.length === 0) {
    fail('no row with actions');
  }
  for (const [r, row] of rows.entries()) {
    const cell = row[1];
    if (cell == null) {
      continue;
    }
    if (!near(cell.textStart, table.headerTextStart[1])) {
      fail(
        `row ${r}: text at ${cell.textStart}, header at ${table.headerTextStart[1]}`,
      );
    }
    if (cell.trigger != null) {
      const {box, trigger} = cell;
      if (
        !near(trigger.start, box.start) ||
        !near(trigger.end, box.end) ||
        trigger.top < box.top - 0.5 ||
        trigger.bottom > box.bottom + 0.5
      ) {
        fail(
          `row ${r}: trigger ${JSON.stringify(trigger)} in cell ${JSON.stringify(box)}`,
        );
      }
      const {top, end, bottom, start} = cell.padding;
      if (top + end + bottom + start !== 0) {
        fail(
          `row ${r}: cell with actions keeps padding ${top}/${end}/${bottom}/${start}`,
        );
      }
      // The chevron cell drops its start inset, and the last cell keeps only
      // its end inset, at least the --spacing-2 floor (8px).
      const chevron = row[0];
      const last = row[row.length - 1];
      if (chevron.padding.start !== 0) {
        fail(`row ${r}: chevron cell start padding ${chevron.padding.start}`);
      }
      if (
        last.padding.top !== 0 ||
        last.padding.bottom !== 0 ||
        last.padding.start !== 0 ||
        last.padding.end < 8
      ) {
        fail(`row ${r}: last cell padding ${JSON.stringify(last.padding)}`);
      }
    }
  }
  if (without.length === 0) {
    fail('no row without actions to compare');
  }
};

const cases: AuditCase[] = [
  ...(['light', 'dark'] as const).map(mode => ({
    key: `densities-${mode}`,
    story: 'core-table--all-densities',
    mode,
    direction: 'ltr' as const,
    check: checkDensities,
  })),
  {
    key: 'grid-dividers-light',
    story: 'core-table--grid-dividers',
    mode: 'light',
    direction: 'ltr',
    check: checkDividers(true, true),
  },
  {
    key: 'column-dividers-dark',
    story: 'core-table--column-dividers',
    mode: 'dark',
    direction: 'ltr',
    check: checkDividers(false, true),
  },
  {
    key: 'no-dividers-light',
    story: 'core-table--no-dividers',
    mode: 'light',
    direction: 'ltr',
    check: checkDividers(false, false),
  },
  {
    key: 'children-mode-rtl-dark',
    story: 'core-table--children-mode',
    mode: 'dark',
    direction: 'rtl',
    check: checkDividers(true, false),
  },
  {
    key: 'overflow-light',
    story: 'core-table--overflow-behavior',
    mode: 'light',
    direction: 'ltr',
    check: checkOverflow,
  },
  {
    key: 'vertical-alignment-light',
    story: 'core-table--vertical-alignment',
    mode: 'light',
    direction: 'ltr',
    check: checkVerticalAlign,
  },
  ...(['ltr', 'rtl'] as const).map(direction => ({
    key: `in-card-${direction}-light`,
    story: 'core-table--in-card',
    mode: 'light' as const,
    direction,
    check: checkContainerEdges,
  })),
  ...(['ltr', 'rtl'] as const).flatMap(direction =>
    (['light', 'dark'] as const).map(mode => ({
      key: `action-rows-${direction}-${mode}`,
      story: 'core-tablerowexpansion--not-all-rows-expandable',
      mode,
      direction,
      check: checkActionRows,
    })),
  ),
];

test.describe.configure({retries: 0});

let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

function storyUrl(item: AuditCase) {
  return `${server.origin}/iframe.html?id=${item.story}&viewMode=story&globals=colorMode:${item.mode};astryxTheme:neutral;direction:${item.direction}`;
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
  await page.waitForTimeout(40);
}

async function observe(page: Page): Promise<{
  mode: string | null;
  dpr: number;
  fonts: string;
  storybookError: boolean;
  tables: TableReading[];
}> {
  return page.evaluate(() => {
    const px = (value: string) => Math.round(parseFloat(value) * 100) / 100;
    const logical = (rect: DOMRect, rtl: boolean) => ({
      start: rtl ? rect.right : rect.left,
      end: rtl ? rect.left : rect.right,
      top: rect.top,
      bottom: rect.bottom,
    });
    const textStart = (el: Element, rtl: boolean) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent?.trim()) {
          continue;
        }
        const range = document.createRange();
        range.selectNodeContents(node);
        const rect = range.getBoundingClientRect();
        if (rect.width > 0) {
          return rtl ? rect.right : rect.left;
        }
      }
      return null;
    };
    const cell = (td: HTMLTableCellElement): CellReading => {
      const style = getComputedStyle(td);
      const rtl = style.direction === 'rtl';
      const trigger = td.querySelector(':scope > div');
      return {
        text: (td.textContent ?? '').trim().slice(0, 24),
        target: td.classList.contains('astryx-table-cell'),
        density: td.getAttribute('data-density'),
        padding: {
          top: px(style.paddingTop),
          end: px(rtl ? style.paddingLeft : style.paddingRight),
          bottom: px(style.paddingBottom),
          start: px(rtl ? style.paddingRight : style.paddingLeft),
        },
        bottomBorder: px(style.borderBottomWidth),
        endBorder: px(rtl ? style.borderLeftWidth : style.borderRightWidth),
        whiteSpace: style.whiteSpace,
        textOverflow: style.textOverflow,
        verticalAlign: style.verticalAlign,
        textStart: textStart(td, rtl),
        box: logical(td.getBoundingClientRect(), rtl),
        trigger:
          trigger == null
            ? null
            : logical(trigger.getBoundingClientRect(), rtl),
      };
    };
    return {
      mode: document.documentElement.getAttribute('data-theme'),
      dpr: devicePixelRatio,
      fonts: document.fonts.status,
      storybookError: document.body.classList.contains('sb-show-errordisplay'),
      tables: Array.from(
        document.querySelectorAll('#storybook-root table'),
      ).map(table => {
        const rtl = getComputedStyle(table).direction === 'rtl';
        return {
          headerTextStart: Array.from(table.querySelectorAll('thead th')).map(
            th => textStart(th, rtl),
          ),
          rows: Array.from(table.querySelectorAll('tbody > tr')).map(row =>
            Array.from(
              row.querySelectorAll<HTMLTableCellElement>(
                ':scope > td.astryx-table-cell',
              ),
            ).map(cell),
          ),
        };
      }),
    };
  });
}

test.beforeAll(async () => {
  fs.mkdirSync(OUTPUT, {recursive: true});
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

for (const item of cases) {
  test(item.key, async ({browser}) => {
    const context = await browser.newContext({
      viewport: VIEWPORT,
      deviceScaleFactor: 2,
      colorScheme: item.mode,
      reducedMotion: 'reduce',
    });
    try {
      const page = await context.newPage();
      const pageErrors: string[] = [];
      page.on('pageerror', error => pageErrors.push(String(error)));
      await page.goto(storyUrl(item), {waitUntil: 'load'});
      await page
        .locator('#storybook-root td.astryx-table-cell')
        .first()
        .waitFor();
      await settle(page);
      const observed = await observe(page);

      const failures: string[] = [];
      const fail = (message: string) => failures.push(message);
      if (pageErrors.length > 0) {
        fail(`page errors: ${pageErrors.join(' | ')}`);
      }
      if (observed.storybookError) {
        fail('storybook error display');
      }
      if (observed.mode !== item.mode) {
        fail(`mode ${observed.mode}`);
      }
      if (observed.dpr !== 2) {
        fail(`dpr ${observed.dpr}`);
      }
      if (observed.fonts !== 'loaded') {
        fail(`fonts ${observed.fonts}`);
      }
      item.check(observed.tables, fail);

      const screenshot = await page
        .locator('#storybook-root')
        .screenshot({animations: 'disabled'});
      const screenshotPath = path.join(OUTPUT, `${item.key}.png`);
      fs.writeFileSync(screenshotPath, screenshot);
      const receipt = {
        component: 'TableCell',
        build: storybookSha,
        checkout: checkoutSha,
        story: item.story,
        mode: item.mode,
        direction: item.direction,
        viewport: VIEWPORT,
        pageErrors,
        screenshot: {
          file: path.basename(screenshotPath),
          sha256: createHash('sha256').update(screenshot).digest('hex'),
        },
        observed,
        passed: failures.length === 0,
        failures,
      };
      fs.writeFileSync(
        path.join(OUTPUT, `${item.key}.json`),
        `${JSON.stringify(receipt, null, 2)}\n`,
      );
      expect(failures).toEqual([]);
    } finally {
      await context.close();
    }
  });
}
