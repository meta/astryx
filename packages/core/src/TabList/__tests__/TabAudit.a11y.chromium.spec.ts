// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit Tab

/**
 * @file TabAudit.a11y.chromium.spec.ts
 * @input Exact-head Core/TabList stories in light and dark, both directions,
 *   reduced motion with a fine and a touch pointer
 * @output Screenshots and fail-closed sensor receipts for the Tab
 *   whole-component audit
 * @position Component-owned audit browser evidence; CI runs it only for a Tab
 *   audit pull request
 */

import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  expect,
  test,
  type BrowserContextOptions,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

const OUTPUT = path.resolve('test-results/tab-audit-evidence');
const VIEWPORT = {width: 720, height: 240};

type Mode = 'light' | 'dark';
type Direction = 'ltr' | 'rtl';
type Kind =
  | 'matrix'
  | 'interaction'
  | 'disabled'
  | 'link'
  | 'tabs-pattern'
  | 'icon-only'
  | 'motion';
type Motion = 'reduce-fine' | 'reduce-touch' | 'no-preference';

type AuditCase = {
  key: string;
  kind: Kind;
  story: string;
  mode: Mode;
  direction: Direction;
  motion?: Motion;
};

type AuditReceipt = {
  passed: boolean;
  expected: Record<string, unknown>;
  failures: string[];
};

const cases: AuditCase[] = [];
function add(
  kind: Kind,
  story: string,
  modes: Mode[],
  directions: Direction[] = ['ltr'],
  motion?: Motion,
) {
  for (const mode of modes) {
    for (const direction of directions) {
      const parts = [kind, motion, mode, direction].filter(Boolean);
      cases.push({key: parts.join('__'), kind, story, mode, direction, motion});
    }
  }
}

add('matrix', 'default', ['light', 'dark'], ['ltr', 'rtl']);
add('interaction', 'default', ['light', 'dark'], ['ltr', 'rtl']);
add('disabled', 'pressed-state', ['light', 'dark']);
add('link', 'link-tabs', ['light']);
add('tabs-pattern', 'tabs-pattern', ['light']);
add('icon-only', 'icon-only', ['light']);
add('motion', 'default', ['light'], ['ltr'], 'reduce-fine');
add('motion', 'default', ['light'], ['ltr'], 'reduce-touch');
add('motion', 'default', ['light'], ['ltr'], 'no-preference');

test.describe.configure({retries: 0});
let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

function storyUrl(item: AuditCase) {
  return `${server.origin}/iframe.html?id=core-tablist--${item.story}&viewMode=story&globals=colorMode:${item.mode};astryxTheme:neutral;direction:${item.direction}`;
}

function contextOptions(item: AuditCase): BrowserContextOptions {
  const base: BrowserContextOptions = {
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    colorScheme: item.mode,
    reducedMotion: 'reduce',
  };
  if (item.motion === 'no-preference') {
    return {...base, reducedMotion: 'no-preference'};
  }
  if (item.motion === 'reduce-touch') {
    return {...base, hasTouch: true, isMobile: true};
  }
  return base;
}

// Lets fonts load, the story render settle, and any running transition end.
// No style is injected: the motion cases read the transitions the component
// declares.
async function settle(page: Page) {
  await page.evaluate(async () => document.fonts.ready);
  await page.evaluate(
    async () =>
      new Promise<void>(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await page.waitForTimeout(300);
}

async function observe(page: Page) {
  return page.evaluate(() => {
    const round = (value: number) => Math.round(value * 100) / 100;
    type Rgba = {r: number; g: number; b: number; a: number};
    const channels = (color: string): Rgba => {
      const [r, g, b, a = 1] = (color.match(/[\d.]+/g) ?? []).map(Number);
      return {r, g, b, a: color.startsWith('rgba') ? a : 1};
    };
    const over = (top: Rgba, under: Rgba): Rgba => ({
      r: top.r * top.a + under.r * (1 - top.a),
      g: top.g * top.a + under.g * (1 - top.a),
      b: top.b * top.a + under.b * (1 - top.a),
      a: 1,
    });
    // The opaque colour behind an element: its own and its ancestors'
    // backgrounds composited up to the first opaque one.
    const backdrop = (element: Element | null): Rgba => {
      const layers: Rgba[] = [];
      let node = element;
      while (node) {
        const layer = channels(getComputedStyle(node).backgroundColor);
        if (layer.a > 0) {
          layers.push(layer);
        }
        if (layer.a >= 1) {
          break;
        }
        node = node.parentElement;
      }
      return layers.reverse().reduce((under, layer) => over(layer, under), {
        r: 255,
        g: 255,
        b: 255,
        a: 1,
      });
    };
    const luminance = ({r, g, b}: Rgba) => {
      const channel = (value: number) => {
        const c = value / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    };
    const contrast = (a: Rgba, b: Rgba) => {
      const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return round((high + 0.05) / (low + 0.05));
    };
    const box = (rect: DOMRect) => ({
      x: round(rect.left),
      y: round(rect.top),
      width: round(rect.width),
      height: round(rect.height),
    });
    const tabs = Array.from(
      document.querySelectorAll<HTMLElement>(
        '#storybook-root [data-tab-value]',
      ),
    );
    return {
      theme: document
        .querySelector('[data-astryx-theme]')
        ?.getAttribute('data-astryx-theme'),
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      coarse: matchMedia('(pointer: coarse)').matches,
      fonts: document.fonts.status,
      dpr: devicePixelRatio,
      storybookError: document.body.classList.contains('sb-show-errordisplay'),
      active: document.activeElement?.getAttribute('data-tab-value') ?? null,
      tabs: tabs.map(tab => {
        const style = getComputedStyle(tab);
        const indicator = tab.querySelector<HTMLElement>(
          '.astryx-tab-indicator',
        );
        // The hover and press layer: the tab's untargeted, hidden,
        // absolutely placed child.
        const layer = Array.from(tab.children).find(
          child =>
            child.getAttribute('aria-hidden') === 'true' &&
            !Array.from(child.classList).some(name =>
              name.startsWith('astryx-'),
            ) &&
            getComputedStyle(child).position === 'absolute',
        ) as HTMLElement | undefined;
        const layerStyle = layer ? getComputedStyle(layer) : null;
        const indicatorStyle = indicator ? getComputedStyle(indicator) : null;
        const surface = backdrop(tab);
        const layerPaint = layerStyle
          ? channels(layerStyle.backgroundColor)
          : {r: 0, g: 0, b: 0, a: 0};
        return {
          value: tab.getAttribute('data-tab-value'),
          tag: tab.tagName.toLowerCase(),
          type: tab.getAttribute('type'),
          role: tab.getAttribute('role'),
          href: tab.getAttribute('href'),
          ariaCurrent: tab.getAttribute('aria-current'),
          ariaSelected: tab.getAttribute('aria-selected'),
          ariaControls: tab.getAttribute('aria-controls'),
          controlsExists:
            tab.getAttribute('aria-controls') != null &&
            document.getElementById(tab.getAttribute('aria-controls') ?? '') !=
              null,
          ariaDisabled: tab.getAttribute('aria-disabled'),
          ariaLabel: tab.getAttribute('aria-label'),
          text: tab.textContent ?? '',
          tabIndex: tab.tabIndex,
          targets: Array.from(tab.classList).filter(name =>
            name.startsWith('astryx-'),
          ),
          dataSelected: tab.getAttribute('data-selected'),
          dataDisabled: tab.getAttribute('data-disabled'),
          box: box(tab.getBoundingClientRect()),
          focusVisible: tab.matches(':focus-visible'),
          outline: {
            style: style.outlineStyle,
            width: parseFloat(style.outlineWidth) || 0,
            color: style.outlineColor,
          },
          cursor: style.cursor,
          fontWeight: style.fontWeight,
          transitions: {
            label: style.transitionDuration,
            layer: layerStyle?.transitionDuration ?? null,
            indicator: indicatorStyle?.transitionDuration ?? null,
          },
          layerAlpha: round(layerPaint.a),
          layerImage: layerStyle?.backgroundImage ?? null,
          labelContrast: contrast(
            channels(style.color),
            over(layerPaint, surface),
          ),
          outlineContrast: contrast(channels(style.outlineColor), surface),
          indicator: indicator
            ? {
                targets: Array.from(indicator.classList).filter(name =>
                  name.startsWith('astryx-'),
                ),
                dataSelected: indicator.getAttribute('data-selected'),
                opacity: Number(indicatorStyle?.opacity),
                contrast: contrast(
                  over(
                    channels(indicatorStyle?.backgroundColor ?? ''),
                    backdrop(tab.parentElement),
                  ),
                  backdrop(tab.parentElement),
                ),
              }
            : null,
        };
      }),
    };
  });
}

type Observed = Awaited<ReturnType<typeof observe>>;
type ObservedTab = Observed['tabs'][number];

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
    const context = await browser.newContext(contextOptions(item));
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(String(error)));
    await page.goto(storyUrl(item), {waitUntil: 'load'});
    await page.locator('#storybook-root [data-tab-value]').first().waitFor();
    await settle(page);

    const failures: string[] = [];
    const check = (condition: boolean, message: string) => {
      if (!condition) {
        failures.push(message);
      }
    };
    const frames: Record<string, Observed> = {};
    const images: Record<string, {file: string; sha256: string}> = {};
    async function capture(name: string) {
      const observed = await observe(page);
      frames[name] = observed;
      const png = await page.screenshot({animations: 'disabled'});
      check(png.length > 1000, `${name}: screenshot is empty`);
      const file = `${item.key}__${name}.png`;
      fs.writeFileSync(path.join(OUTPUT, file), png);
      images[name] = {
        file,
        sha256: createHash('sha256').update(png).digest('hex'),
      };
      return observed;
    }
    const byValue = (observed: Observed, value: string) =>
      observed.tabs.find(tab => tab.value === value) as ObservedTab;

    const rest = await capture('rest');
    check(pageErrors.length === 0, `page errors: ${pageErrors.join(' | ')}`);
    check(!rest.storybookError, 'storybook error display');
    check(rest.theme === 'neutral', `theme ${rest.theme}`);
    check(rest.fonts === 'loaded', `fonts ${rest.fonts}`);
    check(rest.dpr === 2, `dpr ${rest.dpr}`);
    check(
      rest.reducedMotion === (item.motion !== 'no-preference'),
      `reduced motion ${rest.reducedMotion}`,
    );
    check(
      rest.coarse === (item.motion === 'reduce-touch'),
      `coarse pointer ${rest.coarse}`,
    );

    // Every tab: one target on the root, one indicator target, one tab stop
    // on the selected tab.
    const selected = rest.tabs.filter(
      tab => tab.ariaCurrent === 'true' || tab.ariaSelected === 'true',
    );
    check(selected.length === 1, `${selected.length} selected tabs`);
    for (const tab of rest.tabs) {
      const where = `tab ${tab.value}`;
      const isSelected = tab === selected[0];
      check(
        tab.targets.length === 1 && tab.targets[0] === 'astryx-tab',
        `${where} targets ${tab.targets.join(' ')}`,
      );
      check(
        tab.indicator != null &&
          tab.indicator.targets.join(' ') === 'astryx-tab-indicator',
        `${where} indicator target`,
      );
      check(
        tab.dataSelected === (isSelected ? 'selected' : null) &&
          tab.indicator?.dataSelected === (isSelected ? 'selected' : null),
        `${where} data-selected ${tab.dataSelected} / ${tab.indicator?.dataSelected}`,
      );
      check(
        tab.tabIndex === (isSelected ? 0 : -1),
        `${where} tabIndex ${tab.tabIndex}`,
      );
      check(
        tab.box.height >= 24,
        `${where} is ${tab.box.height}px tall, under 24 (WCAG 2.5.8)`,
      );
      // WCAG 1.4.3: the label is normal-size text on the tab surface.
      check(
        tab.labelContrast >= 4.5,
        `${where} label contrast ${tab.labelContrast}`,
      );
      if (isSelected) {
        check(
          tab.indicator?.opacity === 1 && (tab.indicator?.contrast ?? 0) >= 3,
          `${where} selected indicator opacity ${tab.indicator?.opacity} contrast ${tab.indicator?.contrast}`,
        );
      } else {
        check(
          tab.indicator?.opacity === 0,
          `${where} indicator shows while unselected`,
        );
      }
    }

    if (item.kind === 'matrix') {
      for (const tab of rest.tabs) {
        // A navigation tab is a button that submits nothing, selected with
        // the generic aria-current.
        check(
          tab.tag === 'button' && tab.type === 'button' && tab.role == null,
          `tab ${tab.value} is ${tab.tag} type ${tab.type} role ${tab.role}`,
        );
        check(
          tab.ariaCurrent === (tab === selected[0] ? 'true' : null),
          `tab ${tab.value} aria-current ${tab.ariaCurrent}`,
        );
      }
      // The tabs run from inline start to inline end.
      for (let next = 1; next < rest.tabs.length; next += 1) {
        const previous = rest.tabs[next - 1].box;
        const current = rest.tabs[next].box;
        check(
          item.direction === 'rtl'
            ? current.x + current.width <= previous.x + 0.5
            : current.x >= previous.x + previous.width - 0.5,
          `tab ${rest.tabs[next].value} is out of inline order`,
        );
      }
    }

    if (item.kind === 'interaction') {
      await page.keyboard.press('Tab');
      await settle(page);
      const focused = await capture('keyboard-focus');
      const home = byValue(focused, 'home');
      check(focused.active === 'home', `focus on ${focused.active}`);
      check(
        home.focusVisible &&
          home.outline.style === 'solid' &&
          home.outline.width >= 2 &&
          home.outlineContrast >= 3,
        `home focus ${home.focusVisible} outline ${home.outline.style} ${home.outline.width} contrast ${home.outlineContrast}`,
      );
      // An arrow key moves the stop and does not select.
      await page.keyboard.press(
        item.direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight',
      );
      await settle(page);
      const moved = await observe(page);
      check(
        moved.active === 'projects',
        `arrow moved focus to ${moved.active}`,
      );
      check(
        byValue(moved, 'projects').tabIndex === 0 &&
          byValue(moved, 'home').tabIndex === -1,
        'arrow did not move the tab stop',
      );
      check(
        byValue(moved, 'home').ariaCurrent === 'true',
        'arrow changed the selection',
      );
      // Hover and press paint the shared alpha overlays on an unselected tab.
      await page.mouse.move(1, 1);
      await page.locator('[data-tab-value="settings"]').hover();
      await settle(page);
      const hovered = byValue(await capture('hover'), 'settings');
      check(
        hovered.layerAlpha > 0 && hovered.layerAlpha < 1,
        `hover layer alpha ${hovered.layerAlpha}`,
      );
      await page.mouse.down();
      await settle(page);
      const pressed = byValue(await capture('press'), 'settings');
      check(
        pressed.layerAlpha > hovered.layerAlpha && pressed.layerAlpha < 1,
        `press layer alpha ${pressed.layerAlpha} over hover ${hovered.layerAlpha}`,
      );
      await page.mouse.up();
      await page.mouse.move(1, 1);
      await settle(page);
      // Selecting a tab moves no tab.
      const after = await capture('selected-settings');
      check(
        byValue(after, 'settings').ariaCurrent === 'true',
        'click did not select settings',
      );
      check(
        JSON.stringify(after.tabs.map(tab => tab.box)) ===
          JSON.stringify(rest.tabs.map(tab => tab.box)),
        'a tab moved or resized when the selection changed',
      );
    }

    if (item.kind === 'disabled') {
      const disabled = byValue(rest, 'unavailable');
      // A disabled tab reflects its state on its target and paints nothing
      // under the pointer.
      check(
        disabled.ariaDisabled === 'true' &&
          disabled.dataDisabled === 'disabled',
        `disabled tab aria-disabled ${disabled.ariaDisabled} data-disabled ${disabled.dataDisabled}`,
      );
      check(
        rest.tabs
          .filter(tab => tab.value !== 'unavailable')
          .every(tab => tab.dataDisabled == null),
        'an enabled tab carries data-disabled',
      );
      check(disabled.cursor === 'default', `cursor ${disabled.cursor}`);
      await page.locator('[data-tab-value="unavailable"]').hover();
      await settle(page);
      const hovered = byValue(await capture('hover'), 'unavailable');
      check(hovered.layerAlpha === 0, `hover paints ${hovered.layerAlpha}`);
      await page.mouse.down();
      await settle(page);
      const pressed = byValue(await capture('press'), 'unavailable');
      check(
        pressed.layerAlpha === 0 && pressed.layerImage === 'none',
        `press paints ${pressed.layerAlpha} ${pressed.layerImage}`,
      );
      await page.mouse.up();
      await settle(page);
      const after = await observe(page);
      check(
        byValue(after, 'home').ariaCurrent === 'true' &&
          byValue(after, 'unavailable').ariaCurrent == null,
        'a click on the disabled tab changed the selection',
      );
    }

    if (item.kind === 'link') {
      for (const tab of rest.tabs) {
        check(
          tab.tag === 'a' && tab.href === `#${tab.value}`,
          `tab ${tab.value} is ${tab.tag} href ${tab.href}`,
        );
      }
      check(
        selected[0]?.tag === 'a' && selected[0]?.ariaCurrent === 'true',
        'the selected link has no aria-current="true"',
      );
    }

    if (item.kind === 'tabs-pattern') {
      for (const tab of rest.tabs) {
        check(
          tab.tag === 'button' &&
            tab.role === 'tab' &&
            tab.ariaCurrent == null &&
            tab.ariaSelected === (tab === selected[0] ? 'true' : 'false') &&
            tab.controlsExists,
          `tab ${tab.value} role ${tab.role} aria-selected ${tab.ariaSelected} controls ${tab.ariaControls} (${tab.controlsExists})`,
        );
      }
    }

    if (item.kind === 'icon-only') {
      for (const tab of rest.tabs) {
        check(
          (tab.ariaLabel ?? '').length > 0 && tab.text.trim() === '',
          `tab ${tab.value} aria-label ${tab.ariaLabel} text "${tab.text}"`,
        );
      }
    }

    if (item.kind === 'motion') {
      // Under reduced motion a hover or selection colour, the press onset, and
      // the indicator change at once with any pointer.
      for (const tab of rest.tabs) {
        const {label, layer, indicator} = tab.transitions;
        if (item.motion === 'no-preference') {
          check(
            [label, layer, indicator].every(
              value => value != null && parseFloat(value) > 0,
            ),
            `tab ${tab.value} has no transition without a preference: ${label} ${layer} ${indicator}`,
          );
        } else {
          check(
            [label, layer, indicator].every(value => value === '0s'),
            `tab ${tab.value} still transitions under reduced motion: label ${label} layer ${layer} indicator ${indicator}`,
          );
        }
      }
    }

    const receipt = {
      schemaVersion: 1,
      expected: {
        build: checkoutSha,
        storyId: `core-tablist--${item.story}`,
        kind: item.kind,
        mode: item.mode,
        theme: 'neutral',
        direction: item.direction,
        motion: item.motion ?? 'reduce-fine',
        viewport: VIEWPORT,
      },
      observed: {build: storybookSha, frames, pageErrors},
      images,
      failures,
      passed: failures.length === 0,
    };
    fs.writeFileSync(
      path.join(OUTPUT, `${item.key}.sensors.json`),
      `${JSON.stringify(receipt, null, 2)}\n`,
    );
    await context.close();
    expect(failures).toEqual([]);
  });
}

test('manifest is complete', async () => {
  const receiptFiles = fs
    .readdirSync(OUTPUT)
    .filter(file => file.endsWith('.sensors.json'));
  const receipts = receiptFiles.map(
    (file): AuditReceipt =>
      JSON.parse(
        fs.readFileSync(path.join(OUTPUT, file), 'utf8'),
      ) as AuditReceipt,
  );
  fs.writeFileSync(
    path.join(OUTPUT, 'manifest.json'),
    `${JSON.stringify(
      {
        schemaVersion: 1,
        component: 'core/Tab',
        build: checkoutSha,
        receipts: cases.map(item => `${item.key}.sensors.json`),
      },
      null,
      2,
    )}\n`,
  );
  expect(receiptFiles).toHaveLength(cases.length);
  expect(
    receipts
      .filter(receipt => receipt.expected.build !== checkoutSha)
      .map(receipt => receipt.expected),
  ).toEqual([]);
  expect(
    receipts
      .filter(receipt => !receipt.passed)
      .map(receipt => ({frame: receipt.expected, failures: receipt.failures})),
  ).toEqual([]);
});
