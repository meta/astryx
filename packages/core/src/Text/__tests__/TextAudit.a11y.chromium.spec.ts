// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit Text

/**
 * @file TextAudit.a11y.chromium.spec.ts
 * @input Exact-head Text stories, driven through their args, in light and
 *   dark, left-to-right and right-to-left, under a fine and a touch pointer
 * @output Screenshots and fail-closed sensor receipts of each type's painted
 *   size, line height, weight and color, the overrides, display order,
 *   alignment, text treatments, the line clamp, the truncation tooltip and
 *   the element's role, for the Text audit
 * @position Component-owned browser evidence; CI runs it only for a Text
 *   audit pull request
 */

import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  expect,
  test,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
import {resetAuditEvidence} from '@astryxdesign/a11y-spec/evidence';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

const EVIDENCE = path.resolve('text-audit-evidence');
let OUTPUT = EVIDENCE;
const DESKTOP = {width: 1000, height: 700};
const TOUCH = {width: 390, height: 844};
const LONG =
  'The quick brown fox jumps over the lazy dog while the long sentence keeps going far past the edge of a narrow column so that it has to wrap or clip';

type Mode = 'light' | 'dark';
type Direction = 'ltr' | 'rtl';

const BUILT_IN_TYPES = [
  'body',
  'large',
  'label',
  'supporting',
  'code',
  'display-1',
  'display-2',
  'display-3',
] as const;
const COLORS = ['primary', 'secondary', 'disabled', 'placeholder', 'accent'];
const COLOR_TOKEN: Record<string, string> = {
  primary: '--color-text-primary',
  secondary: '--color-text-secondary',
  disabled: '--color-text-disabled',
  placeholder: '--color-text-secondary',
  accent: '--color-text-accent',
};
const WEIGHTS = ['normal', 'medium', 'semibold', 'bold'];

test.describe.configure({mode: 'serial', retries: 0});

let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

function storyUrl(
  story: string,
  mode: Mode,
  direction: Direction,
  args?: Record<string, string | number | boolean>,
): string {
  const encoded = args
    ? `&args=${Object.entries(args)
        .map(([key, value]) =>
          typeof value === 'boolean'
            ? `${key}:!${value}`
            : `${key}:${String(value).replace(/ /g, '+')}`,
        )
        .join(';')}`
    : '';
  return `${server.origin}/iframe.html?id=core-text--${story}&viewMode=story${encoded}&globals=colorMode:${mode};astryxTheme:neutral;direction:${direction}`;
}

async function settle(page: Page): Promise<void> {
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

/** The painted typography of one Text element and the theme's expected values. */
async function readText(target: Locator, tokens: Record<string, string>) {
  return target.evaluate((element, wanted) => {
    const style = getComputedStyle(element);
    const probe = document.createElement('span');
    element.parentElement?.appendChild(probe);
    const resolved: Record<string, string> = {};
    for (const [name, declaration] of Object.entries(wanted)) {
      const [property, value] = declaration.split('=');
      // A unitless line height resolves against the text's own font size.
      probe.style.cssText = `font-size: ${style.fontSize}`;
      probe.style.setProperty(property, value);
      resolved[name] = getComputedStyle(probe).getPropertyValue(property);
    }
    probe.remove();
    const range = document.createRange();
    range.selectNodeContents(element);
    const lines = new Set(
      Array.from(range.getClientRects(), rect => Math.round(rect.top)),
    ).size;
    const box = element.getBoundingClientRect();
    const textBox = range.getBoundingClientRect();
    const channels = (color: string) => {
      const [r, g, b, a = 1] = (color.match(/[\d.]+/g) ?? []).map(Number);
      return {r, g, b, a};
    };
    let backdrop = {r: 255, g: 255, b: 255};
    const layers: {r: number; g: number; b: number; a: number}[] = [];
    for (let node: Element | null = element; node; node = node.parentElement) {
      const layer = channels(getComputedStyle(node).backgroundColor);
      if (layer.a > 0) {
        layers.unshift(layer);
      }
      if (layer.a >= 1) {
        break;
      }
    }
    for (const layer of layers) {
      backdrop = {
        r: layer.r * layer.a + backdrop.r * (1 - layer.a),
        g: layer.g * layer.a + backdrop.g * (1 - layer.a),
        b: layer.b * layer.a + backdrop.b * (1 - layer.a),
      };
    }
    const luminance = ({r, g, b}: {r: number; g: number; b: number}) => {
      const linear = (value: number) => {
        const c = value / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    };
    const [light, dark] = [
      luminance(channels(style.color)),
      luminance(backdrop),
    ].sort((x, y) => y - x);
    const contrast = Math.round(((light + 0.05) / (dark + 0.05)) * 100) / 100;
    return {
      tag: element.tagName.toLowerCase(),
      role: element.getAttribute('role'),
      title: element.getAttribute('title'),
      describedBy: element.getAttribute('aria-describedby'),
      data: {
        type: element.getAttribute('data-type'),
        size: element.getAttribute('data-size'),
        color: element.getAttribute('data-color'),
      },
      fontSize: style.fontSize,
      lineHeight: style.lineHeight,
      fontWeight: style.fontWeight,
      fontFamily: style.fontFamily,
      color: style.color,
      backdrop: `rgb(${Math.round(backdrop.r)}, ${Math.round(backdrop.g)}, ${Math.round(backdrop.b)})`,
      contrast,
      display: style.display,
      textAlign: style.textAlign,
      direction: style.direction,
      whiteSpace: style.whiteSpace,
      textOverflow: style.textOverflow,
      overflow: style.overflowX,
      lineClamp: style.webkitLineClamp,
      wordBreak: style.wordBreak,
      overflowWrap: style.overflowWrap,
      textWrap: style.textWrapMode,
      textWrapStyle: style.textWrapStyle,
      textBoxTrim: style.getPropertyValue('text-box-trim'),
      decoration: style.textDecorationLine,
      numeric: style.fontVariantNumeric,
      lines,
      box: {
        x: Math.round(box.left),
        y: Math.round(box.top),
        w: Math.round(box.width),
        h: Math.round(box.height),
      },
      textInline: {
        start: Math.round(textBox.left - box.left),
        end: Math.round(box.right - textBox.right),
      },
      clipped:
        element.scrollWidth > element.clientWidth + 1 ||
        element.scrollHeight > element.clientHeight + 1,
      resolved,
    };
  }, tokens);
}

type Reading = Awaited<ReturnType<typeof readText>>;

type Check = {
  name: string;
  story: string;
  args?: Record<string, string | number | boolean>;
  selector?: string;
  viewport?: {width: number; height: number};
  tokens?: Record<string, string>;
  prepare?: (target: Locator) => Promise<void>;
  verify: (reading: Reading, fail: (message: string) => void) => void;
  interact?: (
    page: Page,
    target: Locator,
    fail: (message: string) => void,
  ) => Promise<Record<string, unknown>>;
};

function typeTokens(type: string): Record<string, string> {
  return {
    size: `font-size=var(--text-${type}-size)`,
    leading: `line-height=var(--text-${type}-leading)`,
    weight: `font-weight=var(--text-${type}-weight)`,
    color: `color=var(${type === 'supporting' ? '--color-text-secondary' : '--color-text-primary'})`,
    code: 'font-family=var(--font-family-code)',
  };
}

function same(
  fail: (message: string) => void,
  label: string,
  actual: string,
  expected: string,
): void {
  if (actual !== expected) {
    fail(`${label}: ${actual}, expected ${expected}`);
  }
}

const textSelector = '#storybook-root .astryx-text';

/** The role Chromium's accessibility tree gives the first element matching `selector`. */
async function axRole(page: Page, selector: string): Promise<string | null> {
  const cdp = await page.context().newCDPSession(page);
  try {
    const {root} = await cdp.send('DOM.getDocument', {depth: 0});
    const {nodeId} = await cdp.send('DOM.querySelector', {
      nodeId: root.nodeId,
      selector,
    });
    const {nodes} = await cdp.send('Accessibility.getPartialAXTree', {
      nodeId,
      fetchRelatives: false,
    });
    const node = nodes[0];
    if (node == null) {
      return null;
    }
    return node.ignored ? 'none' : String(node.role?.value ?? null);
  } finally {
    await cdp.detach();
  }
}

const checks: Check[] = [
  ...BUILT_IN_TYPES.map((type): Check => ({
    name: `type-${type}`,
    story: 'all-types',
    selector: `#storybook-root .astryx-text[data-type="${type}"]`,
    tokens: typeTokens(type),
    verify: (reading, fail) => {
      same(fail, 'data-type', String(reading.data.type), type);
      same(fail, 'font size', reading.fontSize, reading.resolved.size);
      same(fail, 'line height', reading.lineHeight, reading.resolved.leading);
      same(fail, 'weight', reading.fontWeight, reading.resolved.weight);
      same(fail, 'default color', reading.color, reading.resolved.color);
      if (type === 'code') {
        same(fail, 'font family', reading.fontFamily, reading.resolved.code);
      }
    },
  })),
  {
    name: 'overrides-size-weight-color',
    story: 'body',
    args: {size: 'xl', weight: 'bold', color: 'accent'},
    tokens: {
      size: 'font-size=var(--font-size-xl)',
      typeSize: 'font-size=var(--text-body-size)',
      leading: 'line-height=var(--text-body-leading)',
      weight: 'font-weight=var(--font-weight-bold)',
      color: 'color=var(--color-text-accent)',
    },
    verify: (reading, fail) => {
      same(fail, 'size override', reading.fontSize, reading.resolved.size);
      if (reading.resolved.size === reading.resolved.typeSize) {
        fail('the size override resolves to the type size; no contrast');
      }
      same(
        fail,
        'type leading kept',
        reading.lineHeight,
        reading.resolved.leading,
      );
      same(
        fail,
        'weight override',
        reading.fontWeight,
        reading.resolved.weight,
      );
      same(fail, 'color override', reading.color, reading.resolved.color);
      same(fail, 'data-size', String(reading.data.size), 'xl');
      same(fail, 'data-color', String(reading.data.color), 'accent');
    },
  },
  ...COLORS.map((color): Check => ({
    name: `color-${color}`,
    story: 'body',
    args: {color},
    tokens: {color: `color=var(${COLOR_TOKEN[color]})`},
    verify: (reading, fail) => {
      same(fail, 'color', reading.color, reading.resolved.color);
    },
  })),
  ...WEIGHTS.map((weight): Check => ({
    name: `weight-${weight}`,
    story: 'body',
    args: {weight},
    tokens: {weight: `font-weight=var(--font-weight-${weight})`},
    verify: (reading, fail) => {
      same(fail, 'weight', reading.fontWeight, reading.resolved.weight);
    },
  })),
  {
    name: 'display-default-inline',
    story: 'body',
    verify: (reading, fail) => {
      same(fail, 'display', reading.display, 'inline');
      same(fail, 'overflow-wrap', reading.overflowWrap, 'break-word');
    },
  },
  {
    name: 'display-block',
    story: 'body',
    args: {display: 'block'},
    verify: (reading, fail) => {
      same(fail, 'display', reading.display, 'block');
    },
  },
  {
    name: 'clamp-one-line',
    story: 'body',
    args: {display: 'inline', maxLines: 1, children: LONG},
    tokens: {leading: 'line-height=var(--text-body-leading)'},
    viewport: {width: 320, height: 640},
    verify: (reading, fail) => {
      same(fail, 'display', reading.display, 'block');
      same(fail, 'text-overflow', reading.textOverflow, 'ellipsis');
      same(fail, 'white-space', reading.whiteSpace, 'nowrap');
      same(fail, 'overflow', reading.overflow, 'hidden');
      same(fail, 'word-break', reading.wordBreak, 'normal');
      same(fail, 'overflow-wrap', reading.overflowWrap, 'break-word');
      if (!reading.clipped) {
        fail('one-line clamp does not clip the long text');
      }
      if (reading.box.h !== Math.round(parseFloat(reading.resolved.leading))) {
        fail(`one-line box ${reading.box.h}px, expected one line`);
      }
      if (reading.title != null) {
        fail(`native title ${reading.title}`);
      }
    },
  },
  {
    name: 'clamp-three-lines',
    story: 'body',
    args: {display: 'inline', maxLines: 3, children: `${LONG} ${LONG}`},
    tokens: {leading: 'line-height=var(--text-body-leading)'},
    viewport: {width: 320, height: 640},
    verify: (reading, fail) => {
      // Chromium reports a line-clamped legacy box as flow-root.
      if (!['-webkit-box', 'flow-root'].includes(reading.display)) {
        fail(`display ${reading.display}, expected a line-clamp box`);
      }
      same(fail, 'line clamp', reading.lineClamp, '3');
      same(fail, 'word-break', reading.wordBreak, 'normal');
      same(fail, 'overflow-wrap', reading.overflowWrap, 'break-word');
      if (!reading.clipped) {
        fail('three-line clamp does not clip the long text');
      }
      const expected = Math.round(parseFloat(reading.resolved.leading) * 3);
      if (Math.abs(reading.box.h - expected) > 1) {
        fail(`three-line box ${reading.box.h}px, expected ${expected}px`);
      }
    },
  },
  {
    name: 'capsize-removes-clamp',
    story: 'body',
    args: {maxLines: 3, hasCapsize: true, children: `${LONG} ${LONG}`},
    viewport: {width: 320, height: 640},
    verify: (reading, fail) => {
      same(fail, 'display', reading.display, 'block');
      same(fail, 'text-box-trim', reading.textBoxTrim, 'trim-both');
      if (reading.lines <= 3) {
        fail(`capsize text shows ${reading.lines} lines, expected no clamp`);
      }
    },
  },
  ...(['center', 'end'] as const).map((justify): Check => ({
    name: `justify-${justify}`,
    story: 'body',
    args: {display: 'block', justify},
    verify: (reading, fail) => {
      same(fail, 'text-align', reading.textAlign, justify);
      const {start, end} = reading.textInline;
      const lead = reading.direction === 'rtl' ? end : start;
      const trail = reading.direction === 'rtl' ? start : end;
      if (justify === 'end' && !(trail <= 1 && lead > 1)) {
        fail(`end text sits ${lead}px from start and ${trail}px from end`);
      }
      if (justify === 'center' && Math.abs(lead - trail) > 2) {
        fail(`centered text sits ${lead}px / ${trail}px from its edges`);
      }
    },
  })),
  {
    name: 'justify-start-default',
    story: 'body',
    args: {display: 'block'},
    // The default sets no alignment, so the text follows a centered parent.
    prepare: async target => {
      await target.evaluate(element => {
        (element.parentElement as HTMLElement).style.textAlign = 'center';
      });
    },
    verify: (reading, fail) => {
      same(fail, 'text-align', reading.textAlign, 'center');
      const {start, end} = reading.textInline;
      if (Math.abs(start - end) > 2) {
        fail(`default text does not follow its parent: ${start}px / ${end}px`);
      }
    },
  },
  {
    name: 'treatments',
    story: 'body',
    args: {
      hasStrikethrough: true,
      hasTabularNumbers: true,
      textWrap: 'balance',
      children: 'Total 1111 and 8888',
    },
    verify: (reading, fail) => {
      same(fail, 'decoration', reading.decoration, 'line-through');
      same(fail, 'numeric', reading.numeric, 'tabular-nums');
      same(fail, 'text-wrap-style', reading.textWrapStyle, 'balance');
    },
  },
  {
    name: 'role-span',
    story: 'body',
    verify: (reading, fail) => {
      same(fail, 'tag', reading.tag, 'span');
      if (reading.role != null) {
        fail(`role ${reading.role}`);
      }
    },
    interact: async (page, _target, fail) => {
      const role = await axRole(page, textSelector);
      if (role !== 'generic' && role !== 'none') {
        fail(`span has the role ${role} in the accessibility tree`);
      }
      return {axRole: role};
    },
  },
  {
    name: 'role-paragraph',
    story: 'body',
    args: {as: 'p'},
    verify: (reading, fail) => {
      same(fail, 'tag', reading.tag, 'p');
      if (reading.role != null) {
        fail(`role ${reading.role}`);
      }
    },
    interact: async (page, _target, fail) => {
      const role = await axRole(page, textSelector);
      if (role !== 'paragraph') {
        fail(`p has the role ${role} in the accessibility tree`);
      }
      return {axRole: role};
    },
  },
  ...(['above', 'below'] as const).map((placement): Check => ({
    name: `tooltip-${placement}`,
    story: 'body',
    args: {
      display: 'block',
      maxLines: 1,
      hasTruncateTooltip: placement,
      children: LONG,
    },
    viewport: {width: 320, height: 640},
    verify: (reading, fail) => {
      if (!reading.clipped) {
        fail('text is not clipped, so no tooltip is due');
      }
    },
    interact: async (page, target, fail) => {
      const before = await page.locator('[role="tooltip"]').count();
      if (before !== 0) {
        fail(`${before} tooltip layers before any interaction`);
      }
      // Room above the text, so an above placement does not flip.
      await page.locator('#storybook-root').evaluate(root => {
        (root as HTMLElement).style.paddingBlockStart = '240px';
      });
      await target.hover();
      const tooltip = page.getByRole('tooltip');
      await tooltip.waitFor({state: 'visible', timeout: 5000});
      await settle(page);
      const anchor = await target.boundingBox();
      const layer = await tooltip.boundingBox();
      const tip = (await tooltip.textContent())?.trim() ?? '';
      if (tip !== LONG) {
        fail(`tooltip text "${tip}"`);
      }
      if (anchor && layer) {
        if (placement === 'above' && layer.y + layer.height > anchor.y + 1) {
          fail('tooltip is not above the text');
        }
        if (placement === 'below' && layer.y < anchor.y + anchor.height - 1) {
          fail('tooltip is not below the text');
        }
      }
      const describedBy = await target.getAttribute('aria-describedby');
      if (describedBy != null) {
        fail(`text gains aria-describedby ${describedBy}`);
      }
      return {anchor, layer, tooltipText: tip, describedBy};
    },
  })),
  {
    name: 'tooltip-off',
    story: 'body',
    args: {
      display: 'block',
      maxLines: 1,
      hasTruncateTooltip: false,
      children: LONG,
    },
    viewport: {width: 320, height: 640},
    verify: (reading, fail) => {
      same(fail, 'text-overflow', reading.textOverflow, 'ellipsis');
    },
    interact: async (page, target, fail) => {
      await target.hover();
      await page.waitForTimeout(1200);
      const count = await page.locator('[role="tooltip"]').count();
      if (count !== 0) {
        fail(`${count} tooltip layers with the tooltip off`);
      }
      return {tooltipLayers: count};
    },
  },
  {
    name: 'tooltip-keyboard',
    story: 'body',
    args: {display: 'block', maxLines: 1, children: LONG},
    viewport: {width: 320, height: 640},
    verify: () => {},
    // The record lists keyboard access to this tooltip as an implementation
    // gap. This case records the current result and does not fail on it.
    interact: async page => {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(600);
      return {
        activeElement: await page.evaluate(
          () => document.activeElement?.tagName ?? null,
        ),
        tooltipLayers: await page.locator('[role="tooltip"]').count(),
      };
    },
  },
];

const touchCheck: Check = {
  name: 'tooltip-tap',
  story: 'body',
  args: {display: 'block', maxLines: 1, children: LONG},
  viewport: TOUCH,
  verify: (reading, fail) => {
    if (!reading.clipped) {
      fail('text is not clipped at 390 px');
    }
  },
  interact: async (page, target, fail) => {
    await target.tap();
    const tooltip = page.getByRole('tooltip');
    const opened = await tooltip
      .waitFor({state: 'visible', timeout: 5000})
      .then(() => true)
      .catch(() => false);
    if (!opened) {
      fail('a tap on clipped text opens no tooltip');
    }
    const tip = opened ? ((await tooltip.textContent())?.trim() ?? '') : '';
    if (opened && tip !== LONG) {
      fail(`tooltip text "${tip}"`);
    }
    const describedBy = await target.getAttribute('aria-describedby');
    if (describedBy != null) {
      fail(`text gains aria-describedby ${describedBy}`);
    }
    return {
      tooltipLayers: await page.locator('[role="tooltip"]').count(),
      tooltipText: tip,
      describedBy,
    };
  },
};

type Run = {check: Check; mode: Mode; direction: Direction; touch: boolean};

const runs: Run[] = [
  ...checks.flatMap(check =>
    (['light', 'dark'] as const).map(mode => ({
      check,
      mode,
      direction: 'ltr' as const,
      touch: false,
    })),
  ),
  ...checks
    .filter(check =>
      [
        'justify-center',
        'justify-end',
        'justify-start-default',
        'clamp-one-line',
        'type-body',
      ].includes(check.name),
    )
    .map(check => ({
      check,
      mode: 'light' as const,
      direction: 'rtl' as const,
      touch: false,
    })),
  {check: touchCheck, mode: 'light', direction: 'ltr', touch: true},
  {check: touchCheck, mode: 'dark', direction: 'ltr', touch: true},
];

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

for (const run of runs) {
  const key = `${run.check.name}-${run.mode}-${run.direction}${run.touch ? '-touch' : ''}`;
  test(key, async ({browser}) => {
    const viewport = run.check.viewport ?? DESKTOP;
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: 2,
      colorScheme: run.mode,
      reducedMotion: 'reduce',
      hasTouch: run.touch,
      isMobile: run.touch,
    });
    try {
      const page = await context.newPage();
      const pageErrors: string[] = [];
      page.on('pageerror', error => pageErrors.push(String(error)));
      const url = storyUrl(
        run.check.story,
        run.mode,
        run.direction,
        run.check.args,
      );
      await page.goto(url, {waitUntil: 'load'});
      const target = page.locator(run.check.selector ?? textSelector).first();
      await target.waitFor();
      await settle(page);

      const failures: string[] = [];
      const fail = (message: string) => failures.push(message);
      const sensors = await page.evaluate(() => ({
        theme: document
          .querySelector('[data-astryx-theme]')
          ?.getAttribute('data-astryx-theme'),
        mode: document.documentElement.getAttribute('data-theme'),
        direction: getComputedStyle(
          document.querySelector('#storybook-root .astryx-text') ??
            document.body,
        ).direction,
        reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
        hover: matchMedia('(hover: hover)').matches,
        fonts: document.fonts.status,
        dpr: devicePixelRatio,
        pageOverflow:
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      }));
      if (sensors.theme !== 'neutral') {
        fail(`theme ${sensors.theme}`);
      }
      if (sensors.mode !== run.mode) {
        fail(`mode ${sensors.mode}`);
      }
      if (sensors.direction !== run.direction) {
        fail(`direction ${sensors.direction}`);
      }
      if (sensors.hover === run.touch) {
        fail(`(hover: hover) is ${sensors.hover}`);
      }
      if (sensors.pageOverflow > 0) {
        fail(`page scrolls sideways by ${sensors.pageOverflow}px`);
      }

      await run.check.prepare?.(target);
      const reading = await readText(target, run.check.tokens ?? {});
      for (const [name, value] of Object.entries(reading.resolved)) {
        if (value === '') {
          fail(`the theme value ${name} resolves to nothing`);
        }
      }
      run.check.verify(reading, fail);
      const frames: {name: string; sha256: string}[] = [];
      const frame = async (name: string) => {
        const shot = await page.screenshot({animations: 'disabled'});
        const file = `${key}__${name}.png`;
        fs.writeFileSync(path.join(OUTPUT, file), shot);
        frames.push({
          name: file,
          sha256: createHash('sha256').update(shot).digest('hex'),
        });
      };
      await frame('rest');
      const interaction = run.check.interact
        ? await run.check.interact(page, target, fail)
        : null;
      if (run.check.interact) {
        await frame('after');
      }
      if (pageErrors.length > 0) {
        fail(`page errors: ${pageErrors.join(' | ')}`);
      }

      const receipt = {
        component: 'Text',
        build: storybookSha,
        checkout: checkoutSha,
        story: `core-text--${run.check.story}`,
        args: run.check.args ?? null,
        mode: run.mode,
        direction: run.direction,
        pointer: run.touch ? 'touch' : 'fine',
        viewport,
        sensors,
        pageErrors,
        frames,
        observed: {reading, interaction},
        passed: failures.length === 0,
        failures,
      };
      fs.writeFileSync(
        path.join(OUTPUT, `${key}.json`),
        `${JSON.stringify(receipt, null, 2)}\n`,
      );
      expect(failures).toEqual([]);
    } finally {
      await context.close();
    }
  });
}
