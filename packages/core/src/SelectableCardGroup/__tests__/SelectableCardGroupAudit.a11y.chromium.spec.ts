// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit SelectableCardGroup

/**
 * @file SelectableCardGroupAudit.a11y.chromium.spec.ts
 * @input Exact-head SelectableCardGroup stories: single and multiple choice,
 *   vertical, and disabled, in light and dark and both directions
 * @output Screenshots and fail-closed sensor receipts for the
 *   SelectableCardGroup whole-component audit
 * @position Component-owned browser evidence for the SelectableCardGroup
 *   audit; CI runs it for a SelectableCardGroup audit pull request and, in
 *   the dependent-audit leg, when SelectableCardGroup's rendered source
 *   changes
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
  'test-results/selectable-card-group-audit-evidence',
);
const STORIES = {
  single: 'core-selectablecardgroup--single-choice',
  narrow: 'core-selectablecardgroup--single-choice',
  multiple: 'core-selectablecardgroup--multiple-choice',
  vertical: 'core-selectablecardgroup--vertical',
  disabled: 'core-selectablecardgroup--disabled',
} as const;

type Mode = 'light' | 'dark';
/** Every case runs in the Storybook default theme. */
type Theme = 'neutral';
type Direction = 'ltr' | 'rtl';
type Viewport = {width: number; height: number};
type Check = (condition: boolean, message: string) => void;
type FrameSink = (state: string, observed: unknown) => Promise<void>;

type AuditCase = {
  key: string;
  group: keyof typeof STORIES;
  mode: Mode;
  theme: Theme;
  direction: Direction;
  viewport: Viewport;
  forcedColors: boolean;
  run: (page: Page, check: Check, frame: FrameSink) => Promise<void>;
};

const DESKTOP = {width: 900, height: 700};
/** The WCAG 2.2 1.4.10 reflow width, where three 160px cards cannot share a row. */
const NARROW = {width: 320, height: 844};
/** WCAG 2.2 1.4.3 normal text contrast. */
const TEXT_CONTRAST = 4.5;
/** Sub-pixel layout tolerance, in CSS px. */
const EPSILON = 0.6;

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
    const root = document.querySelector(
      '#storybook-root .astryx-selectable-card-group',
    );
    return {
      theme: document
        .querySelector('[data-astryx-theme]')
        ?.getAttribute('data-astryx-theme'),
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

async function checkAxe(page: Page, check: Check) {
  const results = await new AxeBuilder({page})
    .include('body')
    .exclude('#storybook-docs')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const violations = results.violations.flatMap(violation =>
    violation.nodes.map(
      node =>
        `${violation.id} ${node.target.join(' ')}: ${node.failureSummary}`,
    ),
  );
  check(violations.length === 0, `axe: ${violations.join(' | ')}`);
  check(results.passes.length > 0, 'axe checked nothing');
  return {violations, passes: results.passes.length};
}

/**
 * Chromium's own accessibility tree: each exposed node's role, name and
 * description.
 */
async function readAxTree(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  try {
    const {nodes} = (await cdp.send('Accessibility.getFullAXTree')) as {
      nodes: {
        nodeId: string;
        ignored: boolean;
        role?: {value?: string};
        name?: {value?: string};
        description?: {value?: string};
        childIds?: string[];
        properties?: {name: string; value?: {value?: unknown}}[];
      }[];
    };
    const exposed = new Map(
      nodes.filter(node => !node.ignored).map(node => [node.nodeId, node]),
    );
    return [...exposed.values()].map(node => ({
      role: node.role?.value ?? null,
      name: node.name?.value ?? null,
      description: node.description?.value ?? null,
      disabled:
        node.properties?.find(property => property.name === 'disabled')?.value
          ?.value ?? null,
      exposedChildren: (node.childIds ?? []).filter(id => exposed.has(id))
        .length,
    }));
  } finally {
    await cdp.detach();
  }
}

/** The channels of a computed `rgb()` or `rgba()` color; alpha 1 when absent. */
function channels(color: string): [number, number, number, number] {
  const [r = 0, g = 0, b = 0, a = 1] =
    color.match(/[\d.]+/g)?.map(Number) ?? [];
  return [r, g, b, a];
}

/** sRGB relative luminance of `color` composited over the opaque `under`. */
function luminance(color: string, under = 'rgb(255, 255, 255)'): number {
  const [r, g, b, a] = channels(color);
  const [ur, ug, ub] = channels(under);
  const [lr, lg, lb] = [
    r * a + ur * (1 - a),
    g * a + ug * (1 - a),
    b * a + ub * (1 - a),
  ].map(value => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

/** `color` composited over the opaque `under`, as an opaque `rgb()`. */
function flatten(color: string, under: string): string {
  const [r, g, b, a] = channels(color);
  const [ur, ug, ub] = channels(under);
  const mix = (top: number, bottom: number) => top * a + bottom * (1 - a);
  return `rgb(${mix(r, ur)}, ${mix(g, ug)}, ${mix(b, ub)})`;
}

/**
 * Contrast of `foreground` over `background`; a translucent background is
 * first composited over `under`.
 */
function contrast(
  foreground: string,
  background: string,
  under = 'rgb(255, 255, 255)',
): number {
  const surface = flatten(background, under);
  const [hi, lo] = [luminance(foreground, surface), luminance(surface)].sort(
    (x, y) => y - x,
  );
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * The group element, its Field label and description, and each card: its box,
 * its input, and the resolved gap token.
 */
async function readGroup(page: Page) {
  return page.evaluate(() => {
    const group = document.querySelector<HTMLElement>(
      '#storybook-root .astryx-selectable-card-group',
    );
    if (group == null) {
      return null;
    }
    const probe = document.createElement('span');
    probe.style.setProperty('padding-left', 'var(--spacing-3)');
    group.appendChild(probe);
    const gapToken = parseFloat(getComputedStyle(probe).paddingLeft);
    probe.remove();
    const style = getComputedStyle(group);
    const rect = group.getBoundingClientRect();
    const idText = (ids: string | null) =>
      (ids ?? '')
        .split(/\s+/)
        .filter(Boolean)
        .map(id => document.getElementById(id)?.textContent?.trim() ?? '')
        .join(' ');
    const labelledBy = group.getAttribute('aria-labelledby');
    const labelElement = document.getElementById(
      (labelledBy ?? '').split(/\s+/)[0] ?? '',
    );
    const labelStyle =
      labelElement == null ? null : getComputedStyle(labelElement);
    const background = (element: Element) => {
      for (
        let node: Element | null = element;
        node != null;
        node = node.parentElement
      ) {
        const color = getComputedStyle(node).backgroundColor;
        if (!color.endsWith(', 0)') && color !== 'transparent') {
          return color;
        }
      }
      return 'rgb(255, 255, 255)';
    };
    const cards = Array.from(
      group.querySelectorAll<HTMLElement>('.astryx-selectable-card'),
    ).map(card => {
      const input = card.querySelector<HTMLInputElement>(
        'input[type="radio"], input[type="checkbox"]',
      );
      const box = card.getBoundingClientRect();
      return {
        left: box.left,
        right: box.right,
        top: box.top,
        bottom: box.bottom,
        width: box.width,
        input:
          input == null
            ? null
            : {
                type: input.type,
                name: input.name,
                checked: input.checked,
                disabledAttribute: input.disabled,
                ariaDisabled: input.getAttribute('aria-disabled'),
                label:
                  input.getAttribute('aria-label') ??
                  input.labels?.[0]?.textContent?.trim() ??
                  null,
              },
      };
    });
    return {
      role: group.getAttribute('role'),
      name: idText(labelledBy),
      description: idText(group.getAttribute('aria-describedby')),
      ariaDisabled: group.getAttribute('aria-disabled'),
      data: {
        type: group.getAttribute('data-type'),
        orientation: group.getAttribute('data-orientation'),
        disabled: group.getAttribute('data-disabled'),
      },
      direction: style.direction,
      flexDirection: style.flexDirection,
      flexWrap: style.flexWrap,
      columnGap: parseFloat(style.columnGap),
      rowGap: parseFloat(style.rowGap),
      gapToken,
      box: {left: rect.left, right: rect.right, width: rect.width},
      overflow: {
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      },
      label:
        labelElement == null || labelStyle == null
          ? null
          : {
              text: labelElement.textContent?.trim() ?? '',
              color: labelStyle.color,
              background: background(labelElement),
            },
      cards,
    };
  });
}

type Group = NonNullable<Awaited<ReturnType<typeof readGroup>>>;

/** Values a receipt records without checking them. */
const observations: Record<string, unknown> = {};

const near = (a: number, b: number, tolerance = EPSILON) =>
  Math.abs(a - b) <= tolerance;

/** The group's role, name, description and reflected state (FR1, AR2). */
function checkSemantics(
  check: Check,
  group: Group,
  expected: {
    role: 'radiogroup' | 'group';
    name: string;
    description?: string;
    type: 'single' | 'multiple';
    orientation: 'horizontal' | 'vertical';
    disabled?: boolean;
  },
) {
  check(group.role === expected.role, `role ${group.role}`);
  check(group.name === expected.name, `name "${group.name}"`);
  check(
    group.description === (expected.description ?? ''),
    `description "${group.description}"`,
  );
  check(group.data.type === expected.type, `data-type ${group.data.type}`);
  check(
    group.data.orientation === expected.orientation,
    `data-orientation ${group.data.orientation}`,
  );
  check(
    group.ariaDisabled === (expected.disabled ? 'true' : null),
    `group aria-disabled ${group.ariaDisabled}`,
  );
  check(
    group.data.disabled === (expected.disabled ? 'disabled' : null),
    `data-disabled ${group.data.disabled}`,
  );
  const inputType = expected.type === 'single' ? 'radio' : 'checkbox';
  check(group.cards.length === 3, `${group.cards.length} cards`);
  for (const card of group.cards) {
    check(card.input?.type === inputType, `input ${card.input?.type}`);
    check(
      card.input?.disabledAttribute === false,
      'a card input carries native disabled',
    );
    check(
      card.input?.ariaDisabled === (expected.disabled ? 'true' : null),
      `card aria-disabled ${card.input?.ariaDisabled}`,
    );
  }
  if (expected.type === 'single') {
    const names = new Set(group.cards.map(card => card.input?.name));
    check(
      names.size === 1 && !names.has('') && !names.has(undefined),
      `radio names ${JSON.stringify([...names])}`,
    );
  }
  if (group.label == null) {
    check(false, 'no group label element');
  } else if (expected.disabled) {
    // A disabled group's label is text of an inactive control, which
    // WCAG 2.2 1.4.3 exempts; the receipt records its ratio only.
    observations.disabledLabelContrast = Number(
      contrast(group.label.color, group.label.background).toFixed(2),
    );
  } else {
    const ratio = contrast(group.label.color, group.label.background);
    check(
      ratio >= TEXT_CONTRAST,
      `label ${ratio.toFixed(2)}:1 (${group.label.color} on ${group.label.background})`,
    );
  }
}

/** Cards in one row, in DOM order along the inline axis, --spacing-3 apart (FR6). */
function checkRow(check: Check, group: Group) {
  check(
    group.flexDirection === 'row' && group.flexWrap === 'wrap',
    `layout ${group.flexDirection} ${group.flexWrap}`,
  );
  check(
    near(group.columnGap, group.gapToken) && near(group.rowGap, group.gapToken),
    `gap ${group.columnGap}/${group.rowGap}, token ${group.gapToken}`,
  );
  const rtl = group.direction === 'rtl';
  for (let index = 1; index < group.cards.length; index += 1) {
    const before = group.cards[index - 1];
    const after = group.cards[index];
    if (before == null || after == null) {
      continue;
    }
    check(near(before.top, after.top), `card ${index + 1} left the row`);
    const space = rtl ? before.left - after.right : after.left - before.right;
    check(
      near(space, group.gapToken),
      `space before card ${index + 1}: ${space}, want ${group.gapToken}`,
    );
  }
  const first = group.cards[0];
  if (first != null) {
    const startEdge = rtl
      ? group.box.right - first.right
      : first.left - group.box.left;
    check(near(startEdge, 0), `first card ${startEdge}px from the start edge`);
  }
}

/** Tab reaches one radio (the checked one) and the next Tab leaves the group (AR1). */
async function checkOneTabStop(page: Page, check: Check, checkedLabel: string) {
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    window.scrollTo(0, 0);
  });
  await page.keyboard.press('Tab');
  const first = await page.evaluate(() => {
    const element = document.activeElement as HTMLInputElement | null;
    return {
      type: element?.getAttribute('type') ?? null,
      label:
        element?.getAttribute('aria-label') ??
        element?.labels?.[0]?.textContent?.trim() ??
        null,
      focusVisible: element?.matches(':focus-visible') ?? false,
    };
  });
  check(
    first.type === 'radio' &&
      first.label === checkedLabel &&
      first.focusVisible,
    `first Tab: ${JSON.stringify(first)}`,
  );
  await page.keyboard.press('Tab');
  const second = await page.evaluate(() => {
    const element = document.activeElement as HTMLInputElement | null;
    return element?.closest('.astryx-selectable-card-group') != null;
  });
  check(!second, 'second Tab stayed inside the group');
  return first;
}

const cases: AuditCase[] = [];

function add(
  group: keyof typeof STORIES,
  run: AuditCase['run'],
  options: {
    directions?: ReadonlyArray<Direction>;
    forcedColors?: boolean;
    modes?: ReadonlyArray<Mode>;
    viewport?: Viewport;
  } = {},
): void {
  for (const mode of options.modes ?? (['light', 'dark'] as const)) {
    for (const direction of options.directions ?? (['ltr'] as const)) {
      cases.push({
        key: `${group}__${mode}__${direction}`,
        group,
        mode,
        theme: 'neutral',
        direction,
        viewport: options.viewport ?? DESKTOP,
        forcedColors: options.forcedColors ?? false,
        run,
      });
    }
  }
}

// Single choice: a named, described radiogroup of three radios sharing one
// name, in one row --spacing-3 apart in DOM order, one Tab stop on the
// checked card, and the arrow keys move and select (FR1, FR3, FR6, AR1, AR2).
add(
  'single',
  async (page, check, frame) => {
    const group = await readGroup(page);
    if (group == null) {
      check(false, 'no group');
      return;
    }
    checkSemantics(check, group, {
      role: 'radiogroup',
      name: 'Plan',
      description: 'Billed monthly',
      type: 'single',
      orientation: 'horizontal',
    });
    checkRow(check, group);
    const tree = await readAxTree(page);
    check(
      tree.some(
        node =>
          node.role === 'radiogroup' &&
          node.name === 'Plan' &&
          node.description === 'Billed monthly',
      ),
      'accessibility tree: no radiogroup named "Plan" and described "Billed monthly"',
    );
    check(
      tree.filter(node => node.role === 'radio').length === 3,
      `accessibility tree: ${tree.filter(node => node.role === 'radio').length} radios`,
    );
    const axe = await checkAxe(page, check);
    await frame('rest', {group, tree, axe});
    const tab = await checkOneTabStop(page, check, 'Basic');
    // Back on the checked card, an arrow key moves and selects.
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press(
      group.direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight',
    );
    const moved = await page.evaluate(() =>
      Array.from(
        document.querySelectorAll<HTMLInputElement>(
          '#storybook-root input[type="radio"]',
        ),
      ).map(input => input.checked),
    );
    check(
      JSON.stringify(moved) === JSON.stringify([false, true, false]),
      `after the arrow key: ${JSON.stringify(moved)}`,
    );
    await frame('keyboard', {tab, moved});
  },
  {directions: ['ltr', 'rtl']},
);

// At the 320px reflow width the cards wrap into rows, each row --spacing-3
// apart (FR6), with no horizontal scroll (WCAG 2.2 1.4.10).
add(
  'narrow',
  async (page, check, frame) => {
    const group = await readGroup(page);
    if (group == null) {
      check(false, 'no group');
      return;
    }
    check(
      group.overflow.scrollWidth <= group.overflow.clientWidth,
      `horizontal scroll ${group.overflow.scrollWidth} > ${group.overflow.clientWidth}`,
    );
    const tops = [...new Set(group.cards.map(card => Math.round(card.top)))];
    check(tops.length >= 2, `${tops.length} rows at ${NARROW.width}px`);
    const rows = tops
      .sort((a, b) => a - b)
      .map(top => group.cards.filter(card => Math.round(card.top) === top));
    // Each row starts one --spacing-3 gap below the lowest card of the row
    // above it.
    const rowGaps = rows.slice(1).map((row, index) => {
      const above = Math.max(...rows[index].map(card => card.bottom));
      return Math.min(...row.map(card => card.top)) - above;
    });
    for (const [index, gap] of rowGaps.entries()) {
      check(
        near(gap, group.gapToken),
        `gap above row ${index + 2}: ${gap}, want ${group.gapToken}`,
      );
    }
    await frame('rest', {group, rowGaps});
  },
  {modes: ['light'], viewport: NARROW, directions: ['ltr', 'rtl']},
);

// Multiple choice: a named group of three checkboxes, each its own tab stop
// (FR1, FR4).
add('multiple', async (page, check, frame) => {
  const group = await readGroup(page);
  if (group == null) {
    check(false, 'no group');
    return;
  }
  checkSemantics(check, group, {
    role: 'group',
    name: 'Add-ons',
    type: 'multiple',
    orientation: 'horizontal',
  });
  checkRow(check, group);
  const tree = await readAxTree(page);
  check(
    tree.some(node => node.role === 'group' && node.name === 'Add-ons'),
    'accessibility tree: no group named "Add-ons"',
  );
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
  });
  const stops: (string | null)[] = [];
  for (let index = 0; index < 3; index += 1) {
    await page.keyboard.press('Tab');
    stops.push(
      await page.evaluate(() => {
        const element = document.activeElement as HTMLInputElement | null;
        return element?.getAttribute('type') === 'checkbox'
          ? (element.getAttribute('aria-label') ??
              element.labels?.[0]?.textContent?.trim() ??
              '')
          : null;
      }),
    );
  }
  check(
    JSON.stringify(stops) === JSON.stringify(['Basic', 'Pro', 'Team']),
    `checkbox tab stops ${JSON.stringify(stops)}`,
  );
  const axe = await checkAxe(page, check);
  await frame('rest', {group, tree, stops, axe});
});

// Vertical: one column in DOM order, --spacing-3 apart (FR6).
add(
  'vertical',
  async (page, check, frame) => {
    const group = await readGroup(page);
    if (group == null) {
      check(false, 'no group');
      return;
    }
    checkSemantics(check, group, {
      role: 'radiogroup',
      name: 'Plan',
      type: 'single',
      orientation: 'vertical',
    });
    check(
      group.flexDirection === 'column' && group.flexWrap === 'nowrap',
      `layout ${group.flexDirection} ${group.flexWrap}`,
    );
    for (let index = 1; index < group.cards.length; index += 1) {
      const before = group.cards[index - 1];
      const after = group.cards[index];
      if (before == null || after == null) {
        continue;
      }
      check(
        near(after.top - before.bottom, group.gapToken),
        `space above card ${index + 1}: ${after.top - before.bottom}`,
      );
    }
    // None chosen: Tab lands on the first card and leaves after it.
    const tab = await checkOneTabStop(page, check, 'Basic');
    const axe = await checkAxe(page, check);
    // With none chosen, focus the first card, write each radio's name again
    // (what a React commit does on a re-render), then press Tab. AR1 expects
    // focus to leave the group. Recorded, not checked here:
    // SelectableCardGroup.test.tsx checks the re-render Tab stop.
    const afterRerender = await page.evaluate(() => {
      const radios = Array.from(
        document.querySelectorAll<HTMLInputElement>(
          '#storybook-root input[type="radio"]',
        ),
      );
      radios[0]?.focus();
      for (const radio of radios) {
        radio.setAttribute('name', radio.name);
      }
      return radios.every(radio => !radio.checked);
    });
    await page.keyboard.press('Tab');
    const rerenderTab = await page.evaluate(() => ({
      insideGroup:
        document.activeElement?.closest('.astryx-selectable-card-group') !=
        null,
      label:
        document.activeElement?.getAttribute('aria-label') ??
        (
          document.activeElement as HTMLInputElement | null
        )?.labels?.[0]?.textContent?.trim() ??
        null,
    }));
    await frame('rest', {
      group,
      tab,
      axe,
      observedRerenderTab: {noneChosen: afterRerender, ...rerenderTab},
    });
  },
  {directions: ['ltr', 'rtl'], modes: ['light']},
);

// Disabled: the group and every card announce disabled, the checked card
// keeps the one Tab stop, and a click selects nothing (FR5, AR3,
// spec:AST-085 FR1, FR2).
add('disabled', async (page, check, frame) => {
  const group = await readGroup(page);
  if (group == null) {
    check(false, 'no group');
    return;
  }
  checkSemantics(check, group, {
    role: 'radiogroup',
    name: 'Plan',
    type: 'single',
    orientation: 'horizontal',
    disabled: true,
  });
  const tree = await readAxTree(page);
  const radios = tree.filter(node => node.role === 'radio');
  check(
    radios.length === 3 && radios.every(node => node.disabled === true),
    `accessibility tree: radios ${JSON.stringify(radios)}`,
  );
  const tab = await checkOneTabStop(page, check, 'Pro');
  await page
    .locator('#storybook-root .astryx-selectable-card')
    .last()
    .click({force: true});
  const checkedAfter = await page.evaluate(() =>
    Array.from(
      document.querySelectorAll<HTMLInputElement>(
        '#storybook-root input[type="radio"]',
      ),
    ).map(input => input.checked),
  );
  check(
    JSON.stringify(checkedAfter) === JSON.stringify([false, true, false]),
    `after a click: ${JSON.stringify(checkedAfter)}`,
  );
  await page.mouse.move(0, 0);
  const axe = await checkAxe(page, check);
  await frame('rest', {
    group,
    tree,
    tab,
    checkedAfter,
    axe,
    disabledLabelContrast: observations.disabledLabelContrast,
  });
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
  const story = STORIES[item.group];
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
  const url = `${server.origin}/iframe.html?id=${story}&viewMode=story&globals=colorMode:${item.mode};astryxTheme:${item.theme};direction:${item.direction}`;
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
    const clip = await page.evaluate(() => {
      const root = document.querySelector('#storybook-root');
      const box = root?.getBoundingClientRect();
      if (box == null || box.width === 0 || box.height === 0) {
        return undefined;
      }
      const left = Math.max(0, box.left - 8);
      const top = Math.max(0, box.top - 8);
      return {
        x: left,
        y: top,
        width: Math.min(innerWidth, box.right + 8) - left,
        height: Math.min(innerHeight, box.bottom + 8) - top,
      };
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
      .locator('#storybook-root .astryx-selectable-card-group')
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
    check(sensors.theme === item.theme, `theme ${sensors.theme}`);
    check(
      sensors.direction === item.direction,
      `direction ${sensors.direction}`,
    );
    check(sensors.dpr === 2, `dpr ${sensors.dpr}`);
    check(sensors.fonts === 'loaded', `fonts ${sensors.fonts}`);
    check(sensors.reducedMotion, `reduced motion ${sensors.reducedMotion}`);
    check(
      sensors.forcedColors === item.forcedColors,
      `forced colors ${sensors.forcedColors}`,
    );
    await item.run(page, check, frame);
  } catch (error) {
    check(false, `run threw: ${String(error)}`);
  }
  page.off('pageerror', onError);
  check(pageErrors.length === 0, `page errors: ${pageErrors.join(' | ')}`);
  const receipt = {
    component: 'SelectableCardGroup',
    build: storybookSha,
    checkout: checkoutSha,
    story,
    mode: item.mode,
    theme: item.theme,
    direction: item.direction,
    viewport: item.viewport,
    reducedMotion: 'reduce',
    forcedColors: item.forcedColors,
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
