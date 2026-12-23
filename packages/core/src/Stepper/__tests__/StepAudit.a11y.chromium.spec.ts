// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit Step

/**
 * @file StepAudit.a11y.chromium.spec.ts
 * @input Exact-head Stepper stories driven through Step's indicators, forced
 *   colors, touch presses, density, long labels, focus, and disabled and
 *   optional states
 * @output Screenshots and fail-closed sensor receipts for the Step
 *   whole-component audit
 * @position Component-owned browser evidence; CI runs it only for a Step audit
 *   pull request
 */

import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import {
  expect,
  test,
  type BrowserContextOptions,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {resetAuditEvidence} from '@astryxdesign/a11y-spec/evidence';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

const EVIDENCE = path.resolve('step-audit-evidence');
// This copy's evidence folder, set in beforeAll (one per --repeat-each copy).
let OUTPUT = EVIDENCE;
const WIDE = {width: 1024, height: 900};
const NARROW = {width: 320, height: 900};
const TEXT_CONTRAST = 4.5;
const NON_TEXT_CONTRAST = 3;

type Mode = 'light' | 'dark';
type Direction = 'ltr' | 'rtl';
type Check = (passed: boolean, message: string) => void;
type Observe = (page: Page, check: Check) => Promise<Record<string, unknown>>;

type AuditCase = {
  key: string;
  story: string;
  mode: Mode;
  direction: Direction;
  viewport: {width: number; height: number};
  context: BrowserContextOptions;
  observe: Observe;
};

type AuditReceipt = {passed: boolean; failures: string[]; key: string};

type Rgba = {r: number; g: number; b: number; a: number};
// The contrast helpers PAGE_HELPERS installs on the page.
// `parse` returns null for a value it cannot read, so a check never passes on
// a guess.
type Helpers = {
  parse: (value: string) => Rgba | null;
  over: (top: Rgba, bottom: Rgba) => Rgba;
  ratio: (a: Rgba, b: Rgba) => number;
  backdrop: (el: Element) => Rgba;
};

const cases: AuditCase[] = [];
function add(
  key: string,
  story: string,
  observe: Observe,
  options: {
    modes?: Mode[];
    directions?: Direction[];
    /** Runs the second direction in light mode only. */
    isSecondDirectionLightOnly?: boolean;
    viewport?: {width: number; height: number};
    context?: BrowserContextOptions;
  } = {},
) {
  const directions = options.directions ?? ['ltr'];
  for (const mode of options.modes ?? ['light', 'dark']) {
    for (const direction of directions) {
      if (
        options.isSecondDirectionLightOnly === true &&
        mode !== 'light' &&
        direction !== directions[0]
      ) {
        continue;
      }
      cases.push({
        key: `${key}-${mode}-${direction}`,
        story,
        mode,
        direction,
        viewport: options.viewport ?? WIDE,
        context: options.context ?? {},
        observe,
      });
    }
  }
}

/** Axe on the story root, WCAG 2.2 A and AA rules. */
async function axe(page: Page) {
  const results = await new AxeBuilder({page})
    .include('#storybook-root')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return results.violations.flatMap(violation =>
    violation.nodes.map(
      node => `${violation.id}: ${node.target.join(' ')} ${node.html}`,
    ),
  );
}

// Contrast helpers, evaluated in the page. Alpha is composited over the
// nearest opaque ancestor background before every ratio.
const PAGE_HELPERS = `
window.__stepAudit = (() => {
  const parse = value => {
    const m = String(value).match(/rgba?\\(([^)]+)\\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return {r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1};
  };
  const over = (top, bottom) => ({
    r: top.r * top.a + bottom.r * (1 - top.a),
    g: top.g * top.a + bottom.g * (1 - top.a),
    b: top.b * top.a + bottom.b * (1 - top.a),
    a: 1,
  });
  const lum = c => {
    const f = v => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
  };
  const backdrop = el => {
    for (let node = el; node; node = node.parentElement) {
      const c = parse(getComputedStyle(node).backgroundColor);
      if (c && c.a === 1) return c;
    }
    return {r: 255, g: 255, b: 255, a: 1};
  };
  return {parse, over, ratio, backdrop};
})();
`;

const NAME = /^Go to step \d+: /;

// Indicator modes: auto, number, custom, none, side by side, every column
// clickable with step 3 current (FR1–FR3, FR9; architecture:press-feedback
// recipe 1). Number badge digits hold 4.5:1 on their badge.
add(
  'indicators',
  'indicator-comparison',
  async (page, check) => {
    const observed = await page.evaluate(() => {
      const h = (window as unknown as {__stepAudit: Helpers}).__stepAudit;
      return Array.from(document.querySelectorAll('ol.astryx-stepper')).map(
        ol => {
          const steps = Array.from(ol.querySelectorAll(':scope > li'));
          return steps.map(li => {
            const indicator = li.querySelector<HTMLElement>(
              '.astryx-step-indicator',
            );
            const label = li.querySelector<HTMLElement>('.astryx-step-label');
            const button = li.querySelector<HTMLButtonElement>('button');
            let digit: {text: string; ratio: number} | null = null;
            if (indicator && /^\d+$/.test(indicator.textContent ?? '')) {
              const s = getComputedStyle(indicator);
              const fill = h.parse(s.backgroundColor);
              const ink = h.parse(s.color);
              const bg = fill ? h.over(fill, h.backdrop(li)) : null;
              digit = {
                text: indicator.textContent ?? '',
                ratio: bg && ink ? h.ratio(h.over(ink, bg), bg) : 0,
              };
            }
            const ib = indicator?.getBoundingClientRect();
            const lb = label?.getBoundingClientRect();
            return {
              current: li.getAttribute('aria-current'),
              indicator: indicator
                ? {
                    hidden: indicator.getAttribute('aria-hidden'),
                    circles: indicator.querySelectorAll('circle').length,
                    path: indicator.querySelector('path') != null,
                    svg: indicator.querySelector('svg') != null,
                    text: indicator.textContent ?? '',
                    start: ib ? {x: ib.x, right: ib.right} : null,
                  }
                : null,
              labelBox: lb ? {x: lb.x, right: lb.right} : null,
              button: button
                ? {
                    name: button.getAttribute('aria-label'),
                    pressable: button.hasAttribute('data-astryx-pressable'),
                  }
                : null,
              digit,
            };
          });
        },
      );
    });
    check(observed.length === 4, `four steppers, saw ${observed.length}`);
    const [auto, numbered, custom, none] = observed;
    const kinds = (column: typeof auto) =>
      column.map(step =>
        !step.indicator
          ? 'none'
          : step.indicator.path && step.indicator.circles === 1
            ? 'check'
            : step.indicator.circles === 2
              ? 'ring'
              : /^\d+$/.test(step.indicator.text)
                ? `n${step.indicator.text}`
                : step.indicator.svg
                  ? 'custom'
                  : 'other',
      );
    check(
      kinds(auto).join() === 'check,check,ring,n4,n5',
      `auto: ${kinds(auto).join()}`,
    );
    check(
      kinds(numbered).join() === 'n1,n2,n3,n4,n5',
      `number: ${kinds(numbered).join()}`,
    );
    // A custom node renders as given: every step shows the caller's icon
    // and no number, whatever its progress.
    check(
      custom.every(
        step => step.indicator?.svg === true && !/\d/.test(step.indicator.text),
      ),
      `custom: ${kinds(custom).join()}`,
    );
    check(
      kinds(none).every(kind => kind === 'none'),
      `none: ${kinds(none).join()}`,
    );
    for (const column of observed) {
      check(
        column.map(step => step.current).join() === ',,step,,',
        `aria-current only on step 3: ${column.map(s => s.current).join()}`,
      );
      for (const step of column) {
        check(
          step.indicator == null || step.indicator.hidden === 'true',
          'every indicator is aria-hidden',
        );
        check(
          step.button != null && NAME.test(step.button.name ?? ''),
          `button named "Go to step N: ...": ${step.button?.name}`,
        );
        check(
          step.button?.pressable === true,
          `button joins the press engine: ${step.button?.name}`,
        );
        if (step.digit) {
          check(
            step.digit.ratio >= TEXT_CONTRAST,
            `badge ${step.digit.text}: ${step.digit.ratio.toFixed(2)}:1`,
          );
        }
      }
    }
    // The indicator sits at the inline start of its label (RTL relation).
    const dir = await page.evaluate(
      () =>
        getComputedStyle(
          document.querySelector('ol.astryx-stepper') as HTMLElement,
        ).direction,
    );
    for (const step of auto) {
      if (step.indicator?.start && step.labelBox) {
        const atStart =
          dir === 'rtl'
            ? step.indicator.start.x >= step.labelBox.right - 1
            : step.indicator.start.right <= step.labelBox.x + 1;
        check(atStart, `indicator at the inline start (${dir})`);
      }
    }
    const violations = await axe(page);
    check(violations.length === 0, `axe: ${violations.join('; ')}`);
    return {steppers: observed, direction: dir, axe: violations};
  },
  // Dark mode changes only what dark LTR checks, and direction changes only
  // what light RTL checks.
  {directions: ['ltr', 'rtl'], isSecondDirectionLightOnly: true},
);

// Forced colors in all four page and palette combinations: the completed
// check stays visible on its forced disc (FR3), and number badges keep their
// forced boundary.
for (const palette of ['light', 'dark'] as const) {
  add(
    `forced-${palette}-palette`,
    'indicator-comparison',
    async (page, check) => {
      const observed = await page.evaluate(() => {
        const h = (window as unknown as {__stepAudit: Helpers}).__stepAudit;
        const forced = matchMedia('(forced-colors: active)').matches;
        // The first stepper uses the auto indicator: two completed checks.
        const auto = document.querySelector('ol.astryx-stepper');
        const checks = Array.from(
          auto?.querySelectorAll<HTMLElement>('.astryx-step-indicator') ?? [],
        )
          .filter(
            el =>
              el.querySelector('path') != null &&
              el.querySelectorAll('circle').length === 1,
          )
          .map(el => {
            const disc = h.parse(
              getComputedStyle(el.querySelector('circle') as Element).fill,
            );
            const mark = h.parse(
              getComputedStyle(el.querySelector('path') as Element).stroke,
            );
            return {
              disc: getComputedStyle(el.querySelector('circle') as Element)
                .fill,
              mark: getComputedStyle(el.querySelector('path') as Element)
                .stroke,
              ratio: mark && disc ? h.ratio(mark, disc) : 0,
            };
          });
        const badges = Array.from(
          document.querySelectorAll<HTMLElement>('.astryx-step-indicator'),
        )
          .filter(el => /^\d+$/.test(el.textContent ?? ''))
          .map(el => getComputedStyle(el).outlineStyle);
        return {forced, checks, badges};
      });
      check(observed.forced, 'forced colors are active');
      check(
        observed.checks.length === 2,
        `two completed checks, saw ${observed.checks.length}`,
      );
      for (const item of observed.checks) {
        check(
          item.ratio >= NON_TEXT_CONTRAST,
          `check ${item.mark} on disc ${item.disc}: ${item.ratio.toFixed(2)}:1`,
        );
      }
      check(
        observed.badges.length > 0 &&
          observed.badges.every(style => style === 'solid'),
        `number badges keep a solid forced outline: ${observed.badges.join()}`,
      );
      return observed;
    },
    {context: {forcedColors: 'active', colorScheme: palette}},
  );
}

// A finger press paints every clickable layout through the press engine
// (architecture:press-feedback INV2, INV5, recipe 1 lists Step).
for (const story of [
  'default-horizontal',
  'default',
  'on-track-horizontal',
  'on-track-vertical',
]) {
  add(
    `press-${story}`,
    story,
    async (page, check) => {
      const buttons = page.locator('#storybook-root li button');
      const count = await buttons.count();
      check(count >= 4, `at least four step buttons, saw ${count}`);
      // A step after the current one: enabled, not current.
      const target = buttons.nth(count - 1);
      const box = await target.boundingBox();
      if (!box) {
        check(false, 'target button has no box');
        return {count};
      }
      const cdp = await page.context().newCDPSession(page);
      const point = {x: box.x + box.width / 2, y: box.y + box.height / 2};
      const rest = await target.evaluate(el => ({
        press: el.getAttribute('data-astryx-press'),
        image: getComputedStyle(el).backgroundImage,
      }));
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [point],
      });
      await page.waitForTimeout(250);
      const held = await target.evaluate(el => ({
        pressable: el.hasAttribute('data-astryx-pressable'),
        press: el.getAttribute('data-astryx-press'),
        image: getComputedStyle(el).backgroundImage,
      }));
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });
      check(held.pressable, 'the step button is pressable');
      check(held.press === 'on', `press held: ${held.press}`);
      check(
        held.image !== 'none' && held.image !== rest.image,
        `the held press paints: ${held.image}`,
      );
      return {count, rest, held};
    },
    {
      modes: ['light'],
      viewport: {width: 900, height: 900},
      context: {hasTouch: true, isMobile: true},
    },
  );
}

// Density sets the step button's padding from the spacing tokens (FR7).
add(
  'density',
  'density-comparison',
  async (page, check) => {
    const observed = await page.evaluate(() => {
      const probe = document.createElement('div');
      document.body.append(probe);
      const px = (token: string) => {
        probe.style.width = `var(${token})`;
        return getComputedStyle(probe).width;
      };
      const tokens = {
        s1: px('--spacing-1'),
        s2: px('--spacing-2'),
        s3: px('--spacing-3'),
      };
      probe.remove();
      const steppers = Array.from(
        document.querySelectorAll('ol.astryx-stepper'),
      ).map(ol => {
        const s = getComputedStyle(ol.querySelector('li button') as Element);
        return {block: s.paddingBlockStart, inline: s.paddingInlineStart};
      });
      return {tokens, steppers};
    });
    const {tokens, steppers} = observed;
    const expected = [
      {block: tokens.s1, inline: tokens.s2},
      {block: tokens.s2, inline: tokens.s2},
      {block: tokens.s3, inline: tokens.s3},
    ];
    check(
      JSON.stringify(steppers) === JSON.stringify(expected),
      `padding ${JSON.stringify(steppers)}, expected ${JSON.stringify(expected)}`,
    );
    const violations = await axe(page);
    check(violations.length === 0, `axe: ${violations.join('; ')}`);
    return {...observed, axe: violations};
  },
  {modes: ['light']},
);

// Long labels at 320px stay on one line and ellipsize, with no page scroll
// (FR8, WCAG 1.4.10).
add(
  'long-labels',
  'long-labels',
  async (page, check) => {
    const observed = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > innerWidth + 1,
      labels: Array.from(
        document.querySelectorAll<HTMLElement>('.astryx-step-label'),
      ).map(label => {
        const s = getComputedStyle(label);
        return {
          whiteSpace: s.whiteSpace,
          textOverflow: s.textOverflow,
          height: label.getBoundingClientRect().height,
          lineHeight: parseFloat(s.lineHeight),
          clipped: label.scrollWidth > label.clientWidth,
        };
      }),
    }));
    check(!observed.overflow, 'no horizontal page scroll at 320px');
    check(
      observed.labels.length === 3 &&
        observed.labels.every(
          l =>
            l.whiteSpace === 'nowrap' &&
            l.textOverflow === 'ellipsis' &&
            l.height <= l.lineHeight + 1,
        ),
      `labels on one line with an ellipsis: ${JSON.stringify(observed.labels)}`,
    );
    check(
      observed.labels.some(l => l.clipped),
      'at least one label is cut with an ellipsis',
    );
    const violations = await axe(page);
    check(violations.length === 0, `axe: ${violations.join('; ')}`);
    return {...observed, axe: violations};
  },
  // Line count and page scroll do not depend on the color mode.
  {modes: ['light'], viewport: NARROW},
);

// Status under auto: success, warning and error steps show distinct glyphs
// and a hidden status word; accent is color only (FR4, FR5, ORD1).
add('status', 'status-all-states', async (page, check) => {
  const observed = await page.evaluate(() =>
    Array.from(document.querySelectorAll('ol.astryx-stepper > li')).map(li => {
      const indicator = li.querySelector('.astryx-step-indicator');
      return {
        label: li.querySelector('.astryx-step-label')?.textContent,
        status: indicator?.getAttribute('data-status') ?? null,
        glyph: indicator?.querySelector('svg')?.innerHTML ?? '',
        color: indicator ? getComputedStyle(indicator).color : null,
        name: li.querySelector('button')?.getAttribute('aria-label'),
      };
    }),
  );
  check(observed.length === 5, `five steps, saw ${observed.length}`);
  const [accent, success, warning, error, plain] = observed;
  const glyphs = new Set([success, warning, error].map(step => step.glyph));
  check(
    glyphs.size === 3 && !glyphs.has(''),
    'success, warning and error each show their own glyph',
  );
  check(
    accent.glyph !== '' && accent.glyph === plain.glyph,
    'accent shows the plain completed check',
  );
  check(
    (success.name ?? '').includes('completed') &&
      (warning.name ?? '').includes('warning') &&
      (error.name ?? '').includes('error') &&
      (plain.name ?? '').includes('completed'),
    `status words in the names: ${observed.map(s => s.name).join(' | ')}`,
  );
  const violations = await axe(page);
  check(violations.length === 0, `axe: ${violations.join('; ')}`);
  return {steps: observed, axe: violations};
});

// Hover paints the system overlay over the step's own base (FR9 surface).
add(
  'hover',
  'default-horizontal',
  async (page, check) => {
    const target = page.locator('#storybook-root li button').nth(3);
    const rest = await target.evaluate(
      el => getComputedStyle(el).backgroundColor,
    );
    await target.hover();
    await page.waitForTimeout(100);
    const hovered = await target.evaluate(
      el => getComputedStyle(el).backgroundColor,
    );
    check(
      rest !== hovered && /rgba?\(.*,\s*0?\.\d+\)|\/ 0?\.\d+/.test(hovered),
      `hover is a translucent overlay: ${rest} -> ${hovered}`,
    );
    return {rest, hovered};
  },
  {modes: ['light', 'dark']},
);

// Keyboard focus shows the shared focus outline on the step button (FR9).
add('focus', 'default-horizontal', async (page, check) => {
  await page.keyboard.press('Tab');
  const observed = await page.evaluate(() => {
    const h = (window as unknown as {__stepAudit: Helpers}).__stepAudit;
    const el = document.activeElement as HTMLElement;
    const s = getComputedStyle(el);
    const bg = h.backdrop(el);
    return {
      tag: el.tagName,
      name: el.getAttribute('aria-label'),
      focusVisible: el.matches(':focus-visible'),
      style: s.outlineStyle,
      width: parseFloat(s.outlineWidth),
      color: s.outlineColor,
      ratio: (() => {
        const outline = h.parse(s.outlineColor);
        return outline ? h.ratio(h.over(outline, bg), bg) : 0;
      })(),
    };
  });
  check(
    observed.tag === 'BUTTON' && NAME.test(observed.name ?? ''),
    `focus on a step button: ${observed.name}`,
  );
  check(observed.focusVisible, 'focus is :focus-visible');
  check(
    observed.style === 'solid' && observed.width >= 2,
    `solid outline of 2px or more: ${observed.style} ${observed.width}`,
  );
  check(
    observed.ratio >= NON_TEXT_CONTRAST,
    `outline ${observed.ratio.toFixed(2)}:1 on the page`,
  );
  return observed;
});

// A disabled step keeps its focusable button, aria-disabled, never activates,
// and dims its indicator (FR2, FR6, spec:AST-085 FR1, FR2).
add(
  'disabled',
  'disabled-steps',
  async (page, check) => {
    const disabled = page.locator('#storybook-root li button[aria-disabled]');
    await expect(disabled).toHaveCount(1);
    // Playwright will not click an aria-disabled element, so press the mouse
    // at its center as a person would.
    const box = await disabled.boundingBox();
    if (box) {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    } else {
      check(false, 'the disabled step button has no box');
    }
    const observed = await page.evaluate(() => {
      const button = document.querySelector<HTMLButtonElement>(
        '#storybook-root li button[aria-disabled]',
      ) as HTMLButtonElement;
      const li = button.closest('li') as HTMLElement;
      const indicator = li.querySelector<HTMLElement>('.astryx-step-indicator');
      return {
        ariaDisabled: button.getAttribute('aria-disabled'),
        nativeDisabled: button.disabled,
        tabIndex: button.tabIndex,
        describedBy: button.getAttribute('aria-describedby'),
        description: document.getElementById(
          button.getAttribute('aria-describedby') ?? '',
        )?.textContent,
        current: Array.from(document.querySelectorAll('#storybook-root li'))
          .map(item => item.getAttribute('aria-current'))
          .join(),
        indicatorOpacity: indicator
          ? getComputedStyle(indicator).opacity
          : null,
        cursor: getComputedStyle(button).cursor,
      };
    });
    check(observed.ariaDisabled === 'true', 'aria-disabled="true"');
    check(
      !observed.nativeDisabled && observed.tabIndex === 0,
      'keeps its tab stop',
    );
    check(
      observed.description === 'Requires admin role',
      `the reason describes the button: ${observed.description}`,
    );
    check(
      observed.current === ',step,,',
      `a click does not activate: ${observed.current}`,
    );
    check(
      observed.indicatorOpacity === '0.5',
      `dimmed indicator: ${observed.indicatorOpacity}`,
    );
    check(observed.cursor === 'default', `default cursor: ${observed.cursor}`);
    return observed;
  },
  {modes: ['light']},
);

// The optional cue follows the label in its row (FR6).
add(
  'optional',
  'optional-steps',
  async (page, check) => {
    const observed = await page.evaluate(() =>
      Array.from(document.querySelectorAll('#storybook-root li')).map(li => {
        const label = li.querySelector('.astryx-step-label');
        const row = label?.parentElement;
        const texts = Array.from(row?.children ?? []).map(
          child => child.textContent ?? '',
        );
        return {label: label?.textContent, texts};
      }),
    );
    const optional = observed.filter(step => step.texts.includes('Optional'));
    check(
      optional.map(step => step.label).join() ===
        'Profile photo,Connect socials',
      `Optional cue on the two optional steps: ${optional.map(s => s.label).join()}`,
    );
    for (const step of optional) {
      const at = step.texts.indexOf(step.label ?? '');
      check(
        at >= 0 && step.texts.indexOf('Optional') > at,
        `Optional follows the label: ${step.texts.join(' | ')}`,
      );
    }
    const violations = await axe(page);
    check(violations.length === 0, `axe: ${violations.join('; ')}`);
    return {steps: observed, axe: violations};
  },
  {modes: ['light']},
);

test.describe.configure({mode: 'serial', retries: 0});
let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

function storyUrl(item: AuditCase) {
  return `${server.origin}/iframe.html?id=core-stepper--${item.story}&viewMode=story&globals=colorMode:${item.mode};astryxTheme:neutral;direction:${item.direction}`;
}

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

for (const item of cases) {
  test(item.key, async ({browser}) => {
    const context = await browser.newContext({
      viewport: item.viewport,
      colorScheme: item.mode,
      reducedMotion: 'reduce',
      deviceScaleFactor: 2,
      ...item.context,
    });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(String(error)));
    await page.addInitScript(PAGE_HELPERS);
    await page.goto(storyUrl(item), {waitUntil: 'load'});
    await page.locator('#storybook-root li').first().waitFor();
    await holdMotionStill(page);
    await page.evaluate(async () => document.fonts.ready);
    await page.waitForTimeout(40);

    const failures: string[] = [];
    const check: Check = (passed, message) => {
      if (!passed) {
        failures.push(message);
      }
    };
    const sensors = await page.evaluate(() => {
      const list = document.querySelector('#storybook-root ol.astryx-stepper');
      return {
        theme: document
          .querySelector('[data-astryx-theme]')
          ?.getAttribute('data-astryx-theme'),
        mode: document.documentElement.getAttribute('data-theme'),
        direction: list ? getComputedStyle(list).direction : null,
        viewport: {width: innerWidth, height: innerHeight},
        dpr: devicePixelRatio,
        reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
        forcedColors: matchMedia('(forced-colors: active)').matches,
        coarse: matchMedia('(pointer: coarse)').matches,
        fonts: document.fonts.status,
        storybookError: document.body.classList.contains(
          'sb-show-errordisplay',
        ),
      };
    });
    let observed: Record<string, unknown> = {};
    try {
      observed = await item.observe(page, check);
    } catch (error) {
      check(false, `observation threw: ${String(error)}`);
    }

    const png = await page.screenshot({animations: 'disabled', fullPage: true});
    const image = `${item.key}.png`;
    const expectedForced = item.context.forcedColors === 'active';
    const sensorsPass =
      storybookSha === checkoutSha &&
      pageErrors.length === 0 &&
      !sensors.storybookError &&
      sensors.theme === 'neutral' &&
      sensors.mode === item.mode &&
      sensors.direction === item.direction &&
      sensors.viewport.width === item.viewport.width &&
      sensors.viewport.height === item.viewport.height &&
      sensors.dpr === 2 &&
      sensors.reducedMotion &&
      sensors.forcedColors === expectedForced &&
      sensors.coarse === Boolean(item.context.isMobile) &&
      sensors.fonts === 'loaded';
    const receipt = {
      schemaVersion: 1,
      key: item.key,
      expected: {
        build: checkoutSha,
        storyId: `core-stepper--${item.story}`,
        theme: 'neutral',
        mode: item.mode,
        direction: item.direction,
        viewport: item.viewport,
        dpr: 2,
        forcedColors: expectedForced,
        colorScheme: item.context.colorScheme ?? item.mode,
        coarsePointer: Boolean(item.context.isMobile),
      },
      observed: {build: storybookSha, sensors, pageErrors, ...observed},
      image: {
        file: image,
        sha256: createHash('sha256').update(png).digest('hex'),
        width: png.readUInt32BE(16),
        height: png.readUInt32BE(20),
      },
      failures: sensorsPass ? failures : ['sensors', ...failures],
      passed: sensorsPass && failures.length === 0,
    };
    fs.writeFileSync(path.join(OUTPUT, image), png);
    fs.writeFileSync(
      path.join(OUTPUT, `${item.key}.sensors.json`),
      `${JSON.stringify(receipt, null, 2)}\n`,
    );
    await context.close();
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
        component: 'core/Step',
        build: checkoutSha,
        frames: cases.map(item => ({
          key: item.key,
          image: `${item.key}.png`,
          receipt: `${item.key}.sensors.json`,
        })),
      },
      null,
      2,
    )}\n`,
  );
  expect(receiptFiles).toHaveLength(cases.length);
  expect(
    receipts
      .filter(receipt => !receipt.passed)
      .map(receipt => `${receipt.key}: ${receipt.failures.join('; ')}`),
  ).toEqual([]);
});
