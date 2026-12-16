// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit TableRow

/**
 * @file TableRowAudit.a11y.chromium.spec.ts
 * @input Exact-head Table stories with striped, hover and plain body rows, in
 *   children and data-driven mode, under a fine and a touch pointer
 * @output Screenshots and fail-closed sensor receipts of each row's painted
 *   fill at rest and under the pointer, for the TableRow audit
 * @position Component-owned browser evidence; CI runs it only for a TableRow
 *   audit pull request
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

const OUTPUT = path.resolve('table-row-audit-evidence');
const VIEWPORT = {width: 1000, height: 700};

type Mode = 'light' | 'dark';
type Pointer = 'fine' | 'touch';
type Fill = 'none' | 'stripe' | 'hover';

type AuditCase = {
  key: string;
  story: string;
  args?: string;
  mode: Mode;
  pointer: Pointer;
  striped: boolean;
  hover: boolean;
  markedHeader: boolean;
};

type Reading = {
  rows: {header: boolean; fill: string; striped: string | null}[];
  tokens: {stripe: string; hover: string; none: string};
  hoverCapable: boolean;
};

// FR2: a striped table paints every even body row with the stripe; under a
// hover-capable pointer the hovered body row takes the hover fill, which
// replaces the stripe; a header row takes neither.
function expectedFill(
  item: AuditCase,
  bodyIndex: number,
  hovered: boolean,
): Fill {
  if (item.hover && hovered && item.pointer === 'fine') {
    return 'hover';
  }
  return item.striped && bodyIndex % 2 === 1 ? 'stripe' : 'none';
}

const STORIES = [
  {
    name: 'children',
    story: 'core-table--children-mode',
    striped: true,
    hover: true,
    // The story's header row does not set isHeaderRow, so FR2 gives it the
    // body treatment; only its body rows are checked here.
    markedHeader: false,
  },
  {
    name: 'data-striped-hover',
    story: 'core-table--striped-with-hover',
    striped: true,
    hover: true,
    markedHeader: true,
  },
  {
    name: 'data-striped',
    story: 'core-table--default',
    args: 'isStriped:!true',
    striped: true,
    hover: false,
    markedHeader: true,
  },
  {
    name: 'data-hover',
    story: 'core-table--default',
    args: 'hasHover:!true',
    striped: false,
    hover: true,
    markedHeader: true,
  },
];

const cases: AuditCase[] = [
  ...STORIES.flatMap(story =>
    (['light', 'dark'] as const).map(mode => ({
      key: `${story.name}-${mode}`,
      story: story.story,
      args: story.args,
      mode,
      pointer: 'fine' as const,
      striped: story.striped,
      hover: story.hover,
      markedHeader: story.markedHeader,
    })),
  ),
  {
    key: 'data-striped-hover-touch-light',
    story: 'core-table--striped-with-hover',
    mode: 'light',
    pointer: 'touch',
    striped: true,
    hover: true,
    markedHeader: true,
  },
];

test.describe.configure({retries: 0});

let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

function storyUrl(item: AuditCase) {
  const args = item.args ? `&args=${item.args}` : '';
  return `${server.origin}/iframe.html?id=${item.story}&viewMode=story${args}&globals=colorMode:${item.mode};astryxTheme:neutral`;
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

// Each token resolves on a probe inside the table's own theme scope, so the
// expected colors come from the theme and not from the row under test.
async function read(page: Page): Promise<Reading> {
  return page.evaluate(() => {
    const table = document.querySelector('#storybook-root table');
    if (table == null) {
      throw new Error('no table');
    }
    const probe = document.createElement('div');
    table.parentElement?.appendChild(probe);
    const resolve = (value: string) => {
      probe.style.backgroundColor = value;
      return getComputedStyle(probe).backgroundColor;
    };
    const tokens = {
      stripe: resolve('var(--color-background-muted)'),
      hover: resolve('var(--color-overlay-hover)'),
      none: resolve('transparent'),
    };
    probe.remove();
    return {
      tokens,
      hoverCapable: matchMedia('(hover: hover)').matches,
      rows: Array.from(table.querySelectorAll('tr')).map(row => ({
        header: row.parentElement?.tagName === 'THEAD',
        fill: getComputedStyle(row).backgroundColor,
        striped: row.getAttribute('data-striped'),
      })),
    };
  });
}

function checkFills(
  item: AuditCase,
  reading: Reading,
  hoveredBody: number | null,
  hoveredHeader: boolean,
  fail: (message: string) => void,
) {
  const body = reading.rows.filter(row => !row.header);
  const header = reading.rows.filter(row => row.header);
  if (body.length < 4) {
    fail(`${body.length} body rows, expected at least 4`);
  }
  if (header.length !== 1) {
    fail(`${header.length} header rows, expected 1`);
  }
  const named = (fill: Fill) => reading.tokens[fill];
  (item.markedHeader ? header : []).forEach(row => {
    if (row.fill !== reading.tokens.none) {
      fail(
        `header row${hoveredHeader ? ' under the pointer' : ''}: ${row.fill}`,
      );
    }
  });
  body.forEach((row, index) => {
    const expected = expectedFill(item, index, index === hoveredBody);
    if (row.fill !== named(expected)) {
      fail(
        `body row ${index + 1}${index === hoveredBody ? ' under the pointer' : ''}: ${row.fill}, expected ${expected} ${named(expected)}`,
      );
    }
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
    const touch = item.pointer === 'touch';
    const context = await browser.newContext({
      viewport: touch ? {width: 390, height: 844} : VIEWPORT,
      deviceScaleFactor: 2,
      colorScheme: item.mode,
      reducedMotion: 'reduce',
      hasTouch: touch,
      isMobile: touch,
    });
    try {
      const page = await context.newPage();
      const pageErrors: string[] = [];
      page.on('pageerror', error => pageErrors.push(String(error)));
      await page.goto(storyUrl(item), {waitUntil: 'load'});
      await page.locator('#storybook-root tbody tr').first().waitFor();
      await settle(page);

      const failures: string[] = [];
      const fail = (message: string) => failures.push(message);
      if (pageErrors.length > 0) {
        fail(`page errors: ${pageErrors.join(' | ')}`);
      }
      const mode = await page.evaluate(() =>
        document.documentElement.getAttribute('data-theme'),
      );
      if (mode !== item.mode) {
        fail(`mode ${mode}`);
      }

      const atRest = await read(page);
      if (atRest.hoverCapable === touch) {
        fail(`(hover: hover) is ${atRest.hoverCapable}`);
      }
      if (atRest.tokens.stripe === atRest.tokens.none) {
        fail('the stripe token resolves to transparent');
      }
      checkFills(item, atRest, null, false, fail);
      const body = atRest.rows.filter(row => !row.header);
      const stripedBody = body.filter(row => row.striped === 'striped');
      if (stripedBody.length !== (item.striped ? body.length : 0)) {
        fail(`${stripedBody.length} body rows carry data-striped`);
      }
      const stripedHeader = atRest.rows.filter(
        row => row.header && row.striped != null,
      );
      if (item.markedHeader && stripedHeader.length > 0) {
        fail('a header row carries data-striped');
      }

      const frames: {name: string; sha256: string}[] = [];
      const frame = async (name: string) => {
        const shot = await page
          .locator('#storybook-root')
          .screenshot({animations: 'disabled'});
        const file = `${item.key}__${name}.png`;
        fs.writeFileSync(path.join(OUTPUT, file), shot);
        frames.push({
          name: file,
          sha256: createHash('sha256').update(shot).digest('hex'),
        });
      };
      await frame('rest');

      // Point at the first and second body rows (odd and even), then at a
      // marked header row. A touch pointer taps instead.
      const pointed: Record<string, Reading> = {};
      const targets = [
        {name: 'row-1', selector: 'tbody tr:nth-child(1) td', body: 0},
        {name: 'row-2', selector: 'tbody tr:nth-child(2) td', body: 1},
        ...(item.markedHeader
          ? [{name: 'header', selector: 'thead tr th', body: null}]
          : []),
      ];
      for (const target of targets) {
        const cell = page.locator(`#storybook-root ${target.selector}`).last();
        if (touch) {
          await cell.tap();
        } else {
          await cell.hover();
        }
        await settle(page);
        const reading = await read(page);
        pointed[target.name] = reading;
        checkFills(item, reading, target.body, target.body == null, fail);
        await frame(target.name);
      }

      const receipt = {
        component: 'TableRow',
        build: storybookSha,
        checkout: checkoutSha,
        story: item.story,
        args: item.args ?? null,
        mode: item.mode,
        pointer: item.pointer,
        pageErrors,
        frames,
        observed: {atRest, pointed},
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
