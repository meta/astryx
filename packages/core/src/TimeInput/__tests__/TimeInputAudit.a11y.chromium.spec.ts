// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit TimeInput

/**
 * @file TimeInputAudit.a11y.chromium.spec.ts
 * @input Exact-head Core/TimeInput stories across themes, modes, direction,
 *   pointer, and driven states (keyboard focus, hover, a rejected entry, the
 *   disabled reason, the clear button, the open bottom sheet)
 * @output Screenshots and fail-closed sensor receipts for the TimeInput
 *   whole-component audit: names and descriptions, the surface per pointer,
 *   the control height, the focus ring, the format hint, the rejection, the
 *   clear press area, and the text contrast pairs
 * @position Component-owned audit evidence; CI runs it only for a TimeInput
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

const OUTPUT = path.resolve('time-input-audit-evidence');
const WIDE = {width: 640, height: 480};
const PHONE = {width: 390, height: 844};
const NARROW = {width: 320, height: 640};

type Mode = 'light' | 'dark';
type Theme = 'neutral' | 'gothic' | 'y2k';
type Direction = 'ltr' | 'rtl';
type Drive =
  | 'rest'
  | 'focus'
  | 'hover'
  | 'reject'
  | 'focus-disabled'
  | 'focus-clear'
  | 'open-sheet'
  | 'disable-while-focused';

type AuditCase = {
  key: string;
  story: string;
  mode: Mode;
  theme: Theme;
  direction: Direction;
  drive: Drive;
  /** A touch screen: a coarse primary pointer that cannot hover. */
  isTouch: boolean;
  viewport: {width: number; height: number};
};

const cases: AuditCase[] = [];
function add(
  story: string,
  options: {
    theme?: Theme;
    direction?: Direction;
    modes?: Mode[];
    drive?: Drive;
    isTouch?: boolean;
    isNarrow?: boolean;
  } = {},
) {
  const theme = options.theme ?? 'neutral';
  const direction = options.direction ?? 'ltr';
  const drive = options.drive ?? 'rest';
  const isTouch = options.isTouch ?? false;
  for (const mode of options.modes ?? ['light', 'dark']) {
    const parts = [story, drive === 'rest' ? '' : drive];
    if (isTouch) {
      parts.push('touch');
    }
    if (options.isNarrow) {
      parts.push('320');
    }
    parts.push(theme);
    if (direction === 'rtl') {
      parts.push('rtl');
    }
    cases.push({
      key: `${parts.filter(Boolean).join('-')}-${mode}`,
      story,
      mode,
      theme,
      direction,
      drive,
      isTouch,
      viewport: options.isNarrow ? NARROW : isTouch ? PHONE : WIDE,
    });
  }
}

add('default');
add('default', {drive: 'focus'});
add('default', {drive: 'hover', modes: ['light']});
add('default', {drive: 'reject', modes: ['light']});
add('default', {drive: 'disable-while-focused', modes: ['light']});
add('default', {theme: 'gothic', modes: ['light']});
add('default', {theme: 'y2k', modes: ['light']});
add('default', {direction: 'rtl', modes: ['light']});
add('with-value');
add('with-value', {isTouch: true});
add('with-clear-button', {modes: ['light']});
add('with-clear-button', {drive: 'focus-clear', modes: ['light']});
add('with-clear-button', {isTouch: true, modes: ['light']});
add('with-description', {modes: ['light']});
add('with-description', {isNarrow: true, modes: ['light']});
add('small-size', {modes: ['light']});
add('disabled', {modes: ['light']});
add('disabled-with-message', {drive: 'focus-disabled'});
add('with-error-status');
add('with-warning-status');
add('with-success-status');
add('bottom-sheet-wheels', {isTouch: true, modes: ['light']});
add('bottom-sheet-wheels', {drive: 'open-sheet', isTouch: true});

test.describe.configure({retries: 0});
let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

function storyUrl(item: AuditCase) {
  return `${server.origin}/iframe.html?id=core-timeinput--${item.story}&viewMode=story&globals=colorMode:${item.mode};astryxTheme:${item.theme};direction:${item.direction}`;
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

async function drive(page: Page, item: AuditCase): Promise<unknown> {
  const root = page.locator('#storybook-root');
  const control = root.locator('input:not([type="hidden"])').first();
  switch (item.drive) {
    case 'rest':
      return 'rest';
    case 'focus':
    case 'focus-disabled':
      // Keyboard focus shows the focus-visible ring, so move it with Tab.
      await page.keyboard.press('Tab');
      return control.evaluate(node => node === document.activeElement);
    case 'hover':
      await root.locator('.astryx-time-input').first().hover();
      return root
        .locator('.astryx-time-input')
        .first()
        .evaluate(node => node.matches(':hover'));
    case 'reject':
      await page.keyboard.press('Tab');
      await page.keyboard.type('abc');
      await page.keyboard.press('Tab');
      return control.evaluate(node => node.getAttribute('aria-invalid'));
    case 'focus-clear': {
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      return root
        .locator('button[aria-label^="Clear "]')
        .first()
        .evaluate(node => node === document.activeElement);
    }
    case 'disable-while-focused': {
      await page.keyboard.press('Tab');
      const hint = await control.getAttribute('placeholder');
      // Storybook's preview channel sets a story arg without a remount.
      await page.evaluate(storyId => {
        const channel = (
          window as unknown as {
            __STORYBOOK_ADDONS_CHANNEL__: {
              emit: (event: string, payload: unknown) => void;
            };
          }
        ).__STORYBOOK_ADDONS_CHANNEL__;
        channel.emit('updateStoryArgs', {
          storyId,
          updatedArgs: {isDisabled: true},
        });
      }, `core-timeinput--${item.story}`);
      await root.locator('.astryx-time-input[data-disabled]').first().waitFor();
      return {
        hintWhileEnabled: hint,
        stillFocused: await control.evaluate(
          node => node === document.activeElement,
        ),
      };
    }
    case 'open-sheet':
      await control.tap();
      await page.getByRole('dialog').first().waitFor();
      return control.getAttribute('aria-expanded');
  }
}

async function observe(page: Page) {
  return page.evaluate(() => {
    const round = (value: number) => Math.round(value * 100) / 100;
    type RGBA = {r: number; g: number; b: number; a: number};
    function parse(color: string): RGBA | null {
      const rgb = color.match(/rgba?\(([^)]+)\)/);
      if (rgb != null) {
        const [r, g, b, a = 1] = rgb[1].split(/[ ,/]+/).map(Number);
        return {r, g, b, a};
      }
      // Chromium writes some computed colors as color(srgb r g b / a).
      const srgb = color.match(/color\(srgb ([^)]+)\)/);
      if (srgb != null) {
        const [r, g, b, a = 1] = srgb[1].split(/[ /]+/).map(Number);
        return {r: r * 255, g: g * 255, b: b * 255, a};
      }
      return null;
    }
    function over(top: RGBA, bottom: RGBA): RGBA {
      return {
        r: top.r * top.a + bottom.r * (1 - top.a),
        g: top.g * top.a + bottom.g * (1 - top.a),
        b: top.b * top.a + bottom.b * (1 - top.a),
        a: 1,
      };
    }
    function backdrop(element: Element): RGBA {
      const layers: RGBA[] = [];
      let node: Element | null = element;
      while (node != null) {
        const color = parse(getComputedStyle(node).backgroundColor);
        if (color != null && color.a > 0) {
          layers.push(color);
          if (color.a >= 1) {
            break;
          }
        }
        node = node.parentElement;
      }
      let result: RGBA = {r: 255, g: 255, b: 255, a: 1};
      for (const layer of layers.reverse()) {
        result = over(layer, result);
      }
      return result;
    }
    function luminance({r, g, b}: RGBA) {
      const channel = (value: number) => {
        const c = value / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    }
    function ratio(a: RGBA, b: RGBA) {
      const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return round((high + 0.05) / (low + 0.05));
    }
    // A foreground color on its composited backdrop.
    function pair(element: Element | null, color?: string) {
      if (element == null) {
        return null;
      }
      const fg = parse(color ?? getComputedStyle(element).color);
      if (fg == null) {
        return null;
      }
      const bg = backdrop(element);
      return ratio(fg.a < 1 ? over(fg, bg) : fg, bg);
    }
    function box(element: Element) {
      const rect = element.getBoundingClientRect();
      return {
        left: round(rect.left),
        top: round(rect.top),
        width: round(rect.width),
        height: round(rect.height),
      };
    }
    // The press area of a button: hit-test outward from its centre.
    function pressArea(button: HTMLElement) {
      const rect = button.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const hits = (x: number, y: number) => {
        const hit = document.elementFromPoint(x, y);
        return hit === button || button.contains(hit);
      };
      let left = cx;
      while (hits(left - 0.25, cy) && left > cx - 40) {
        left -= 0.25;
      }
      let right = cx;
      while (hits(right + 0.25, cy) && right < cx + 40) {
        right += 0.25;
      }
      let top = cy;
      while (hits(cx, top - 0.25) && top > cy - 40) {
        top -= 0.25;
      }
      let bottom = cy;
      while (hits(cx, bottom + 0.25) && bottom < cy + 40) {
        bottom += 0.25;
      }
      return {
        width: round(right - left + 0.25),
        height: round(bottom - top + 0.25),
      };
    }
    const text = (ids: string | null) =>
      (ids ?? '')
        .split(' ')
        .filter(Boolean)
        .map(
          id => document.getElementById(id)?.textContent?.trim() ?? `#${id}?`,
        )
        .join(' | ');
    const scope = document.querySelector('#storybook-root') as HTMLElement;
    const probe = document.createElement('span');
    scope.appendChild(probe);
    const token = (name: string) => {
      probe.style.height = `var(${name})`;
      return parseFloat(getComputedStyle(probe).height);
    };
    const elementSizes = {
      sm: token('--size-element-sm'),
      md: token('--size-element-md'),
      lg: token('--size-element-lg'),
    };
    probe.remove();

    const fields = Array.from(
      scope.querySelectorAll<HTMLElement>('.astryx-time-input'),
    ).map(controlBox => {
      const control = controlBox.querySelector<HTMLInputElement>(
        'input:not([type="hidden"])',
      );
      const style = getComputedStyle(controlBox);
      const clear = controlBox.querySelector<HTMLElement>(
        'button[aria-label^="Clear "]',
      );
      const openPicker = controlBox.querySelector<HTMLElement>(
        'button[aria-label^="Open "]',
      );
      const statusMessage =
        control == null
          ? null
          : ((control.getAttribute('aria-describedby') ?? '')
              .split(' ')
              .map(id => document.getElementById(id))
              .find(
                node =>
                  node != null &&
                  node.closest('[data-variant]') != null &&
                  (node.textContent ?? '').length > 0,
              ) ?? null);
      // The native surface draws its time in a hidden-from-AT overlay and
      // paints the input text transparent.
      const overlay = controlBox.querySelector('span[aria-hidden="true"][dir]');
      const placeholderColor =
        control == null
          ? null
          : getComputedStyle(control, '::placeholder').color;
      return {
        size: controlBox.getAttribute('data-size'),
        status: controlBox.getAttribute('data-status'),
        disabled: controlBox.getAttribute('data-disabled'),
        box: box(controlBox),
        border: {
          width: style.borderTopWidth,
          ratio: pair(controlBox, style.borderTopColor),
        },
        ring: {
          boxShadow: style.boxShadow,
          outline: `${style.outlineStyle} ${style.outlineWidth}`,
        },
        control:
          control == null
            ? null
            : {
                type: control.type,
                role: control.getAttribute('role'),
                name:
                  text(control.getAttribute('aria-labelledby')) ||
                  Array.from(control.labels ?? [])
                    .map(label => label.textContent?.trim() ?? '')
                    .join(' | '),
                description: text(control.getAttribute('aria-describedby')),
                value: control.value,
                placeholder: control.placeholder,
                readOnly: control.readOnly,
                disabled: control.disabled,
                ariaDisabled: control.getAttribute('aria-disabled'),
                ariaInvalid: control.getAttribute('aria-invalid'),
                ariaExpanded: control.getAttribute('aria-expanded'),
                tabIndex: control.tabIndex,
                fontSize: getComputedStyle(control).fontSize,
                valueRatio: control.value
                  ? pair(control.type === 'time' ? overlay : control)
                  : null,
                placeholderRatio:
                  !control.value && placeholderColor
                    ? control.type === 'time'
                      ? pair(overlay)
                      : pair(control, placeholderColor)
                    : null,
              },
        statusMessage:
          statusMessage == null
            ? null
            : {
                text: statusMessage.textContent,
                ratio: pair(statusMessage),
              },
        clear:
          clear == null
            ? null
            : {
                name: clear.getAttribute('aria-label'),
                pressArea: pressArea(clear),
              },
        openPicker:
          openPicker == null
            ? null
            : {
                name: openPicker.getAttribute('aria-label'),
                tabIndex: openPicker.tabIndex,
              },
      };
    });
    const dialog = Array.from(
      document.querySelectorAll<HTMLElement>('dialog, [role="dialog"]'),
    ).find(node => node.checkVisibility?.() ?? false);
    const active = document.activeElement;
    return {
      theme: document
        .querySelector('[data-astryx-theme]')
        ?.getAttribute('data-astryx-theme'),
      mode: document.documentElement.getAttribute('data-theme'),
      direction: getComputedStyle(
        scope.querySelector('.astryx-time-input') ?? scope,
      ).direction,
      viewport: {width: innerWidth, height: innerHeight},
      dpr: devicePixelRatio,
      canHover: matchMedia('(hover: hover)').matches,
      coarse: matchMedia('(pointer: coarse)').matches,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      fonts: document.fonts.status,
      storybookError:
        document.querySelector('.sb-show-errordisplay') != null ||
        document.body.classList.contains('sb-show-errordisplay'),
      documentOverflow: round(
        document.documentElement.scrollWidth - innerWidth,
      ),
      elementSizes,
      active:
        active == null || active === document.body
          ? null
          : `${active.tagName.toLowerCase()}${active.getAttribute('aria-label') ? ` ${active.getAttribute('aria-label')}` : ''}`,
      tooltipShown: Array.from(document.querySelectorAll('[role="tooltip"]'))
        .filter(node => (node as HTMLElement).checkVisibility?.() ?? false)
        .map(node => node.textContent),
      alert: Array.from(document.querySelectorAll('[role="alert"]'))
        .map(node => node.textContent ?? '')
        .filter(Boolean),
      sheet:
        dialog == null
          ? null
          : {
              wheels: Array.from(
                dialog.querySelectorAll('[role="listbox"]'),
              ).map(node => node.getAttribute('aria-label')),
            },
      fields,
    };
  });
}

test.beforeAll(async () => {
  // A failed case restarts the worker and runs this hook again, so it keeps
  // the receipts that earlier workers wrote.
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
      viewport: item.viewport,
      deviceScaleFactor: 2,
      colorScheme: item.mode,
      reducedMotion: 'reduce',
      hasTouch: item.isTouch,
      isMobile: item.isTouch,
    });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(String(error)));
    await page.goto(storyUrl(item), {waitUntil: 'load'});
    await page.locator('#storybook-root .astryx-time-input').first().waitFor();
    await settle(page);
    const driven = await drive(page, item);
    await settle(page);

    const first = await observe(page);
    await page.waitForTimeout(100);
    await settle(page);
    const observed = await observe(page);
    const geometryStable =
      JSON.stringify(first.fields.map(field => field.box)) ===
      JSON.stringify(observed.fields.map(field => field.box));

    const failures: string[] = [];
    const check = (condition: boolean, message: string) => {
      if (!condition) {
        failures.push(message);
      }
    };

    check(storybookSha === checkoutSha, 'storybook build mismatch');
    check(pageErrors.length === 0, `page errors: ${pageErrors.join(' | ')}`);
    check(!observed.storybookError, 'storybook error display');
    check(observed.theme === item.theme, `theme ${observed.theme}`);
    check(observed.mode === item.mode, `mode ${observed.mode}`);
    check(
      observed.direction === item.direction,
      `direction ${observed.direction}`,
    );
    check(observed.dpr === 2, `dpr ${observed.dpr}`);
    check(observed.reducedMotion, 'reduced motion not applied');
    check(
      observed.coarse === item.isTouch,
      `coarse pointer ${observed.coarse}, expected ${item.isTouch}`,
    );
    check(observed.fonts === 'loaded', `fonts ${observed.fonts}`);
    check(geometryStable, 'geometry changed between samples');
    check(observed.fields.length > 0, 'no TimeInput rendered');
    check(
      observed.documentOverflow <= 0,
      `document scrolls sideways by ${observed.documentOverflow}px`,
    );

    const field = observed.fields[0];
    const control = field.control;
    check(control != null, 'no time control');
    if (control != null) {
      // Every control is named by its label.
      check(control.name.length > 0, 'control has no name');
      check(!control.name.includes('?'), `name id missing: ${control.name}`);
      check(
        !control.description.includes('#'),
        `description id missing: ${control.description}`,
      );
      // A disabled field keeps its tab stop and is never natively disabled.
      if (field.disabled === 'disabled') {
        check(!control.disabled, 'disabled field is natively disabled');
        check(control.ariaDisabled === 'true', 'no aria-disabled');
        check(control.tabIndex === 0, `tabIndex ${control.tabIndex}`);
      }
      // The surface per pointer and presentation.
      if (item.story === 'bottom-sheet-wheels') {
        check(control.role === 'combobox', `sheet role ${control.role}`);
        check(control.readOnly, 'sheet field is not read-only');
      } else if (item.isTouch) {
        check(control.type === 'time', `touch surface ${control.type}`);
        check(
          (field.openPicker?.name ?? '').startsWith('Open '),
          'native surface has no named picker button',
        );
      } else {
        check(control.type === 'text', `fine surface ${control.type}`);
      }
      // The control box takes its height from the element-size token.
      const size = (field.size ?? 'md') as 'sm' | 'md' | 'lg';
      check(
        Math.abs(field.box.height - observed.elementSizes[size]) <= 0.5,
        `height ${field.box.height}, token ${observed.elementSizes[size]}`,
      );
      // Text reaches 4.5:1 on its surface (WCAG 2.2 1.4.3); a genuinely
      // disabled control is exempt. A missing reading fails.
      if (field.disabled !== 'disabled') {
        if (control.value) {
          check(
            (control.valueRatio ?? 0) >= 4.5,
            `value ${control.valueRatio}:1`,
          );
        } else {
          check(
            (control.placeholderRatio ?? 0) >= 4.5,
            `placeholder ${control.placeholderRatio}:1`,
          );
        }
      }
    }
    const hasStatus = item.story.endsWith('-status') || item.drive === 'reject';
    check(
      !hasStatus || field.statusMessage != null,
      'no status message describes the field',
    );
    if (field.statusMessage != null) {
      check(
        (field.statusMessage.ratio ?? 0) >= 4.5,
        `status message ${field.statusMessage.ratio}:1`,
      );
    }
    if (field.clear != null) {
      // The clear button takes presses across 24 x 24 (WCAG 2.2 2.5.8).
      check(
        field.clear.pressArea.width >= 24 && field.clear.pressArea.height >= 24,
        `clear press area ${field.clear.pressArea.width} x ${field.clear.pressArea.height}`,
      );
    }

    switch (item.drive) {
      case 'focus':
        check(driven === true, 'Tab did not focus the field');
        // An enabled, empty, focused field shows the format hint.
        check(
          control?.placeholder === 'e.g., 2:30 PM',
          `placeholder ${control?.placeholder}`,
        );
        // The focus indicator is the border: 3:1 against the field's backdrop
        // (WCAG 2.2 1.4.11).
        check(
          (field.border.ratio ?? 0) >= 3,
          `focus border ${field.border.ratio}:1`,
        );
        break;
      case 'hover':
        check(driven === true, 'hover did not land');
        // A field's hover is an inset ring (the ring style for fields).
        check(
          field.ring.boxShadow.includes('inset'),
          `hover shadow ${field.ring.boxShadow}`,
        );
        break;
      case 'reject':
        check(driven === 'true', `aria-invalid ${String(driven)}`);
        check(control?.value === 'abc', `kept draft ${control?.value}`);
        check(field.status === 'error', `status ${field.status}`);
        check(
          (control?.description ?? '').includes('Invalid time'),
          `description ${control?.description}`,
        );
        break;
      case 'focus-disabled':
        check(driven === true, 'Tab did not reach the disabled field');
        check(
          control?.placeholder !== 'e.g., 2:30 PM',
          'disabled field shows the format hint',
        );
        check(
          observed.tooltipShown.length > 0,
          'no reason tooltip on keyboard focus',
        );
        check(
          (field.border.ratio ?? 0) >= 3,
          `focus border on the disabled field ${field.border.ratio}:1`,
        );
        break;
      case 'focus-clear':
        check(driven === true, 'Tab did not reach the clear button');
        break;
      case 'disable-while-focused': {
        const result = driven as {
          hintWhileEnabled: string | null;
          stillFocused: boolean;
        };
        check(
          result.hintWhileEnabled === 'e.g., 2:30 PM',
          `hint while enabled ${result.hintWhileEnabled}`,
        );
        check(result.stillFocused, 'the field lost focus when disabled');
        check(field.disabled === 'disabled', 'the field is not disabled');
        // A disabled field shows its placeholder, not the format hint.
        check(
          control?.placeholder === 'Select a time',
          `placeholder ${control?.placeholder}`,
        );
        break;
      }
      case 'open-sheet':
        check(driven === 'true', `aria-expanded ${String(driven)}`);
        check(observed.sheet != null, 'no open sheet');
        check(
          (observed.sheet?.wheels ?? []).join(',') === 'Hour,Minute,AM/PM' ||
            (observed.sheet?.wheels ?? []).slice(0, 2).join(',') ===
              'Hour,Minute',
          `wheels ${(observed.sheet?.wheels ?? []).join(',')}`,
        );
        break;
      case 'rest':
        break;
    }

    const png = await page.screenshot({animations: 'disabled'});
    check(png.length > 1000, 'screenshot is empty');
    const image = `${item.key}.png`;
    const receipt = {
      schemaVersion: 1,
      expected: {
        build: checkoutSha,
        storyId: `core-timeinput--${item.story}`,
        mode: item.mode,
        theme: item.theme,
        direction: item.direction,
        drive: item.drive,
        isTouch: item.isTouch,
        viewport: item.viewport,
        anatomy:
          'every control is named by its label and every description id resolves; a disabled field keeps aria-disabled and its tab stop',
        surface:
          'a fine pointer gets the typed text field; a touch screen gets the native time input with a named picker button; bottom-sheet gets a read-only combobox that opens Hour and Minute wheels',
        size: 'the control box height equals the element-size token for its size',
        focus:
          'keyboard focus turns the control box border to at least 3:1 against the field backdrop; an enabled empty field shows the format hint; a disabled field keeps its placeholder and opens its reason tooltip; a focused empty field that becomes disabled keeps focus and shows its placeholder',
        rejection:
          'unreadable typed text stays after blur with an error status, aria-invalid and the invalid-time message in the description',
        clear: 'the clear button takes presses across at least 24 x 24 px',
        contrast:
          'value, placeholder and status message text reach 4.5:1 on their surface when enabled; the border ratio is recorded',
      },
      observed: {
        build: storybookSha,
        ...observed,
        driven,
        geometryStable,
        pageErrors,
      },
      image: {
        file: image,
        sha256: createHash('sha256').update(png).digest('hex'),
        width: png.readUInt32BE(16),
        height: png.readUInt32BE(20),
      },
      failures,
      passed: failures.length === 0,
    };
    fs.writeFileSync(path.join(OUTPUT, image), png);
    fs.writeFileSync(
      path.join(OUTPUT, `${item.key}.sensors.json`),
      `${JSON.stringify(receipt, null, 2)}\n`,
    );
    await context.close();
    expect(failures).toEqual([]);
  });
}

test.afterAll(() => {
  const receipts = fs
    .readdirSync(OUTPUT)
    .filter(file => file.endsWith('.sensors.json'))
    .map(file => {
      const receipt = JSON.parse(
        fs.readFileSync(path.join(OUTPUT, file), 'utf8'),
      ) as {
        passed: boolean;
        failures: string[];
        expected: {build: string};
      };
      return {
        key: file.replace(/\.sensors\.json$/, ''),
        passed: receipt.passed,
        failures: receipt.failures,
        build: receipt.expected.build,
      };
    })
    // A receipt from another build is left over from an earlier run.
    .filter(receipt => receipt.build === checkoutSha);
  const written = new Set(receipts.map(receipt => receipt.key));
  fs.writeFileSync(
    path.join(OUTPUT, 'manifest.json'),
    `${JSON.stringify(
      {
        build: checkoutSha,
        cases: cases.length,
        missing: cases.map(item => item.key).filter(key => !written.has(key)),
        receipts,
      },
      null,
      2,
    )}\n`,
  );
});
