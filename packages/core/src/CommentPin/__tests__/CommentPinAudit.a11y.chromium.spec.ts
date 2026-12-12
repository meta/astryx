// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit CommentPin

/**
 * @file CommentPinAudit.a11y.chromium.spec.ts
 * @input Exact-head CommentPin stories: the state matrix, the size matrix and
 *   the placement story, in light and dark and both directions
 * @output Screenshots and fail-closed sensor receipts for the CommentPin
 *   whole-component audit
 * @position Component-owned browser evidence for the CommentPin audit; CI
 *   runs it only for a CommentPin audit pull request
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

const EVIDENCE = path.resolve('test-results/comment-pin-audit-evidence');
const STORIES = {
  matrix: 'core-commentpin--state-matrix',
  forced: 'core-commentpin--state-matrix',
  interaction: 'core-commentpin--state-matrix',
  sizes: 'core-commentpin--sizes',
  placement: 'core-commentpin--over-content-and-in-margin',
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
  /** The system color scheme, when it differs from the page's color mode. */
  systemScheme?: Mode;
  run: (page: Page, check: Check, frame: FrameSink) => Promise<void>;
};

const DESKTOP = {width: 900, height: 900};

// The stories' avatar photos and backdrop photo are remote. Each is replaced
// by a local picture, so every frame is the same on every run and every
// participant shows a face.
const FACE_FILLS = ['#8a5a44', '#4f6d8f', '#6b8f4f', '#8f4f7a', '#8f7a4f'];
function face(seed: number) {
  const fill = FACE_FILLS[seed % FACE_FILLS.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" fill="${fill}"/><circle cx="40" cy="31" r="15" fill="#f1dcc4"/><rect x="16" y="52" width="48" height="28" rx="14" fill="#f1dcc4"/></svg>`;
}
const PHOTO = `<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="600" viewBox="0 0 1040 600"><rect width="1040" height="600" fill="#5b7f6a"/><rect x="0" y="390" width="1040" height="210" fill="#3d5a48"/><circle cx="780" cy="160" r="90" fill="#e9d8a6"/></svg>`;
/** WCAG 2.2 1.4.3 normal text contrast. */
const TEXT_CONTRAST = 4.5;
/** WCAG 2.2 1.4.11 non-text contrast. */
const NON_TEXT_CONTRAST = 3;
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
    const root = document.querySelector('#storybook-root .astryx-comment-pin');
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
 * Every pin in the story root: semantics, reflected state, box, corners,
 * padding, paint, its parts' boxes, and the tokens and backdrop it composites
 * over.
 */
async function readPins(page: Page) {
  return page.evaluate(() => {
    const probe = (host: Element, property: string, value: string) => {
      const span = document.createElement('span');
      span.style.setProperty(property, value);
      host.appendChild(span);
      const resolved = getComputedStyle(span).getPropertyValue(property);
      span.remove();
      return resolved;
    };
    const backdrop = (element: Element) => {
      for (
        let node: Element | null = element.parentElement;
        node != null;
        node = node.parentElement
      ) {
        const color = getComputedStyle(node).backgroundColor;
        if (!color.endsWith(', 0)') && color !== 'transparent') {
          return color;
        }
      }
      // Forced colors paint the page with Canvas behind a transparent body.
      return probe(element, 'color', 'Canvas');
    };
    const box = (element: Element | null) => {
      if (element == null) {
        return null;
      }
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
    // A grouped face draws AvatarGroup's surface ring as its border; the
    // participant circle is the box inside it.
    const innerBox = (element: Element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const top = parseFloat(style.borderTopWidth);
      const right = parseFloat(style.borderRightWidth);
      const bottom = parseFloat(style.borderBottomWidth);
      const left = parseFloat(style.borderLeftWidth);
      return {
        left: rect.left + left,
        right: rect.right - right,
        top: rect.top + top,
        bottom: rect.bottom - bottom,
        width: rect.width - left - right,
        height: rect.height - top - bottom,
      };
    };
    return Array.from(
      document.querySelectorAll<HTMLButtonElement>(
        '#storybook-root .astryx-comment-pin',
      ),
    ).map(pin => {
      const style = getComputedStyle(pin);
      const faces = Array.from(
        pin.querySelectorAll<HTMLElement>(
          '.astryx-avatar, .astryx-avatar-group-overflow',
        ),
      ).filter(face => face.parentElement?.closest('.astryx-avatar') == null);
      const count = Array.from(pin.querySelectorAll('span')).find(
        span =>
          span.children.length === 0 && /^\d+$/.test(span.textContent ?? ''),
      );
      const dot = pin.querySelector<HTMLElement>('.astryx-status-dot');
      return {
        label: pin.getAttribute('aria-label'),
        tag: pin.tagName,
        type: pin.getAttribute('type'),
        tabIndex: pin.tabIndex,
        disabledAttribute: pin.hasAttribute('disabled'),
        ariaDisabled: pin.getAttribute('aria-disabled'),
        ariaPressed: pin.getAttribute('aria-pressed'),
        ariaExpanded: pin.getAttribute('aria-expanded'),
        ariaControls: pin.getAttribute('aria-controls'),
        focused: document.activeElement === pin,
        focusVisible: pin.matches(':focus-visible'),
        data: {
          size: pin.getAttribute('data-size'),
          grouped: pin.getAttribute('data-grouped'),
          unread: pin.getAttribute('data-unread'),
          highlighted: pin.getAttribute('data-highlighted'),
          disabled: pin.getAttribute('data-disabled'),
        },
        exposedChildren: Array.from(pin.children).filter(
          child => child.getAttribute('aria-hidden') !== 'true',
        ).length,
        box: box(pin),
        direction: style.direction,
        corners: {
          startStart: style.borderStartStartRadius,
          startEnd: style.borderStartEndRadius,
          endStart: style.borderEndStartRadius,
          endEnd: style.borderEndEndRadius,
        },
        padding: {
          top: parseFloat(style.paddingTop),
          bottom: parseFloat(style.paddingBottom),
          inlineStart: parseFloat(style.paddingInlineStart),
          inlineEnd: parseFloat(style.paddingInlineEnd),
        },
        borderWidth: parseFloat(style.borderTopWidth),
        borderColor: style.borderTopColor,
        minWidth: style.minWidth,
        transformOrigin: style.transformOrigin,
        background: style.backgroundColor,
        backgroundImage: style.backgroundImage,
        color: style.color,
        opacity: style.opacity,
        boxShadow: style.boxShadow,
        outline: {
          style: style.outlineStyle,
          width: parseFloat(style.outlineWidth),
          offset: parseFloat(style.outlineOffset),
          color: style.outlineColor,
        },
        expected: {
          accent: probe(pin, 'color', 'var(--color-accent)'),
          popover: probe(pin, 'color', 'var(--color-background-popover)'),
          textSecondary: probe(pin, 'color', 'var(--color-text-secondary)'),
          highlight: probe(pin, 'color', 'Highlight'),
          focusOutline: probe(pin, 'color', 'var(--focus-outline-color)'),
          highlightText: probe(pin, 'color', 'HighlightText'),
          spacing1: parseFloat(
            probe(pin, 'padding-left', 'var(--spacing-1)') || '0',
          ),
        },
        backdrop: backdrop(pin),
        faces: faces.map(face => ({
          kind: face.classList.contains('astryx-avatar-group-overflow')
            ? 'overflow'
            : 'avatar',
          box: innerBox(face),
        })),
        count:
          count == null
            ? null
            : {
                text: count.textContent,
                color: getComputedStyle(count).color,
                box: box(count),
              },
        dot:
          dot == null
            ? null
            : {
                variant: dot.getAttribute('data-variant'),
                background: getComputedStyle(dot).backgroundColor,
                ring: {
                  style: getComputedStyle(dot).outlineStyle,
                  width: parseFloat(getComputedStyle(dot).outlineWidth),
                  color: getComputedStyle(dot).outlineColor,
                },
                box: box(dot),
              },
        trailing: box(pin.querySelector(':scope > span + span')),
      };
    });
  });
}

type Pin = Awaited<ReturnType<typeof readPins>>[number];

/** Chromium's own accessibility tree: each exposed node's role and name. */
async function readAxTree(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  try {
    const {nodes} = (await cdp.send('Accessibility.getFullAXTree')) as {
      nodes: {
        nodeId: string;
        ignored: boolean;
        role?: {value?: string};
        name?: {value?: string};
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

const near = (a: number, b: number, tolerance = EPSILON) =>
  Math.abs(a - b) <= tolerance;

/** The inline-start and inline-end edges of a box in its direction. */
function inlineEdges(
  direction: string,
  rect: {left: number; right: number},
): [number, number] {
  return direction === 'rtl'
    ? [rect.right, rect.left]
    : [rect.left, rect.right];
}

/** The pin geometry FR8 and FR11 promise for `height` and `face`. */
function checkGeometry(
  check: Check,
  pin: Pin,
  what: string,
  height: number,
  face: number,
) {
  const rect = pin.box;
  if (rect == null) {
    check(false, `${what}: no box`);
    return;
  }
  check(near(rect.height, height), `${what}: height ${rect.height}`);
  check(rect.width >= height - EPSILON, `${what}: width ${rect.width}`);
  check(
    pin.corners.endStart === '2px',
    `${what}: bottom-start corner ${pin.corners.endStart}`,
  );
  for (const [name, value] of [
    ['start-start', pin.corners.startStart],
    ['start-end', pin.corners.startEnd],
    ['end-end', pin.corners.endEnd],
  ] as const) {
    check(
      near(parseFloat(value), height / 2),
      `${what}: ${name} corner ${value}`,
    );
  }
  // Padding plus border centers one face in the height (FR11).
  const inset = (height - face) / 2;
  const edge = pin.padding.top + pin.borderWidth;
  check(near(edge, inset), `${what}: block inset ${edge}, want ${inset}`);
  check(
    near(pin.padding.top, pin.padding.bottom) &&
      near(pin.padding.top, pin.padding.inlineStart) &&
      near(pin.padding.top, pin.padding.inlineEnd),
    `${what}: padding ${JSON.stringify(pin.padding)}`,
  );
  const first = pin.faces.find(item => item.kind === 'avatar')?.box;
  if (first == null) {
    check(false, `${what}: no participant`);
    return;
  }
  check(
    near(first.width, face) && near(first.height, face),
    `${what}: face ${first.width}x${first.height}, want ${face}`,
  );
  check(
    near(first.top - rect.top, inset),
    `${what}: face top inset ${first.top - rect.top}`,
  );
  const [pinStart, pinEnd] = inlineEdges(pin.direction, rect);
  const [faceStart] = inlineEdges(pin.direction, first);
  check(
    near(Math.abs(faceStart - pinStart), inset),
    `${what}: face start inset ${Math.abs(faceStart - pinStart)}`,
  );
  if (pin.trailing != null) {
    // The trailing count or dot keeps --spacing-1 more than the inset from
    // the end edge.
    const [, trailingEnd] = inlineEdges(pin.direction, pin.trailing);
    const last = [pin.count?.box, pin.dot?.box].filter(
      (item): item is NonNullable<typeof item> => item != null,
    );
    const lastEnd = Math.max(
      ...last.map(item =>
        Math.abs(inlineEdges(pin.direction, item)[1] - pinStart),
      ),
    );
    check(
      near(
        Math.abs(pinEnd - pinStart) - lastEnd,
        inset + pin.expected.spacing1,
      ),
      `${what}: end gap ${Math.abs(pinEnd - pinStart) - lastEnd}, want ${
        inset + pin.expected.spacing1
      } (trailing end ${trailingEnd})`,
    );
  }
}

type Expected = {
  label: string;
  grouped?: boolean;
  unread?: boolean;
  highlighted?: boolean;
  disabled?: boolean;
  faces: number;
  overflow?: boolean;
  count?: string;
};

/** The StateMatrix story's pins, in order. */
const MATRIX: ReadonlyArray<Expected> = [
  {label: 'Open annotation from Ada', faces: 1},
  {label: 'Current annotation from Ada', highlighted: true, faces: 1},
  {label: 'Focused current annotation from Ada', highlighted: true, faces: 1},
  {
    label: 'Open 4 grouped annotations from Ada and Lin',
    grouped: true,
    faces: 2,
    count: '4',
  },
  {
    label: 'Current group of 12 annotations from Ada, Lin, and Mira',
    grouped: true,
    highlighted: true,
    faces: 3,
    count: '12',
  },
  {
    label: 'Open 8 grouped annotations from Ada, Lin, and 3 others',
    grouped: true,
    faces: 3,
    overflow: true,
    count: '8',
  },
  {label: 'Open unread annotation from Mira', unread: true, faces: 1},
  {
    label: 'Open 8 grouped annotations from Ada, Lin, and 3 others, 3 unread',
    grouped: true,
    unread: true,
    faces: 3,
    overflow: true,
    count: '8',
  },
  {
    label: 'Pending annotation from Ada',
    highlighted: true,
    disabled: true,
    faces: 1,
  },
];

/** Semantics, reflected state and anatomy for one matrix pin (FR1–FR6, FR10, FR14, AR1–AR3). */
function checkPin(check: Check, pin: Pin, expected: Expected) {
  const what = expected.label;
  check(pin.label === expected.label, `${what}: name ${pin.label}`);
  check(
    pin.tag === 'BUTTON' && pin.type === 'button',
    `${what}: ${pin.tag} ${pin.type}`,
  );
  check(pin.tabIndex === 0, `${what}: tab index ${pin.tabIndex}`);
  check(!pin.disabledAttribute, `${what}: native disabled`);
  check(
    pin.ariaDisabled === (expected.disabled ? 'true' : null),
    `${what}: aria-disabled ${pin.ariaDisabled}`,
  );
  check(pin.ariaPressed == null, `${what}: aria-pressed ${pin.ariaPressed}`);
  check(
    pin.exposedChildren === 0,
    `${what}: ${pin.exposedChildren} exposed children`,
  );
  check(pin.data.size === 'sm', `${what}: data-size ${pin.data.size}`);
  check(
    pin.data.grouped === (expected.grouped ? 'grouped' : null),
    `${what}: data-grouped ${pin.data.grouped}`,
  );
  check(
    pin.data.unread === (expected.unread ? 'unread' : null),
    `${what}: data-unread ${pin.data.unread}`,
  );
  check(
    pin.data.highlighted === (expected.highlighted ? 'highlighted' : null),
    `${what}: data-highlighted ${pin.data.highlighted}`,
  );
  check(
    pin.data.disabled === (expected.disabled ? 'disabled' : null),
    `${what}: data-disabled ${pin.data.disabled}`,
  );
  check(
    pin.faces.length === expected.faces,
    `${what}: ${pin.faces.length} circles`,
  );
  check(
    pin.faces.some(face => face.kind === 'overflow') ===
      Boolean(expected.overflow),
    `${what}: overflow ${JSON.stringify(pin.faces.map(face => face.kind))}`,
  );
  check(
    (pin.count?.text ?? null) === (expected.count ?? null),
    `${what}: count ${pin.count?.text}`,
  );
  check(
    (pin.dot != null) === Boolean(expected.unread),
    `${what}: unread dot ${pin.dot != null}`,
  );
  if (pin.dot != null && pin.count?.box != null && pin.dot.box != null) {
    // The dot follows the total in reading order.
    const [, countEnd] = inlineEdges(pin.direction, pin.count.box);
    const [dotStart] = inlineEdges(pin.direction, pin.dot.box);
    check(
      pin.direction === 'rtl' ? dotStart <= countEnd : dotStart >= countEnd,
      `${what}: dot before the total`,
    );
  }
  checkGeometry(check, pin, what, 28, 20);
}

/**
 * The story focuses its third pin on mount, and that pin's tooltip covers the
 * pin above it. This frame blurs it, so every state shows unobstructed.
 */
async function unfocused(page: Page, frame: FrameSink, state = 'unfocused') {
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
  });
  await page
    .getByRole('tooltip')
    .first()
    .waitFor({state: 'hidden', timeout: 5_000})
    .catch(() => {});
  await settle(page);
  await frame(state, {blurred: true});
}

const cases: AuditCase[] = [];

function add(
  group: keyof typeof STORIES,
  run: AuditCase['run'],
  options: {
    directions?: ReadonlyArray<Direction>;
    forcedColors?: boolean;
    modes?: ReadonlyArray<Mode>;
    /** Run each mode again under the opposite system color scheme. */
    crossScheme?: boolean;
  } = {},
): void {
  for (const mode of options.modes ?? (['light', 'dark'] as const)) {
    for (const direction of options.directions ?? (['ltr'] as const)) {
      if (options.crossScheme) {
        const systemScheme = mode === 'light' ? 'dark' : 'light';
        cases.push({
          key: `${group}__${mode}__${direction}__${systemScheme}-palette`,
          group,
          mode,
          theme: 'neutral',
          direction,
          viewport: DESKTOP,
          forcedColors: options.forcedColors ?? false,
          systemScheme,
          run,
        });
      }
      cases.push({
        key: `${group}__${mode}__${direction}`,
        group,
        mode,
        theme: 'neutral',
        direction,
        viewport: DESKTOP,
        forcedColors: options.forcedColors ?? false,
        run,
      });
    }
  }
}

// Every state: one named button with decorative contents, its reflected
// state, its geometry, the highlight ring, the count and focus contrast, and
// the separate focus outline on the focused highlighted pin.
add(
  'matrix',
  async (page, check, frame) => {
    const pins = await readPins(page);
    check(pins.length === MATRIX.length, `${pins.length} pins`);
    MATRIX.forEach((expected, index) => {
      const pin = pins[index];
      if (pin == null) {
        return;
      }
      checkPin(check, pin, expected);
      check(
        pin.background === pin.expected.popover,
        `${expected.label}: surface ${pin.background}, token ${pin.expected.popover}`,
      );
      check(
        pin.borderColor === 'rgba(0, 0, 0, 0)',
        `${expected.label}: border ${pin.borderColor}`,
      );
      if (expected.highlighted) {
        // One solid 2px accent ring outside the pin, over its elevation (FR5).
        check(
          pin.boxShadow.startsWith(`${pin.expected.accent} 0px 0px 0px 2px`),
          `${expected.label}: highlight ${pin.boxShadow}`,
        );
        if (!expected.disabled) {
          const ratio = contrast(pin.expected.accent, pin.backdrop);
          check(
            ratio >= NON_TEXT_CONTRAST,
            `${expected.label}: ring ${ratio.toFixed(2)}:1 against ${pin.backdrop}`,
          );
        }
      } else {
        check(
          !pin.boxShadow.includes(' 0px 0px 0px 2px'),
          `${expected.label}: ring without highlight ${pin.boxShadow}`,
        );
      }
      if (pin.count != null && !expected.disabled) {
        const ratio = contrast(pin.count.color, pin.background, pin.backdrop);
        check(
          ratio >= TEXT_CONTRAST,
          `${expected.label}: count ${ratio.toFixed(2)}:1 (${pin.count.color} on ${pin.background})`,
        );
      }
      if (pin.dot != null) {
        check(
          pin.dot.variant === 'accent' &&
            pin.dot.background === pin.expected.accent,
          `${expected.label}: dot ${pin.dot.variant} ${pin.dot.background}`,
        );
      }
    });
    const focused = pins[2];
    if (focused != null) {
      check(
        focused.focused && focused.focusVisible,
        `focused pin: focused ${focused.focused}, focus-visible ${focused.focusVisible}`,
      );
      // The focus outline starts beyond the 2px ring, so the two cues stay
      // apart (FR5, AR2).
      check(
        focused.outline.style === 'solid' && focused.outline.width >= 2,
        `focused pin: outline ${JSON.stringify(focused.outline)}`,
      );
      check(
        focused.outline.offset > 2,
        `focused pin: outline offset ${focused.outline.offset}`,
      );
      // Outside forced colors the highlighted pin keeps the shared focus
      // color.
      check(
        focused.outline.color === focused.expected.focusOutline,
        `focused pin: outline ${focused.outline.color}, token ${focused.expected.focusOutline}`,
      );
      const ratio = contrast(focused.outline.color, focused.backdrop);
      check(
        ratio >= NON_TEXT_CONTRAST,
        `focused pin: outline ${ratio.toFixed(2)}:1 against ${focused.backdrop}`,
      );
    }
    const disabled = pins[8];
    if (disabled != null) {
      check(
        disabled.opacity === '0.5',
        `disabled pin: opacity ${disabled.opacity}`,
      );
    }
    const tree = await readAxTree(page);
    for (const expected of MATRIX) {
      const node = tree.find(
        item => item.role === 'button' && item.name === expected.label,
      );
      check(node != null, `accessibility tree: no button "${expected.label}"`);
      check(
        node?.exposedChildren === 0,
        `accessibility tree: "${expected.label}" exposes ${node?.exposedChildren} children`,
      );
      if (expected.disabled) {
        check(
          node?.disabled === true,
          `accessibility tree: "${expected.label}" disabled ${JSON.stringify(node?.disabled)}`,
        );
      }
    }
    const axe = await checkAxe(page, check);
    await frame('rest', {pins, tree, axe});
    await unfocused(page, frame);
  },
  {directions: ['ltr', 'rtl']},
);

// Forced colors: the highlighted pins paint the platform Highlight, a
// disabled highlighted pin keeps it, and the unread dot shows through
// StatusDot's own ring (FR5, FR10, AST-085 FR6).
add(
  'forced',
  async (page, check, frame) => {
    const pins = await readPins(page);
    check(pins.length === MATRIX.length, `${pins.length} pins`);
    MATRIX.forEach((expected, index) => {
      const pin = pins[index];
      if (pin == null) {
        return;
      }
      check(
        pin.label === expected.label,
        `forced: pin ${index} is ${pin.label}`,
      );
      check(
        (pin.dot != null) === Boolean(expected.unread),
        `${expected.label}: forced unread dot ${pin.dot != null}`,
      );
      if (expected.highlighted) {
        check(
          pin.background === pin.expected.highlight,
          `${expected.label}: forced surface ${pin.background}, Highlight ${pin.expected.highlight}`,
        );
        check(
          pin.color === pin.expected.highlightText,
          `${expected.label}: forced text ${pin.color}`,
        );
        check(
          pin.opacity === '1',
          `${expected.label}: forced opacity ${pin.opacity}`,
        );
      }
      if (pin.dot != null) {
        // StatusDot draws a forced-colors ring, so the dot shows on the
        // forced surface whatever palette the system uses (FR10).
        check(
          pin.dot.ring.style === 'solid' && pin.dot.ring.width >= 1,
          `${expected.label}: forced dot ring ${JSON.stringify(pin.dot.ring)}`,
        );
        const ratio = contrast(
          pin.dot.ring.color,
          pin.background,
          pin.backdrop,
        );
        check(
          ratio >= NON_TEXT_CONTRAST,
          `${expected.label}: forced dot ring ${ratio.toFixed(2)}:1 on ${pin.background}`,
        );
      }
    });
    // The focused pin is highlighted. Its outline is Highlight, the color the
    // browser gives an unhighlighted pin's focus outline, and keeps 3:1 on
    // the canvas whatever palette the system uses (FR5, WCAG 2.4.7).
    const focused = pins[2];
    check(
      focused?.outline.color === focused?.expected.highlight,
      `forced focused pin: outline ${focused?.outline.color}, Highlight ${focused?.expected.highlight}`,
    );
    check(
      focused?.focusVisible === true,
      `forced focused pin: focus-visible ${String(focused?.focusVisible)}`,
    );
    check(
      focused?.outline.style === 'solid' && (focused?.outline.width ?? 0) >= 2,
      `forced focused pin: outline ${JSON.stringify(focused?.outline)}`,
    );
    if (focused != null) {
      const ratio = contrast(focused.outline.color, focused.backdrop);
      check(
        ratio >= NON_TEXT_CONTRAST,
        `forced focused pin: outline ${ratio.toFixed(2)}:1 (${focused.outline.color} on ${focused.backdrop})`,
      );
    }
    await frame('forced-colors', {pins});
    await unfocused(page, frame, 'forced-colors-unfocused');
  },
  {forcedColors: true, crossScheme: true},
);

// Pointer and keyboard: hover paints the overlay and shows the label as a
// tooltip; keyboard focus shows the tooltip too (AR4); a disabled pin paints
// no hover overlay (AST-085 FR6); Tab walks every pin, the disabled one
// included (AST-085 FR1). Whether a disabled pin shows its tooltip is
// recorded, not checked.
add(
  'interaction',
  async (page, check, frame) => {
    const pinNamed = (label: string | undefined) =>
      page.locator(
        `#storybook-root .astryx-comment-pin[aria-label="${label ?? ''}"]`,
      );
    const tooltipShown = async (label: string, timeout = 5_000) => {
      const tooltip = page.getByRole('tooltip').filter({hasText: label});
      await tooltip
        .first()
        .waitFor({state: 'visible', timeout})
        .catch(() => {});
      return tooltip
        .first()
        .isVisible()
        .catch(() => false);
    };
    // The story focuses its third pin on mount. Shift+Tab twice moves focus
    // back to the first pin from the keyboard.
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');
    const first = await pinNamed(MATRIX[0]?.label).evaluate(pin => ({
      focused: document.activeElement === pin,
      focusVisible: pin.matches(':focus-visible'),
    }));
    check(
      first.focused && first.focusVisible,
      `keyboard: first pin ${JSON.stringify(first)}`,
    );
    const focusTooltip = await tooltipShown(MATRIX[0]?.label ?? '');
    check(focusTooltip, 'keyboard focus: no tooltip with the label');
    await frame('keyboard-focus', {first, tooltip: focusTooltip});
    const order: (string | null)[] = [];
    for (let index = 1; index < MATRIX.length; index += 1) {
      await page.keyboard.press('Tab');
      order.push(
        await page.evaluate(
          () => document.activeElement?.getAttribute('aria-label') ?? null,
        ),
      );
    }
    check(
      JSON.stringify(order) ===
        JSON.stringify(MATRIX.slice(1).map(item => item.label)),
      `Tab order: ${JSON.stringify(order)}`,
    );
    // The last Tab rests on the disabled pin. Whether a disabled pin shows
    // its tooltip is not decided by the record, so this is an observation.
    const disabledFocusTooltip = await tooltipShown(
      MATRIX[8]?.label ?? '',
      1_000,
    );
    await page.evaluate(() => {
      (document.activeElement as HTMLElement | null)?.blur();
    });

    const grouped = pinNamed(MATRIX[3]?.label);
    const restImage = await grouped.evaluate(
      pin => getComputedStyle(pin).backgroundImage,
    );
    await grouped.hover();
    const hoverImage = await grouped.evaluate(
      pin => getComputedStyle(pin).backgroundImage,
    );
    check(
      hoverImage !== restImage && hoverImage !== 'none',
      `hover: overlay ${restImage} -> ${hoverImage}`,
    );
    const hoverTooltip = await tooltipShown(MATRIX[3]?.label ?? '');
    check(hoverTooltip, 'hover: no tooltip with the label');
    await frame('hover', {restImage, hoverImage, tooltip: hoverTooltip});
    await page.mouse.move(0, 0);

    const disabled = pinNamed(MATRIX[8]?.label);
    const disabledRest = await disabled.evaluate(
      pin => getComputedStyle(pin).backgroundImage,
    );
    await disabled.hover();
    const disabledHover = await disabled.evaluate(
      pin => getComputedStyle(pin).backgroundImage,
    );
    check(
      disabledHover === disabledRest,
      `disabled hover: overlay ${disabledRest} -> ${disabledHover}`,
    );
    const disabledHoverTooltip = await tooltipShown(
      MATRIX[8]?.label ?? '',
      1_000,
    );
    await frame('disabled-hover', {
      disabledRest,
      disabledHover,
      observedTooltip: {
        onFocus: disabledFocusTooltip,
        onHover: disabledHoverTooltip,
      },
    });
    await page.mouse.move(0, 0);
  },
  {modes: ['light']},
);

/** The Sizes story's rows, in order, and the size columns of each row. */
const SIZE_ROWS = [
  {name: 'Single', count: null, unread: false},
  {name: 'Grouped', count: '4', unread: false},
  {name: 'Group overflow', count: '8', unread: false},
  {name: 'Unread single', count: null, unread: true},
  {name: 'Unread group', count: '8', unread: true},
  {name: 'Highlighted group', count: '12', unread: false},
] as const;
const SIZE_GEOMETRY = [
  ['sm', 28, 20],
  ['md', 32, 24],
  ['lg', 36, 28],
] as const;

// Each size: the element-size height, the participant circle, one inset on
// every side, and the trailing end padding (FR11, FR8).
add(
  'sizes',
  async (page, check, frame) => {
    const pins = await readPins(page);
    check(
      pins.length === SIZE_ROWS.length * SIZE_GEOMETRY.length,
      `${pins.length} pins`,
    );
    SIZE_ROWS.forEach((row, rowIndex) => {
      SIZE_GEOMETRY.forEach(([size, height, face], sizeIndex) => {
        const pin = pins[rowIndex * SIZE_GEOMETRY.length + sizeIndex];
        if (pin == null) {
          return;
        }
        const what = `${row.name} ${size}`;
        check(pin.data.size === size, `${what}: data-size ${pin.data.size}`);
        check(
          (pin.count?.text ?? null) === row.count,
          `${what}: count ${pin.count?.text}`,
        );
        check((pin.dot != null) === row.unread, `${what}: dot`);
        checkGeometry(check, pin, what, height, face);
        for (const circle of pin.faces) {
          check(
            circle.box != null &&
              near(circle.box.width, face) &&
              near(circle.box.height, face),
            `${what}: ${circle.kind} ${circle.box?.width}x${circle.box?.height}`,
          );
        }
      });
    });
    const axe = await checkAxe(page, check);
    await frame('rest', {pins, axe});
  },
  {directions: ['ltr', 'rtl'], modes: ['light']},
);

// Placement: an anchor maps to the pin's bottom-start corner, over the photo
// (physical point, so the pin moves back by its width in RTL) and in the
// margin (logical); the transform origin follows the corner; activation
// opens the thread, the trigger props expose it, and the highlight follows
// (FR9, FR12, AR2, AV2).
add(
  'placement',
  async (page, check, frame) => {
    const geometry = await page.evaluate(() => {
      const canvas = document.querySelector('#storybook-root img')
        ?.parentElement as HTMLElement | null;
      const pins = Array.from(
        document.querySelectorAll<HTMLElement>(
          '#storybook-root .astryx-comment-pin',
        ),
      );
      const margin = pins[1]?.parentElement ?? null;
      const rect = (element: Element | null | undefined) => {
        if (element == null) {
          return null;
        }
        const {left, right, top, bottom, width, height} =
          element.getBoundingClientRect();
        return {left, right, top, bottom, width, height};
      };
      return {
        canvas: rect(canvas),
        margin: rect(margin),
        pins: pins.map(pin => ({
          box: rect(pin),
          direction: getComputedStyle(pin).direction,
          transformOrigin: getComputedStyle(pin).transformOrigin,
        })),
      };
    });
    const [over, inMargin] = geometry.pins;
    const {canvas, margin} = geometry;
    if (over?.box == null || inMargin?.box == null || canvas == null) {
      check(false, `placement: ${JSON.stringify(geometry)}`);
    } else {
      const rtl = over.direction === 'rtl';
      // Over the photo: the physical point (38%, 34%) of the canvas.
      const pointX = canvas.left + canvas.width * 0.38;
      const pointY = canvas.top + canvas.height * 0.34;
      const cornerX = rtl ? over.box.right : over.box.left;
      check(
        near(cornerX, pointX) && near(over.box.bottom, pointY),
        `over the photo: corner (${cornerX}, ${over.box.bottom}), point (${pointX}, ${pointY})`,
      );
      // In the margin: inline-start at 50% of the margin, bottom at 66%.
      if (margin == null) {
        check(false, 'margin: no column');
      } else {
        const [marginStart] = inlineEdges(inMargin.direction, margin);
        const anchorX = rtl
          ? marginStart - margin.width * 0.5
          : marginStart + margin.width * 0.5;
        const [pinStart] = inlineEdges(inMargin.direction, inMargin.box);
        const anchorY = margin.top + margin.height * 0.66;
        check(
          near(pinStart, anchorX) && near(inMargin.box.bottom, anchorY),
          `margin: corner (${pinStart}, ${inMargin.box.bottom}), anchor (${anchorX}, ${anchorY})`,
        );
      }
      for (const pin of [over, inMargin]) {
        const [x, y] = pin.transformOrigin.split(' ').map(parseFloat);
        const width = pin.box?.width ?? 0;
        const height = pin.box?.height ?? 0;
        check(
          near(x ?? -1, rtl ? width : 0) && near(y ?? -1, height),
          `transform origin ${pin.transformOrigin} (${width}x${height})`,
        );
      }
    }
    await frame('rest', geometry);

    const pin = page.locator('#storybook-root .astryx-comment-pin').first();
    const before = await pin.evaluate(element => ({
      expanded: element.getAttribute('aria-expanded'),
      highlighted: element.getAttribute('data-highlighted'),
    }));
    check(
      before.expanded === 'false' && before.highlighted == null,
      `closed: ${JSON.stringify(before)}`,
    );
    await pin.click();
    const dialog = page.getByRole('dialog');
    await dialog
      .first()
      .waitFor({state: 'visible', timeout: 5_000})
      .catch(() => {});
    const open = await pin.evaluate(element => ({
      expanded: element.getAttribute('aria-expanded'),
      controls: element.getAttribute('aria-controls'),
      highlighted: element.getAttribute('data-highlighted'),
      controlled:
        document.getElementById(element.getAttribute('aria-controls') ?? '')
          ?.textContent ?? null,
    }));
    check(
      open.expanded === 'true' &&
        open.highlighted === 'highlighted' &&
        (open.controlled ?? '').startsWith('4 annotations'),
      `open: ${JSON.stringify(open)}`,
    );
    await page.mouse.move(0, 0);
    await settle(page);
    const axe = await checkAxe(page, check);
    await frame('open', {open, axe});
    await page.keyboard.press('Escape');
    await dialog
      .first()
      .waitFor({state: 'hidden', timeout: 5_000})
      .catch(() => {});
    const closed = await pin.evaluate(element => ({
      expanded: element.getAttribute('aria-expanded'),
      highlighted: element.getAttribute('data-highlighted'),
      focused: document.activeElement === element,
    }));
    check(
      closed.expanded === 'false' &&
        closed.highlighted == null &&
        closed.focused,
      `closed again: ${JSON.stringify(closed)}`,
    );
  },
  {directions: ['ltr', 'rtl']},
);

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
    colorScheme: item.systemScheme ?? item.mode,
    reducedMotion: 'reduce',
    forcedColors: item.forcedColors ? 'active' : 'none',
  });
  const pageErrors: string[] = [];
  const onError = (error: Error) => pageErrors.push(String(error));
  page.on('pageerror', onError);
  await page.route(/i\.pravatar\.cc/, async route => {
    const seed = Number(/img=(\d+)/.exec(route.request().url())?.[1] ?? 0);
    await route.fulfill({contentType: 'image/svg+xml', body: face(seed)});
  });
  await page.route(/images\.unsplash\.com/, async route =>
    route.fulfill({contentType: 'image/svg+xml', body: PHOTO}),
  );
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
      .locator('#storybook-root .astryx-comment-pin')
      .first()
      .waitFor({timeout: 15_000});
    await page.waitForFunction(
      () =>
        (window as StorybookPreviewWindow).__STORYBOOK_PREVIEW__?.currentRender
          ?.phase === 'finished',
    );
    // Every picture has loaded, so no face or photo is still blank.
    await page
      .waitForFunction(
        () =>
          Array.from(
            document.querySelectorAll<HTMLImageElement>('#storybook-root img'),
          ).every(image => image.complete),
        undefined,
        {timeout: 10_000},
      )
      .catch(() => {});
    const images = await page.evaluate(() =>
      Array.from(
        document.querySelectorAll<HTMLImageElement>('#storybook-root img'),
      ).map(image => ({
        complete: image.complete,
        width: image.naturalWidth,
      })),
    );
    check(images.length > 0, 'no pictures rendered');
    check(
      images.every(image => image.complete && image.width > 0),
      `pictures not loaded: ${JSON.stringify(images)}`,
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
  await page.unrouteAll({behavior: 'ignoreErrors'});
  check(pageErrors.length === 0, `page errors: ${pageErrors.join(' | ')}`);
  const receipt = {
    component: 'CommentPin',
    build: storybookSha,
    checkout: checkoutSha,
    story,
    mode: item.mode,
    theme: item.theme,
    direction: item.direction,
    viewport: item.viewport,
    reducedMotion: 'reduce',
    forcedColors: item.forcedColors,
    systemScheme: item.systemScheme ?? item.mode,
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
