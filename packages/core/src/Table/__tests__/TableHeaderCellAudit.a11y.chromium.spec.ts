// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit TableHeaderCell

/**
 * @file TableHeaderCellAudit.a11y.chromium.spec.ts
 * @input Exact-head Table stories that render TableHeaderCell in each density, divider, container and direction setup
 * @output Screenshots and fail-closed sensor receipts for the TableHeaderCell whole-component audit
 * @position Component-owned browser evidence; CI runs it on a TableHeaderCell audit pull request, on a change to its component, and in the release check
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

const OUTPUT = path.resolve('table-header-cell-audit-evidence');
const VIEWPORT = {width: 1100, height: 900};

type Mode = 'light' | 'dark';
type Direction = 'ltr' | 'rtl';

type HeaderReading = {
  text: string;
  target: boolean;
  density: string | null;
  padding: {top: number; end: number; bottom: number; start: number};
  bottomBorder: number;
  endBorder: number;
  textAlign: string;
  textStart: number | null;
  textEnd: number | null;
};

type TableReading = {
  columnHeaders: number;
  headers: HeaderReading[];
  firstRow: {textStart: number | null; textEnd: number | null}[];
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

// Expected values come from the story source and the header's density styles
// (--spacing-1 to --spacing-4 at the default root size), not from the page
// under test.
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
    const header = table.headers[1];
    if (header == null) {
      return fail(`table ${index}: no inner header cell`);
    }
    if (!header.target) {
      fail(`table ${index}: no table-header-cell target`);
    }
    if (header.density !== expected.density) {
      fail(`table ${index}: density ${header.density}`);
    }
    const {top, end, bottom, start} = header.padding;
    if (top !== expected.block || bottom !== expected.block) {
      fail(`table ${index}: block padding ${top}/${bottom}`);
    }
    if (start !== expected.inline || end !== expected.inline) {
      fail(`table ${index}: inline padding ${start}/${end}`);
    }
  });
};

// The header always draws its bottom divider; a column divider follows the
// Table's dividers and the last header cell omits it.
function checkDividers(columnLine: boolean): Check {
  return ([table], fail) => {
    const headers = table?.headers ?? [];
    if (headers.length < 2) {
      return fail('fewer than two header cells');
    }
    headers.forEach((header, c) => {
      const end = columnLine && c < headers.length - 1 ? 1 : 0;
      if (header.bottomBorder !== 1) {
        fail(`header ${c}: bottom border ${header.bottomBorder}`);
      }
      if (header.endBorder !== end) {
        fail(`header ${c}: end border ${header.endBorder}`);
      }
    });
  };
}

// In both cards the outer header cells pad like the body's edge cells, so
// each start-aligned header starts where its column's first body text starts.
// The edge value itself is the container-padding record's to set.
const checkContainerEdges: Check = (tables, fail) => {
  if (tables.length !== 2) {
    fail(`${tables.length} tables, expected 2`);
  }
  tables.forEach((table, index) => {
    if (table.headers.length < 3) {
      return fail(`card ${index}: fewer than 3 header cells`);
    }
    table.headers.forEach((header, c) => {
      if (!near(header.textStart, table.firstRow[c]?.textStart ?? null)) {
        fail(
          `card ${index} header ${c}: text at ${header.textStart}, body at ${table.firstRow[c]?.textStart}`,
        );
      }
    });
    const first = table.headers[0];
    const last = table.headers[table.headers.length - 1];
    if (first.padding.end !== 12 || last.padding.start !== 12) {
      fail(
        `card ${index}: inner sides ${first.padding.end}/${last.padding.start}`,
      );
    }
  });
};

// The Column alignment story aligns its four columns start, start, center and
// end. Each heading lines up with its column's first body text by that
// alignment, in either direction.
const COLUMN_ALIGNMENT = ['start', 'start', 'center', 'end'];

const checkAlignment: Check = ([table], fail) => {
  const headers = table?.headers ?? [];
  if (
    headers.length !== COLUMN_ALIGNMENT.length ||
    table.firstRow.length !== COLUMN_ALIGNMENT.length
  ) {
    return fail(
      `${headers.length} headers and ${table?.firstRow.length} body cells, expected ${COLUMN_ALIGNMENT.length}`,
    );
  }
  const middle = (edges: {textStart: number | null; textEnd: number | null}) =>
    edges.textStart != null && edges.textEnd != null
      ? (edges.textStart + edges.textEnd) / 2
      : null;
  COLUMN_ALIGNMENT.forEach((align, c) => {
    const header = headers[c];
    const body = table.firstRow[c];
    if (header.textAlign !== align) {
      fail(`header ${c}: text-align ${header.textAlign}, expected ${align}`);
    }
    if (align === 'end' && !near(header.textEnd, body.textEnd)) {
      fail(`header ${c}: ends at ${header.textEnd}, body at ${body.textEnd}`);
    }
    if (align === 'center' && !near(middle(header), middle(body), 1)) {
      fail(
        `header ${c}: centered at ${middle(header)}, body at ${middle(body)}`,
      );
    }
    if (align === 'start' && !near(header.textStart, body.textStart)) {
      fail(
        `header ${c}: starts at ${header.textStart}, body at ${body.textStart}`,
      );
    }
  });
};

const cases: AuditCase[] = [
  {
    key: 'densities-light',
    story: 'core-table--all-densities',
    mode: 'light',
    direction: 'ltr',
    check: checkDensities,
  },
  {
    key: 'no-dividers-light',
    story: 'core-table--no-dividers',
    mode: 'light',
    direction: 'ltr',
    check: checkDividers(false),
  },
  {
    key: 'grid-dividers-dark',
    story: 'core-table--grid-dividers',
    mode: 'dark',
    direction: 'ltr',
    check: checkDividers(true),
  },
  ...(['ltr', 'rtl'] as const).map(direction => ({
    key: `in-card-${direction}-light`,
    story: 'core-table--in-card',
    mode: 'light' as const,
    direction,
    check: checkContainerEdges,
  })),
  ...(['ltr', 'rtl'] as const).map(direction => ({
    key: `column-alignment-${direction}-dark`,
    story: 'core-table--column-alignment',
    mode: 'dark' as const,
    direction,
    check: checkAlignment,
  })),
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
  const reading = await page.evaluate(() => {
    const px = (value: string) => Math.round(parseFloat(value) * 100) / 100;
    const textEdges = (el: Element, rtl: boolean) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent?.trim()) {
          continue;
        }
        const range = document.createRange();
        range.selectNodeContents(node);
        const rect = range.getBoundingClientRect();
        if (rect.width > 0) {
          return {
            textStart: rtl ? rect.right : rect.left,
            textEnd: rtl ? rect.left : rect.right,
          };
        }
      }
      return {textStart: null, textEnd: null};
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
        const firstRow = table.querySelector('tbody > tr');
        return {
          columnHeaders: 0,
          headers: Array.from(table.querySelectorAll('thead th')).map(th => {
            const style = getComputedStyle(th);
            return {
              text: (th.textContent ?? '').trim().slice(0, 24),
              target: th.classList.contains('astryx-table-header-cell'),
              density: th.getAttribute('data-density'),
              padding: {
                top: px(style.paddingTop),
                end: px(rtl ? style.paddingLeft : style.paddingRight),
                bottom: px(style.paddingBottom),
                start: px(rtl ? style.paddingRight : style.paddingLeft),
              },
              bottomBorder: px(style.borderBottomWidth),
              endBorder: px(
                rtl ? style.borderLeftWidth : style.borderRightWidth,
              ),
              textAlign: style.textAlign,
              ...textEdges(th, rtl),
            };
          }),
          firstRow: firstRow
            ? Array.from(firstRow.children).map(td => textEdges(td, rtl))
            : [],
        };
      }),
    };
  });
  const tables = page.locator('#storybook-root table');
  for (const [index, table] of reading.tables.entries()) {
    table.columnHeaders = await tables
      .nth(index)
      .getByRole('columnheader')
      .count();
  }
  return reading;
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
        .locator('#storybook-root th.astryx-table-header-cell')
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
      observed.tables.forEach((table, index) => {
        if (table.columnHeaders !== table.headers.length) {
          fail(
            `table ${index}: ${table.columnHeaders} column headers for ${table.headers.length} header cells`,
          );
        }
      });
      item.check(observed.tables, fail);

      const screenshot = await page
        .locator('#storybook-root')
        .screenshot({animations: 'disabled'});
      const screenshotPath = path.join(OUTPUT, `${item.key}.png`);
      fs.writeFileSync(screenshotPath, screenshot);
      const receipt = {
        component: 'TableHeaderCell',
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
