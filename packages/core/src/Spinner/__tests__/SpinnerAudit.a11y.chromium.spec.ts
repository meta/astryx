// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit Spinner

/**
 * @file SpinnerAudit.a11y.chromium.spec.ts
 * @input Exact-head Spinner stories: the default ring, every size, every
 *   shade, string and rich labels, and narrow flex hosts, in light and dark
 *   and both directions
 * @output Screenshots and fail-closed sensor receipts for the Spinner
 *   whole-component audit
 * @position Component-owned Night Watch browser evidence; CI runs it only for
 *   a Spinner audit pull request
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

const EVIDENCE = path.resolve('test-results/spinner-audit-evidence');
const STORIES = {
  default: 'core-spinner--default',
  sizes: 'core-spinner--sizes',
  shades: 'core-spinner--shades',
  label: 'core-spinner--with-label',
  narrow: 'core-spinner--narrow-flex-host',
} as const;

/** Ring diameter and stroke per size; the box adds one stroke on each side. */
const SIZES = {
  sm: {diameter: 10, border: 2},
  md: {diameter: 14, border: 3},
  lg: {diameter: 18, border: 3},
  xl: {diameter: 28, border: 4},
} as const;

/** The arc color token and the track opacity each shade draws with. */
const SHADES = {
  default: {arc: 'var(--color-accent)', trackOpacity: 1},
  subtle: {arc: 'var(--color-text-secondary)', trackOpacity: 1},
  inherit: {arc: 'currentColor', trackOpacity: 0.3},
  onMedia: {arc: 'var(--color-on-dark)', trackOpacity: 77 / 255},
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
  run: (
    page: Page,
    check: Check,
    frame: FrameSink,
    direction: Direction,
  ) => Promise<void>;
};

const DESKTOP = {width: 900, height: 700};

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
    const root = document.querySelector('#storybook-root .astryx-spinner');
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
 * Every progressbar in the story root: its name source, box, ring parts,
 * resolved arc and track paint, and the contrast of the arc against the
 * nearest painted backdrop.
 */
async function readSpinners(page: Page) {
  return page.evaluate(() => {
    // Chromium may serialize a color as rgb(), oklch() or color(srgb ...).
    // A canvas reads any of them back as sRGB bytes.
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext('2d', {willReadFrequently: true});
    const parse = (value: string) => {
      if (context == null || value === '' || value === 'none') {
        return null;
      }
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = '#000';
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      return {r, g, b, a: a / 255};
    };
    const luminance = ({r, g, b}: {r: number; g: number; b: number}) => {
      const lin = (c: number) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    };
    // Composites every painted ancestor layer over white, the canvas the
    // page itself sits on.
    const backdropOf = (element: Element) => {
      const layers: {r: number; g: number; b: number; a: number}[] = [];
      for (
        let node: Element | null = element;
        node != null;
        node = node.parentElement
      ) {
        const color = parse(getComputedStyle(node).backgroundColor);
        if (color != null && color.a > 0) {
          layers.push(color);
          if (color.a >= 1) {
            break;
          }
        }
      }
      let base = {r: 255, g: 255, b: 255};
      for (const layer of layers.reverse()) {
        base = {
          r: layer.r * layer.a + base.r * (1 - layer.a),
          g: layer.g * layer.a + base.g * (1 - layer.a),
          b: layer.b * layer.a + base.b * (1 - layer.a),
        };
      }
      return base;
    };
    const normalize = (value: string | null) => {
      const color = value == null ? null : parse(value);
      return color == null
        ? null
        : `${color.r},${color.g},${color.b},${color.a.toFixed(2)}`;
    };
    const resolve = (host: Element, value: string) => {
      const probe = document.createElement('span');
      probe.style.color = value;
      host.appendChild(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return normalize(color);
    };
    return Array.from(
      document.querySelectorAll('#storybook-root [role="progressbar"]'),
    ).map(element => {
      const target = element.closest('.astryx-spinner');
      const [track, arc] = Array.from(element.querySelectorAll('circle'));
      const svgs = Array.from(element.querySelectorAll('svg'));
      const rotor = svgs[1]?.parentElement ?? null;
      // The box that holds the ring: the progressbar itself, or, with a
      // label, the ring's box inside it. The visible label follows that box.
      const ringBox = svgs[0]?.parentElement ?? element;
      const box = ringBox.getBoundingClientRect();
      const label = ringBox === element ? null : ringBox.nextElementSibling;
      const labelBox = label?.getBoundingClientRect() ?? null;
      const arcColor =
        arc == null ? null : normalize(getComputedStyle(arc).stroke);
      const trackColor =
        track == null ? null : normalize(getComputedStyle(track).stroke);
      const backdrop = backdropOf(element);
      const fg = arc == null ? null : parse(getComputedStyle(arc).stroke);
      const contrast =
        fg == null || backdrop == null
          ? null
          : (() => {
              const a = fg.a;
              const mixed = {
                r: fg.r * a + backdrop.r * (1 - a),
                g: fg.g * a + backdrop.g * (1 - a),
                b: fg.b * a + backdrop.b * (1 - a),
              };
              const l1 = luminance(mixed);
              const l2 = luminance(backdrop);
              return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
            })();
      return {
        size: target?.getAttribute('data-size') ?? null,
        shade: target?.getAttribute('data-shade') ?? null,
        hasTarget: target != null,
        targetIsIndicator: target === element,
        ariaLabel: element.getAttribute('aria-label'),
        labelledBy: element.getAttribute('aria-labelledby'),
        labelText: label == null ? null : (label.textContent ?? '').trim(),
        hasValueNow: element.hasAttribute('aria-valuenow'),
        box: {
          left: box.left,
          right: box.right,
          top: box.top,
          bottom: box.bottom,
          width: box.width,
          height: box.height,
        },
        labelBox:
          labelBox == null ? null : {top: labelBox.top, width: labelBox.width},
        ringHidden:
          svgs.length === 2 &&
          svgs[0].getAttribute('aria-hidden') === 'true' &&
          rotor?.getAttribute('aria-hidden') === 'true',
        arcColor,
        trackColor,
        resolvedTokens: {
          track: resolve(element, 'var(--color-track)'),
          accent: resolve(element, 'var(--color-accent)'),
          textSecondary: resolve(element, 'var(--color-text-secondary)'),
          onDark: resolve(element, 'var(--color-on-dark)'),
          currentColor: normalize(getComputedStyle(element).color),
        },
        trackOpacity:
          track == null ? null : Number(getComputedStyle(track).strokeOpacity),
        backdrop,
        contrast,
      };
    });
  });
}

type SpinnerRead = Awaited<ReturnType<typeof readSpinners>>[number];

function expectedArcColor(spinner: SpinnerRead): string | null {
  const byShade: Record<string, string | null> = {
    default: spinner.resolvedTokens.accent,
    subtle: spinner.resolvedTokens.textSecondary,
    onMedia: spinner.resolvedTokens.onDark,
    inherit: spinner.resolvedTokens.currentColor,
  };
  return spinner.shade == null ? null : (byShade[spinner.shade] ?? null);
}

function expectedTrackColor(spinner: SpinnerRead): string | null {
  const byShade: Record<string, string | null> = {
    default: spinner.resolvedTokens.track,
    subtle: spinner.resolvedTokens.track,
    onMedia: spinner.resolvedTokens.onDark,
    inherit: spinner.resolvedTokens.currentColor,
  };
  return spinner.shade == null ? null : (byShade[spinner.shade] ?? null);
}

/** Box, ring, paint and name checks every unlabelled or labelled ring shares. */
function checkRing(check: Check, spinner: SpinnerRead, what: string) {
  const size = spinner.size as keyof typeof SIZES | null;
  check(size != null && size in SIZES, `${what}: size ${spinner.size}`);
  if (size != null && size in SIZES) {
    const {diameter, border} = SIZES[size];
    const frame = diameter + border * 2;
    check(
      Math.abs(spinner.box.width - frame) <= 0.5 &&
        Math.abs(spinner.box.height - frame) <= 0.5,
      `${what}: box ${spinner.box.width}x${spinner.box.height}, expected ${frame}`,
    );
  }
  check(spinner.hasTarget, `${what}: no spinner target`);
  check(!spinner.hasValueNow, `${what}: has aria-valuenow`);
  check(spinner.ringHidden, `${what}: the track or the rotor is not hidden`);
  const shade = spinner.shade as keyof typeof SHADES | null;
  check(shade != null && shade in SHADES, `${what}: shade ${spinner.shade}`);
  if (shade != null && shade in SHADES) {
    check(
      spinner.arcColor === expectedArcColor(spinner),
      `${what}: arc ${spinner.arcColor}, expected ${expectedArcColor(spinner)} (${SHADES[shade].arc})`,
    );
    check(
      spinner.trackColor === expectedTrackColor(spinner),
      `${what}: track ${spinner.trackColor}, expected ${expectedTrackColor(spinner)}`,
    );
    check(
      spinner.trackOpacity != null &&
        Math.abs(spinner.trackOpacity - SHADES[shade].trackOpacity) < 0.01,
      `${what}: track opacity ${spinner.trackOpacity}`,
    );
  }
}

const cases: AuditCase[] = [];

function add(group: keyof typeof STORIES, run: AuditCase['run']): void {
  for (const mode of ['light', 'dark'] as const) {
    for (const direction of ['ltr', 'rtl'] as const) {
      cases.push({
        key: `${group}__${mode}__${direction}`,
        group,
        mode,
        theme: 'neutral',
        direction,
        viewport: DESKTOP,
        run,
      });
    }
  }
}

// The default ring: one named progressbar that carries the target.
add('default', async (page, check, frame) => {
  const spinners = await readSpinners(page);
  check(spinners.length === 1, `${spinners.length} progressbars`);
  const [spinner] = spinners;
  if (spinner != null) {
    checkRing(check, spinner, 'default');
    check(spinner.targetIsIndicator, 'the indicator carries no target');
    check(spinner.ariaLabel === 'Loading', `name "${spinner.ariaLabel}"`);
    check(
      spinner.contrast != null && spinner.contrast >= 3,
      `arc contrast ${spinner.contrast}`,
    );
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {spinners, axe});
});

// Every size draws the documented box.
add('sizes', async (page, check, frame) => {
  const spinners = await readSpinners(page);
  check(
    spinners.map(s => s.size).join(',') === 'sm,md,lg,xl',
    `sizes ${spinners.map(s => s.size).join(',')}`,
  );
  for (const spinner of spinners) {
    checkRing(check, spinner, `size ${spinner.size}`);
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {spinners, axe});
});

// Every shade paints its documented arc color and track opacity.
add('shades', async (page, check, frame) => {
  const spinners = await readSpinners(page);
  const shades = new Set(spinners.map(s => s.shade));
  for (const shade of Object.keys(SHADES)) {
    check(shades.has(shade), `no ${shade} spinner`);
  }
  for (const spinner of spinners) {
    checkRing(check, spinner, `shade ${spinner.shade}`);
    if (spinner.shade === 'default' || spinner.shade === 'onMedia') {
      check(
        spinner.contrast != null && spinner.contrast >= 3,
        `shade ${spinner.shade}: arc contrast ${spinner.contrast}`,
      );
    }
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {spinners, axe});
});

// With a label, the root is the progressbar and carries the target. A string
// label names it through aria-label and sits below the ring; a rich label
// leaves the caller's aria-label as the name.
add('label', async (page, check, frame) => {
  const spinners = await readSpinners(page);
  check(spinners.length === 2, `${spinners.length} progressbars`);
  const [stringLabel, richLabel] = spinners;
  if (stringLabel != null) {
    checkRing(check, stringLabel, 'string label');
    check(
      stringLabel.targetIsIndicator,
      'the labelled progressbar carries no target',
    );
    check(
      stringLabel.ariaLabel === 'Loading...' &&
        stringLabel.labelledBy == null &&
        stringLabel.labelText === 'Loading...',
      `string label name: aria-label "${stringLabel.ariaLabel}", labelledby "${stringLabel.labelledBy}", label "${stringLabel.labelText}"`,
    );
    check(
      stringLabel.labelBox != null &&
        stringLabel.labelBox.top >= stringLabel.box.bottom - 0.5,
      'the label is not below the ring',
    );
  }
  if (richLabel != null) {
    checkRing(check, richLabel, 'rich label');
    check(
      richLabel.targetIsIndicator,
      'the rich-label progressbar carries no target',
    );
    check(
      richLabel.ariaLabel === 'Fetching data',
      `rich label name "${richLabel.ariaLabel}"`,
    );
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {spinners, axe});
});

// A flex host narrower than the ring does not compress the box.
add('narrow', async (page, check, frame) => {
  const spinners = await readSpinners(page);
  check(spinners.length === 3, `${spinners.length} progressbars`);
  for (const spinner of spinners) {
    checkRing(check, spinner, `narrow host ${spinner.size}`);
  }
  const axe = await checkAxe(page, check);
  await frame('rest', {spinners, axe});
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
    forcedColors: 'none',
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
      .locator('#storybook-root .astryx-spinner')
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
    check(
      sensors.direction === item.direction,
      `direction ${sensors.direction}`,
    );
    check(sensors.dpr === 2, `dpr ${sensors.dpr}`);
    check(sensors.fonts === 'loaded', `fonts ${sensors.fonts}`);
    check(sensors.reducedMotion, 'reduced motion is not set');
    check(!sensors.forcedColors, 'forced colors are active');
    await item.run(page, check, frame, item.direction);
  } catch (error) {
    check(false, `run threw: ${String(error)}`);
  }
  page.off('pageerror', onError);
  check(pageErrors.length === 0, `page errors: ${pageErrors.join(' | ')}`);
  const receipt = {
    component: 'Spinner',
    build: storybookSha,
    checkout: checkoutSha,
    story,
    mode: item.mode,
    theme: item.theme,
    direction: item.direction,
    viewport: item.viewport,
    reducedMotion: 'reduce',
    forcedColors: false,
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
