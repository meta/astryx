// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit PowerSearchFilterEditor

/**
 * @file PowerSearchFilterEditorAudit.a11y.chromium.spec.ts
 * @input Exact-head PowerSearch stories whose tokens open the built-in filter
 *   editor: preset filters in light and dark and right to left, and the
 *   read-only field
 * @output Screenshots and fail-closed sensor receipts for the
 *   PowerSearchFilterEditor whole-component audit
 * @position Component-owned browser evidence for the PowerSearchFilterEditor
 *   audit; CI runs it only for a PowerSearchFilterEditor audit pull request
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

const EVIDENCE = path.resolve(
  'test-results/power-search-filter-editor-audit-evidence',
);
const STORIES = {
  preset: 'core-powersearch--with-preset-filters',
  readOnly: 'core-powersearch--read-only',
} as const;

type Mode = 'light' | 'dark';
type Direction = 'ltr' | 'rtl';
type Check = (condition: boolean, message: string) => void;
type FrameSink = (state: string, observed: unknown) => Promise<void>;

type AuditCase = {
  key: string;
  story: keyof typeof STORIES;
  mode: Mode;
  direction: Direction;
  run: (
    page: Page,
    item: AuditCase,
    check: Check,
    frame: FrameSink,
  ) => Promise<void>;
};

const ROOT = '#storybook-root';
/** A token that opens its editor: the button inside an editable token. */
const TOKEN = `${ROOT} .astryx-power-search .astryx-token button[aria-haspopup="dialog"]`;
/** WCAG 2.2 1.4.3 normal text contrast. */
const TEXT_CONTRAST = 4.5;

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
    const field = document.querySelector(
      '#storybook-root .astryx-power-search',
    );
    return {
      theme: document
        .querySelector('[data-astryx-theme]')
        ?.getAttribute('data-astryx-theme'),
      mode:
        document.documentElement.getAttribute('data-theme') ??
        document.documentElement.style.getPropertyValue('color-scheme'),
      direction: field == null ? null : getComputedStyle(field).direction,
      viewport: {width: innerWidth, height: innerHeight},
      dpr: devicePixelRatio,
      fonts: document.fonts.status,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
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
    violation.nodes.map(node => `${violation.id} ${node.target.join(' ')}`),
  );
  check(violations.length === 0, `axe: ${violations.join(' | ')}`);
  check(results.passes.length > 0, 'axe checked nothing');
  return {violations, passes: results.passes.length};
}

/** The channels of an `rgb()` or `rgba()` color, or null for any other form. */
function channels(color: string): number[] | null {
  const match = /^rgba?\(([^)]+)\)$/.exec(color.trim());
  if (match == null) {
    return null;
  }
  const values = match[1]
    .split(/[\s,/]+/)
    .filter(Boolean)
    .map(Number);
  return values.length === 3 ? [...values, 1] : values;
}

/**
 * WCAG contrast of `foreground` composited over the opaque `backdrop`; 0 when
 * either color cannot be read, so the check fails.
 */
function contrast(foreground: string, backdrop: string) {
  const back = channels(backdrop);
  const fore = channels(foreground);
  if (back == null || fore == null) {
    return 0;
  }
  const [br, bg, bb] = back;
  const [fr, fg, fb, fa] = fore;
  const mix = (f: number, b: number) => f * fa + b * (1 - fa);
  const luminance = (r: number, g: number, b: number) => {
    const linear = (value: number) => {
      const v = value / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  };
  const a = luminance(mix(fr, br), mix(fg, bg), mix(fb, bb));
  const b = luminance(br, bg, bb);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/**
 * The open editor: its controls in DOM order with role, name, text, disabled
 * state and paint, where focus is, and the surface the controls draw on.
 */
async function readEditor(page: Page) {
  return page.evaluate(() => {
    const parse = (color: string): number[] | null => {
      const match = /^rgba?\(([^)]+)\)$/.exec(color.trim());
      if (match == null) {
        return null;
      }
      const values = match[1]
        .split(/[\s,/]+/)
        .filter(Boolean)
        .map(Number);
      return values.length === 3 ? [...values, 1] : values;
    };
    // Composites every translucent ancestor background over the first opaque
    // one, so the surface is the color a control's text is drawn on.
    const surface = (element: Element): string => {
      const layers: number[][] = [];
      let base: number[] | null = null;
      for (
        let node: Element | null = element;
        node;
        node = node.parentElement
      ) {
        const color = parse(getComputedStyle(node).backgroundColor);
        if (color == null) {
          return 'unreadable';
        }
        if (color[3] >= 1) {
          base = color;
          break;
        }
        if (color[3] > 0) {
          layers.push(color);
        }
      }
      if (base == null) {
        return 'unreadable';
      }
      let [r, g, b] = base;
      for (const [lr, lg, lb, la] of layers.reverse()) {
        r = lr * la + r * (1 - la);
        g = lg * la + g * (1 - la);
        b = lb * la + b * (1 - la);
      }
      return `rgb(${r}, ${g}, ${b})`;
    };
    const dialogs = Array.from(
      document.querySelectorAll<HTMLElement>('[role="dialog"]'),
    ).filter(el => el.getBoundingClientRect().width > 0);
    const dialog = dialogs[dialogs.length - 1];
    if (dialog == null) {
      return null;
    }
    const nameOf = (el: Element) => {
      const labelledBy = el.getAttribute('aria-labelledby');
      if (labelledBy) {
        return labelledBy
          .split(/\s+/)
          .map(id => document.getElementById(id)?.textContent ?? '')
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
      }
      const label = el.getAttribute('aria-label');
      if (label != null) {
        return label.trim();
      }
      // A labelable control, such as a Selector's trigger button, takes its
      // name from its label elements before its own text.
      const labels = (el as HTMLButtonElement).labels;
      if (labels != null && labels.length > 0) {
        return Array.from(labels)
          .map(item => item.textContent ?? '')
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
      }
      return (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    };
    const controls = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'button, input, [role="combobox"], [tabindex]:not([tabindex="-1"])',
      ),
    )
      .filter(el => el.getClientRects().length > 0)
      .filter(
        (el, index, all) =>
          !all.some((other, i) => i < index && other.contains(el)),
      )
      .map(el => {
        const style = getComputedStyle(el);
        return {
          tag: el.tagName,
          role: el.getAttribute('role') ?? el.tagName.toLowerCase(),
          name: nameOf(el),
          text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(),
          disabled:
            (el as HTMLButtonElement).disabled === true ||
            el.getAttribute('aria-disabled') === 'true',
          color: style.color,
          surface: surface(el),
          focused: el.contains(document.activeElement),
        };
      });
    const box = dialog.getBoundingClientRect();
    return {
      name: nameOf(dialog),
      controls,
      activeTag: document.activeElement?.tagName ?? null,
      focusInDialog: dialog.contains(document.activeElement),
      box: {left: box.left, right: box.right},
      viewport: innerWidth,
    };
  });
}

async function tokenTexts(page: Page) {
  return page
    .locator(TOKEN)
    .evaluateAll(els =>
      els.map(el => (el.textContent ?? '').replace(/\s+/g, ' ').trim()),
    );
}

async function openFirstToken(page: Page) {
  await page.locator(TOKEN).first().focus();
  await page.keyboard.press('Enter');
  await expect
    .poll(async () => (await readEditor(page)) != null, {timeout: 5_000})
    .toBe(true)
    .catch(() => {});
  // The value control takes focus one frame after the editor mounts.
  await expect
    .poll(
      async () =>
        (await readEditor(page))?.controls.find(c => c.focused)?.name ?? '',
      {timeout: 5_000},
    )
    .not.toBe('')
    .catch(() => {});
  await settle(page);
}

async function editCase(
  page: Page,
  item: AuditCase,
  check: Check,
  frame: FrameSink,
) {
  const before = await tokenTexts(page);
  check(before.length === 2, `tokens ${JSON.stringify(before)}`);
  await openFirstToken(page);
  const open = await readEditor(page);
  check(open != null, 'Enter on a token opened no editor');
  if (open == null) {
    return;
  }
  const names = open.controls.map(c => c.name);
  const field = open.controls[0];
  const operator = open.controls[1];
  check(field?.name === 'Field', `field control ${field?.name}`);
  check(field?.text === 'Status', `field text ${field?.text}`);
  check(operator?.name === 'Operator', `operator control ${operator?.name}`);
  check(
    open.controls[2]?.name === 'Value',
    `value control ${open.controls[2]?.name}`,
  );
  check(operator?.text === 'is', `operator text ${operator?.text}`);
  // Focus lands on the value control, the first control after the operator.
  const focusedIndex = open.controls.findIndex(c => c.focused);
  check(
    focusedIndex === 2,
    `focus at control ${focusedIndex} of ${names.join(', ')}`,
  );
  for (const label of ['Delete', 'Cancel', 'Apply']) {
    const button = open.controls.find(
      c => c.role === 'button' && c.name === label,
    );
    check(button != null, `no ${label} button in ${names.join(', ')}`);
    if (button != null) {
      check(!button.disabled, `${label} is disabled`);
      const ratio = contrast(button.color, button.surface);
      check(
        ratio >= TEXT_CONTRAST,
        `${label} text contrast ${ratio.toFixed(2)} (${button.color} on ${button.surface})`,
      );
    }
  }
  check(
    open.box.left >= 0 && open.box.right <= open.viewport,
    `editor ${open.box.left}..${open.box.right} leaves the viewport`,
  );
  const axe = await checkAxe(page, check);
  await frame('open', {...open, axe});

  // Escape cancels: the editor closes and the filters do not change.
  await page.keyboard.press('Escape');
  await expect
    .poll(async () => (await readEditor(page)) == null, {timeout: 5_000})
    .toBe(true)
    .catch(() => {});
  check((await readEditor(page)) == null, 'Escape left the editor open');
  check(
    JSON.stringify(await tokenTexts(page)) === JSON.stringify(before),
    'Escape changed the filters',
  );

  // Cancel closes it too, with no change.
  await openFirstToken(page);
  await page
    .locator('[role="dialog"]')
    .last()
    .getByRole('button', {name: 'Cancel', exact: true})
    .click();
  await expect
    .poll(async () => (await readEditor(page)) == null, {timeout: 5_000})
    .toBe(true)
    .catch(() => {});
  check((await readEditor(page)) == null, 'Cancel left the editor open');
  check(
    JSON.stringify(await tokenTexts(page)) === JSON.stringify(before),
    'Cancel changed the filters',
  );

  // Delete removes the edited filter.
  await openFirstToken(page);
  await page
    .locator('[role="dialog"]')
    .last()
    .getByRole('button', {name: 'Delete', exact: true})
    .click();
  await expect
    .poll(async () => (await tokenTexts(page)).length, {timeout: 5_000})
    .toBe(1)
    .catch(() => {});
  const after = await tokenTexts(page);
  check(
    after.length === 1 && after[0] === before[1],
    `after Delete ${JSON.stringify(after)}`,
  );
  await settle(page);
  await frame('deleted', {before, after});
}

async function readOnlyCase(
  page: Page,
  item: AuditCase,
  check: Check,
  frame: FrameSink,
) {
  const tokens = await tokenTexts(page);
  if (tokens.length === 0) {
    // A read-only field whose tokens open no editor shows nothing to audit
    // here; the receipt records it.
    await frame('rest', {tokens, opens: false});
    return;
  }
  await openFirstToken(page);
  const open = await readEditor(page);
  check(open != null, 'Enter on a read-only token opened no editor');
  if (open == null) {
    return;
  }
  const names = open.controls.map(c => c.name);
  check(
    !names.includes('Delete'),
    `read-only editor offers Delete: ${names.join(', ')}`,
  );
  for (const control of open.controls.slice(0, 3)) {
    check(control.disabled, `read-only ${control.name} is enabled`);
  }
  const axe = await checkAxe(page, check);
  await frame('open', {...open, axe});
  await page.keyboard.press('Escape');
}

const cases: AuditCase[] = [];
for (const mode of ['light', 'dark'] as const) {
  cases.push({
    key: `preset__${mode}__ltr`,
    story: 'preset',
    mode,
    direction: 'ltr',
    run: editCase,
  });
}
cases.push({
  key: 'preset__light__rtl',
  story: 'preset',
  mode: 'light',
  direction: 'rtl',
  run: editCase,
});
cases.push({
  key: 'read-only__light__ltr',
  story: 'readOnly',
  mode: 'light',
  direction: 'ltr',
  run: readOnlyCase,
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
  const story = STORIES[item.story];
  await page.setViewportSize({width: 1180, height: 800});
  await page.mouse.move(0, 0);
  await page.emulateMedia({colorScheme: item.mode, reducedMotion: 'reduce'});
  const pageErrors: string[] = [];
  const onError = (error: Error) => pageErrors.push(String(error));
  page.on('pageerror', onError);
  const failures: string[] = [];
  const check: Check = (condition, message) => {
    if (!condition) {
      failures.push(message);
    }
  };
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
  let sensors: Awaited<ReturnType<typeof pageSensors>> | null = null;
  try {
    await page.goto(
      `${server.origin}/iframe.html?id=${story}&viewMode=story&globals=colorMode:${item.mode};astryxTheme:neutral;direction:${item.direction}`,
      {waitUntil: 'load'},
    );
    await page
      .locator(`${ROOT} .astryx-power-search`)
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
    check(sensors.theme === 'neutral', `theme ${sensors.theme}`);
    check(
      sensors.direction === item.direction,
      `direction ${sensors.direction}`,
    );
    check(sensors.dpr === 2, `dpr ${sensors.dpr}`);
    check(sensors.fonts === 'loaded', `fonts ${sensors.fonts}`);
    check(sensors.reducedMotion, 'reduced motion');
    await item.run(page, item, check, frame);
  } catch (error) {
    check(false, `run threw: ${String(error)}`);
  }
  page.off('pageerror', onError);
  check(pageErrors.length === 0, `page errors: ${pageErrors.join(' | ')}`);
  const receipt = {
    component: 'PowerSearchFilterEditor',
    build: storybookSha,
    checkout: checkoutSha,
    story,
    mode: item.mode,
    direction: item.direction,
    viewport: {width: 1180, height: 800},
    reducedMotion: 'reduce',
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

test('filter editor', async ({browser}) => {
  test.setTimeout(240_000);
  const context = await browser.newContext({deviceScaleFactor: 2});
  try {
    const page = await context.newPage();
    const failures: string[] = [];
    for (const item of cases) {
      failures.push(...(await runCase(page, item)));
    }
    expect(failures).toEqual([]);
  } finally {
    await context.close();
  }
});
