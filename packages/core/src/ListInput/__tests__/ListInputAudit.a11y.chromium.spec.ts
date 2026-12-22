// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit ListInput

/**
 * @file ListInputAudit.a11y.chromium.spec.ts
 * @input The exact-head Core/ListInput stories in a built Storybook: an
 *   editable list, a reorderable list, the disabled, busy, validation and
 *   empty lists, and the A11y/ListInput full-width fixture at 320 px under a
 *   coarse pointer, in light and dark and right to left
 * @output Screenshots and fail-closed sensor receipts for the ListInput
 *   whole-component audit
 * @position Component-owned browser evidence for the ListInput audit; CI runs
 *   it only for a ListInput audit pull request
 */
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import {
  expect,
  test,
  type BrowserContext,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';
import {resetAuditEvidence} from '@astryxdesign/a11y-spec/evidence';

const EVIDENCE = path.resolve('test-results/list-input-audit-evidence');
const STORIES = {
  editable: 'core-listinput--non-reorderable',
  reorderable: 'core-listinput--tag-options',
  disabled: 'core-listinput--disabled',
  loading: 'core-listinput--loading',
  validation: 'core-listinput--validation-statuses',
  empty: 'core-listinput--empty-mailing-list',
  stacked: 'a11y-listinput--full-width-contacts',
} as const;

type Mode = 'light' | 'dark';
type Direction = 'ltr' | 'rtl';
type Check = (condition: boolean, message: string) => void;
type FrameSink = (state: string, observed: unknown) => Promise<void>;
type Device = 'desktop' | 'reflow';

type AuditCase = {
  key: string;
  story: keyof typeof STORIES;
  mode: Mode;
  direction: Direction;
  device: Device;
  run: (page: Page, check: Check, frame: FrameSink) => Promise<void>;
};

const ROOT = '#storybook-root';
const GROUP = `${ROOT} .astryx-list-input`;
/** WCAG 2.2 1.4.3 normal text contrast. */
const TEXT_CONTRAST = 4.5;
/** WCAG 2.2 1.4.11 non-text contrast, for the focus outline. */
const NON_TEXT_CONTRAST = 3;
/** WCAG 2.2 2.5.8 minimum target size. */
const MIN_TARGET = 24;
const VIEWPORTS: Record<Device, {width: number; height: number}> = {
  desktop: {width: 1180, height: 900},
  // WCAG 2.2 1.4.10 reflow width.
  reflow: {width: 320, height: 640},
};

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
    const group = document.querySelector('#storybook-root .astryx-list-input');
    return {
      theme: document
        .querySelector('[data-astryx-theme]')
        ?.getAttribute('data-astryx-theme'),
      mode:
        document.documentElement.getAttribute('data-theme') ??
        document.documentElement.style.getPropertyValue('color-scheme'),
      direction: group == null ? null : getComputedStyle(group).direction,
      viewport: {width: innerWidth, height: innerHeight},
      dpr: devicePixelRatio,
      coarse: matchMedia('(pointer: coarse)').matches,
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
 * The first list on the page: the group's role, name and states, each
 * record's list semantics and buttons, the visible column labels and their
 * paint, and the Add action.
 */
async function readList(page: Page) {
  return page
    .locator(GROUP)
    .first()
    .evaluate(group => {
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
      // one, so the surface is the color the element is drawn on.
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
      const text = (ids: string | null) =>
        (ids ?? '')
          .split(/\s+/)
          .filter(Boolean)
          .map(id => document.getElementById(id)?.textContent?.trim() ?? '')
          .join(' ');
      const box = (element: Element | null) => {
        const rect = element?.getBoundingClientRect();
        return rect == null
          ? null
          : {x: rect.x, y: rect.y, width: rect.width, height: rect.height};
      };
      const button = (element: HTMLElement | null) =>
        element == null
          ? null
          : {
              name:
                element.getAttribute('aria-label') ??
                element.textContent?.trim() ??
                '',
              ariaDisabled: element.getAttribute('aria-disabled'),
              disabled: (element as HTMLButtonElement).disabled,
              tabIndex: element.tabIndex,
              busy: element.getAttribute('aria-busy'),
              box: box(element),
            };
      // The opacity a control paints with: its own and its ancestors' up to
      // the record, where the record reveals its actions.
      const shownIn = (element: Element, record: Element) => {
        let shown = 1;
        for (
          let node: Element | null = element;
          node != null && node !== record;
          node = node.parentElement
        ) {
          shown *= Number(getComputedStyle(node).opacity);
        }
        return shown;
      };
      const list = group.querySelector('ol');
      const records = Array.from(list?.children ?? []).filter(
        child => child.getAttribute('aria-posinset') != null,
      );
      const addButton = Array.from(
        group.querySelectorAll<HTMLElement>(':scope > div > button'),
      ).pop();
      return {
        role: group.getAttribute('role'),
        name: text(group.getAttribute('aria-labelledby')),
        description: text(group.getAttribute('aria-describedby')),
        ariaDisabled: group.getAttribute('aria-disabled'),
        ariaBusy: group.getAttribute('aria-busy'),
        state: group.getAttribute('data-state'),
        listRole: list?.getAttribute('role') ?? null,
        empty: list?.querySelector('.astryx-empty-state') != null,
        records: records.map(record => {
          const buttons = Array.from(
            record.querySelectorAll<HTMLElement>('button'),
          );
          const remove =
            buttons.find(candidate =>
              (candidate.getAttribute('aria-label') ?? '').startsWith('Remove'),
            ) ?? null;
          // Each field cell starts with its column label.
          const cells = Array.from(
            record.querySelectorAll<HTMLElement>(
              ':scope > div > div:first-child > div',
            ),
          );
          const labels = cells
            .map(cell => cell.firstElementChild)
            .filter(
              (label): label is HTMLElement =>
                label instanceof HTMLElement &&
                label.tagName === 'SPAN' &&
                label.getAttribute('aria-hidden') === 'true',
            );
          const shownLabels = labels.filter(
            label => getComputedStyle(label).display !== 'none',
          );
          const fields = Array.from(
            record.querySelectorAll<HTMLElement>('input, textarea, select'),
          ).map(field => ({
            name: (
              field.getAttribute('aria-label') ??
              (text(field.getAttribute('aria-labelledby')) ||
                Array.from((field as HTMLInputElement).labels ?? [])
                  .map(label => label.textContent?.trim() ?? '')
                  .join(' '))
            ).trim(),
            box: box(field),
          }));
          return {
            posinset: record.getAttribute('aria-posinset'),
            cells: cells.length,
            setsize: record.getAttribute('aria-setsize'),
            invalid: record.getAttribute('aria-invalid'),
            status: text(record.getAttribute('aria-describedby')),
            remove: button(remove),
            removeShown: remove == null ? null : shownIn(remove, record),
            fields,
            labels: shownLabels.map(label => ({
              text: label.textContent?.trim() ?? '',
              color: getComputedStyle(label).color,
              surface: surface(label),
            })),
          };
        }),
        add: button(addButton ?? null),
      };
    });
}

async function focusState(page: Page) {
  return page.evaluate(() => {
    const active = document.activeElement as HTMLElement | null;
    if (active == null || active === document.body) {
      return null;
    }
    const style = getComputedStyle(active);
    const record = active.closest('li[aria-posinset]');
    const firstField = record?.querySelector(
      'input, select, textarea, button, [tabindex]:not([tabindex="-1"])',
    );
    let shown = 1;
    for (
      let node: HTMLElement | null = active;
      node != null && node !== record;
      node = node.parentElement
    ) {
      shown *= Number(getComputedStyle(node).opacity);
    }
    const rect = active.getBoundingClientRect();
    return {
      tag: active.tagName,
      name:
        active.getAttribute('aria-label') ??
        (active.getAttribute('aria-labelledby') ?? '')
          .split(/\s+/)
          .filter(Boolean)
          .map(id => document.getElementById(id)?.textContent?.trim() ?? '')
          .join(' '),
      record: record?.getAttribute('aria-posinset') ?? null,
      isFirstField: firstField === active,
      focusVisible: active.matches(':focus-visible'),
      shown,
      inViewport: rect.bottom > 0 && rect.top < innerHeight,
      outlineStyle: style.outlineStyle,
      outlineWidth: parseFloat(style.outlineWidth),
      outlineColor: style.outlineColor,
    };
  });
}

async function liveText(page: Page) {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('[aria-live]'))
      .map(region => region.textContent?.trim() ?? '')
      .filter(Boolean)
      .join(' | '),
  );
}

function checkFocusRing(
  focus: Awaited<ReturnType<typeof focusState>>,
  surfaceColor: string,
  check: Check,
  what: string,
) {
  check(focus?.focusVisible === true, `${what} not :focus-visible`);
  check(
    focus != null &&
      focus.outlineStyle !== 'none' &&
      focus.outlineWidth > 0 &&
      contrast(focus.outlineColor, surfaceColor) >= NON_TEXT_CONTRAST,
    `${what} focus outline ${JSON.stringify(focus)} on ${surfaceColor}`,
  );
  // WCAG 2.2 2.4.7: a focused control that is revealed on focus shows.
  check(focus != null && focus.shown >= 1, `${what} shown ${focus?.shown}`);
}

function checkRecords(
  list: Awaited<ReturnType<typeof readList>>,
  check: Check,
) {
  const count = list.records.length;
  list.records.forEach((record, index) => {
    check(
      record.posinset === String(index + 1) && record.setsize === String(count),
      `record ${index + 1} position ${record.posinset} of ${record.setsize}`,
    );
    check(record.remove != null, `record ${index + 1} has no Remove`);
    for (const field of record.fields) {
      check(field.name !== '', `record ${index + 1} has an unnamed field`);
    }
    for (const label of record.labels) {
      const ratio = contrast(label.color, label.surface);
      check(
        ratio >= TEXT_CONTRAST,
        `column label ${JSON.stringify(label.text)} contrast ${ratio.toFixed(2)}`,
      );
    }
  });
  // The first record shows the column labels; a later record does not, unless
  // its fields stack.
  check(
    count === 0 || (list.records[0]?.labels.length ?? 0) > 0,
    'the first record shows no column labels',
  );
}

async function surfaceOf(page: Page) {
  return page
    .locator(GROUP)
    .first()
    .evaluate(group => {
      for (let node: Element | null = group; node; node = node.parentElement) {
        const color = getComputedStyle(node).backgroundColor;
        if (!/rgba\(.*,\s*0\)$/.test(color) && color !== 'transparent') {
          return color;
        }
      }
      return 'unreadable';
    });
}

/** An editable list: rest, keyboard add, keyboard remove and focus rings. */
async function editableCase(page: Page, check: Check, frame: FrameSink) {
  const list = await readList(page);
  check(list.role === 'group', `group role ${list.role}`);
  check(list.name === 'Tag options', `group name ${JSON.stringify(list.name)}`);
  check(list.listRole === 'list', `list role ${list.listRole}`);
  check(list.records.length > 0, 'no records');
  checkRecords(list, check);
  list.records.slice(1).forEach((record, index) => {
    check(
      record.labels.length === 0,
      `record ${index + 2} repeats its column labels at full width`,
    );
  });
  for (const record of list.records) {
    check(
      (record.removeShown ?? 1) === 0,
      `a record at rest shows Remove (${record.removeShown})`,
    );
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {list, axe});
  const surface = await surfaceOf(page);

  const before = list.records.length;
  await page.locator(GROUP).first().locator(':scope > div > button').focus();
  await settle(page);
  const onAdd = await focusState(page);
  await page.keyboard.press('Enter');
  await expect
    .poll(async () => (await readList(page)).records.length, {timeout: 5_000})
    .toBe(before + 1)
    .catch(() => {});
  await settle(page);
  const added = await readList(page);
  check(
    added.records.length === before + 1,
    `after Add ${added.records.length} records`,
  );
  const afterAdd = await focusState(page);
  check(
    afterAdd?.record === String(before + 1) && afterAdd.isFirstField,
    `after Add focus ${JSON.stringify(afterAdd)}`,
  );
  const addAnnouncement = await liveText(page);
  check(
    addAnnouncement.includes(`Added tag ${before + 1}.`),
    `after Add live text ${JSON.stringify(addAnnouncement)}`,
  );
  await frame('added', {onAdd, afterAdd, addAnnouncement, list: added});
  checkFocusRing(onAdd, surface, check, 'Add');

  await page
    .locator(`${GROUP} li[aria-posinset="${before + 1}"] button`)
    .last()
    .focus();
  await settle(page);
  const onRemove = await focusState(page);
  check(
    onRemove?.name === `Remove tag ${before + 1}`,
    `Remove focus ${JSON.stringify(onRemove)}`,
  );
  checkFocusRing(onRemove, surface, check, 'Remove');
  await frame('remove-focus', {onRemove});

  await page.keyboard.press('Enter');
  await expect
    .poll(async () => (await readList(page)).records.length, {timeout: 5_000})
    .toBe(before)
    .catch(() => {});
  await settle(page);
  const afterRemove = await focusState(page);
  const removed = await readList(page);
  check(removed.records.length === before, 'Remove left the record');
  check(
    afterRemove?.name === `Remove tag ${before}`,
    `after Remove focus ${JSON.stringify(afterRemove)}`,
  );
  const removeAnnouncement = await liveText(page);
  check(
    removeAnnouncement.includes(`Removed tag ${before + 1}.`),
    `after Remove live text ${JSON.stringify(removeAnnouncement)}`,
  );
  await frame('removed', {afterRemove, removeAnnouncement, list: removed});

  // A middle record's removal moves focus to the Remove of the record that
  // takes its place.
  await page.locator(`${GROUP} li[aria-posinset="2"] button`).last().focus();
  await page.keyboard.press('Enter');
  await expect
    .poll(async () => (await readList(page)).records.length, {timeout: 5_000})
    .toBe(before - 1)
    .catch(() => {});
  await settle(page);
  const afterMiddle = await focusState(page);
  const middle = await readList(page);
  check(
    middle.records.length === before - 1,
    `after the middle Remove ${middle.records.length} records`,
  );
  check(
    afterMiddle?.name === 'Remove tag 2' && afterMiddle.record === '2',
    `after the middle Remove focus ${JSON.stringify(afterMiddle)}`,
  );
  const middleAnnouncement = await liveText(page);
  check(
    middleAnnouncement.includes('Removed tag 2.'),
    `after the middle Remove live text ${JSON.stringify(middleAnnouncement)}`,
  );
  await frame('removed-middle', {
    afterMiddle,
    middleAnnouncement,
    list: middle,
  });
}

/** A reorderable list: each handle is named by its record and is a tab stop. */
async function reorderableCase(page: Page, check: Check, frame: FrameSink) {
  const list = await readList(page);
  check(list.records.length > 0, 'no records');
  checkRecords(list, check);
  const handles = await page
    .locator(`${GROUP} li[aria-posinset]`)
    .evaluateAll(records =>
      records.map(record => {
        const handle = Array.from(record.querySelectorAll('button')).find(
          button =>
            !(button.getAttribute('aria-label') ?? '').startsWith('Remove') &&
            button.closest('[class*="astryx-selector"]') == null &&
            button.getAttribute('aria-haspopup') == null,
        );
        return handle == null
          ? null
          : {
              name: handle.getAttribute('aria-label'),
              tabIndex: handle.tabIndex,
            };
      }),
    );
  handles.forEach((handle, index) => {
    check(
      handle?.name === `tag ${index + 1}` ||
        handle?.name?.endsWith(`tag ${index + 1}`) === true,
      `record ${index + 1} handle ${JSON.stringify(handle)}`,
    );
    check(
      handle != null && handle.tabIndex >= 0,
      `record ${index + 1} handle is not a tab stop`,
    );
  });
  const axe = await checkAxe(page, check);
  await frame('rest', {list, handles, axe});
}

/** A disabled list: every action stays focusable and unavailable. */
async function disabledCase(page: Page, check: Check, frame: FrameSink) {
  const list = await readList(page);
  check(
    list.ariaDisabled === 'true',
    `group aria-disabled ${list.ariaDisabled}`,
  );
  check(list.state === 'disabled', `group data-state ${list.state}`);
  check(list.records.length > 0, 'no records');
  for (const record of list.records) {
    check(
      record.remove?.ariaDisabled === 'true' &&
        record.remove.tabIndex >= 0 &&
        !record.remove.disabled,
      `Remove ${JSON.stringify(record.remove)}`,
    );
  }
  check(
    list.add?.ariaDisabled === 'true' &&
      list.add.tabIndex >= 0 &&
      !list.add.disabled,
    `Add ${JSON.stringify(list.add)}`,
  );
  checkRecords(list, check);
  const axe = await checkAxe(page, check);
  // Playwright's enabled check fails on an `aria-disabled` button, so the
  // press skips it.
  await page
    .locator(GROUP)
    .first()
    .locator(':scope > div > button')
    .click({force: true, timeout: 5_000});
  await settle(page);
  const after = await readList(page);
  check(
    after.records.length === list.records.length,
    `a disabled Add added (${after.records.length})`,
  );
  await page.mouse.move(0, 0);
  await settle(page);
  await frame('rest', {list, axe});
}

/** A busy list: the group is busy and Add shows its busy state. */
async function loadingCase(page: Page, check: Check, frame: FrameSink) {
  const list = await readList(page);
  check(list.ariaBusy === 'true', `group aria-busy ${list.ariaBusy}`);
  check(list.state === 'loading', `group data-state ${list.state}`);
  check(list.records.length > 0, 'no records');
  for (const record of list.records) {
    check(
      record.remove?.ariaDisabled === 'true' &&
        record.remove.tabIndex >= 0 &&
        !record.remove.disabled,
      `Remove ${JSON.stringify(record.remove)}`,
    );
  }
  check(
    list.add != null &&
      list.add.tabIndex >= 0 &&
      !list.add.disabled &&
      list.add.busy === 'true',
    `Add ${JSON.stringify(list.add)}`,
  );
  const axe = await checkAxe(page, check);
  await frame('rest', {list, axe});
}

const STATUS_MESSAGES = [
  'Add at least five tag options.',
  'Two tags share a colour, which may be hard to tell apart.',
  'All tag options are valid.',
];

/** List statuses: each describes its group. */
async function validationCase(page: Page, check: Check, frame: FrameSink) {
  const groups = await page.locator(GROUP).evaluateAll(groups =>
    groups.map(group => ({
      describedBy: (group.getAttribute('aria-describedby') ?? '')
        .split(/\s+/)
        .filter(Boolean)
        .map(id => document.getElementById(id)?.textContent?.trim() ?? ''),
    })),
  );
  check(groups.length === STATUS_MESSAGES.length, `groups ${groups.length}`);
  groups.forEach((group, index) => {
    const message = STATUS_MESSAGES[index] ?? '';
    check(
      group.describedBy.some(text => text.includes(message)),
      `group ${index + 1} is not described by ${JSON.stringify(message)}: ${JSON.stringify(group)}`,
    );
  });
  const axe = await checkAxe(page, check);
  await frame('rest', {groups, axe});
}

/** An empty list: the empty state and Add. */
async function emptyCase(page: Page, check: Check, frame: FrameSink) {
  const list = await readList(page);
  check(list.empty, 'no empty state');
  check(list.records.length === 0, `records ${list.records.length}`);
  check(list.add != null && list.add.tabIndex >= 0, 'no Add');
  const axe = await checkAxe(page, check);
  await frame('rest', {list, axe});
}

/**
 * The stacked layout at 320 px under a coarse pointer: every record repeats
 * its labels, and Remove and Add are at least the WCAG 2.5.8 minimum target.
 */
async function stackedCase(page: Page, check: Check, frame: FrameSink) {
  const list = await readList(page);
  check(list.records.length === 2, `records ${list.records.length}`);
  for (const [index, record] of list.records.entries()) {
    check(
      record.cells > 0 && record.labels.length === record.cells,
      `record ${index + 1} shows ${record.labels.length} labels for ${record.cells} fields`,
    );
    const target = record.remove?.box;
    check(
      target != null &&
        target.width >= MIN_TARGET &&
        target.height >= MIN_TARGET,
      `record ${index + 1} Remove target ${JSON.stringify(target)}`,
    );
    check(
      (record.removeShown ?? 0) === 1,
      `record ${index + 1} Remove hidden under touch (${record.removeShown})`,
    );
    const field = record.fields[0]?.box;
    check(
      target != null && field != null && target.x >= field.x + field.width - 1,
      `record ${index + 1} Remove ${JSON.stringify(target)} not after its field ${JSON.stringify(field)}`,
    );
  }
  const add = list.add?.box;
  check(
    add != null && add.width >= MIN_TARGET && add.height >= MIN_TARGET,
    `Add target ${JSON.stringify(add)}`,
  );
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  );
  check(overflow <= 0, `page scrolls sideways by ${overflow}px`);
  checkRecords(list, check);
  const axe = await checkAxe(page, check);
  await frame('rest', {list, overflow, axe});
}

/**
 * Right to left: each record's Remove sits at its inline end, after its
 * fields.
 */
async function rtlEditableCase(page: Page, check: Check, frame: FrameSink) {
  const list = await readList(page);
  for (const [index, record] of list.records.entries()) {
    const remove = record.remove?.box;
    const firstField = record.fields[0]?.box;
    check(
      remove != null &&
        firstField != null &&
        remove.x + remove.width <= firstField.x + 1,
      `record ${index + 1} Remove ${JSON.stringify(remove)} not before field ${JSON.stringify(firstField)} on the left`,
    );
  }
  await editableCase(page, check, frame);
}

const cases: AuditCase[] = [];
for (const mode of ['light', 'dark'] as const) {
  cases.push(
    {
      key: `editable__${mode}__ltr`,
      story: 'editable',
      mode,
      direction: 'ltr',
      device: 'desktop',
      run: editableCase,
    },
    {
      key: `reorderable__${mode}__ltr`,
      story: 'reorderable',
      mode,
      direction: 'ltr',
      device: 'desktop',
      run: reorderableCase,
    },
    {
      key: `disabled__${mode}__ltr`,
      story: 'disabled',
      mode,
      direction: 'ltr',
      device: 'desktop',
      run: disabledCase,
    },
    {
      key: `loading__${mode}__ltr`,
      story: 'loading',
      mode,
      direction: 'ltr',
      device: 'desktop',
      run: loadingCase,
    },
    {
      key: `validation__${mode}__ltr`,
      story: 'validation',
      mode,
      direction: 'ltr',
      device: 'desktop',
      run: validationCase,
    },
    {
      key: `empty__${mode}__ltr`,
      story: 'empty',
      mode,
      direction: 'ltr',
      device: 'desktop',
      run: emptyCase,
    },
    {
      key: `stacked__${mode}__320`,
      story: 'stacked',
      mode,
      direction: 'ltr',
      device: 'reflow',
      run: stackedCase,
    },
  );
}
cases.push({
  key: 'editable__light__rtl',
  story: 'editable',
  mode: 'light',
  direction: 'rtl',
  device: 'desktop',
  run: rtlEditableCase,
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

async function runCase(context: BrowserContext, item: AuditCase) {
  const story = STORIES[item.story];
  const viewport = VIEWPORTS[item.device];
  const page = await context.newPage();
  await page.setViewportSize(viewport);
  await page.emulateMedia({colorScheme: item.mode, reducedMotion: 'reduce'});
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(String(error)));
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
    const screenshot = await page.screenshot({
      animations: 'disabled',
      fullPage: true,
    });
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
    await page.locator(GROUP).first().waitFor({timeout: 15_000});
    await page.waitForFunction(
      () =>
        (window as StorybookPreviewWindow).__STORYBOOK_PREVIEW__?.currentRender
          ?.phase === 'finished',
    );
    if (item.device === 'desktop') {
      await page.mouse.move(0, 0);
    }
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
    check(
      sensors.viewport.width === viewport.width,
      `viewport ${JSON.stringify(sensors.viewport)}`,
    );
    check(
      sensors.coarse === (item.device !== 'desktop'),
      `coarse pointer ${sensors.coarse}`,
    );
    check(sensors.fonts === 'loaded', `fonts ${sensors.fonts}`);
    check(sensors.reducedMotion, 'reduced motion');
    await item.run(page, check, frame);
  } catch (error) {
    check(false, `run threw: ${String(error)}`);
  }
  check(pageErrors.length === 0, `page errors: ${pageErrors.join(' | ')}`);
  await page.close();
  const receipt = {
    component: 'ListInput',
    build: storybookSha,
    checkout: checkoutSha,
    story,
    mode: item.mode,
    direction: item.direction,
    device: item.device,
    viewport,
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

test('list input', async ({browser}) => {
  test.setTimeout(420_000);
  const desktop = await browser.newContext({deviceScaleFactor: 2});
  const touch = await browser.newContext({
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    viewport: VIEWPORTS.reflow,
  });
  try {
    const failures: string[] = [];
    for (const item of cases) {
      failures.push(
        ...(await runCase(item.device === 'desktop' ? desktop : touch, item)),
      );
    }
    expect(failures).toEqual([]);
  } finally {
    await desktop.close();
    await touch.close();
  }
});
