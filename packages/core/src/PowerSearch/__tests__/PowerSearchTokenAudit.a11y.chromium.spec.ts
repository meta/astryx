// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit PowerSearchToken

/**
 * @file PowerSearchTokenAudit.a11y.chromium.spec.ts
 * @input The exact-head PowerSearch story whose `components.Token` override
 *   renders PowerSearchToken, in light and dark and right to left, and the
 *   multi-value story with PowerSearch's own tokens for comparison
 * @output Screenshots and fail-closed sensor receipts for the
 *   PowerSearchToken whole-component audit
 * @position Component-owned browser evidence for the PowerSearchToken audit;
 *   CI runs it only for a PowerSearchToken audit pull request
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

const EVIDENCE = path.resolve('test-results/power-search-token-audit-evidence');
const STORIES = {
  override: 'core-powersearch--default-token-override',
  builtIn: 'core-powersearch--with-enum-list-filters',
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
/** A filter token in the field. */
const TOKEN = `${ROOT} .astryx-power-search .astryx-token`;
/** A token's own action: the first button inside the token. */
const ACTION = `${TOKEN} > button:first-of-type`;
/** WCAG 2.2 1.4.3 normal text contrast. */
const TEXT_CONTRAST = 4.5;
/** WCAG 2.2 1.4.11 non-text contrast, for the focus outline. */
const NON_TEXT_CONTRAST = 3;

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
 * Every token in the field: what it shows, how its action and remove buttons
 * are named, its popup state, and the paint of its value and focus outline.
 */
async function readTokens(page: Page) {
  return page.locator(TOKEN).evaluateAll(tokens => {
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
    // one, so the surface is the color the token's text is drawn on.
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
    const squash = (text: string | null) =>
      (text ?? '').replace(/\s+/g, ' ').trim();
    return tokens.map(token => {
      const buttons = Array.from(token.querySelectorAll(':scope > button'));
      const action = buttons.length > 1 ? buttons[0] : null;
      const remove = buttons[buttons.length - 1] ?? null;
      const valueElement =
        action?.nextElementSibling?.tagName === 'SPAN'
          ? action.nextElementSibling
          : null;
      const label = squash(action?.textContent ?? null);
      const value = squash(valueElement?.textContent ?? null);
      const valueStyle =
        valueElement?.firstElementChild != null
          ? getComputedStyle(valueElement.firstElementChild)
          : null;
      return {
        hasAction: action != null,
        text: value ? `${label} ${value}` : label,
        label,
        value,
        actionName: action?.getAttribute('aria-label') ?? label,
        removeName: remove?.getAttribute('aria-label') ?? null,
        hasPopup: action?.getAttribute('aria-haspopup') ?? null,
        expanded: action?.getAttribute('aria-expanded') ?? null,
        hasAvatar: token.querySelector('img, [role="img"]') != null,
        valueColor: valueStyle?.color ?? null,
        valueWeight: valueStyle?.fontWeight ?? null,
        surface: surface(token),
        height: token.getBoundingClientRect().height,
      };
    });
  });
}

async function focusState(page: Page) {
  return page.evaluate(() => {
    const active = document.activeElement as HTMLElement | null;
    if (active == null) {
      return null;
    }
    // A token draws its focus ring on its root, around the focused action.
    const token = active.closest('.astryx-token');
    const ring = getComputedStyle(token ?? active);
    return {
      tag: active.tagName,
      name: active.getAttribute('aria-label') ?? active.textContent?.trim(),
      inToken: token != null,
      inEditor: active.closest('[popover]') != null,
      focusVisible: active.matches(':focus-visible'),
      outlineStyle: ring.outlineStyle,
      outlineWidth: parseFloat(ring.outlineWidth),
      outlineColor: ring.outlineColor,
    };
  });
}

/**
 * The open editor popover: its role and name, and whether focus is inside.
 * PowerSearch names it a dialog only for its own tokens.
 */
async function readEditor(page: Page) {
  return page.evaluate(() => {
    const open = Array.from(
      document.querySelectorAll<HTMLElement>('[popover]'),
    ).filter(
      el =>
        el.matches(':popover-open') &&
        el.querySelector('button') != null &&
        Array.from(el.querySelectorAll('button')).some(
          button => button.textContent?.trim() === 'Apply',
        ),
    );
    const editor = open[open.length - 1];
    if (editor == null) {
      return null;
    }
    const dialog =
      editor.closest('[role="dialog"]') ??
      editor.querySelector('[role="dialog"]');
    const labelled = dialog ?? editor;
    return {
      role: dialog != null ? 'dialog' : editor.getAttribute('role'),
      name:
        labelled.getAttribute('aria-label') ??
        (labelled.getAttribute('aria-labelledby') ?? '')
          .split(/\s+/)
          .map(id => document.getElementById(id)?.textContent ?? '')
          .join(' ')
          .trim(),
      focusInside: editor.contains(document.activeElement),
    };
  });
}

async function waitForEditor(page: Page, open: boolean) {
  await expect
    .poll(async () => (await readEditor(page)) != null, {timeout: 5_000})
    .toBe(open)
    .catch(() => {});
}

/**
 * Opens the first token's editor from the keyboard and closes it with Escape,
 * then opens the second token's editor with a pointer press and closes it.
 * Records the editor's role and name, how many Escape presses close it, and
 * where focus is during the press, after the click and after each close.
 */
async function interact(page: Page, check: Check) {
  const closeWithEscape = async () => {
    let presses = 0;
    while (presses < 3 && (await readEditor(page)) != null) {
      await page.keyboard.press('Escape');
      presses += 1;
      await waitForEditor(page, false);
    }
    return presses;
  };
  await page.locator(ACTION).first().focus();
  await page.keyboard.press('Enter');
  await waitForEditor(page, true);
  await settle(page);
  const keyboardEditor = await readEditor(page);
  check(keyboardEditor != null, 'Enter on a token opened no editor');
  check(
    keyboardEditor?.focusInside === true,
    `focus outside the editor ${JSON.stringify(keyboardEditor)}`,
  );
  const frame = {editor: keyboardEditor, token: (await readTokens(page))[0]};
  const escapes = await closeWithEscape();
  check((await readEditor(page)) == null, 'Escape left the editor open');
  const afterEscape = await focusState(page);

  const box = await page.locator(ACTION).nth(1).boundingBox();
  let duringPress: Awaited<ReturnType<typeof focusState>> = null;
  let afterClick: Awaited<ReturnType<typeof focusState>> = null;
  let pressEditor: Awaited<ReturnType<typeof readEditor>> = null;
  let pressEscapes = 0;
  let afterPressEscape: Awaited<ReturnType<typeof focusState>> = null;
  check(box != null, 'the second token has no box to press');
  if (box != null) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    duringPress = await focusState(page);
    await page.mouse.up();
    await waitForEditor(page, true);
    await settle(page);
    afterClick = await focusState(page);
    pressEditor = await readEditor(page);
    check(pressEditor != null, 'a press on a token opened no editor');
    pressEscapes = await closeWithEscape();
    check(
      (await readEditor(page)) == null,
      'Escape left the pressed editor open',
    );
    afterPressEscape = await focusState(page);
  }
  return {
    frame,
    observed: {
      keyboardEditor,
      escapes,
      afterEscape,
      duringPress,
      afterClick,
      pressEditor,
      pressEscapes,
      afterPressEscape,
    },
  };
}

/** The PowerSearchToken story: rest, keyboard, popup and removal. */
async function overrideCase(
  page: Page,
  item: AuditCase,
  check: Check,
  frame: FrameSink,
) {
  const tokens = await readTokens(page);
  check(
    tokens.length === 4,
    `tokens ${JSON.stringify(tokens.map(t => t.text))}`,
  );
  for (const token of tokens) {
    check(token.hasAction, `no action button in ${JSON.stringify(token.text)}`);
    // WCAG 2.2 2.5.3: the visible text of the token is in its action's name.
    check(
      token.actionName === token.text,
      `action named ${JSON.stringify(token.actionName)}, shows ${JSON.stringify(token.text)}`,
    );
    check(
      token.removeName === `Remove ${token.text}`,
      `remove named ${JSON.stringify(token.removeName)}, shows ${JSON.stringify(token.text)}`,
    );
    if (token.value !== '') {
      // An unreadable color reads as contrast 0 and fails.
      const ratio = contrast(token.valueColor ?? '', token.surface);
      check(
        ratio >= TEXT_CONTRAST,
        `value contrast ${ratio.toFixed(2)} (${token.valueColor} on ${token.surface})`,
      );
    }
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {tokens, axe});

  // Keyboard: Shift+Tab from the second token's action passes the first
  // token's remove button and reaches its action.
  await page.locator(ACTION).nth(1).focus();
  await page.keyboard.press('Shift+Tab');
  const onRemove = await focusState(page);
  check(
    onRemove?.inToken === true && onRemove.name === tokens[0]?.removeName,
    `Shift+Tab focus ${JSON.stringify(onRemove)}`,
  );
  await page.keyboard.press('Shift+Tab');
  await settle(page);
  const focus = await focusState(page);
  check(
    focus?.inToken === true &&
      focus.name === tokens[0]?.actionName &&
      focus.focusVisible,
    `Shift+Tab focus ${JSON.stringify(focus)}`,
  );
  check(
    focus != null &&
      focus.outlineStyle !== 'none' &&
      focus.outlineWidth >= 2 &&
      contrast(focus.outlineColor, tokens[0]?.surface ?? '') >=
        NON_TEXT_CONTRAST,
    `focus outline ${JSON.stringify(focus)}`,
  );
  await frame('focus', {focus});

  const interaction = await interact(page, check);
  await frame('open', interaction.frame);

  // Remove: the last token's remove button removes that filter only.
  const before = (await readTokens(page)).map(t => t.text);
  await page.locator(TOKEN).last().locator(':scope > button').last().click();
  await expect
    .poll(async () => (await readTokens(page)).length, {timeout: 5_000})
    .toBe(before.length - 1)
    .catch(() => {});
  const after = (await readTokens(page)).map(t => t.text);
  check(
    JSON.stringify(after) === JSON.stringify(before.slice(0, -1)),
    `after remove ${JSON.stringify(after)} from ${JSON.stringify(before)}`,
  );
  await page.mouse.move(0, 0);
  await settle(page);
  await frame('removed', {before, after, interaction: interaction.observed});
}

/**
 * PowerSearch's own tokens, for comparison with the exported token: names,
 * popup state and where a press leaves focus. The receipt records them, and
 * fails when the editor does not open and close as it does for the exported
 * token.
 */
async function builtInCase(
  page: Page,
  item: AuditCase,
  check: Check,
  frame: FrameSink,
) {
  const tokens = await readTokens(page);
  check(
    tokens.length === 2,
    `tokens ${JSON.stringify(tokens.map(t => t.text))}`,
  );
  const interaction = await interact(page, check);
  await page.mouse.move(0, 0);
  await settle(page);
  await frame('rest', {tokens, interaction: interaction.observed});
}

const cases: AuditCase[] = [];
for (const mode of ['light', 'dark'] as const) {
  cases.push({
    key: `override__${mode}__ltr`,
    story: 'override',
    mode,
    direction: 'ltr',
    run: overrideCase,
  });
}
cases.push({
  key: 'override__light__rtl',
  story: 'override',
  mode: 'light',
  direction: 'rtl',
  run: overrideCase,
});
cases.push({
  key: 'built-in__light__ltr',
  story: 'builtIn',
  mode: 'light',
  direction: 'ltr',
  run: builtInCase,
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
    component: 'PowerSearchToken',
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

test('filter token', async ({browser}) => {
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
