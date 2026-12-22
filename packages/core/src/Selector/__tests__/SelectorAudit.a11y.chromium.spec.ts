// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit Selector

/**
 * @file SelectorAudit.a11y.chromium.spec.ts
 * @input Exact-head Selector stories: rest, keyboard open and selection,
 *   pointer hover over enabled and disabled options, trigger variants and
 *   sizes, status, disabled, read-only, empty and loading, search, clear, the
 *   bottom sheet, a narrow width and forced colors, in light and dark and both
 *   directions
 * @output Screenshots and fail-closed sensor receipts for the Selector
 *   whole-component audit
 * @position Component-owned Night Watch browser evidence; CI runs it only for
 *   a Selector audit pull request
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

const EVIDENCE = path.resolve('test-results/selector-audit-evidence');
const DEFAULT_STORY = 'core-selector--default';
const OBJECTS_STORY = 'core-selector--with-objects';
const VARIATIONS_STORY = 'core-selector--all-variations';
const SIZES_STORY = 'core-selector--size-variants';
const GHOST_STORY = 'core-selector--ghost-variant';
const SECONDARY_STORY = 'core-selector--secondary-variant';
const STATUS_STORY = 'core-selector--with-status';
const DISABLED_STORY = 'core-selector--disabled';
const DISABLED_MESSAGE_STORY = 'core-selector--disabled-with-message';
const READ_ONLY_STORY = 'core-selector--read-only';
const EMPTY_STORY = 'core-selector--empty-states';
const SEARCH_STORY = 'core-selector--searchable';
const CLEAR_STORY = 'core-selector--clearable';
const SHEET_STORY = 'core-selector--bottom-sheet-presentation';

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
const TOUCH = {width: 390, height: 800};
const NARROW = {width: 320, height: 700};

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

/** Every trigger's semantics, paint and geometry, plus the open popup. */
async function readSelectors(page: Page) {
  return page.evaluate(() => {
    const box = (element: Element) => {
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
    const nameOf = (element: Element | null) => {
      if (element == null) {
        return null;
      }
      const labelledby = element.getAttribute('aria-labelledby');
      if (labelledby) {
        return labelledby
          .split(/\s+/)
          .map(id => document.getElementById(id)?.textContent?.trim() ?? '')
          .join(' ')
          .trim();
      }
      return element.getAttribute('aria-label');
    };
    const triggers = [
      ...document.querySelectorAll<HTMLElement>(
        '#storybook-root .astryx-selector',
      ),
    ].map(control => {
      const button = control.querySelector<HTMLButtonElement>('button');
      const style = getComputedStyle(control);
      const clear = control.querySelector('.astryx-input-clear-button');
      return {
        role: button?.getAttribute('role') ?? null,
        name: nameOf(button),
        text: button?.textContent?.trim() ?? null,
        expanded: button?.getAttribute('aria-expanded') ?? null,
        haspopup: button?.getAttribute('aria-haspopup') ?? null,
        disabledAttr: button?.disabled ?? null,
        ariaDisabled: button?.getAttribute('aria-disabled') ?? null,
        readonly: button?.getAttribute('aria-readonly') ?? null,
        invalid: button?.getAttribute('aria-invalid') ?? null,
        busy: button?.getAttribute('aria-busy') ?? null,
        describedby: button?.getAttribute('aria-describedby') ?? null,
        focused: button != null && document.activeElement === button,
        dataVariant: control.getAttribute('data-variant'),
        dataSize: control.getAttribute('data-size'),
        dataStatus: control.getAttribute('data-status'),
        dataDisabled: control.getAttribute('data-disabled'),
        dataReadonly: control.getAttribute('data-readonly'),
        background: style.backgroundColor,
        backgroundImage: style.backgroundImage,
        shadow: style.boxShadow,
        outline: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`,
        borderColor: style.borderTopColor,
        cursor: style.cursor,
        opacity: style.opacity,
        clear: clear == null ? null : box(clear),
        box: box(control),
      };
    });
    const visible = (element: Element) =>
      (element as HTMLElement).checkVisibility();
    const popup =
      [
        ...document.querySelectorAll<HTMLElement>(
          '.astryx-selector-popup, .astryx-bottom-sheet',
        ),
      ].find(visible) ?? null;
    const list =
      [
        ...document.querySelectorAll<HTMLElement>(
          '[role="listbox"], .astryx-selector-popup [role="group"], .astryx-bottom-sheet [role="group"]',
        ),
      ]
        .filter(visible)
        .at(-1) ?? null;
    const owner = document.activeElement;
    const activeId = owner?.getAttribute('aria-activedescendant') ?? null;
    const options = [
      ...document.querySelectorAll<HTMLElement>('[role="option"]'),
    ]
      .filter(visible)
      .map(option => {
        const style = getComputedStyle(option);
        const mark = option.querySelector('.astryx-selector-check');
        return {
          id: option.id,
          text: option.textContent?.trim() ?? '',
          selected: option.getAttribute('aria-selected'),
          disabled: option.getAttribute('aria-disabled'),
          active: activeId != null && option.id === activeId,
          dataHighlighted: option.getAttribute('data-highlighted'),
          background: style.backgroundColor,
          color: style.color,
          outlineStyle: style.outlineStyle,
          outlineWidth: parseFloat(style.outlineWidth),
          outlineColor: style.outlineColor,
          cursor: style.cursor,
          opacity: style.opacity,
          markVisible:
            mark != null &&
            mark.getBoundingClientRect().width > 0 &&
            mark.querySelector('svg') != null,
          box: box(option),
        };
      });
    const popupStyle = popup == null ? null : getComputedStyle(popup);
    return {
      triggers,
      popup:
        popup == null
          ? null
          : {
              role: popup.getAttribute('role'),
              background: popupStyle?.backgroundColor ?? null,
              box: box(popup),
            },
      list:
        list == null
          ? null
          : {
              role: list.getAttribute('role'),
              name: nameOf(list),
              text: list.textContent?.trim() ?? '',
            },
      options,
      focus: {
        tag: owner?.tagName ?? null,
        role: owner?.getAttribute('role') ?? null,
        insideDialog: owner?.closest('dialog, [role="dialog"]') != null,
        activeId,
      },
      scroll: {
        width: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      },
    };
  });
}

type State = Awaited<ReturnType<typeof readSelectors>>;
type Option = State['options'][number];

function option(state: State, text: string): Option | undefined {
  return state.options.find(item => item.text === text);
}

function alphaOf(color: string) {
  const match = /rgba?\(([^)]+)\)/.exec(color);
  if (match == null) {
    return color === 'transparent' ? 0 : 1;
  }
  const parts = match[1].split(/[\s,/]+/).filter(Boolean);
  return parts.length > 3 ? Number(parts[3]) : 1;
}

function luminance(color: string) {
  const match = /rgba?\(([^)]+)\)/.exec(color);
  if (match == null) {
    return null;
  }
  const [r, g, b] = match[1]
    .split(/[\s,/]+/)
    .filter(Boolean)
    .slice(0, 3)
    .map(Number)
    .map(value => {
      const channel = value / 255;
      return channel <= 0.03928
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string | null, b: string | null) {
  if (a == null || b == null) {
    return null;
  }
  const la = luminance(a);
  const lb = luminance(b);
  if (la == null || lb == null) {
    return null;
  }
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Accessible names, computed by the browser's accessibility tree. */
async function named(
  page: Page,
  role: 'combobox' | 'listbox' | 'group' | 'button',
  name: string,
) {
  return page.getByRole(role, {name, exact: true}).count();
}

async function valueOf(page: Page) {
  return (
    (await page
      .locator('#storybook-root [role="combobox"]')
      .first()
      .textContent()) ?? ''
  ).trim();
}

function closedTrigger(check: Check, state: State) {
  const trigger = state.triggers[0];
  check(trigger != null, 'no selector trigger on the page');
  check(trigger?.role === 'combobox', `trigger role ${trigger?.role}`);
  check(
    trigger?.haspopup === 'listbox',
    `trigger aria-haspopup ${trigger?.haspopup}`,
  );
  check(
    trigger?.expanded === 'false',
    `closed aria-expanded ${trigger?.expanded}`,
  );
  return trigger;
}

const cases: AuditCase[] = [];

for (const mode of ['light', 'dark'] as const) {
  for (const direction of ['ltr', 'rtl'] as const) {
    cases.push({
      key: `default__${mode}__${direction}`,
      group: 'keyboard',
      story: DEFAULT_STORY,
      mode,
      theme: 'neutral',
      direction,
      viewport: DESKTOP,
      run: async (page, check, frame) => {
        const rest = await readSelectors(page);
        const restTrigger = closedTrigger(check, rest);
        check(
          (await named(page, 'combobox', 'Fruit')) === 1,
          'no combobox named Fruit',
        );
        check(
          (restTrigger?.text ?? '').includes('Select a fruit'),
          `placeholder ${restTrigger?.text}`,
        );
        const restAxe = await checkAxe(page, check);
        await frame('rest', {rest, axe: restAxe});

        await page.keyboard.press('Tab');
        await settle(page);
        const focused = await readSelectors(page);
        const ring = focused.triggers[0];
        check(ring?.focused === true, 'Tab did not focus the trigger');
        check(
          ring != null &&
            restTrigger != null &&
            (ring.shadow !== restTrigger.shadow ||
              ring.outline !== restTrigger.outline),
          `focus paints nothing: shadow ${ring?.shadow} outline ${ring?.outline}`,
        );
        await frame('keyboard-focus', {trigger: ring});

        await page.keyboard.press('ArrowDown');
        await page.locator('[role="listbox"]').waitFor();
        await settle(page);
        const open = await readSelectors(page);
        check(open.triggers[0]?.expanded === 'true', 'ArrowDown did not open');
        check(open.list?.role === 'listbox', `popup list ${open.list?.role}`);
        check(
          (await named(page, 'listbox', 'Fruit')) === 1,
          'no listbox named Fruit',
        );
        const first = option(open, 'Apple');
        check(
          first?.active === true,
          `active after ArrowDown ${open.focus.activeId}`,
        );
        check(open.focus.role === 'combobox', `focus on ${open.focus.role}`);
        check(
          first != null &&
            first.outlineStyle !== 'none' &&
            first.outlineWidth > 0,
          `keyboard-active option ring ${first?.outlineStyle} ${first?.outlineWidth}`,
        );
        const ringContrast = contrast(
          first?.outlineColor ?? null,
          open.popup?.background ?? null,
        );
        check(
          ringContrast != null && ringContrast >= 3,
          `active ring contrast ${ringContrast}`,
        );
        const textContrast = contrast(
          option(open, 'Banana')?.color ?? null,
          open.popup?.background ?? null,
        );
        check(
          textContrast != null && textContrast >= 4.5,
          `option text contrast ${textContrast}`,
        );
        for (const item of open.options) {
          check(item.box.height >= 24, `${item.text} row ${item.box.height}px`);
        }
        const openAxe = await checkAxe(page, check);
        await frame('open-keyboard', {
          open,
          ringContrast,
          textContrast,
          axe: openAxe,
        });

        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        await settle(page);
        const chosen = await readSelectors(page);
        check(chosen.triggers[0]?.expanded === 'false', 'Enter did not close');
        check(chosen.triggers[0]?.focused === true, 'focus left the trigger');
        const chosenValue = await valueOf(page);
        check(chosenValue === 'Banana', `value after select ${chosenValue}`);
        await frame('selected', {trigger: chosen.triggers[0]});

        await page.keyboard.press('ArrowDown');
        await page.locator('[role="listbox"]').waitFor();
        await settle(page);
        const reopened = await readSelectors(page);
        const banana = option(reopened, 'Banana');
        check(
          banana?.active === true,
          `reopen active ${reopened.focus.activeId}`,
        );
        check(banana?.selected === 'true', 'Banana not aria-selected');
        check(banana?.markVisible === true, 'selected mark not drawn');
        check(
          option(reopened, 'Apple')?.markVisible === false,
          'unselected row draws a mark',
        );
        await frame('reopen-selected', {reopened});

        await page.keyboard.press('Escape');
        await settle(page);
        const escaped = await readSelectors(page);
        check(
          escaped.triggers[0]?.expanded === 'false',
          'Escape did not close',
        );
        check(escaped.triggers[0]?.focused === true, 'Escape dropped focus');
        check((await valueOf(page)) === 'Banana', 'Escape changed the value');
      },
    });
  }
}

for (const mode of ['light', 'dark'] as const) {
  cases.push({
    key: `objects__${mode}__ltr__pointer`,
    group: 'pointer',
    story: OBJECTS_STORY,
    mode,
    theme: 'neutral',
    direction: 'ltr',
    viewport: DESKTOP,
    run: async (page, check, frame) => {
      const rest = await readSelectors(page);
      closedTrigger(check, rest);
      const trigger = page.locator('#storybook-root [role="combobox"]');
      await trigger.hover();
      await settle(page);
      const hovered = await readSelectors(page);
      check(
        hovered.triggers[0]?.cursor === 'pointer',
        `trigger cursor ${hovered.triggers[0]?.cursor}`,
      );
      await frame('trigger-hover', {trigger: hovered.triggers[0]});

      await page.mouse.down();
      await settle(page);
      const pressed = await readSelectors(page);
      await frame('trigger-pressed', {trigger: pressed.triggers[0]});
      await page.mouse.up();
      await page.locator('[role="listbox"]').waitFor();
      await page.locator('[role="option"]', {hasText: 'Banana'}).hover();
      await settle(page);
      const overBanana = await readSelectors(page);
      const banana = option(overBanana, 'Banana');
      check(
        banana?.active === true,
        `hover did not highlight ${overBanana.focus.activeId}`,
      );
      check(
        banana != null &&
          alphaOf(banana.background) > 0 &&
          alphaOf(banana.background) < 1,
        `hover fill ${banana?.background} is not a translucent overlay`,
      );
      check(
        banana?.outlineStyle === 'none',
        `pointer ring ${banana?.outlineStyle}`,
      );
      check(banana?.cursor === 'pointer', `option cursor ${banana?.cursor}`);
      const hoverAxe = await checkAxe(page, check);
      await frame('option-hover', {banana, axe: hoverAxe});

      await page.locator('[role="option"]', {hasText: 'Orange'}).hover();
      await settle(page);
      const overOrange = await readSelectors(page);
      const orange = option(overOrange, 'Orange');
      check(orange?.disabled === 'true', 'Orange is not aria-disabled');
      check(orange?.active === false, 'a disabled option became active');
      check(
        orange != null && alphaOf(orange.background) === 0,
        `disabled option paints hover ${orange?.background}`,
      );
      check(orange?.cursor === 'default', `disabled cursor ${orange?.cursor}`);
      check(orange?.opacity === '0.5', `disabled opacity ${orange?.opacity}`);
      await frame('disabled-option-hover', {orange});

      // A disabled option is not actionable, so the click is forced.
      await page
        .locator('[role="option"]', {hasText: 'Orange'})
        .click({force: true});
      await settle(page);
      const afterDisabledClick = await readSelectors(page);
      check(
        afterDisabledClick.triggers[0]?.expanded === 'true' &&
          (await valueOf(page)) !== 'Orange',
        'a click on a disabled option changed the value or closed the list',
      );

      await page.locator('[role="option"]', {hasText: 'Mango'}).click();
      await settle(page);
      const chosen = await readSelectors(page);
      check(chosen.triggers[0]?.expanded === 'false', 'click did not close');
      const clickedValue = await valueOf(page);
      check(clickedValue === 'Mango', `click did not select ${clickedValue}`);
      await frame('clicked', {trigger: chosen.triggers[0]});
    },
  });
}

const restStories: {story: string; key: string; count: number}[] = [
  {story: VARIATIONS_STORY, key: 'variations', count: 4},
  {story: SIZES_STORY, key: 'sizes', count: 3},
  {story: GHOST_STORY, key: 'ghost', count: 2},
  {story: SECONDARY_STORY, key: 'secondary', count: 1},
  {story: STATUS_STORY, key: 'status', count: 3},
];

for (const mode of ['light', 'dark'] as const) {
  for (const entry of restStories) {
    cases.push({
      key: `${entry.key}__${mode}__ltr`,
      group: 'variants',
      story: entry.story,
      mode,
      theme: 'neutral',
      direction: 'ltr',
      viewport: DESKTOP,
      run: async (page, check, frame) => {
        const rest = await readSelectors(page);
        check(
          rest.triggers.length >= entry.count,
          `${rest.triggers.length} triggers, expected at least ${entry.count}`,
        );
        for (const trigger of rest.triggers.slice(0, entry.count)) {
          check(
            trigger.role === 'combobox',
            `${trigger.name} role ${trigger.role}`,
          );
          check(
            trigger.box.height >= 24,
            `${trigger.name} ${trigger.box.height}px`,
          );
        }
        if (entry.key === 'sizes') {
          const heights = rest.triggers.map(item =>
            Math.round(item.box.height),
          );
          check(
            heights[0] < heights[1] && heights[1] < heights[2],
            `size heights ${heights.join(' ')}`,
          );
        }
        if (entry.key === 'status') {
          check(
            rest.triggers[0]?.invalid === 'true',
            `error aria-invalid ${rest.triggers[0]?.invalid}`,
          );
          check(
            (rest.triggers[0]?.describedby ?? '') !== '',
            'error message not described',
          );
          check(
            rest.triggers.slice(1).every(item => item.invalid !== 'true'),
            'a non-error status is aria-invalid',
          );
        }
        const axe = await checkAxe(page, check);
        await frame('rest', {rest, axe});
        if (entry.key === 'ghost') {
          await page
            .locator('#storybook-root [role="combobox"]')
            .first()
            .hover();
          await page.mouse.down();
          await settle(page);
          const pressed = await readSelectors(page);
          await frame('pressed', {trigger: pressed.triggers[0]});
          await page.mouse.up();
          await page.keyboard.press('Escape');
        }
      },
    });
  }
}

for (const mode of ['light', 'dark'] as const) {
  cases.push({
    key: `disabled__${mode}__ltr`,
    group: 'states',
    story: DISABLED_STORY,
    mode,
    theme: 'neutral',
    direction: 'ltr',
    viewport: DESKTOP,
    run: async (page, check, frame) => {
      const rest = await readSelectors(page);
      const trigger = rest.triggers[0];
      check(
        trigger?.disabledAttr === true || trigger?.ariaDisabled === 'true',
        'disabled trigger exposes no disabled state',
      );
      check(
        trigger?.dataDisabled === 'disabled',
        `data-disabled ${trigger?.dataDisabled}`,
      );
      check(
        trigger?.cursor === 'default',
        `disabled cursor ${trigger?.cursor}`,
      );
      await page
        .locator('#storybook-root .astryx-selector')
        .hover({force: true});
      await settle(page);
      const hovered = await readSelectors(page);
      check(
        hovered.triggers[0]?.background === trigger?.background &&
          hovered.triggers[0]?.backgroundImage === trigger?.backgroundImage,
        'disabled trigger paints a hover',
      );
      await page
        .locator('#storybook-root .astryx-selector')
        .click({force: true});
      await settle(page);
      const clicked = await readSelectors(page);
      check(clicked.list == null, 'a disabled selector opened');
      const axe = await checkAxe(page, check);
      await frame('rest', {rest, hovered: hovered.triggers[0], axe});
    },
  });
  cases.push({
    key: `disabled-message__${mode}__ltr`,
    group: 'states',
    story: DISABLED_MESSAGE_STORY,
    mode,
    theme: 'neutral',
    direction: 'ltr',
    viewport: DESKTOP,
    run: async (page, check, frame) => {
      await page.keyboard.press('Tab');
      await settle(page);
      const focused = await readSelectors(page);
      const trigger = focused.triggers[0];
      check(
        trigger?.focused === true,
        'disabled-with-reason trigger is not focusable',
      );
      check(
        trigger?.ariaDisabled === 'true',
        `aria-disabled ${trigger?.ariaDisabled}`,
      );
      const described = await page.evaluate(() => {
        const button = document.querySelector(
          '#storybook-root [role="combobox"]',
        );
        return (button?.getAttribute('aria-describedby') ?? '')
          .split(/\s+/)
          .map(id => document.getElementById(id)?.textContent ?? '')
          .join(' ');
      });
      check(
        described.includes('Editor role'),
        `reason not in the description: ${described}`,
      );
      await page.keyboard.press('ArrowDown');
      await settle(page);
      const pressed = await readSelectors(page);
      check(pressed.list == null, 'ArrowDown opened a disabled selector');
      const axe = await checkAxe(page, check);
      await frame('focus-reason', {trigger, described, axe});
    },
  });
  cases.push({
    key: `read-only__${mode}__ltr`,
    group: 'states',
    story: READ_ONLY_STORY,
    mode,
    theme: 'neutral',
    direction: 'ltr',
    viewport: DESKTOP,
    run: async (page, check, frame) => {
      await page.keyboard.press('Tab');
      await settle(page);
      const focused = await readSelectors(page);
      const trigger = focused.triggers[0];
      check(trigger?.focused === true, 'read-only value is not focusable');
      check(trigger?.role === 'combobox', `read-only role ${trigger?.role}`);
      check(trigger?.readonly === 'true', `aria-readonly ${trigger?.readonly}`);
      check(trigger?.clear == null, 'read-only shows a clear button');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await settle(page);
      const pressed = await readSelectors(page);
      check(pressed.list == null, 'read-only opened a list');
      check(
        (pressed.triggers[0]?.text ?? '').includes('Alice'),
        'read-only value changed',
      );
      const submitted = await page.evaluate(
        () =>
          document.querySelector<HTMLInputElement>(
            '#storybook-root input[name="owner"]',
          )?.value ?? null,
      );
      check(submitted === 'Alice', `form value ${submitted}`);
      const axe = await checkAxe(page, check);
      await frame('focus', {trigger, submitted, axe});
    },
  });
  cases.push({
    key: `empty__${mode}__ltr`,
    group: 'states',
    story: EMPTY_STORY,
    mode,
    theme: 'neutral',
    direction: 'ltr',
    viewport: DESKTOP,
    run: async (page, check, frame) => {
      const rest = await readSelectors(page);
      const loadingTrigger = page.getByRole('combobox', {
        name: 'Loading (no message)',
      });
      const loadingBusy = await loadingTrigger.getAttribute('aria-busy');
      check(loadingBusy === 'true', `loading aria-busy ${loadingBusy}`);
      const restAxe = await checkAxe(page, check);
      await frame('rest', {rest, axe: restAxe});

      await page.locator('#storybook-root [role="combobox"]').first().click();
      await page.locator('[role="group"]').first().waitFor();
      await settle(page);
      const empty = await readSelectors(page);
      check(
        empty.list?.role === 'group',
        `empty popup role ${empty.list?.role}`,
      );
      check(
        (await named(page, 'group', 'No options (default)')) === 1,
        'empty popup is not a group named by the label',
      );
      check(
        (empty.list?.text ?? '').includes('No options'),
        `empty text ${empty.list?.text}`,
      );
      const emptyAxe = await checkAxe(page, check);
      await frame('open-empty', {list: empty.list, axe: emptyAxe});
      await page.keyboard.press('Escape');

      await loadingTrigger.click();
      await expect(loadingTrigger).toHaveAttribute('aria-expanded', 'true');
      await settle(page);
      const busyOpen = await readSelectors(page);
      check(busyOpen.popup != null, 'the loading list did not open');
      check(
        !(busyOpen.list?.text ?? '').includes('No options'),
        'loading list shows the empty text',
      );
      await frame('open-loading', {list: busyOpen.list});
    },
  });
}

for (const mode of ['light', 'dark'] as const) {
  cases.push({
    key: `search__${mode}__ltr`,
    group: 'search',
    story: SEARCH_STORY,
    mode,
    theme: 'neutral',
    direction: 'ltr',
    viewport: DESKTOP,
    run: async (page, check, frame) => {
      const rest = await readSelectors(page);
      check(
        rest.triggers[0]?.role == null,
        'search trigger keeps the combobox role',
      );
      const searchName = await page
        .locator('#storybook-root .astryx-selector button')
        .first()
        .evaluate(button => button.getAttribute('aria-labelledby'));
      check(searchName != null, 'search trigger has no label reference');
      await page
        .locator('#storybook-root .astryx-selector button')
        .first()
        .click();
      await page.locator('input[role="combobox"]').waitFor();
      await settle(page);
      const open = await readSelectors(page);
      check(open.focus.tag === 'INPUT', `focus on ${open.focus.tag}`);
      check(open.focus.role === 'combobox', `search role ${open.focus.role}`);
      check(open.focus.activeId == null, 'a press highlighted an option');
      await page.keyboard.type('ap');
      await settle(page);
      const filtered = await readSelectors(page);
      const texts = filtered.options.map(item => item.text);
      check(
        texts.join(',') === 'Apple,Apricot,Grapefruit',
        `filtered ${texts.join(',')}`,
      );
      check(filtered.focus.activeId == null, 'typing left a highlight');
      await page.keyboard.press('ArrowDown');
      await settle(page);
      const arrowed = await readSelectors(page);
      check(
        option(arrowed, 'Apple')?.active === true,
        'ArrowDown did not start at Apple',
      );
      const axe = await checkAxe(page, check);
      await frame('filtered', {filtered, arrowed: arrowed.focus, axe});
      await page.keyboard.press('Enter');
      await settle(page);
      const chosen = await readSelectors(page);
      const searchValue = (
        (await page
          .locator('#storybook-root .astryx-selector button')
          .first()
          .textContent()) ?? ''
      ).trim();
      check(searchValue.includes('Apple'), `search select ${searchValue}`);
      check(chosen.list == null, 'search list still open');
    },
  });
  cases.push({
    key: `clear__${mode}__ltr`,
    group: 'search',
    story: CLEAR_STORY,
    mode,
    theme: 'neutral',
    direction: 'ltr',
    viewport: DESKTOP,
    run: async (page, check, frame) => {
      const rest = await readSelectors(page);
      const clear = rest.triggers[0]?.clear;
      check(clear != null, 'no clear button with a value');
      // The shared input clear button's size belongs to the input family; the
      // receipt records it rather than failing on it.
      const axe = await checkAxe(page, check);
      await frame('rest', {rest, clearTarget: clear, axe});
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await settle(page);
      const clearFocused = await page.evaluate(() =>
        document.activeElement?.matches('.astryx-input-clear-button'),
      );
      check(
        clearFocused === true,
        'the second Tab did not reach the clear button',
      );
      await frame('clear-focus', {clearFocused});
      await page.keyboard.press('Enter');
      await settle(page);
      const cleared = await readSelectors(page);
      check(
        (cleared.triggers[0]?.text ?? '').includes('Select a fruit'),
        `after clear ${cleared.triggers[0]?.text}`,
      );
      check(
        cleared.triggers[0]?.focused === true,
        'a keyboard clear did not return focus to the trigger',
      );
      check(
        cleared.triggers[0]?.clear == null,
        'clear button stays after clear',
      );
      await frame('cleared', {trigger: cleared.triggers[0]});
    },
  });
}

for (const mode of ['light', 'dark'] as const) {
  cases.push({
    key: `sheet__${mode}__ltr__phone-width`,
    group: 'sheet',
    story: SHEET_STORY,
    mode,
    theme: 'neutral',
    direction: 'ltr',
    viewport: TOUCH,
    run: async (page, check, frame) => {
      const rest = await readSelectors(page);
      check(
        rest.triggers[0]?.haspopup === 'dialog',
        `sheet trigger aria-haspopup ${rest.triggers[0]?.haspopup}`,
      );
      await page.locator('#storybook-root [role="combobox"]').click();
      await page.locator('.astryx-bottom-sheet [role="listbox"]').waitFor();
      await settle(page);
      const open = await readSelectors(page);
      check(
        (await named(page, 'listbox', 'Team')) === 1,
        'no sheet listbox named Team',
      );
      check(open.focus.insideDialog, 'focus did not move into the sheet');
      for (const item of open.options) {
        check(item.box.height >= 24, `${item.text} row ${item.box.height}px`);
      }
      const axe = await checkAxe(page, check);
      await frame('open', {open, axe});
      await page.keyboard.press('Escape');
      await expect(
        page.locator('#storybook-root [role="combobox"]'),
      ).toHaveAttribute('aria-expanded', 'false');
      await expect(
        page.locator('#storybook-root [role="combobox"]'),
      ).toBeFocused();
      await settle(page);
      const closed = await readSelectors(page);
      check(
        closed.triggers[0]?.focused === true,
        'focus did not return to the trigger',
      );
    },
  });
}

for (const direction of ['ltr', 'rtl'] as const) {
  cases.push({
    key: `default__light__${direction}__narrow`,
    group: 'narrow',
    story: DEFAULT_STORY,
    mode: 'light',
    theme: 'neutral',
    direction,
    viewport: NARROW,
    run: async (page, check, frame) => {
      await page.locator('#storybook-root [role="combobox"]').click();
      await page.locator('[role="listbox"]').waitFor();
      await settle(page);
      const open = await readSelectors(page);
      check(
        open.scroll.width <= open.scroll.client,
        `page scrolls sideways: ${open.scroll.width} > ${open.scroll.client}`,
      );
      const popup = open.popup?.box;
      check(
        popup != null && popup.left >= 0 && popup.right <= NARROW.width,
        `popup outside the viewport ${popup?.left}..${popup?.right}`,
      );
      await frame('open', {open});
    },
  });
}

cases.push({
  key: 'objects__light__ltr__forced-colors',
  group: 'forced-colors',
  story: OBJECTS_STORY,
  mode: 'light',
  theme: 'neutral',
  direction: 'ltr',
  viewport: DESKTOP,
  forcedColors: true,
  run: async (page, check, frame) => {
    await page.keyboard.press('Tab');
    await settle(page);
    const focused = await readSelectors(page);
    await frame('keyboard-focus', {trigger: focused.triggers[0]});
    await page.keyboard.press('ArrowDown');
    await page.locator('[role="listbox"]').waitFor();
    await page.keyboard.press('ArrowDown');
    await settle(page);
    const open = await readSelectors(page);
    const active = open.options.find(item => item.active);
    check(
      active != null &&
        active.outlineStyle !== 'none' &&
        active.outlineWidth > 0,
      `forced-colors active ring ${active?.outlineStyle} ${active?.outlineWidth}`,
    );
    await frame('open-keyboard', {open, active});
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
    await page.locator('#storybook-root .astryx-selector').first().waitFor();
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
    component: 'Selector',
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
