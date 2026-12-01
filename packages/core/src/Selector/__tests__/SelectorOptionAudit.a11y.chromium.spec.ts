// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit SelectorOption

/**
 * @file SelectorOptionAudit.a11y.chromium.spec.ts
 * @input Exact-head Selector stories that draw options with SelectorOption:
 *   icon and description, stacked with end content, inline, values in the
 *   trigger and in an InputGroup, long labels in a narrow list, and forced
 *   colors, in light and dark and both directions
 * @output Screenshots and fail-closed sensor receipts for the SelectorOption
 *   whole-component audit
 * @position Component-owned Night Watch browser evidence; CI runs it only for
 *   a SelectorOption audit pull request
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

const EVIDENCE = path.resolve('test-results/selector-option-audit-evidence');
const CUSTOM_STORY = 'core-selector--custom-render';
const LAYOUTS_STORY = 'core-selector--option-layouts';
const VALUES_STORY = 'core-selector--option-descriptions';
const NARROW_STORY = 'core-selector--indicator-space-popover-narrow-start';

type Mode = 'light' | 'dark';
/** Every case runs in the Storybook default theme. */
type Theme = 'neutral';
type Direction = 'ltr' | 'rtl';
type Viewport = {width: number; height: number};
type Check = (condition: boolean, message: string) => void;
type FrameSink = (state: string, observed: unknown) => Promise<void>;

type AuditCase = {
  key: string;
  group: string;
  story: string;
  mode: Mode;
  theme: Theme;
  direction: Direction;
  viewport: Viewport;
  forcedColors?: boolean;
  run: (page: Page, check: Check, frame: FrameSink) => Promise<void>;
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
    const root = document.querySelector('#storybook-root .astryx-selector');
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

/**
 * Text inside a disabled control is the text of an inactive control, which
 * WCAG 1.4.3 exempts from the contrast minimum. Only that pair is excepted;
 * every other rule and every other node still fails the receipt.
 */
async function isInactive(page: Page, selector: string) {
  return page.evaluate(target => {
    const node = document.querySelector(target);
    return (
      node?.closest('[aria-disabled="true"], :disabled') != null ||
      node?.closest('.astryx-selector[data-disabled]') != null
    );
  }, selector);
}

async function checkAxe(page: Page, check: Check) {
  const results = await new AxeBuilder({page})
    .include('body')
    .exclude('#storybook-docs')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const violations: string[] = [];
  const excepted: string[] = [];
  for (const violation of results.violations) {
    for (const node of violation.nodes) {
      const target = node.target.join(' ');
      const line = `${violation.id} ${target}: ${node.failureSummary}`;
      if (
        violation.id === 'color-contrast' &&
        (await isInactive(page, target))
      ) {
        excepted.push(line);
      } else {
        violations.push(line);
      }
    }
  }
  check(violations.length === 0, `axe: ${violations.join(' | ')}`);
  check(results.passes.length > 0, 'axe checked nothing');
  return {violations, excepted, passes: results.passes.length};
}

/** Every visible SelectorOption row: its parts, geometry and reset styles. */
async function readRows(page: Page) {
  return page.evaluate(() => {
    const box = (element: Element | null) => {
      if (element == null) {
        return null;
      }
      const rect = element.getBoundingClientRect();
      return {
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
      };
    };
    return [
      ...document.querySelectorAll<HTMLElement>('.astryx-selector-option'),
    ]
      .filter(row => row.checkVisibility())
      .map(row => {
        const style = getComputedStyle(row);
        const icon = row.querySelector('.astryx-icon');
        const end = row.querySelector('.astryx-badge');
        const texts = [...row.querySelectorAll<HTMLElement>('span, div')]
          .filter(
            element =>
              element.children.length === 0 &&
              (element.textContent ?? '').trim() !== '' &&
              (end == null || !end.contains(element)),
          )
          .map(element => ({
            text: (element.textContent ?? '').trim(),
            box: box(element),
            ellipsis: getComputedStyle(element).textOverflow === 'ellipsis',
            cut: element.scrollWidth > element.clientWidth,
          }));
        return {
          inOption: row.closest('[role="option"]') != null,
          inTrigger: row.closest('#storybook-root button') != null,
          role: row.getAttribute('role'),
          tabIndex: row.getAttribute('tabindex'),
          padding: [
            style.paddingBlockStart,
            style.paddingInlineStart,
            style.paddingBlockEnd,
            style.paddingInlineEnd,
          ],
          radius: style.borderTopLeftRadius,
          minWidth: style.minWidth,
          icon:
            icon == null
              ? null
              : {
                  size: icon.getAttribute('data-size'),
                  color: icon.getAttribute('data-color'),
                  hidden: icon.closest('[aria-hidden="true"]') != null,
                  box: box(icon),
                },
          texts,
          end: end == null ? null : {text: end.textContent, box: box(end)},
          box: box(row),
        };
      });
  });
}

type Row = Awaited<ReturnType<typeof readRows>>[number];

function checkReset(check: Check, row: Row, name: string) {
  check(
    row.padding.every(value => value === '0px'),
    `${name}: padding ${row.padding.join(' ')}`,
  );
  check(row.radius === '0px', `${name}: radius ${row.radius}`);
  check(row.minWidth === '0px', `${name}: min-width ${row.minWidth}`);
  check(
    row.role == null && row.tabIndex == null,
    `${name}: role ${row.role} tabindex ${row.tabIndex}`,
  );
}

/** The icon sits at the label's inline start: left in LTR, right in RTL. */
function checkIconStart(check: Check, row: Row, direction: Direction) {
  const name = row.texts[0]?.text ?? '?';
  const label = row.texts[0]?.box;
  const icon = row.icon?.box;
  check(row.icon != null, `${name}: no icon`);
  check(
    row.icon?.size === 'sm' && row.icon?.color === 'secondary',
    `${name}: icon ${row.icon?.size} ${row.icon?.color}`,
  );
  check(row.icon?.hidden === true, `${name}: icon is not decorative`);
  check(
    icon != null &&
      label != null &&
      (direction === 'ltr'
        ? icon.right <= label.left + 1
        : icon.left >= label.right - 1),
    `${name}: icon not at the inline start`,
  );
}

async function openSelector(page: Page, index: number) {
  const trigger = page.locator('#storybook-root [role="combobox"]').nth(index);
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await settle(page);
}

const cases: AuditCase[] = [];

for (const mode of ['light', 'dark'] as const) {
  for (const direction of ['ltr', 'rtl'] as const) {
    cases.push({
      key: `custom-render__${mode}__${direction}`,
      group: 'stacked',
      story: CUSTOM_STORY,
      mode,
      theme: 'neutral',
      direction,
      viewport: DESKTOP,
      run: async (page, check, frame) => {
        await openSelector(page, 0);
        const rows = (await readRows(page)).filter(row => row.inOption);
        check(rows.length === 3, `${rows.length} option rows, expected 3`);
        for (const row of rows) {
          const name = row.texts[0]?.text ?? '?';
          checkReset(check, row, name);
          checkIconStart(check, row, direction);
          const label = row.texts[0]?.box;
          const description = row.texts[1]?.box;
          check(
            label != null &&
              description != null &&
              description.top >= label.bottom - 1,
            `${name}: description is not below the label`,
          );
        }
        const axe = await checkAxe(page, check);
        await frame('open', {rows, axe});
      },
    });
    cases.push({
      key: `option-layouts__${mode}__${direction}`,
      group: 'layouts',
      story: LAYOUTS_STORY,
      mode,
      theme: 'neutral',
      direction,
      viewport: DESKTOP,
      run: async (page, check, frame) => {
        await openSelector(page, 0);
        const stacked = (await readRows(page)).filter(row => row.inOption);
        check(stacked.length === 2, `${stacked.length} stacked rows`);
        for (const row of stacked) {
          const name = row.texts[0]?.text ?? '?';
          checkReset(check, row, name);
          checkIconStart(check, row, direction);
          const description = row.texts[1]?.box;
          const end = row.end?.box;
          check(end != null, `${name}: no end content`);
          check(
            end != null &&
              description != null &&
              (direction === 'ltr'
                ? end.left >= description.right - 1
                : end.right <= description.left + 1),
            `${name}: end content is not after the text`,
          );
        }
        const stackedAxe = await checkAxe(page, check);
        await frame('stacked-open', {stacked, axe: stackedAxe});
        await page.keyboard.press('Escape');
        await settle(page);

        await openSelector(page, 1);
        const inline = (await readRows(page)).filter(row => row.inOption);
        check(inline.length === 2, `${inline.length} inline rows`);
        for (const row of inline) {
          const label = row.texts[0]?.box;
          const description = row.texts[1]?.box;
          check(
            label != null &&
              description != null &&
              Math.abs(label.top - description.top) < label.height,
            `${row.texts[0]?.text}: the inline description is on another line`,
          );
        }
        const inlineAxe = await checkAxe(page, check);
        await frame('inline-open', {inline, axe: inlineAxe});
      },
    });
  }
}

for (const mode of ['light', 'dark'] as const) {
  cases.push({
    key: `values__${mode}__ltr`,
    group: 'values',
    story: VALUES_STORY,
    mode,
    theme: 'neutral',
    direction: 'ltr',
    viewport: DESKTOP,
    run: async (page, check, frame) => {
      const rows = (await readRows(page)).filter(row => row.inTrigger);
      check(rows.length === 3, `${rows.length} trigger values, expected 3`);
      const lines = rows.map(row => {
        const label = row.texts[0]?.box;
        const description = row.texts[1]?.box;
        if (label == null || description == null) {
          return 'one';
        }
        return description.top >= label.bottom - 1 ? 'stacked' : 'inline';
      });
      check(
        lines.join(',') === 'one,stacked,inline',
        `trigger values ${lines.join(',')}, expected one,stacked,inline`,
      );
      for (const row of rows) {
        checkReset(check, row, row.texts[0]?.text ?? '?');
      }
      const axe = await checkAxe(page, check);
      await frame('rest', {rows, lines, axe});
    },
  });
}

// The narrow-list story fixes its own direction, so it runs once.
{
  const direction = 'ltr';
  cases.push({
    key: `narrow__light__${direction}`,
    group: 'narrow',
    story: NARROW_STORY,
    mode: 'light',
    theme: 'neutral',
    direction,
    viewport: DESKTOP,
    run: async (page, check, frame) => {
      await expect(page.locator('[role="option"]').first()).toBeVisible();
      await settle(page);
      const rows = (await readRows(page)).filter(row => row.inOption);
      check(rows.length > 0, 'no option rows');
      const labels = rows.map(row => row.texts[0]);
      check(
        labels.some(label => label?.ellipsis === true && label.cut),
        `no long label is cut with an ellipsis: ${JSON.stringify(labels)}`,
      );
      for (const row of rows) {
        check(row.minWidth === '0px', `min-width ${row.minWidth}`);
      }
      await frame('open', {rows});
    },
  });
}

cases.push({
  key: 'custom-render__light__ltr__forced-colors',
  group: 'forced-colors',
  story: CUSTOM_STORY,
  mode: 'light',
  theme: 'neutral',
  direction: 'ltr',
  viewport: DESKTOP,
  forcedColors: true,
  run: async (page, check, frame) => {
    await openSelector(page, 0);
    const rows = (await readRows(page)).filter(row => row.inOption);
    check(rows.length === 3, `${rows.length} option rows`);
    for (const row of rows) {
      check(
        (row.icon?.box?.width ?? 0) > 0,
        `${row.texts[0]?.text}: icon not drawn`,
      );
    }
    await frame('open', {rows});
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
  // The pointer position survives navigation; park it so it cannot hover the
  // next story.
  await page.mouse.move(0, 0);
  await page.emulateMedia({
    colorScheme: item.mode,
    reducedMotion: 'reduce',
    forcedColors: item.forcedColors ? 'active' : 'none',
  });
  const pageErrors: string[] = [];
  const onError = (error: Error) => pageErrors.push(String(error));
  page.on('pageerror', onError);
  const url = `${server.origin}/iframe.html?id=${item.story}&viewMode=story&globals=colorMode:${item.mode};astryxTheme:${item.theme};direction:${item.direction}`;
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
    // An open layer renders outside the story root, so the frame covers it.
    const clip = await page.evaluate(() => {
      const boxes = [
        document.querySelector('#storybook-root'),
        ...document.querySelectorAll('[popover]:popover-open'),
        ...document.querySelectorAll('dialog[open]'),
      ]
        .filter(element => element != null)
        .map(element => element.getBoundingClientRect())
        .filter(box => box.width > 0 && box.height > 0);
      const left = Math.max(0, Math.min(...boxes.map(box => box.left)) - 8);
      const top = Math.max(0, Math.min(...boxes.map(box => box.top)) - 8);
      const right = Math.min(
        innerWidth,
        Math.max(...boxes.map(box => box.right)) + 8,
      );
      const bottom = Math.min(
        innerHeight,
        Math.max(...boxes.map(box => box.bottom)) + 8,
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
      .locator('#storybook-root .astryx-selector')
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
    check(sensors.reducedMotion, `reduced motion ${sensors.reducedMotion}`);
    check(
      sensors.forcedColors === (item.forcedColors ?? false),
      `forced colors ${sensors.forcedColors}`,
    );
    await item.run(page, check, frame);
  } catch (error) {
    check(false, `run threw: ${String(error)}`);
  }
  page.off('pageerror', onError);
  check(pageErrors.length === 0, `page errors: ${pageErrors.join(' | ')}`);
  const receipt = {
    component: 'SelectorOption',
    build: storybookSha,
    checkout: checkoutSha,
    story: item.story,
    mode: item.mode,
    theme: item.theme,
    direction: item.direction,
    viewport: item.viewport,
    reducedMotion: 'reduce',
    forcedColors: item.forcedColors ?? false,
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
