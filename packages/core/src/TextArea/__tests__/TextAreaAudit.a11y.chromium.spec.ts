// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit TextArea

/**
 * @file TextAreaAudit.a11y.chromium.spec.ts
 * @input Exact-head TextArea stories in light (and dark for the counter),
 *   left-to-right and right-to-left, under a fine and a touch pointer
 * @output Screenshots and fail-closed sensor receipts of the textarea's
 *   rows, resize axis, body text and size padding, the space it reserves
 *   for the start icon, the busy and status icons and the counter, the
 *   counter's over-limit cue, and the disabled tab stop, for the TextArea
 *   audit
 * @position Component-owned browser evidence; CI runs it only for a TextArea
 *   audit pull request
 */

import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
import {resetAuditEvidence} from '@astryxdesign/a11y-spec/evidence';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

const EVIDENCE = path.resolve('text-area-audit-evidence');
let OUTPUT = EVIDENCE;
const DESKTOP = {width: 900, height: 700};
const TOUCH = {width: 390, height: 844};

type Mode = 'light' | 'dark';
type Direction = 'ltr' | 'rtl';

test.describe.configure({mode: 'serial', retries: 0});

let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

function storyUrl(story: string, mode: Mode, direction: Direction): string {
  return `${server.origin}/iframe.html?id=core-textarea--${story}&viewMode=story&globals=colorMode:${mode};astryxTheme:neutral;direction:${direction}`;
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

/** Geometry, paint and ARIA of the first TextArea in the story. */
async function readField(page: Page) {
  return page.evaluate(() => {
    const container = document.querySelector('.astryx-text-area');
    const textarea = document.querySelector<HTMLTextAreaElement>(
      '.astryx-text-area-control',
    );
    if (container == null || textarea == null) {
      throw new Error('no TextArea');
    }
    const counter = container.querySelector('.astryx-text-area-counter');
    const children = Array.from(container.children);
    const startIcon =
      children.find(
        child =>
          child !== textarea &&
          child !== counter &&
          child.compareDocumentPosition(textarea) &
            Node.DOCUMENT_POSITION_FOLLOWING,
      ) ?? null;
    const endSlot =
      children.find(
        child =>
          child !== counter &&
          textarea.compareDocumentPosition(child) &
            Node.DOCUMENT_POSITION_FOLLOWING,
      ) ?? null;
    const round = (value: number) => Math.round(value * 100) / 100;
    const rect = (element: Element | null) => {
      if (element == null) {
        return null;
      }
      const box = element.getBoundingClientRect();
      return {
        left: round(box.left),
        right: round(box.right),
        top: round(box.top),
        bottom: round(box.bottom),
        width: round(box.width),
        height: round(box.height),
      };
    };
    const style = getComputedStyle(textarea);
    const px = (value: string) => parseFloat(value) || 0;
    const box = textarea.getBoundingClientRect();
    const content = {
      left: round(box.left + px(style.borderLeftWidth) + px(style.paddingLeft)),
      right: round(
        box.right - px(style.borderRightWidth) - px(style.paddingRight),
      ),
      top: round(box.top + px(style.borderTopWidth) + px(style.paddingTop)),
      bottom: round(
        box.bottom - px(style.borderBottomWidth) - px(style.paddingBottom),
      ),
    };
    const probe = document.createElement('span');
    container.appendChild(probe);
    const token = (property: string, value: string) => {
      probe.style.cssText = `font-size: ${style.fontSize}`;
      probe.style.setProperty(property, value);
      return getComputedStyle(probe).getPropertyValue(property);
    };
    const theme = {
      bodySize: token('font-size', 'var(--text-body-size)'),
      bodyLeading: token('line-height', 'var(--text-body-leading)'),
      errorText: token('color', 'var(--color-text-error)'),
      secondaryText: token('color', 'var(--color-text-secondary)'),
    };
    probe.remove();
    const channels = (color: string) => {
      const [r, g, b, a = 1] = (color.match(/[\d.]+/g) ?? []).map(Number);
      return {r, g, b, a};
    };
    const backdropOf = (element: Element) => {
      const layers: {r: number; g: number; b: number; a: number}[] = [];
      for (
        let node: Element | null = element;
        node;
        node = node.parentElement
      ) {
        const layer = channels(getComputedStyle(node).backgroundColor);
        if (layer.a > 0) {
          layers.unshift(layer);
        }
        if (layer.a >= 1) {
          break;
        }
      }
      return layers.reduce(
        (under, layer) => ({
          r: layer.r * layer.a + under.r * (1 - layer.a),
          g: layer.g * layer.a + under.g * (1 - layer.a),
          b: layer.b * layer.a + under.b * (1 - layer.a),
        }),
        {r: 255, g: 255, b: 255},
      );
    };
    const luminance = ({r, g, b}: {r: number; g: number; b: number}) => {
      const linear = (value: number) => {
        const c = value / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    };
    const contrast = (element: Element | null) => {
      if (element == null) {
        return null;
      }
      const [light, dark] = [
        luminance(channels(getComputedStyle(element).color)),
        luminance(backdropOf(element)),
      ].sort((x, y) => y - x);
      return round((light + 0.05) / (dark + 0.05));
    };
    const containerStyle = getComputedStyle(container);
    return {
      targets: {
        size: container.getAttribute('data-size'),
        status: container.getAttribute('data-status'),
        disabled: container.getAttribute('data-disabled'),
        readonly: container.getAttribute('data-readonly'),
      },
      textarea: {
        rows: textarea.rows,
        resize: style.resize,
        fontSize: style.fontSize,
        lineHeight: style.lineHeight,
        paddingBlockStart: style.paddingBlockStart,
        paddingBlockEnd: style.paddingBlockEnd,
        clientHeight: textarea.clientHeight,
        name: textarea.getAttribute('name'),
        tabIndex: textarea.tabIndex,
        ariaDisabled: textarea.getAttribute('aria-disabled'),
        ariaInvalid: textarea.getAttribute('aria-invalid'),
        ariaBusy: textarea.getAttribute('aria-busy'),
        readOnly: textarea.readOnly,
        direction: style.direction,
        color: style.color,
        contrast: contrast(textarea),
      },
      container: {
        opacity: containerStyle.opacity,
        boxShadow: containerStyle.boxShadow,
        borderColor: containerStyle.borderTopColor,
      },
      rects: {
        textarea: rect(textarea),
        content,
        startIcon: rect(startIcon),
        endSlot: rect(endSlot),
        counter: rect(counter),
      },
      counter:
        counter == null
          ? null
          : {
              text: counter.textContent,
              color: getComputedStyle(counter).color,
              hasIcon: counter.querySelector('svg') != null,
              contrast: contrast(counter),
            },
      // The strip under the counter, drawn by the field box.
      strip: (() => {
        const box = textarea.parentElement;
        if (box == null) {
          return null;
        }
        const before = getComputedStyle(box, '::before');
        const boxRect = box.getBoundingClientRect();
        const textRect = textarea.getBoundingClientRect();
        const stripBottom =
          boxRect.bottom - parseFloat(getComputedStyle(box).borderBottomWidth);
        const stripTop =
          stripBottom -
          parseFloat(before.height) -
          parseFloat(before.paddingBottom);
        const paddingTop = textRect.bottom - parseFloat(style.paddingBottom);
        // At the top, middle and end of the scroll range, every point across
        // the bottom padding, up to the strip's end, hits the strip, which the
        // box draws, not the textarea, so no text shows there.
        const stripEnd = parseFloat(before.insetInlineEnd);
        const isRtl = style.direction === 'rtl';
        const from = isRtl ? boxRect.left + stripEnd + 2 : textRect.left + 2;
        const to = isRtl ? textRect.right - 2 : boxRect.right - stripEnd - 2;
        const y = (paddingTop + textRect.bottom) / 2;
        const saved = textarea.scrollTop;
        const range = textarea.scrollHeight - textarea.clientHeight;
        const covered = (
          [
            ['top', 0],
            ['middle', range / 2],
            ['end', range],
          ] as const
        )
          .filter(([, top]) => {
            textarea.scrollTop = top;
            for (let x = from; x <= to; x += 8) {
              if (document.elementFromPoint(x, y) !== box) {
                return false;
              }
            }
            return true;
          })
          .map(([name]) => name)
          .join(',');
        textarea.scrollTop = saved;
        return {
          scrolls: range > 0,
          covered,
          // The strip spans the textarea's whole bottom padding.
          coversPadding:
            stripTop <= paddingTop + 0.5 &&
            stripBottom >= textRect.bottom - 0.5,
          content: before.content,
          height: before.height,
          backgroundColor: before.backgroundColor,
          boxBackgroundColor: getComputedStyle(box).backgroundColor,
          scrollPaddingBlockEnd: style.scrollPaddingBlockEnd,
        };
      })(),
      theme,
      activeIsTextarea: document.activeElement === textarea,
    };
  });
}

type Reading = Awaited<ReturnType<typeof readField>>;

// Text scrolled into the bottom space hides under a strip in the box's
// background, and the caret's line stays above it.
function counterStrip(reading: Reading, fail: (message: string) => void) {
  same(fail, 'counter strip', reading.strip?.content, '""');
  same(
    fail,
    'counter strip background',
    reading.strip?.backgroundColor,
    reading.strip?.boxBackgroundColor,
  );
  same(
    fail,
    'counter strip height',
    reading.strip?.height,
    reading.textarea.paddingBlockEnd,
  );
  same(
    fail,
    "strip covers the textarea's bottom padding",
    reading.strip?.coversPadding,
    true,
  );
  same(
    fail,
    'caret space above the strip',
    reading.strip?.scrollPaddingBlockEnd,
    reading.textarea.paddingBlockEnd,
  );
}

type Check = {
  name: string;
  story: string;
  viewport?: {width: number; height: number};
  interact?: (page: Page) => Promise<void>;
  verify: (
    reading: Reading,
    fail: (message: string) => void,
    sizes: SizePadding[],
  ) => void;
};

type SizePadding = {size: string | null; blockStart: string; blockEnd: string};

/** Block padding of every TextArea in the story, in document order. */
async function readSizes(page: Page): Promise<SizePadding[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('.astryx-text-area'), container => {
      const textarea = container.querySelector('.astryx-text-area-control');
      const style = getComputedStyle(textarea ?? container);
      return {
        size: container.getAttribute('data-size'),
        blockStart: style.paddingBlockStart,
        blockEnd: style.paddingBlockEnd,
      };
    }),
  );
}

function same(
  fail: (message: string) => void,
  label: string,
  actual: unknown,
  expected: unknown,
): void {
  if (actual !== expected) {
    fail(`${label}: ${String(actual)}, expected ${String(expected)}`);
  }
}

/** The overlay sits in the textarea's padding, so no text runs under it. */
function clearOfText(
  reading: Reading,
  part: 'startIcon' | 'endSlot' | 'counter',
  fail: (message: string) => void,
): void {
  const overlay = reading.rects[part];
  const {content} = reading.rects;
  if (overlay == null) {
    fail(`no ${part}`);
    return;
  }
  const rtl = reading.textarea.direction === 'rtl';
  if (part === 'counter') {
    if (overlay.top < content.bottom - 0.5) {
      fail(
        `counter top ${overlay.top} is above the text's end ${content.bottom}`,
      );
    }
    const endGap = rtl
      ? overlay.left - content.left
      : content.right - overlay.right;
    if (Math.abs(endGap) > 1) {
      fail(`counter sits ${endGap}px from the text's inline end`);
    }
    return;
  }
  const atStart = part === 'startIcon';
  const onLeft = atStart !== rtl;
  if (onLeft && overlay.right > content.left + 0.5) {
    fail(
      `${part} right ${overlay.right} overlaps the text from ${content.left}`,
    );
  }
  if (!onLeft && overlay.left < content.right - 0.5) {
    fail(`${part} left ${overlay.left} overlaps the text to ${content.right}`);
  }
}

const checks: Check[] = [
  {
    name: 'rest',
    story: 'default',
    verify: (reading, fail) => {
      same(fail, 'rows', reading.textarea.rows, 3);
      same(fail, 'resize', reading.textarea.resize, 'vertical');
      same(
        fail,
        'font size',
        reading.textarea.fontSize,
        reading.theme.bodySize,
      );
      same(
        fail,
        'line height',
        reading.textarea.lineHeight,
        reading.theme.bodyLeading,
      );
      same(fail, 'data-size', reading.targets.size, 'md');
      const lines = Math.round(
        (reading.rects.content.bottom - reading.rects.content.top) /
          parseFloat(reading.textarea.lineHeight),
      );
      same(fail, 'visible lines', lines, 3);
    },
  },
  {
    name: 'size-variants',
    story: 'size-variants',
    verify: (_reading, fail, sizes) => {
      const [sm, md, lg] = sizes;
      same(fail, 'sizes', sizes.map(item => item.size).join(','), 'sm,md,lg');
      if (sm == null || md == null || lg == null) {
        return;
      }
      same(
        fail,
        'sm and md share the block-start inset',
        sm.blockStart,
        md.blockStart,
      );
      same(
        fail,
        'sm and md share the block-end inset',
        sm.blockEnd,
        md.blockEnd,
      );
      if (!(parseFloat(lg.blockEnd) > parseFloat(md.blockEnd))) {
        fail(
          `lg block-end padding ${lg.blockEnd} is not above md ${md.blockEnd}`,
        );
      }
      if (!(parseFloat(lg.blockStart) > parseFloat(md.blockStart))) {
        fail(
          `lg block padding ${lg.blockStart} is not above md ${md.blockStart}`,
        );
      }
    },
  },
  {
    name: 'start-icon',
    story: 'with-start-icon',
    verify: (reading, fail) => clearOfText(reading, 'startIcon', fail),
  },
  {
    name: 'busy-with-status',
    story: 'loading-with-status',
    verify: (reading, fail) => {
      same(fail, 'aria-busy', reading.textarea.ariaBusy, 'true');
      same(fail, 'aria-invalid', reading.textarea.ariaInvalid, 'true');
      same(fail, 'data-status', reading.targets.status, 'error');
      clearOfText(reading, 'endSlot', fail);
    },
  },
  {
    name: 'counter-over-limit',
    story: 'max-length-over-limit',
    verify: (reading, fail) => {
      clearOfText(reading, 'counter', fail);
      counterStrip(reading, fail);
      same(fail, 'aria-invalid', reading.textarea.ariaInvalid, 'true');
      same(fail, 'warning icon', reading.counter?.hasIcon, true);
      same(
        fail,
        'counter color',
        reading.counter?.color,
        reading.theme.errorText,
      );
    },
  },
  {
    name: 'counter-under-limit',
    story: 'max-length-with-value',
    verify: (reading, fail) => {
      clearOfText(reading, 'counter', fail);
      counterStrip(reading, fail);
      same(fail, 'aria-invalid', reading.textarea.ariaInvalid, null);
      same(fail, 'warning icon', reading.counter?.hasIcon, false);
      same(
        fail,
        'counter color',
        reading.counter?.color,
        reading.theme.secondaryText,
      );
    },
  },
  {
    name: 'strip-scrolled',
    story: 'max-length-with-value',
    interact: async page => {
      await page
        .locator('.astryx-text-area-control')
        .first()
        .fill(
          'A long note that runs past three rows of the field. '.repeat(30),
        );
      await page.waitForFunction(() => {
        const control = document.querySelector('.astryx-text-area-control');
        return control != null && control.scrollHeight > control.clientHeight;
      });
    },
    verify: (reading, fail) => {
      counterStrip(reading, fail);
      same(fail, 'the value scrolls', reading.strip?.scrolls, true);
      same(
        fail,
        'strip hides the bottom padding at top, middle and end',
        reading.strip?.covered,
        'top,middle,end',
      );
    },
  },
  {
    name: 'disabled-keyboard',
    story: 'disabled',
    interact: async page => {
      await page.keyboard.press('Tab');
    },
    verify: (reading, fail) => {
      same(fail, 'aria-disabled', reading.textarea.ariaDisabled, 'true');
      same(fail, 'read-only', reading.textarea.readOnly, true);
      same(fail, 'name', reading.textarea.name, null);
      same(fail, 'keyboard focus', reading.activeIsTextarea, true);
      same(fail, 'data-disabled', reading.targets.disabled, 'disabled');
      if (reading.container.boxShadow === 'none') {
        fail('no focus ring on the disabled field under keyboard focus');
      }
    },
  },
  {
    name: 'read-only',
    story: 'read-only',
    verify: (reading, fail) => {
      same(fail, 'read-only', reading.textarea.readOnly, true);
      same(fail, 'aria-disabled', reading.textarea.ariaDisabled, null);
      same(fail, 'opacity', reading.container.opacity, '1');
      same(fail, 'data-readonly', reading.targets.readonly, 'readonly');
    },
  },
  {
    name: 'error-status',
    story: 'error-status',
    verify: (reading, fail) => {
      same(fail, 'aria-invalid', reading.textarea.ariaInvalid, 'true');
      same(fail, 'data-status', reading.targets.status, 'error');
      clearOfText(reading, 'endSlot', fail);
    },
  },
];

type Run = {check: Check; mode: Mode; direction: Direction; touch: boolean};

const RTL = new Set([
  'start-icon',
  'busy-with-status',
  'counter-over-limit',
  'strip-scrolled',
]);

const runs: Run[] = [
  // Color mode changes none of the geometry, padding, text or ARIA these
  // checks read, so each runs in light; the counter checks, which compare
  // the counter color with the theme's own, run in dark too.
  ...checks.flatMap(check =>
    (check.name.startsWith('counter-')
      ? (['light', 'dark'] as const)
      : (['light'] as const)
    ).map(mode => ({
      check,
      mode,
      direction: 'ltr' as const,
      touch: false,
    })),
  ),
  ...checks
    .filter(check => RTL.has(check.name))
    .map(check => ({
      check,
      mode: 'light' as const,
      direction: 'rtl' as const,
      touch: false,
    })),
  {
    check: {...checks[0], viewport: TOUCH},
    mode: 'light',
    direction: 'ltr',
    touch: true,
  },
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
      await page.goto(storyUrl(run.check.story, run.mode, run.direction), {
        waitUntil: 'load',
      });
      await page.locator('.astryx-text-area-control').first().waitFor();
      await settle(page);

      const failures: string[] = [];
      const fail = (message: string) => failures.push(message);
      const sensors = await page.evaluate(() => ({
        theme: document
          .querySelector('[data-astryx-theme]')
          ?.getAttribute('data-astryx-theme'),
        mode: document.documentElement.getAttribute('data-theme'),
        direction: getComputedStyle(
          document.querySelector('.astryx-text-area-control') ?? document.body,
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

      await run.check.interact?.(page);
      await settle(page);
      const reading = await readField(page);
      const sizes = await readSizes(page);
      run.check.verify(reading, fail, sizes);
      const shot = await page.screenshot({animations: 'disabled'});
      const frame = `${key}.png`;
      fs.writeFileSync(path.join(OUTPUT, frame), shot);
      if (pageErrors.length > 0) {
        fail(`page errors: ${pageErrors.join(' | ')}`);
      }

      const receipt = {
        component: 'TextArea',
        build: storybookSha,
        checkout: checkoutSha,
        story: `core-textarea--${run.check.story}`,
        mode: run.mode,
        direction: run.direction,
        pointer: run.touch ? 'touch' : 'fine',
        viewport,
        sensors,
        pageErrors,
        frames: [
          {
            name: frame,
            sha256: createHash('sha256').update(shot).digest('hex'),
          },
        ],
        observed: {reading, sizes},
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
