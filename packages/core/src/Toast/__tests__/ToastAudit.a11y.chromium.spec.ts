// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit Toast

/**
 * @file ToastAudit.a11y.chromium.spec.ts
 * @input Exact-head Core/Toast stories across themes, modes, direction,
 *   reduced motion, a touch screen and a 320 px viewport
 * @output Screenshots and fail-closed sensor receipts for the Toast
 *   whole-component audit: the card's target and type, the stack order, gap
 *   and corner, the notifications landmark, no live role on a card, the
 *   dismiss button's name, target and box, text and icon contrast, F6 entry
 *   and the focus handoff on dismissal
 * @position Component-owned audit evidence; CI runs it only for a Toast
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

const OUTPUT = path.resolve('test-results/toast-audit-evidence');
const WIDE = {width: 800, height: 600};
const PHONE = {width: 390, height: 844};
const NARROW = {width: 320, height: 640};

type Mode = 'light' | 'dark';
type Theme = 'neutral' | 'gothic' | 'y2k';
type Direction = 'ltr' | 'rtl';
/**
 * What the check does: raise toasts by pressing the story's buttons, then
 * rest, enter the newest toast with F6, or enter it with F6 and dismiss it.
 */
type Action = 'rest' | 'f6' | 'f6-dismiss';

type AuditCase = {
  key: string;
  story: string;
  /** The story buttons the check presses, in order, to raise toasts. */
  raise: string[];
  mode: Mode;
  theme: Theme;
  direction: Direction;
  isTouch: boolean;
  isReducedMotion: boolean;
  viewport: {width: number; height: number};
  action: Action;
  /** Card types expected after the action, from the top of the stack down. */
  types: ('info' | 'error')[];
  /** The visible body text of each card, from the top of the stack down. */
  bodies: string[];
  /** Whether the cards sit in a toast viewport the story renders in place. */
  isViewportStory: boolean;
};

const cases: AuditCase[] = [];
function add(
  story: string,
  raise: string[],
  types: ('info' | 'error')[],
  bodies: string[],
  options: Partial<
    Omit<AuditCase, 'story' | 'raise' | 'types' | 'bodies' | 'key'>
  > & {modes?: Mode[]; label?: string} = {},
) {
  const theme = options.theme ?? 'neutral';
  const direction = options.direction ?? 'ltr';
  const isTouch = options.isTouch ?? false;
  const isReducedMotion = options.isReducedMotion ?? true;
  const viewport = options.viewport ?? (isTouch ? PHONE : WIDE);
  const action = options.action ?? 'rest';
  for (const mode of options.modes ?? ['light', 'dark']) {
    const parts = [story, options.label ?? '', action === 'rest' ? '' : action];
    if (isTouch) {
      parts.push('touch');
    }
    if (viewport === NARROW) {
      parts.push('320');
    }
    if (!isReducedMotion) {
      parts.push('motion');
    }
    parts.push(theme);
    if (direction === 'rtl') {
      parts.push('rtl');
    }
    cases.push({
      key: `${parts.filter(Boolean).join('-')}-${mode}`,
      story,
      raise,
      mode,
      theme,
      direction,
      isTouch,
      isReducedMotion,
      viewport,
      action,
      types,
      bodies,
      isViewportStory: options.isViewportStory ?? true,
    });
  }
}

const TYPES_BODIES = [
  'This is a info notification.',
  'This is a error notification.',
];
add('types', ['info', 'error'], ['info', 'error'], TYPES_BODIES);
add('types', ['info', 'error'], ['info', 'error'], TYPES_BODIES, {
  theme: 'gothic',
  modes: ['light'],
});
add('types', ['info', 'error'], ['info', 'error'], TYPES_BODIES, {
  theme: 'y2k',
  modes: ['light'],
});
// The story's own viewport sits inside the right-to-left region; the
// provider's viewport sits outside it and keeps the page's direction.
add(
  'logical-placement',
  ['Show toast'],
  ['info'],
  ['Placement follows the document direction.'],
  {direction: 'rtl', modes: ['light']},
);
add('types', ['info', 'error'], ['info', 'error'], TYPES_BODIES, {
  isReducedMotion: false,
  modes: ['light'],
});
add('types', ['info', 'error'], ['info', 'error'], TYPES_BODIES, {
  isTouch: true,
  modes: ['light'],
});
add('types', ['info'], ['info'], [TYPES_BODIES[0]], {
  action: 'f6',
  modes: ['light'],
});
add('types', ['info'], [], [], {
  action: 'f6-dismiss',
  modes: ['light'],
});
add('with-action', ['With button'], ['info'], ['Item deleted'], {
  modes: ['light'],
});
add(
  'narrow-layout-reference',
  [],
  ['info'],
  ['Arbeitsbereichsbenachrichtigungseinstellungen gespeichert'],
  {viewport: NARROW, modes: ['light', 'dark'], isViewportStory: false},
);

test.describe.configure({retries: 0});
let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

function storyUrl(item: AuditCase) {
  return `${server.origin}/iframe.html?id=core-toast--${item.story}&viewMode=story&globals=colorMode:${item.mode};astryxTheme:${item.theme};direction:${item.direction}`;
}

async function settle(page: Page, isReducedMotion: boolean) {
  // holdMotionStill also emulates reduced motion, so a motion case skips it
  // and the screenshot stops animations instead.
  if (isReducedMotion) {
    await holdMotionStill(page);
  }
  await page.evaluate(async () => document.fonts.ready);
  // With motion on, let the entrance finish before the check measures.
  await page.evaluate(async () => {
    await Promise.all(document.getAnimations().map(async a => a.finished));
  });
  await page.evaluate(
    async () =>
      new Promise<void>(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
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
    function backdrop(element: Element | null): RGBA {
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
    function contrast(foreground: string, element: Element | null) {
      const fg = parse(foreground);
      if (fg == null) {
        return null;
      }
      const bg = backdrop(element);
      const top = fg.a < 1 ? over(fg, bg) : fg;
      const [high, low] = [luminance(top), luminance(bg)].sort((x, y) => y - x);
      return round((high + 0.05) / (low + 0.05));
    }
    function box(element: Element) {
      const rect = element.getBoundingClientRect();
      return {
        x: round(rect.x),
        y: round(rect.y),
        width: round(rect.width),
        height: round(rect.height),
      };
    }
    const cards = Array.from(document.querySelectorAll('.astryx-toast'))
      .filter(card => {
        const rect = card.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      })
      .map(card => {
        const close = card.querySelector('.astryx-toast-close');
        const icon = close?.querySelector('svg') ?? null;
        // A Button keeps an empty status region for its own loading state
        // (component:Button AR4). A region that holds the card's words is
        // what FR9 rules out.
        const live = Array.from(
          card.querySelectorAll(
            '[aria-live], [role="status"], [role="alert"], [role="log"]',
          ),
        ).find(region => (region.textContent ?? '').trim() !== '');
        const textNode = Array.from(card.querySelectorAll('*')).find(
          element =>
            element.children.length === 0 &&
            (element.textContent ?? '').trim() !== '' &&
            element.closest('button, a') == null,
        );
        return {
          type: card.getAttribute('data-type'),
          role: card.getAttribute('role'),
          ariaLive: card.getAttribute('aria-live'),
          liveInside: live == null ? null : live.outerHTML.slice(0, 120),
          emptyLiveRegions: card.querySelectorAll(
            '[aria-live], [role="status"], [role="alert"], [role="log"]',
          ).length,
          body:
            textNode == null
              ? null
              : (textNode.textContent ?? '').replace(/\s+/g, ' ').trim(),
          bodyColor: textNode == null ? null : getComputedStyle(textNode).color,
          bodyRatio:
            textNode == null
              ? null
              : contrast(getComputedStyle(textNode).color, textNode),
          bodyFontSize:
            textNode == null ? null : getComputedStyle(textNode).fontSize,
          surface: getComputedStyle(card).backgroundColor,
          box: box(card),
          close:
            close == null
              ? null
              : {
                  name: close.getAttribute('aria-label'),
                  box: box(close),
                  iconRatio:
                    icon == null
                      ? null
                      : contrast(getComputedStyle(icon).color, close),
                },
        };
      });
    const regions = Array.from(
      document.querySelectorAll('[role="region"]'),
    ).filter(region => region.querySelector('.astryx-toast') != null);
    const region = regions[0] ?? null;
    const active = document.activeElement;
    const scope = document.querySelector('#storybook-root') as HTMLElement;
    return {
      theme: document
        .querySelector('[data-astryx-theme]')
        ?.getAttribute('data-astryx-theme'),
      mode: document.documentElement.getAttribute('data-theme'),
      direction: getComputedStyle(scope.querySelector('div[dir]') ?? scope)
        .direction,
      viewport: {width: innerWidth, height: innerHeight},
      dpr: devicePixelRatio,
      coarse: matchMedia('(pointer: coarse)').matches,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      fonts: document.fonts.status,
      storybookError:
        document.querySelector('.sb-show-errordisplay') != null ||
        document.body.classList.contains('sb-show-errordisplay'),
      documentOverflow: round(
        document.documentElement.scrollWidth - innerWidth,
      ),
      cards,
      landmarks: regions.length,
      // Counts every Notifications landmark, empty or not, so a landmark
      // left behind after the last dismissal shows.
      namedLandmarks: document.querySelectorAll(
        '[role="region"][aria-label="Notifications"]',
      ).length,
      region:
        region == null
          ? null
          : {
              name: region.getAttribute('aria-label'),
              ariaModal: region.getAttribute('aria-modal'),
              box: box(region),
            },
      focused:
        active == null || active === document.body
          ? null
          : {
              tag: active.tagName.toLowerCase(),
              name:
                active.getAttribute('aria-label') ??
                (active.textContent ?? '').trim().slice(0, 60),
              inToast: active.closest('.astryx-toast') != null,
              matchesFocusVisible: active.matches(':focus-visible'),
              outlineStyle: getComputedStyle(active).outlineStyle,
              outlineWidth: getComputedStyle(active).outlineWidth,
              boxShadow: getComputedStyle(active).boxShadow,
            },
    };
  });
}

test.beforeAll(async () => {
  // A failed case restarts the worker and runs this hook again, so it keeps
  // the receipts that earlier cases wrote.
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
      reducedMotion: item.isReducedMotion ? 'reduce' : 'no-preference',
      hasTouch: item.isTouch,
      isMobile: item.isTouch,
      locale: 'en-US',
    });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(String(error)));
    await page.goto(storyUrl(item), {waitUntil: 'networkidle'});
    await page.locator('#storybook-root *').first().waitFor();
    await settle(page, item.isReducedMotion);

    let trigger: string | null = null;
    for (const label of item.raise) {
      const button = page.getByRole('button', {name: label, exact: true});
      if (item.isTouch) {
        await button.tap();
      } else {
        await button.click();
      }
      trigger = label;
    }
    if (item.bodies.length > 0 || item.action !== 'rest') {
      await expect(page.locator('.astryx-toast').first()).toBeVisible();
    }
    if (item.action === 'f6' || item.action === 'f6-dismiss') {
      await page.keyboard.press('F6');
      await expect(page.locator('.astryx-toast button').first()).toBeFocused();
      if (item.action === 'f6-dismiss') {
        await page.keyboard.press('Enter');
        await expect(page.locator('.astryx-toast')).toHaveCount(0);
      }
    }
    await settle(page, item.isReducedMotion);
    const observed = await observe(page);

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
    check(
      observed.reducedMotion === item.isReducedMotion,
      `reduced motion ${observed.reducedMotion}`,
    );
    check(
      observed.coarse === item.isTouch,
      `coarse pointer ${observed.coarse}, expected ${item.isTouch}`,
    );
    check(observed.fonts === 'loaded', `fonts ${observed.fonts}`);
    check(
      observed.documentOverflow <= 0,
      `document scrolls sideways by ${observed.documentOverflow}px`,
    );
    check(
      observed.cards.length === item.types.length,
      `${observed.cards.length} cards, expected ${item.types.length}`,
    );
    observed.cards.forEach((card, index) => {
      const where = `card ${index}`;
      // FR1: the card carries the toast target and its type.
      check(
        card.type === item.types[index],
        `${where} type ${card.type}, expected ${item.types[index]}`,
      );
      check(
        card.body === item.bodies[index],
        `${where} body ${JSON.stringify(card.body)}, expected ${JSON.stringify(item.bodies[index])}`,
      );
      // FR9: the card never holds a live role.
      check(
        card.role == null && card.ariaLive == null && card.liveInside == null,
        `${where} live role ${card.role} ${card.ariaLive} ${card.liveInside}`,
      );
      // FR14: text reads at 4.5:1 on the card (WCAG 2.2 1.4.3).
      check(
        (card.bodyRatio ?? 0) >= 4.5,
        `${where} text contrast ${card.bodyRatio}:1`,
      );
      // FR1, FR15: the dismiss button, named, on its target, in the card's
      // text color.
      check(card.close != null, `${where} has no dismiss button`);
      check(
        card.close?.name === 'Dismiss notification',
        `${where} dismiss name ${card.close?.name}`,
      );
      // The close glyph is meaningful: 3:1 (WCAG 2.2 1.4.11).
      check(
        (card.close?.iconRatio ?? 0) >= 3,
        `${where} close glyph contrast ${card.close?.iconRatio}:1`,
      );
      // WCAG 2.2 2.5.8: a 24 px square fits the target.
      check(
        (card.close?.box.width ?? 0) >= 24 &&
          (card.close?.box.height ?? 0) >= 24,
        `${where} dismiss button is ${card.close?.box.width}x${card.close?.box.height}`,
      );
    });
    if (item.isViewportStory && item.types.length > 0) {
      // FR11: one notifications landmark, not modal, while a toast shows.
      check(observed.landmarks === 1, `${observed.landmarks} landmarks`);
      check(
        observed.region?.name === 'Notifications',
        `landmark name ${observed.region?.name}`,
      );
      check(
        observed.region?.ariaModal == null,
        `landmark aria-modal ${observed.region?.ariaModal}`,
      );
      // FR6: bottomEnd stacks newest nearest the bottom edge, at the inline
      // end of the region's direction. The 8 px gap and 16 px gutter are the
      // neutral theme's spacing steps; another theme scales them.
      const boxes = observed.cards.map(card => card.box);
      const isNeutral = item.theme === 'neutral';
      for (let index = 1; index < boxes.length; index++) {
        const gap =
          boxes[index].y - (boxes[index - 1].y + boxes[index - 1].height);
        check(
          !isNeutral || Math.abs(gap - 8) <= 0.5,
          `gap above card ${index} is ${gap}px`,
        );
      }
      const last = boxes.at(-1);
      if (last != null) {
        const bottomGap = observed.viewport.height - (last.y + last.height);
        check(
          !isNeutral || Math.abs(bottomGap - 16) <= 0.5,
          `bottom gutter ${bottomGap}px, expected 16px`,
        );
        const startGap =
          item.direction === 'rtl'
            ? last.x
            : observed.viewport.width - (last.x + last.width);
        check(
          startGap <= observed.viewport.width - last.width - startGap,
          `card sits ${startGap}px from the inline end, nearer the start`,
        );
      }
    }
    if (item.action === 'f6') {
      // FR10: F6 moves focus into the newest toast, with a visible ring.
      check(observed.focused?.inToast === true, 'F6 left focus outside');
      check(
        observed.focused?.matchesFocusVisible === true,
        'F6 focus does not match :focus-visible',
      );
      check(
        (observed.focused?.outlineStyle !== 'none' &&
          Number.parseFloat(observed.focused?.outlineWidth ?? '0') > 0) ||
          (observed.focused?.boxShadow ?? 'none') !== 'none',
        'F6 focus paints no indicator',
      );
    }
    if (item.action === 'f6-dismiss') {
      // FR10: dismissing the last toast returns focus where it was.
      check(
        observed.namedLandmarks === 0,
        `${observed.namedLandmarks} Notifications landmarks remain`,
      );
      check(
        observed.focused?.name === trigger,
        `focus after dismissal on ${JSON.stringify(observed.focused)}, expected the ${trigger} button`,
      );
    }

    const png = await page.screenshot({animations: 'disabled'});
    check(png.length > 1000, 'screenshot is empty');
    const image = `${item.key}.png`;
    const receipt = {
      schemaVersion: 1,
      expected: {
        build: checkoutSha,
        storyId: `core-toast--${item.story}`,
        raise: item.raise,
        mode: item.mode,
        theme: item.theme,
        direction: item.direction,
        isTouch: item.isTouch,
        isReducedMotion: item.isReducedMotion,
        viewport: item.viewport,
        action: item.action,
        types: item.types,
        bodies: item.bodies,
      },
      observed: {build: storybookSha, ...observed, pageErrors},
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
