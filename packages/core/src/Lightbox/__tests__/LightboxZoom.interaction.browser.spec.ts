// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file LightboxZoom.interaction.browser.spec.ts
 * @input The built "With zoom" Lightbox story on the phone project, with a
 *   3000 × 2000 test photo, real touch input and the interaction harness
 * @output Proofs for Lightbox's zoom stage against UIKit's measured zooming,
 *   under a finger in Chromium and WebKit. They cover the pinch, the give past
 *   the limits, the double tap and the zoomed pan. They also cover a tap
 *   beside the photo, a settle through a blocked main thread, the sharp
 *   redraw and storyboards
 * @position Interaction tests for Lightbox (browser); the shape follows
 *   BottomSheet/__tests__/BottomSheetDetent.interaction.browser.spec.ts
 */

import {
  expect,
  test,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
// @ts-expect-error -- pngjs ships no declarations; runtime support is pinned.
import {PNG} from 'pngjs';
import {
  CONTROL_RGB,
  animationStoryboard,
  armHold,
  blockMainThread,
  BusyWindowTooLateError,
  BusyFrameUnjudgedError,
  BusyPredictionError,
  busyWindowProof,
  type BusyProof,
  type UnjudgedFrame,
  castStoryboard,
  compareCurve,
  countBetween,
  curveOf,
  drag,
  flick,
  FRAME_STARVATION_MS,
  FrameStarvationError,
  frames,
  freezePageOn,
  freezePageWhen,
  freezeTimers,
  holdAnimations,
  installLongTaskLog,
  installPageFreeze,
  installTimerGate,
  markElement,
  openStory,
  PARTIAL_LIFT_SKIP,
  pinch,
  releaseAnimations,
  sampleCurve,
  springStep,
  startBusyControl,
  startScreencast,
  thawPage,
  timeline,
  touchDriver,
  traceRendering,
  trackControl,
  trackMarker,
  waitForAnimation,
  waitForRest,
  withStorybook,
  writeEvidence,
  type ActiveAnimation,
  type TouchDriver,
  type TouchFrame,
  toTouchEvents,
  type TouchScript,
} from '@astryxdesign/interaction-harness';
import {UIKIT_TAP} from '../../motion/uikit/gestures';
import {recordLiftOffset} from './liftOffset';
import {slowViewer} from './viewerTempo';

const storybook = withStorybook(test);

// UIKit's measured zoom (motion/uikit/zoomMedia.ts), restated so a change to
// the table has to be made here too.
/**
 * `springs.settle`, SwiftUI's smooth spring (duration 0.5 s, no bounce), on
 * which every zoom settles.
 */
const SETTLE = {response: 0.5, dampingFraction: 1};

/**
 * A test photo: a checkerboard of 50 px squares, whose sharp edges judge the
 * redraw, with a red disc at its centre. It is SVG, so it has an intrinsic
 * size and draws its edges at any zoom. The squares are drawn one by one,
 * since a `<pattern>` goes through a tile image whose seams some engines blur.
 */
function photoSvg(width: number, height: number): string {
  let squares = '';
  for (let y = 0; y < height; y += 50) {
    for (let x = 0; x < width; x += 50) {
      if ((x + y) % 100 === 0) {
        squares += `<rect x="${x}" y="${y}" width="50" height="50"/>`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges"><rect width="${width}" height="${height}" fill="#fff"/><g fill="#000">${squares}</g><circle cx="${width / 2}" cy="${height / 2}" r="${height / 8}" fill="#d22"/></svg>`;
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PhotoState {
  /** The stage, in page coordinates. */
  stage: Box;
  /** The photo's fitted box, in stage coordinates. */
  fit: Box;
  /** The zoom stage's transform: offset from the fitted box, and scale. */
  x: number;
  y: number;
  scale: number;
}

interface OpenViewer {
  driver: TouchDriver;
  dialog: Locator;
  stage: Locator;
  photo: Locator;
  state: () => Promise<PhotoState>;
}

// A plain evaluate (no auto-wait): it must work mid-animation.
async function readState(
  photo: Locator,
  options: {touches?: boolean} = {},
): Promise<PhotoState & {touches?: {x: number; y: number}[]}> {
  return photo.evaluate((element, withTouches) => {
    const img = element as HTMLImageElement;
    const stage = img.parentElement as HTMLElement;
    const rect = stage.getBoundingClientRect();
    const style = getComputedStyle(img);
    const [tx = '0px', ty = '0px'] =
      style.translate === 'none' ? [] : style.translate.split(' ');
    const scale = style.scale === 'none' ? 1 : parseFloat(style.scale);
    return {
      stage: {
        x: rect.left + stage.clientLeft,
        y: rect.top + stage.clientTop,
        width: stage.clientWidth,
        height: stage.clientHeight,
      },
      fit: {
        x: img.offsetLeft,
        y: img.offsetTop,
        width: img.offsetWidth,
        height: img.offsetHeight,
      },
      x: parseFloat(tx),
      y: parseFloat(ty),
      scale,
      // The touches the page last received (a capture listener the proof
      // installs), read with the photo in the same evaluate.
      ...(withTouches
        ? {
            touches:
              (window as unknown as {__touches?: {x: number; y: number}[]})
                .__touches ?? [],
          }
        : {}),
    };
  }, options.touches === true);
}

/** The fitted-photo point shown under the page point `at`. */
function photoPointAt(state: PhotoState, at: {x: number; y: number}) {
  return {
    u: (at.x - state.stage.x - state.fit.x - state.x) / state.scale,
    v: (at.y - state.stage.y - state.fit.y - state.y) / state.scale,
  };
}

/** Where the fitted-photo point (u, v) shows, in page coordinates. */
function pagePointOf(state: PhotoState, u: number, v: number) {
  return {
    x: state.stage.x + state.fit.x + state.x + u * state.scale,
    y: state.stage.y + state.fit.y + state.y + v * state.scale,
  };
}

async function openViewer(
  page: Page,
  photo: {width: number; height: number} = {width: 3000, height: 2000},
): Promise<OpenViewer> {
  await installLongTaskLog(page);
  await page.route(/\/sample-[a-z]+-\d+x\d+[^/]*\.svg/, async route =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: photoSvg(photo.width, photo.height),
    }),
  );
  await openStory(page, storybook(), 'core-lightbox--with-zoom');
  const driver = await touchDriver(page);
  const trigger = page.getByRole('button', {name: 'Open with zoom'});
  const box = await trigger.boundingBox();
  if (box == null) {
    throw new Error('no trigger');
  }
  await driver.tap({x: box.x + box.width / 2, y: box.y + box.height / 2});
  const dialog = page.getByRole('dialog', {name: 'Forest path'});
  await expect(dialog).toBeVisible();
  const stage = dialog.getByRole('button', {name: 'Zoom'});
  const img = dialog.getByRole('img', {name: 'Forest path'});
  await expect
    .poll(async () => img.evaluate(el => (el as HTMLImageElement).naturalWidth))
    .toBe(photo.width);
  // Also the page's first contact with the curve recorder, so an animation a
  // test's first action starts is recorded however soon it ends.
  await waitForRest(img);
  await frames(page, 2);
  return {
    driver,
    dialog,
    stage,
    photo: img,
    state: async () => readState(img),
  };
}

function doubleTap(at: {x: number; y: number}): TouchScript {
  return [
    {t: 0, fingers: [{id: 0, ...at}]},
    {t: 50, fingers: []},
    {t: 170, fingers: [{id: 0, ...at}]},
    {t: 220, fingers: []},
  ];
}

// A double tap whose second touch reaches the page past UIKit's interval
// between taps is two taps there: the play fails by name.
const DOUBLE_TAP = {
  boundaries: {tapIntervalMs: UIKIT_TAP.maximumIntervalBetweenTaps.value},
};

const pageScale = async (page: Page) =>
  page.evaluate(() => window.visualViewport?.scale ?? 1);

interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** WCAG 2's relative luminance of an sRGB colour. */
function luminance({r, g, b}: Rgb): number {
  const [lr, lg, lb] = [r, g, b].map(channel => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

/** WCAG 2's contrast ratio of two colours. */
function contrast(first: Rgb, second: Rgb): number {
  const [light, dark] = [luminance(first), luminance(second)].sort(
    (a, b) => b - a,
  );
  return (light + 0.05) / (dark + 0.05);
}

/** The colour a `color` value such as `rgb(255, 255, 255)` names. */
function parseRgb(value: string): Rgb {
  const [r, g, b] = (value.match(/[\d.]+/g) ?? []).map(Number);
  return {r, g, b};
}

/** The darkest of a screenshot's pixels at `points` (CSS px). */
function lightestAt(
  png: {width: number; data: Uint8Array},
  scale: number,
  points: {x: number; y: number}[],
): Rgb {
  let lightest: Rgb = {r: 0, g: 0, b: 0};
  for (const {x, y} of points) {
    const i = (Math.round(y * scale) * png.width + Math.round(x * scale)) * 4;
    const pixel = {r: png.data[i], g: png.data[i + 1], b: png.data[i + 2]};
    if (luminance(pixel) > luminance(lightest)) {
      lightest = pixel;
    }
  }
  return lightest;
}

/** Every shipped theme; the probe theme is a test fixture, not a design. */
const SHIPPED_THEMES = [
  'butter',
  'chocolate',
  'gothic',
  'matcha',
  'neutral',
  'stone',
  'y2k',
] as const;

/**
 * The caption's colour against the lightest pixel in its top padding, above
 * its first line: what the text sits on, with no glyph there.
 */
async function captionContrast(page: Page, caption: Locator) {
  await frames(page, 2);
  const {color, points, isOverPhoto} = await caption.evaluate(box => {
    const element =
      box.matches('.astryx-text') || box.querySelector('.astryx-text') == null
        ? box
        : (box.querySelector('.astryx-text') as Element);
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    const y = rect.top + parseFloat(style.paddingTop) / 2;
    const spots = [0.25, 0.5, 0.75].map(f => ({
      x: rect.left + rect.width * f,
      y,
    }));
    const photo = element
      .closest('[data-current]')
      ?.querySelector('img')
      ?.getBoundingClientRect();
    return {
      color: style.color,
      points: spots,
      isOverPhoto:
        photo != null &&
        spots.every(
          ({x, y: top}) =>
            top >= photo.top &&
            top <= photo.bottom &&
            x >= photo.left &&
            x <= photo.right,
        ),
    };
  });
  const shot = PNG.sync.read(await page.screenshot());
  const scale = shot.width / (page.viewportSize()?.width ?? shot.width);
  return {
    value: contrast(parseRgb(color), lightestAt(shot, scale, points)),
    isOverPhoto,
  };
}

for (const theme of SHIPPED_THEMES) {
  test(`over a zoomed light photo, Close, Previous, Next and the counter keep their contrast (${theme})`, async ({
    page,
  }) => {
    await page.route(/\/sample-[a-z]+-\d+x\d+[^/]*\.svg/, async route =>
      route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="3000" height="2000"><rect width="3000" height="2000" fill="#fff"/></svg>',
      }),
    );
    // Storybook's theme global applies from the story's first render.
    await page.goto(
      `${storybook()}/iframe.html?id=core-lightbox--gallery-with-zoom&viewMode=story&globals=astryxTheme:${theme}`,
    );
    await page.locator('#storybook-root > *').first().waitFor();
    await frames(page, 2);
    const driver = await touchDriver(page);
    const tapOn = async (locator: Locator) => {
      const b = await locator.boundingBox();
      if (b == null) {
        throw new Error('nothing to tap');
      }
      await driver.tap({x: b.x + b.width / 2, y: b.y + b.height / 2});
    };
    await tapOn(page.getByRole('button', {name: 'Open gallery with zoom'}));
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    // The second photo, so both Previous and Next show. The tap leaves Next
    // hovered, as a phone does, where a theme may restyle its background.
    await tapOn(dialog.getByRole('button', {name: 'Next'}));
    await expect(dialog.getByText('2 / 4')).toBeVisible();
    const img = dialog.getByRole('img', {name: 'Mountain lake'});
    // The viewport, and whatever moved inside it to show the second photo,
    // rests.
    await waitForRest(dialog.locator('[data-lightbox-media] > :first-child'));
    const rect = await img.boundingBox();
    if (rect == null) {
      throw new Error('no photo');
    }
    await driver.play(
      doubleTap({x: rect.x + rect.width / 2, y: rect.y + rect.height / 2}),
      DOUBLE_TAP,
    );
    await expect
      .poll(async () =>
        img.evaluate(el => parseFloat(getComputedStyle(el).scale) || 1),
      )
      .toBeGreaterThan(1.5);
    await waitForRest(img);
    const zoomed = await img.boundingBox();
    const controls = [
      {name: 'Close', locator: dialog.getByRole('button', {name: 'Close'})},
      {
        name: 'Previous',
        locator: dialog.getByRole('button', {name: 'Previous'}),
      },
      {name: 'Next', locator: dialog.getByRole('button', {name: 'Next'})},
    ];
    const counter = dialog.getByText('2 / 4');
    const boxes = await Promise.all(
      [...controls.map(c => c.locator), counter].map(async l =>
        l.boundingBox(),
      ),
    );
    // Present, painted and over the photo: the zoomed photo covers every box.
    for (const box of boxes) {
      expect(box).not.toBeNull();
      expect(zoomed).not.toBeNull();
      if (box == null || zoomed == null) {
        return;
      }
      expect(box.width * box.height).toBeGreaterThan(0);
      expect(zoomed.x).toBeLessThanOrEqual(box.x);
      expect(zoomed.y).toBeLessThanOrEqual(box.y);
      expect(zoomed.x + zoomed.width).toBeGreaterThanOrEqual(box.x + box.width);
      expect(zoomed.y + zoomed.height).toBeGreaterThanOrEqual(
        box.y + box.height,
      );
    }
    const shot = PNG.sync.read(await page.screenshot());
    const scale = shot.width / (page.viewportSize()?.width ?? shot.width);
    const ratios: Record<string, number> = {};
    for (const [i, {name, locator}] of controls.entries()) {
      const box = boxes[i];
      if (box == null) {
        return;
      }
      // The icon's own colour: a theme may restyle the button around it.
      const fg = parseRgb(
        await locator.evaluate(
          el => getComputedStyle(el.querySelector('svg') ?? el).color,
        ),
      );
      // A ring between the icon and the button's edge: what the icon sits on.
      const centre = {x: box.x + box.width / 2, y: box.y + box.height / 2};
      const radius = Math.min(box.width, box.height) * 0.34;
      const ring = Array.from({length: 8}, (_, k) => ({
        x: centre.x + radius * Math.cos((k * Math.PI) / 4),
        y: centre.y + radius * Math.sin((k * Math.PI) / 4),
      }));
      ratios[name] = contrast(fg, lightestAt(shot, scale, ring));
    }
    const counterBox = boxes[controls.length];
    if (counterBox == null) {
      return;
    }
    const counterFg = parseRgb(
      await counter.evaluate(el => getComputedStyle(el).color),
    );
    // Just inside the counter's box, beside its text.
    const beside = [
      {x: counterBox.x + 2, y: counterBox.y + counterBox.height / 2},
      {
        x: counterBox.x + counterBox.width - 2,
        y: counterBox.y + counterBox.height / 2,
      },
    ];
    ratios.counter = contrast(counterFg, lightestAt(shot, scale, beside));
    for (const {name} of controls) {
      expect(ratios[name], name).toBeGreaterThanOrEqual(3);
    }
    expect(ratios.counter, 'counter').toBeGreaterThanOrEqual(4.5);
  });
}

// Without zoom the controls sit on the same backing. A white photo the shape
// of the screen fills the stage, so it lies under each control.
for (const theme of SHIPPED_THEMES) {
  for (const {story, open} of [
    {story: 'gallery', open: ['img', 'Forest path']},
    {story: 'default', open: ['button', 'Open lightbox']},
  ] as const) {
    test(`without zoom, over a white photo, Close, Previous, Next and the counter keep their contrast (${story}, ${theme})`, async ({
      page,
    }) => {
      const screen = page.viewportSize() ?? {width: 0, height: 0};
      await page.route(/\/sample-[a-z]+-\d+x\d+[^/]*\.svg/, async route =>
        route.fulfill({
          contentType: 'image/svg+xml',
          body: `<svg xmlns="http://www.w3.org/2000/svg" width="${screen.width * 3}" height="${screen.height * 3}"><rect width="100%" height="100%" fill="#fff"/></svg>`,
        }),
      );
      await page.goto(
        `${storybook()}/iframe.html?id=core-lightbox--${story}&viewMode=story&globals=astryxTheme:${theme}`,
      );
      await page.locator('#storybook-root > *').first().waitFor();
      await frames(page, 2);
      const driver = await touchDriver(page);
      const tapOn = async (locator: Locator) => {
        const b = await locator.boundingBox();
        if (b == null) {
          throw new Error('nothing to tap');
        }
        await driver.tap({x: b.x + b.width / 2, y: b.y + b.height / 2});
      };
      await tapOn(page.getByRole(open[0], {name: open[1]}).first());
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      const isGallery = story === 'gallery';
      if (isGallery) {
        // The second photo, so both Previous and Next show. The tap leaves
        // Next hovered, as a phone does.
        await tapOn(dialog.getByRole('button', {name: 'Next'}));
        await expect(dialog.getByText('2 / 4')).toBeVisible();
        // The viewport, and whatever moved inside it to show the second
        // photo, rests.
        await waitForRest(
          dialog.locator('[data-lightbox-media] > :first-child'),
        );
      }
      const img = dialog.locator('[data-current] img');
      await expect
        .poll(async () => (await img.boundingBox())?.width ?? 0)
        .toBeGreaterThan(0);
      await waitForRest(img);
      const photo = await img.boundingBox();
      const controls = (
        isGallery ? ['Close', 'Previous', 'Next'] : ['Close']
      ).map(name => ({name, locator: dialog.getByRole('button', {name})}));
      const counter = dialog.getByText('2 / 4');
      const boxes = await Promise.all(
        [...controls.map(c => c.locator), ...(isGallery ? [counter] : [])].map(
          async l => l.boundingBox(),
        ),
      );
      // Present, painted and over the photo. Without zoom the fitted photo
      // can stop short of the screen's edge, so each control's centre lies
      // on it; the sampled ring then crosses the white photo under it.
      for (const box of boxes) {
        expect(box).not.toBeNull();
        expect(photo).not.toBeNull();
        if (box == null || photo == null) {
          return;
        }
        expect(box.width * box.height).toBeGreaterThan(0);
        const centre = {x: box.x + box.width / 2, y: box.y + box.height / 2};
        expect(centre.x).toBeGreaterThanOrEqual(photo.x);
        expect(centre.x).toBeLessThanOrEqual(photo.x + photo.width);
        expect(centre.y).toBeGreaterThanOrEqual(photo.y);
        expect(centre.y).toBeLessThanOrEqual(photo.y + photo.height);
      }
      const shot = PNG.sync.read(await page.screenshot());
      const scale = shot.width / (screen.width || shot.width);
      for (const [i, {name, locator}] of controls.entries()) {
        const box = boxes[i];
        if (box == null) {
          return;
        }
        // The icon's own colour: a theme may restyle the button around it.
        const fg = parseRgb(
          await locator.evaluate(
            el => getComputedStyle(el.querySelector('svg') ?? el).color,
          ),
        );
        // A ring between the icon and the button's edge: what the icon sits on.
        const centre = {x: box.x + box.width / 2, y: box.y + box.height / 2};
        const radius = Math.min(box.width, box.height) * 0.34;
        const ring = Array.from({length: 8}, (_, k) => ({
          x: centre.x + radius * Math.cos((k * Math.PI) / 4),
          y: centre.y + radius * Math.sin((k * Math.PI) / 4),
        }));
        expect(
          contrast(fg, lightestAt(shot, scale, ring)),
          name,
        ).toBeGreaterThanOrEqual(3);
      }
      const counterBox = boxes[controls.length];
      if (counterBox != null) {
        const counterFg = parseRgb(
          await counter.evaluate(el => getComputedStyle(el).color),
        );
        // Just inside the counter's box, beside its text.
        const beside = [
          {x: counterBox.x + 2, y: counterBox.y + counterBox.height / 2},
          {
            x: counterBox.x + counterBox.width - 2,
            y: counterBox.y + counterBox.height / 2,
          },
        ];
        expect(
          contrast(counterFg, lightestAt(shot, scale, beside)),
          'counter',
        ).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
}

for (const {story, open} of [
  {story: 'gallery-with-zoom', open: ['button', 'Open gallery with zoom']},
  {story: 'gallery', open: ['img', 'Forest path']},
] as const) {
  test(`a theme's button and Text colours reach neither the controls' icons nor the counter's text (${story})`, async ({
    page,
  }) => {
    await page.goto(
      `${storybook()}/iframe.html?id=core-lightbox--${story}&viewMode=story`,
    );
    await page.locator('#storybook-root > *').first().waitFor();
    // Rules shaped as a theme writes them: the component's class and its
    // reflected prop, more specific than a component's own styles.
    await page.addStyleTag({
      content:
        '.astryx-button[data-variant="ghost"] { color: rgb(17, 17, 17); } .astryx-text[data-color="primary"] { color: rgb(17, 17, 17); }',
    });
    const driver = await touchDriver(page);
    const trigger = await page
      .getByRole(open[0], {name: open[1]})
      .first()
      .boundingBox();
    if (trigger == null) {
      throw new Error('no trigger');
    }
    await driver.tap({
      x: trigger.x + trigger.width / 2,
      y: trigger.y + trigger.height / 2,
    });
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    // The on-dark colour as this theme resolves it, inside the viewer.
    const onDark = await dialog.evaluate(element => {
      const probe = element.ownerDocument.createElement('span');
      probe.style.color = 'var(--color-on-dark)';
      element.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    });
    for (const name of ['Close', 'Previous', 'Next']) {
      const icon = await dialog
        .getByRole('button', {name})
        .evaluate(
          element =>
            getComputedStyle(element.querySelector('svg') ?? element).color,
        );
      expect(icon, name).toBe(onDark);
    }
    const counter = await dialog
      .getByText('1 / 4')
      .evaluate(element => getComputedStyle(element).color);
    expect(counter).toBe(onDark);
  });
}

for (const [photo, fill] of [
  ['mid-grey', '#7f7f7f'],
  ['white', '#ffffff'],
  ['black', '#000000'],
] as const) {
  test(`the caption keeps 4.5:1 on its backing, in its band and open, over a ${photo} photo`, async ({
    page,
  }) => {
    await page.route(/\/sample-[a-z]+-\d+x\d+[^/]*\.svg/, async route =>
      route.fulfill({
        contentType: 'image/svg+xml',
        // A tall photo fills the stage, so an open caption lies over it.
        body: `<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="4000"><rect width="2000" height="4000" fill="${fill}"/></svg>`,
      }),
    );
    await page.goto(
      `${storybook()}/iframe.html?id=core-lightbox--gallery-with-captions&viewMode=story`,
    );
    await page.locator('#storybook-root > *').first().waitFor();
    await frames(page, 2);
    const driver = await touchDriver(page);
    const tapOn = async (locator: Locator) => {
      const b = await locator.boundingBox();
      if (b == null) {
        throw new Error('nothing to tap');
      }
      await driver.tap({x: b.x + b.width / 2, y: b.y + b.height / 2});
    };
    await tapOn(page.getByRole('button', {name: 'Open gallery with captions'}));
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    // The current photo has loaded, so it has its box.
    await expect
      .poll(async () =>
        dialog
          .locator('[data-current] img')
          .first()
          .evaluate(img => (img as HTMLImageElement).naturalWidth),
      )
      .toBe(2000);
    const caption = dialog
      .locator('[data-current] [data-lightbox-caption]')
      .first();
    const ratio = async () => captionContrast(page, caption);
    const inBand = await ratio();
    expect(inBand.value, 'in the band').toBeGreaterThanOrEqual(4.5);
    await tapOn(dialog.getByRole('button', {name: 'more'}));
    await expect(dialog.getByRole('button', {name: 'less'})).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    // Open, its first lines lie over the photo's bottom.
    const open = await ratio();
    expect(open.isOverPhoto).toBe(true);
    expect(open.value, 'open').toBeGreaterThanOrEqual(4.5);
  });
}

for (const [story, trigger] of [
  ['core-lightbox--with-caption', 'Open with caption'],
  ['core-lightbox--zoom-with-caption', 'Open zoom with caption'],
] as const) {
  for (const theme of SHIPPED_THEMES) {
    test(`in light mode, a single photo's caption keeps 4.5:1 on its backing over a white page and photo (${story}, ${theme})`, async ({
      page,
    }) => {
      await page.route(/\/sample-[a-z]+-\d+x\d+[^/]*\.svg/, async route =>
        route.fulfill({
          contentType: 'image/svg+xml',
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#ffffff"/></svg>',
        }),
      );
      await page.goto(
        `${storybook()}/iframe.html?id=${story}&viewMode=story&globals=astryxTheme:${theme};colorMode:light`,
      );
      await page.locator('#storybook-root > *').first().waitFor();
      // The page behind the viewer is white, the lightest it can be.
      await page.addStyleTag({
        content:
          'html, body, #storybook-root { background: #ffffff !important; }',
      });
      await frames(page, 2);
      const driver = await touchDriver(page);
      const opener = await page
        .getByRole('button', {name: trigger})
        .boundingBox();
      if (opener == null) {
        throw new Error('no trigger');
      }
      await driver.tap({
        x: opener.x + opener.width / 2,
        y: opener.y + opener.height / 2,
      });
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect
        .poll(async () =>
          dialog
            .locator('img')
            .first()
            .evaluate(img => (img as HTMLImageElement).naturalWidth),
        )
        .toBe(1200);
      // The caption is the viewer's description.
      const captionId = await dialog.getAttribute('aria-describedby');
      const caption = page.locator(`[id="${captionId}"]`);
      await expect(caption).toBeVisible();
      const {value} = await captionContrast(page, caption);
      expect(value).toBeGreaterThanOrEqual(4.5);
    });
  }
}

// A light page's overlay is the lightest backdrop under the caption's band.
for (const theme of SHIPPED_THEMES) {
  test(`in light mode, a gallery's caption keeps 4.5:1 in its band (${theme})`, async ({
    page,
  }) => {
    await page.route(/\/sample-[a-z]+-\d+x\d+[^/]*\.svg/, async route =>
      route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="3000" height="2000"><rect width="3000" height="2000" fill="#fff"/></svg>',
      }),
    );
    await page.goto(
      `${storybook()}/iframe.html?id=core-lightbox--gallery-with-captions&viewMode=story&globals=astryxTheme:${theme};colorMode:light`,
    );
    await page.locator('#storybook-root > *').first().waitFor();
    await frames(page, 2);
    const driver = await touchDriver(page);
    const opener = await page
      .getByRole('button', {name: 'Open gallery with captions'})
      .boundingBox();
    if (opener == null) {
      throw new Error('no opener');
    }
    await driver.tap({
      x: opener.x + opener.width / 2,
      y: opener.y + opener.height / 2,
    });
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const caption = dialog.locator('[data-lightbox-caption]').first();
    await expect(caption).toBeVisible();
    const {value} = await captionContrast(page, caption);
    expect(value).toBeGreaterThanOrEqual(4.5);
  });
}

test('the stage fills the phone screen and fits the photo', async ({page}) => {
  const {state} = await openViewer(page);
  const s = await state();
  const viewport = page.viewportSize() ?? {width: 0, height: 0};
  expect(s.stage.width).toBe(viewport.width);
  expect(s.stage.height).toBe(viewport.height);
  expect(s.fit.width).toBe(viewport.width);
  expect(s.fit.height).toBeCloseTo((viewport.width * 2000) / 3000, 0);
  expect(s.fit.y).toBeCloseTo((viewport.height - s.fit.height) / 2, 0);
  expect([s.x, s.y, s.scale]).toEqual([0, 0, 1]);
});

test('a pinch keeps the photo point under the fingers, and the page does not zoom', async ({
  page,
}) => {
  const {driver, state, photo} = await openViewer(page);
  const before = await state();
  const centre = {x: 150, y: before.stage.y + before.stage.height / 2 + 30};
  // The photo point under the centroid when the pinch begins (past its 8 px
  // threshold the fingers have already moved a little).
  let anchor: {u: number; v: number} | null = null;
  // Spread and move: the centroid travels 40 px right and 20 px up.
  const spread = pinch({
    center: centre,
    fromDistance: 80,
    toDistance: 260,
    durationMs: 400,
  });
  const moved: TouchScript = spread.map(frame => {
    const p = Math.min(1, frame.t / 400);
    return {
      t: frame.t,
      fingers: frame.fingers.map(f => ({
        ...f,
        x: f.x + 40 * p,
        y: f.y - 20 * p,
      })),
    };
  });
  const errors: number[] = [];
  const scales: number[] = [];
  let moves = 0;
  const lastMove = toTouchEvents(moved)
    .map(step => step.type)
    .lastIndexOf('touchMove');
  // The centroid of the touches the page received (the engine may round a
  // scripted position), which is what the stage follows.
  await page.evaluate(() => {
    document.addEventListener(
      'touchmove',
      event => {
        (window as unknown as {__touches: {x: number; y: number}[]}).__touches =
          [...event.touches].map(touch => ({
            x: touch.clientX,
            y: touch.clientY,
          }));
      },
      {capture: true, passive: true},
    );
  });
  await driver.play(moved, {
    onEvent: async (step, index) => {
      if (step.type !== 'touchMove' || step.fingers.length < 2) {
        return;
      }
      moves++;
      // A read after the last move holds the lift back by its round trip.
      // Past the 40 ms stillness interval, the page then reads a resting
      // finger.
      if (index === lastMove) {
        return;
      }
      // The photo and the touches the page received, in one evaluate. The
      // page takes a touch with its frame, after the dispatch returns. So two
      // reads could straddle one on a busy page: the photo from one move and
      // the fingers from the next. An anchor taken from such a pair stays off
      // by that move for the whole pinch.
      const {touches: received = [], ...s} = await readState(photo, {
        touches: true,
      });
      const centroid =
        received.length === 2
          ? {
              x: (received[0].x + received[1].x) / 2,
              y: (received[0].y + received[1].y) / 2,
            }
          : {
              x: (step.fingers[0].x + step.fingers[1].x) / 2,
              y: (step.fingers[0].y + step.fingers[1].y) / 2,
            };
      if (anchor == null) {
        if (s.scale !== 1) {
          anchor = photoPointAt(s, centroid);
        }
        return;
      }
      const shown = pagePointOf(s, anchor.u, anchor.v);
      errors.push(Math.hypot(shown.x - centroid.x, shown.y - centroid.y));
      scales.push(s.scale);
    },
  });
  expect(moves).toBeGreaterThan(10);
  expect(errors.length).toBeGreaterThan(5);
  // UIKit keeps the point within 1 pt; one event of lag is allowed here.
  expect(Math.max(...errors), JSON.stringify(errors)).toBeLessThan(2);
  // The zoom grew with the fingers and kept no momentum after the lift.
  expect(scales.every((s, i) => i === 0 || s >= scales[i - 1] - 0.001)).toBe(
    true,
  );
  await frames(page, 3);
  const lifted = await state();
  await frames(page, 18);
  const later = await state();
  expect(later.scale).toBeCloseTo(lifted.scale, 3);
  expect(later.scale).toBeGreaterThan(2.5);
  expect(await pageScale(page)).toBe(1);
});

test('a pinch on the controls still zooms the page', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== 'chromium',
    'native pinch-zoom from scripted touches is Chromium-only',
  );
  const {driver, dialog} = await openViewer(page);
  const close = dialog.getByRole('button', {name: 'Close'});
  const box = await close.boundingBox();
  if (box == null) {
    throw new Error('no close button');
  }
  await driver.play(
    pinch({
      center: {x: box.x + box.width / 2, y: box.y + box.height / 2},
      fromDistance: 30,
      toDistance: 200,
      durationMs: 400,
    }),
  );
  await expect.poll(async () => pageScale(page)).toBeGreaterThan(1.5);
});

test('past the minimum the zoom gives way, then springs back on springs.settle', async ({
  page,
}, testInfo) => {
  const {driver, photo, state} = await openViewer(page);
  const before = await state();
  const centre = {x: 201, y: before.stage.y + before.stage.height / 2};
  let shown = 1;
  let pinchScale = 1;
  // Armed before the lift starts the settle. A hold sent after it comes a
  // round trip late, and a loaded runner can find the settle over.
  const hold = await armHold(page, photo, {
    judges: {target: photo, property: 'scale'},
  });
  await driver.play(
    pinch({
      center: centre,
      fromDistance: 300,
      toDistance: 100,
      durationMs: 300,
      // On a loaded runner a 100 ms rest can still read as moving. The
      // return then starts at the pinch's speed, not from rest.
      restMs: 300,
    }),
    {
      onEvent: async step => {
        if (step.type === 'touchMove' && step.fingers.length === 2) {
          shown = (await state()).scale;
          pinchScale = Math.abs(step.fingers[1].x - step.fingers[0].x);
        }
      },
    },
  );
  // The recognizer's scale is relative to the span when the pinch began
  // (past its 8 px hysteresis); UIKit's law maps it to the shown zoom.
  const recognizerScale = pinchScale / (300 - 8);
  expect(shown).toBeCloseTo(1 / (2 - recognizerScale), 2);
  const held = await hold.held();
  const duration = Math.max(...held.map(a => a.curveEndMs));
  const samples = curveOf(
    await sampleCurve(photo, timeline(duration)),
    'scaleX',
  );
  await releaseAnimations(page);
  const from = samples[0].value;
  // The fingers rest before they lift, so the return starts at rest.
  const expected = (t: number) => from + (1 - from) * springStep(SETTLE, t);
  const result = compareCurve(samples, expected, 0.01);
  await writeEvidence(
    'curves/lightbox-zoom-past-minimum',
    {
      [`${testInfo.project.name}.json`]: JSON.stringify(
        {held, samples, result},
        null,
        1,
      ),
    },
    testInfo,
  );
  expect(from).toBeCloseTo(shown, 2);
  // The spring runs past the eased curve's 400 ms cap.
  expect(duration).toBeGreaterThan(400);
  expect(result.maxError, JSON.stringify(result.worst)).toBeLessThanOrEqual(
    0.01,
  );
  await waitForRest(photo);
  const rest = await state();
  expect([rest.x, rest.y, rest.scale]).toEqual([0, 0, 1]);
});

test("past the maximum the zoom gives way by UIKit's law and settles about the last centroid", async ({
  page,
}) => {
  // A 600 × 400 photo on a 3× phone has a low maximum, so one pinch passes
  // it. Six times the zoom that shows its pixels 1:1 is 2.985, above the
  // fill zoom.
  const {driver, photo, state} = await openViewer(page, {
    width: 600,
    height: 400,
  });
  const before = await state();
  const dpr = await page.evaluate(() => window.devicePixelRatio);
  const max = Math.max(
    before.stage.height / before.fit.height,
    (6 * 600) / (before.fit.width * dpr),
  );
  const centre = {x: 220, y: before.stage.y + before.stage.height / 2};
  let last = before;
  let span = 0;
  await driver.play(
    pinch({
      center: centre,
      fromDistance: 70,
      toDistance: 330,
      durationMs: 400,
      restMs: 100,
    }),
    {
      onEvent: async step => {
        if (step.type === 'touchMove' && step.fingers.length === 2) {
          last = await state();
          span = Math.abs(step.fingers[1].x - step.fingers[0].x);
        }
      },
    },
  );
  const recognizerScale = span / (70 + 8);
  expect(recognizerScale).toBeGreaterThan(max);
  expect(last.scale).toBeCloseTo(max * (2 - max / recognizerScale), 2);
  // The photo point under the last centroid stays there through the settle.
  const anchor = photoPointAt(last, centre);
  await waitForAnimation(photo);
  await waitForRest(photo);
  const rest = await state();
  expect(rest.scale).toBeCloseTo(max, 3);
  const shown = pagePointOf(rest, anchor.u, anchor.v);
  // Unless the stage's edge stopped it (it keeps the photo inside).
  const clampedX =
    rest.x === 0 ||
    Math.abs(rest.x - (rest.stage.width - rest.fit.width * rest.scale)) < 0.5;
  if (!clampedX) {
    expect(shown.x).toBeCloseTo(centre.x, 0);
  }
  expect(await pageScale(page)).toBe(1);
});

for (const key of ['0', '-']) {
  test(`the ${key} key pressed while a finger holds the zoomed photo returns it to the fitted size`, async ({
    page,
  }) => {
    const {driver, photo, stage, state} = await openViewer(page);
    const before = await state();
    const centre = {
      x: before.stage.x + before.stage.width / 2,
      y: before.stage.y + before.stage.height / 2,
    };
    await driver.play(doubleTap(centre), DOUBLE_TAP);
    await expect.poll(async () => (await state()).scale).toBeGreaterThan(1.5);
    await waitForRest(photo);
    await stage.focus();
    // A finger holds a pan on the zoomed photo while the key is pressed.
    const finger = await driver.press(centre);
    for (const dx of [-8, -16, -24, -32]) {
      await finger.move({x: centre.x + dx, y: centre.y});
    }
    await page.keyboard.press(key);
    await finger.lift();
    await waitForRest(photo);
    const after = await state();
    expect(after.scale).toBeCloseTo(1, 3);
    expect(after.x).toBeCloseTo(0, 1);
    expect(after.y).toBeCloseTo(0, 1);
    await expect(stage).toHaveAttribute('aria-pressed', 'false');
  });
}

test('the 0 key pressed during a pinch from the fitted size returns the photo to the fitted size', async ({
  page,
}) => {
  const {driver, photo, stage, state} = await openViewer(page);
  const before = await state();
  const centre = {
    x: before.stage.x + before.stage.width / 2,
    y: before.stage.y + before.stage.height / 2,
  };
  await stage.focus();
  // Two fingers spread about a still centre, rest, and lift together, so no
  // finger is left down to pan after the pinch ends.
  const played = driver.play(
    pinch({
      center: centre,
      fromDistance: 80,
      toDistance: 240,
      durationMs: 300,
      restMs: 1500,
    }),
  );
  await expect.poll(async () => (await state()).scale).toBeGreaterThan(1.5);
  await page.keyboard.press('0');
  await played;
  await waitForRest(photo);
  const after = await state();
  expect(after.scale).toBeCloseTo(1, 3);
  expect(after.x).toBeCloseTo(0, 1);
  expect(after.y).toBeCloseTo(0, 1);
  await expect(stage).toHaveAttribute('aria-pressed', 'false');
});

test('the 0 key pressed during a pinch past the maximum returns the photo to the fitted size as the fingers lift one by one', async ({
  page,
}) => {
  // A 600 × 400 photo has a low maximum, so one pinch passes it.
  const {driver, photo, stage, state} = await openViewer(page, {
    width: 600,
    height: 400,
  });
  const before = await state();
  const centre = {x: 220, y: before.stage.y + before.stage.height / 2};
  await stage.focus();
  // The fingers spread past the maximum, and their centre moves, so a pan
  // runs with the pinch.
  const left = await driver.press({x: centre.x - 35, y: centre.y}, {id: 0});
  const right = await driver.press({x: centre.x + 35, y: centre.y}, {id: 1});
  for (const [d, shift] of [
    [70, 8],
    [110, 16],
    [140, 24],
    [165, 30],
  ]) {
    await left.move({x: centre.x - d + shift, y: centre.y});
    await right.move({x: centre.x + d + shift, y: centre.y});
  }
  await page.keyboard.press('0');
  await right.lift();
  await left.move({x: centre.x - 165 + 34, y: centre.y});
  await left.lift();
  await waitForRest(photo);
  const after = await state();
  expect(after.scale).toBeCloseTo(1, 3);
  expect(after.x).toBeCloseTo(0, 1);
  expect(after.y).toBeCloseTo(0, 1);
  await expect(stage).toHaveAttribute('aria-pressed', 'false');
});

test('a double tap zooms until the photo fills the screen, about the tapped point', async ({
  page,
}, testInfo) => {
  const {driver, photo, stage, state} = await openViewer(page);
  const before = await state();
  const at = {x: 120, y: before.stage.y + before.stage.height / 2};
  const tapped = photoPointAt(before, at);
  // Armed before the taps, so the zoom is held as it starts.
  const hold = await armHold(page, photo, {
    judges: {target: photo, property: 'scale'},
  });
  await driver.play(doubleTap(at), DOUBLE_TAP);
  const held = await hold.held();
  const duration = Math.max(...held.map(a => a.curveEndMs));
  const samples = curveOf(
    await sampleCurve(photo, timeline(duration)),
    'scaleX',
  );
  await releaseAnimations(page);
  const fill = before.stage.height / before.fit.height;
  // Lightbox's main interaction is a gesture, so a tap's zoom settles on the
  // same spring as a pinch's, from rest.
  const expected = (t: number) => 1 + (fill - 1) * springStep(SETTLE, t);
  const result = compareCurve(samples, expected, 0.02);
  await writeEvidence(
    'curves/lightbox-double-tap-zoom',
    {
      [`${testInfo.project.name}.json`]: JSON.stringify(
        {held, samples, result},
        null,
        1,
      ),
    },
    testInfo,
  );
  expect(result.maxError, JSON.stringify(result.worst)).toBeLessThanOrEqual(
    0.02,
  );
  await waitForRest(photo);
  const zoomed = await state();
  expect(zoomed.scale).toBeCloseTo(fill, 3);
  // The tapped photo point stays under the finger across the screen. Up and
  // down, the photo exactly fills the screen.
  const shown = pagePointOf(zoomed, tapped.u, tapped.v);
  expect(shown.x).toBeCloseTo(at.x, 0);
  expect(zoomed.fit.y + zoomed.y).toBeCloseTo(0, 0);
  await expect(stage).toHaveAttribute('aria-pressed', 'true');
  // Again: back to the fitted size.
  await driver.play(doubleTap({x: 300, y: at.y}), DOUBLE_TAP);
  await waitForAnimation(photo);
  await waitForRest(photo);
  const fitted = await state();
  expect([fitted.x, fitted.y, fitted.scale]).toEqual([0, 0, 1]);
  await expect(stage).toHaveAttribute('aria-pressed', 'false');
});

test("a double tap near the photo's top edge stops at the screen's top edge", async ({
  page,
}) => {
  const {driver, photo, state} = await openViewer(page);
  const before = await state();
  // Kept in place, the tapped point would leave a gap above the photo.
  await driver.play(
    doubleTap({
      x: before.stage.x + before.stage.width / 2,
      y: before.stage.y + before.fit.y + 10,
    }),
    DOUBLE_TAP,
  );
  await waitForAnimation(photo);
  await waitForRest(photo);
  const zoomed = await state();
  expect(zoomed.fit.y + zoomed.y).toBeCloseTo(0, 1);
});

test('a zoomed pan tracks the finger, rubber-bands past the edge and returns', async ({
  page,
}) => {
  const {driver, photo, state} = await openViewer(page);
  const before = await state();
  const mid = {x: 201, y: before.stage.y + before.stage.height / 2};
  await driver.play(doubleTap(mid), DOUBLE_TAP);
  await waitForAnimation(photo);
  await waitForRest(photo);
  const zoomed = await state();
  // Room to the left edge: the photo's left edge is this far off screen.
  const room = -(zoomed.fit.x + zoomed.x);
  const overshoot = 120;
  const xs: number[] = [];
  await driver.play(
    drag(
      mid,
      {x: mid.x + room + overshoot + 10, y: mid.y},
      {durationMs: 500, restMs: 150},
    ),
    {
      onEvent: async step => {
        if (step.type === 'touchMove') {
          xs.push((await state()).x);
        }
      },
    },
  );
  // 1:1 until the edge (after the 10 px hysteresis), then UIScrollView's
  // rubber band over the stage width: (1 − 1 ÷ (x·0.55 ÷ d + 1))·d.
  const d = zoomed.stage.width;
  const banded = (1 - 1 / ((overshoot * 0.55) / d + 1)) * d;
  expect(xs.at(-1)).toBeCloseTo(zoomed.x + room + banded, 0);
  await waitForRest(photo);
  const back = await state();
  expect(back.fit.x + back.x).toBeCloseTo(0, 1);
  expect(back.scale).toBeCloseTo(zoomed.scale, 6);
});

test("a single zoomed photo's drag outward from the edge it rests at rubber-bands and returns", async ({
  page,
}) => {
  const {driver, photo, state} = await openViewer(page);
  const before = await state();
  const mid = {x: 201, y: before.stage.y + before.stage.height / 2};
  await driver.play(doubleTap(mid), DOUBLE_TAP);
  await waitForAnimation(photo);
  await waitForRest(photo);
  const zoomed = await state();
  // First the photo comes to rest with its left edge on the screen's.
  const room = -(zoomed.fit.x + zoomed.x);
  await driver.play(
    drag(mid, {x: mid.x + room + 10, y: mid.y}, {durationMs: 400, restMs: 150}),
  );
  await waitForRest(photo);
  const atEdge = await state();
  expect(atEdge.fit.x + atEdge.x).toBeCloseTo(0, 1);
  // Then a drag that starts there and heads outward. With no pager to take
  // it, the pan begins and gives past the edge, as on main.
  const overshoot = 120;
  const xs: number[] = [];
  await driver.play(
    drag(
      mid,
      {x: mid.x + overshoot + 10, y: mid.y},
      {durationMs: 500, restMs: 150},
    ),
    {
      onEvent: async step => {
        if (step.type === 'touchMove') {
          xs.push((await state()).x);
        }
      },
    },
  );
  const d = zoomed.stage.width;
  const banded = (1 - 1 / ((overshoot * 0.55) / d + 1)) * d;
  expect(xs.at(-1)).toBeCloseTo(atEdge.x + banded, 0);
  await waitForRest(photo);
  const back = await state();
  expect(back.fit.x + back.x).toBeCloseTo(0, 1);
  expect(back.scale).toBeCloseTo(zoomed.scale, 6);
});

test('a zoomed flick coasts and stops at the far edge', async ({page}) => {
  const {driver, photo, state} = await openViewer(page);
  const before = await state();
  const mid = {x: 201, y: before.stage.y + before.stage.height / 2};
  await driver.play(doubleTap(mid), DOUBLE_TAP);
  await waitForAnimation(photo);
  await waitForRest(photo);
  // Bring the photo within 160 px of its far edge with a slow drag, held
  // still before the lift so it does not coast. The flick's own 120 px leave
  // 40 for the coast, which it reaches at any release velocity the run
  // measures. Under load, Linux WebKit delivers a flick's moves in bursts,
  // and its release velocity came out as low as ~350 px/s.
  const near = await state();
  const toEdge =
    near.fit.x + near.x + near.fit.width * near.scale - near.stage.width;
  const from = {x: near.stage.width - 20, y: mid.y};
  await driver.play(
    drag(
      from,
      {x: from.x - (toEdge - 160), y: from.y},
      {durationMs: 600, restMs: 150},
    ),
  );
  await waitForRest(photo);
  const script = flick(mid, {
    velocity: {x: -1500, y: 0},
    durationMs: 80,
    hz: 120,
  });
  const liftOffset = await recordLiftOffset(photo);
  await driver.play(script);
  await frames(page, 6);
  const coasting = await state();
  // The photo kept moving after the lift.
  expect(coasting.x).toBeLessThan((await liftOffset()) - 5);
  await waitForRest(photo, {timeout: 8_000});
  const rest = await state();
  // At the right edge: the photo's right edge on the stage's.
  expect(rest.fit.x + rest.x + rest.fit.width * rest.scale).toBeCloseTo(
    rest.stage.width,
    0,
  );
});

test('a finger landing on a coasting photo stops it where it shows', async ({
  page,
}) => {
  // The page clock that lets the scene stop mid-coast, before the story
  // loads.
  await installPageFreeze(page);
  const {driver, photo, state} = await openViewer(page);
  await installTimerGate(page);
  const before = await state();
  const mid = {x: 201, y: before.stage.y + before.stage.height / 2};
  await driver.play(doubleTap(mid), DOUBLE_TAP);
  await waitForAnimation(photo);
  await waitForRest(photo);
  // The offset at which the photo's right side meets the stage's: the stop
  // check below needs the landing 20 px short of it.
  const zoomed = await state();
  const edge =
    zoomed.stage.width - zoomed.fit.width * zoomed.scale - zoomed.fit.x;
  // The photo's offset at the flick's lift, read in the page.
  const liftOffset = await recordLiftOffset(photo);
  await photo.evaluate(el => el.setAttribute('data-freeze-photo', ''));
  // The scene stops once the coast has carried the photo 10 px past the
  // lift, however late this process reacts. A poll from here can land the
  // finger after the coast ends.
  const coasting = freezePageWhen(
    page,
    () => {
      const record = globalThis as unknown as {
        __liftOffset?: number;
        __coastFrames?: {t: number}[];
        __harnessFreeze: {realNow: () => number};
      };
      const lift = record.__liftOffset;
      const img = document.querySelector('[data-freeze-photo]') as Element;
      const translate = getComputedStyle(img).translate;
      const x = translate === 'none' ? 0 : parseFloat(translate);
      // Every frame checked, on the real clock: the longest gap in the coast
      // tells a late freeze from a fast coast.
      record.__coastFrames ??= [];
      record.__coastFrames.push({t: record.__harnessFreeze.realNow()});
      return (
        lift != null &&
        x < lift - 10 &&
        img.getAnimations().some(a => a.playState === 'running')
      );
    },
    undefined,
  );
  await driver.play(
    flick(mid, {velocity: {x: -900, y: 0}, durationMs: 80, hz: 120}),
  );
  await coasting;
  // A starved page draws its first frame past the 10 px late. The
  // compositor coasts on meanwhile, and the scene freezes where the screen
  // is, which can be the photo's edge. The landing then catches a photo that
  // the edge stopped, so the run proves nothing about the finger.
  const {x: frozenX} = await state();
  if (frozenX <= edge + 20) {
    const {coasting, gap, spanMs} = await photo.evaluate(
      (img, [from, to]) => {
        const record = globalThis as unknown as {
          __coastFrames?: {t: number}[];
          __harnessFreeze: {offset: number};
        };
        const coast = img
          .getAnimations()
          .find(animation =>
            (animation.effect as KeyframeEffect | null)
              ?.getKeyframes()
              .some(k => k.translate != null),
          );
        if (coast == null) {
          return {coasting: false, gap: 0, spanMs: Number.NaN};
        }
        // A gap counts only from the coast's start, on the real clock: a
        // stall that ends before the coast starts cannot carry it.
        const start = Number(coast.startTime) + record.__harnessFreeze.offset;
        const coastFrames = record.__coastFrames ?? [];
        let longest = 0;
        for (let i = 1; i < coastFrames.length; i++) {
          const gapStart = Math.max(coastFrames[i - 1].t, start);
          longest = Math.max(longest, coastFrames[i].t - gapStart);
        }
        // The coast's own time from `from` to `to`. The held coast steps
        // linearly between its keyframes.
        const effect = coast.effect as KeyframeEffect;
        const duration = Number(effect.getComputedTiming().duration);
        const keys = effect.getKeyframes().map(k => ({
          offset: k.computedOffset,
          x: parseFloat(String(k.translate)),
        }));
        const timeAt = (bound: number) => {
          for (let i = 1; i < keys.length; i++) {
            const [a, b] = [keys[i - 1], keys[i]];
            if (a.x > bound && b.x <= bound) {
              const along = (a.x - bound) / (a.x - b.x);
              return (a.offset + (b.offset - a.offset) * along) * duration;
            }
          }
          return Number.NaN;
        };
        return {
          coasting: true,
          gap: longest,
          spanMs: timeAt(to) - timeAt(from),
        };
      },
      [(await liftOffset()) - 10, edge + 20] as const,
    );
    const fromEdge = frozenX - edge;
    // Past the edge, the photo is in its bounce.
    const place =
      fromEdge >= 0
        ? `${fromEdge.toFixed(1)} px from its edge`
        : `${(-fromEdge).toFixed(1)} px past its edge`;
    if (!coasting) {
      throw new Error(
        `the scene froze with the photo ${place}, with no coast running`,
      );
    }
    // Starvation explains the late freeze only when no frame came for as
    // long as the coast takes to cross the span.
    if (gap > FRAME_STARVATION_MS && gap >= spanMs) {
      throw new FrameStarvationError({
        by: 'freezePageWhen',
        during:
          "the coast ran from 10 px past the lift to 20 px short of the photo's edge",
        frames: 0,
        min: 1,
        longestGapMs: gap,
        cause: `the coast takes ${spanMs.toFixed(1)} ms over that span, and the scene froze with the photo ${place}. The page was starved of frames (a loaded machine, or a long task on the page), so the run proves nothing about the landing`,
      });
    }
    throw new Error(
      `the scene froze with the photo ${place}. The longest gap between frames in the coast was ${gap.toFixed(1)} ms, and the coast takes ${spanMs.toFixed(1)} ms from 10 px past the lift to 20 px short of the edge: a frame came in time to stop it there, so starvation does not explain the late freeze`,
    );
  }
  // The landing must find the coast still running, or it proves nothing.
  await photo.evaluate(el => {
    // The pointer event comes first, and the photo stops on it.
    window.addEventListener(
      'pointerdown',
      () => {
        (globalThis as unknown as {coastAtTouch?: boolean}).coastAtTouch = el
          .getAnimations()
          .some(a => a.playState === 'running');
      },
      {capture: true, once: true},
    );
  });
  // The finger lands in the frozen scene. The scene thaws after the first
  // read, and the finger rests 250 ms and lifts without moving.
  const reads: PhotoState[] = [];
  await driver.play(
    [
      {t: 0, fingers: [{id: 0, x: 120, y: mid.y}]},
      {t: 250, fingers: []},
    ],
    {
      onEvent: async (_step, index) => {
        reads.push(await state());
        if (index === 0) {
          await thawPage(page);
        }
      },
    },
  );
  expect(
    await page.evaluate(
      () => (globalThis as unknown as {coastAtTouch?: boolean}).coastAtTouch,
    ),
  ).toBe(true);
  // Read at the touch-down and at the lift.
  expect(reads).toHaveLength(2);
  const [{x: caughtX}, {x: heldX, stage, fit, scale}] = reads;
  // The coast stopped at once, where it showed, short of the edge.
  expect(heldX).toBeCloseTo(caughtX, 1);
  expect(heldX).toBeGreaterThan(stage.width - fit.width * scale - fit.x + 20);
  // Inside the stage, the lift with no drag leaves it there.
  await frames(page, 15);
  expect((await state()).x).toBeCloseTo(heldX, 1);
});

test('a finger left down after a pinch keeps panning without a jump', async ({
  page,
}) => {
  const {driver, photo, state} = await openViewer(page);
  test.skip(!driver.partialLifts, PARTIAL_LIFT_SKIP);
  const before = await state();
  const mid = {x: 201, y: before.stage.y + before.stage.height / 2};
  await driver.play(doubleTap(mid), DOUBLE_TAP);
  await waitForAnimation(photo);
  await waitForRest(photo);
  // Two fingers spread and drift left together, then the right one lifts
  // and the left one drags on 60 px.
  const script: TouchFrame[] = [];
  for (let i = 0; i <= 12; i++) {
    const p = i / 12;
    script.push({
      t: i * 16,
      fingers: [
        {id: 0, x: 170 - 30 * p, y: mid.y},
        {id: 1, x: 250 - 10 * p, y: mid.y},
      ],
    });
  }
  script.push({t: 13 * 16, fingers: [{id: 0, x: 140, y: mid.y}]});
  for (let i = 1; i <= 12; i++) {
    script.push({
      t: (13 + i) * 16,
      fingers: [{id: 0, x: 140 - 5 * i, y: mid.y}],
    });
  }
  script.push({t: 26 * 16 + 150, fingers: []});
  const xs: {type: string; x: number}[] = [];
  await driver.play(script, {
    onEvent: async step => {
      // A touchmove nothing has cancelled yet reaches the page with the next
      // frame (Chromium aligns them to it): read once it has.
      await frames(page, 1);
      xs.push({type: step.type, x: (await state()).x});
    },
  });
  const lift = xs.findIndex(e => e.type === 'touchEnd');
  const lastMove = xs.map(e => e.type).lastIndexOf('touchMove');
  expect(lift).toBeGreaterThan(0);
  // No jump when the second finger lifts, then 1:1 with the finger left.
  expect(Math.abs(xs[lift].x - xs[lift - 1].x)).toBeLessThan(1);
  expect(xs[lift].x - xs[lastMove].x).toBeCloseTo(60, 0);
});

test('a tap beside the photo closes the viewer; a tap on it does not', async ({
  page,
}) => {
  const {driver, dialog, state} = await openViewer(page);
  const s = await state();
  await driver.play([
    {t: 0, fingers: [{id: 0, x: 201, y: s.stage.y + s.stage.height / 2}]},
    {t: 50, fingers: []},
  ]);
  // A single tap waits out the double tap's 300 ms. Forty frames pass that
  // at up to 120 Hz.
  await frames(page, 40);
  await expect(dialog).toBeVisible();
  await driver.play([
    {t: 0, fingers: [{id: 0, x: 201, y: s.stage.y + 60}]},
    {t: 50, fingers: []},
  ]);
  await expect(dialog).toBeHidden();
});

test('the double-tap zoom keeps advancing every frame while the main thread is blocked', async ({
  page,
  browserName,
}, testInfo) => {
  const {driver, photo, state} = await openViewer(page);
  const before = await state();
  await markElement(photo, {mode: 'outline'});
  // A compositor-only control animation in the same window: what the
  // compositor presented while the main thread spun, on this machine.
  const busyControl = await startBusyControl(page);
  // A second control half a leg ahead reads the frames near the first one's
  // turns. So every frame has a time of its own, and the proof predicts.
  const aheadControl = await startBusyControl(page, {ahead: true});
  const at = {x: 201, y: before.stage.y + before.stage.height / 2};
  // The same zoom at the default tempo, to compare the slowed one with.
  await driver.play(doubleTap(at), DOUBLE_TAP);
  const atTempo1 = curvesByProperty(await waitForAnimation(photo));
  await waitForRest(photo);
  await driver.play(doubleTap(at), DOUBLE_TAP);
  await waitForAnimation(photo);
  await waitForRest(photo);
  // With the main thread blocked, a loaded runner's compositor presents a
  // frame every 100 to 250 ms. The spring moves for half a second, which
  // leaves too few frames to judge. So the zoom plays at a slow tempo.
  await slowViewer(page, ZOOM_TEMPO);
  const since = await page.evaluate(() => performance.now());
  const cast = await startScreencast(page);
  // The page itself waits for the zoom and blocks one frame into it. The
  // spring covers most of its travel early, and a round trip from the test
  // would start the block too late.
  const blocking = blockMainThread(page, ZOOM_BLOCK_MS, {during: photo});
  await driver.play(doubleTap(at), DOUBLE_TAP);
  const block = await blocking;
  // Lightbox's own zoom played at that tempo. Each curve is that many times
  // as long as at tempo 1, and still runs after the block.
  const slowed = curvesByProperty(await waitForAnimation(photo, {since}));
  expect([...slowed.keys()].sort()).toEqual([...atTempo1.keys()].sort());
  expect(slowed.size).toBeGreaterThan(0);
  for (const [property, run] of slowed) {
    const ratio = run.ms / (atTempo1.get(property)?.ms ?? Number.NaN);
    expect(ratio, property).toBeGreaterThan(ZOOM_TEMPO - 0.1);
    expect(ratio, property).toBeLessThan(ZOOM_TEMPO + 0.1);
    expect(run.isRunning, property).toBe(true);
  }
  // A few frames after the block, so the screencast holds its end.
  await frames(page, 6);
  const castFrames = await cast.stop();
  const tracked = await trackMarker(page, castFrames);
  const control = await trackMarker(page, castFrames, {rgb: CONTROL_RGB});
  const ahead = await trackControl(page, castFrames, {ahead: true});
  // The run's frames and storyboard, kept whatever the proof concludes.
  const record = async (
    result:
      | {proof: BusyProof}
      | {unjudged: ReadonlyArray<UnjudgedFrame>}
      | {error: string},
    judged: {from: number; to: number},
  ) => {
    await writeEvidence(
      'busy-main-thread/lightbox-double-tap-zoom',
      {
        [`${testInfo.project.name}.json`]: JSON.stringify(
          {
            block,
            controlStarts: [busyControl.start, aheadControl.start],
            ...result,
            frames: tracked.map(f => ({
              t: +(f.t - block.from).toFixed(1),
              y: f.box?.y ?? null,
              h: f.box?.height ?? null,
            })),
            control: control.map(f => ({
              t: +(f.t - block.from).toFixed(1),
              x: f.box?.x ?? null,
            })),
            ahead: ahead.map(f => ({
              t: +(f.t - block.from).toFixed(1),
              x: f.box?.x ?? null,
            })),
          },
          null,
          1,
        ),
      },
      testInfo,
    );
    const film = await castStoryboard(page, castFrames, {
      name: 'lightbox-double-tap-zoom-busy-main-thread',
      zero: block.from,
      from: block.from - 40,
      to: judged.to + 40,
      columns: 8,
      cellScale: 0.35,
      data: t => ({h: tracked.find(f => f.t === t)?.box?.height ?? -1}),
    });
    await film.write(testInfo, {block, judged});
  };
  // Every frame the control moves on is judged by the edge's predicted move.
  // A frame predicted to move under the cast's step is named in `unjudged`.
  // Where the proof falls back to the cast's step, as in WebKit, a frame
  // that step cannot show is too little to judge. It fails by name
  // (`BusyFrameUnjudgedError`). Each such run keeps its frames and storyboard.
  // WebKit shows the zoomed photo's edge in 2 px steps against a 1 px cast,
  // and the marker is on the animated photo, which holds no element for it to
  // ride, so no replay predicts there. A frame that moves under two cast steps
  // is then too little to judge. WebKit lists such frames instead, and the
  // checks below bound them.
  const isWebKit = browserName === 'webkit';
  let proof: BusyProof;
  try {
    proof = busyWindowProof(tracked, block, {
      axis: ZOOM_AXIS,
      settledWithin: zoomSettledPx(browserName),
      control,
      ahead,
      controlStarts: [busyControl.start, aheadControl.start],
      judgeEveryFrame: !isWebKit,
    });
  } catch (error) {
    if (error instanceof BusyFrameUnjudgedError) {
      await record({unjudged: error.frames}, block);
    } else if (
      error instanceof FrameStarvationError ||
      error instanceof BusyPredictionError
    ) {
      await record({error: error.message}, block);
    }
    throw error;
  }
  await record({proof}, proof.judged);
  // Judged against the control. A two-core runner's software compositor and
  // the screencast share the core the block spins on. So every compositor
  // animation presents fewer frames there, the control's too. The photo keeps
  // pace with the control, and a main-thread animation would not.
  expect(proof.verdict.failures).toEqual([]);
  // The verdict, spelled out. The top edge takes a new position on every
  // frame the control moves. In Chromium none is excused as under a cast
  // step: with `judgeEveryFrame`, an excused frame throws first, so
  // `belowStep` stays a guard on that option. In WebKit at most three are,
  // and the edge stalls no longer than the control, give or take one frame.
  // The control moves on at least the verdict's floor of four frames.
  expect(proof.control?.movedWith).toBe(proof.control?.moved);
  if (isWebKit) {
    expect(proof.control?.belowStep).toBeLessThanOrEqual(3);
    expect(proof.control?.componentStallMs).toBeLessThanOrEqual(
      (proof.control?.longestStallMs ?? 0) + FRAME_60HZ_MS,
    );
  } else {
    expect(proof.control?.belowStep).toBe(0);
  }
  expect(proof.control?.moved).toBeGreaterThanOrEqual(4);
  expect(proof.monotonic).toBe(true);
});

/**
 * The tempo the busy zoom proof plays the viewer at. Blocked, WebKit's
 * software compositor on a loaded runner presents a frame only every 190 to
 * 250 ms. At tempo 5 the spring moves for over two seconds, so its judged
 * part holds about eight such frames. At tempo 3 it held three to six.
 */
const ZOOM_TEMPO = 5;

/** One 60 Hz frame, ms. */
const FRAME_60HZ_MS = 1000 / 60;

/** How long the busy zoom proof blocks the main thread, ms. */
const ZOOM_BLOCK_MS = 2500;

/**
 * The photo's coordinate the busy zoom proof judges: its top edge. The zoom
 * grows the photo at both edges, and the cast reads each edge in whole
 * steps. So near the end the height can show no change for a frame while it
 * grows almost two steps a frame. The proof's step rules expect one edge's
 * travel, so the proof judges the top edge.
 */
const ZOOM_AXIS = 'y';

/**
 * Where the busy zoom proof stops judging, in px of the top edge from its
 * end. There the edge's move between two frames falls under the step the
 * screen shows the edge in. Near the end, each 60 Hz frame moves the spring
 * about 0.042 of what remains (2π / 2.5 s, critically damped). Chromium
 * shows the edge in 1 px steps, so its moves fall under a step 23.9 px from
 * the end. WebKit's cast reads 1 px steps, but WebKit shows the zoomed
 * photo's edge in 2 px steps: blocked, on a machine that casts every frame,
 * its top edge reads 46, 46, 44, 42, 42, 40, while the control moves on every
 * frame. So its moves fall under a step 47.6 px from the end. Judged further
 * out, each held frame is too little to judge (`BusyFrameUnjudgedError`). A
 * slower cast moves further between frames, so the bound holds there too.
 */
function zoomSettledPx(browserName: string): number {
  return browserName === 'webkit' ? 48 : 24;
}

/** Each animated property's curve length, and whether it still runs. */
function curvesByProperty(runs: ReadonlyArray<ActiveAnimation>) {
  const meta = new Set(['offset', 'easing', 'composite', 'computedOffset']);
  return new Map(
    runs.map(run => [
      Object.keys(run.keyframes[0] ?? {})
        .filter(key => !meta.has(key))
        .sort()
        .join(','),
      {ms: run.to - run.from, isRunning: run.finishedAt == null},
    ]),
  );
}

/**
 * Breaks the zoom for the busy proof's controls. `main-thread` pauses each
 * of the zoom's animations and moves its time from frame callbacks, and
 * `frozen` pauses it.
 */
async function breakZoom(
  page: Page,
  pace: 'main-thread' | 'frozen',
): Promise<void> {
  await page.evaluate(mode => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (keyframes, options) {
      const animation = animate.call(this, keyframes, options);
      if (
        !(this instanceof HTMLImageElement) ||
        this.closest('dialog') == null
      ) {
        return animation;
      }
      animation.pause();
      if (mode === 'main-thread') {
        const from = performance.now();
        const start = Number(animation.currentTime ?? 0);
        const step = (now: number) => {
          if (animation.playState !== 'idle') {
            animation.currentTime = start + now - from;
            requestAnimationFrame(step);
          }
        };
        requestAnimationFrame(step);
      }
      return animation;
    };
  }, pace);
}

for (const pace of ['main-thread', 'frozen'] as const) {
  test(`the busy proof fails a slowed double-tap zoom that ${pace === 'frozen' ? 'freezes' : 'the main thread drives'}`, async ({
    page,
    browserName,
  }) => {
    const {driver, photo, state} = await openViewer(page);
    const before = await state();
    await markElement(photo, {mode: 'outline'});
    await startBusyControl(page);
    await slowViewer(page, ZOOM_TEMPO);
    await breakZoom(page, pace);
    const cast = await startScreencast(page);
    await driver.play(
      doubleTap({x: 201, y: before.stage.y + before.stage.height / 2}),
      DOUBLE_TAP,
    );
    // Neither runs on the compositor, so the block starts after the tap.
    await page.waitForTimeout(150);
    const block = await blockMainThread(page, ZOOM_BLOCK_MS);
    await frames(page, 6);
    const castFrames = await cast.stop();
    const tracked = await trackMarker(page, castFrames);
    const control = await trackMarker(page, castFrames, {rgb: CONTROL_RGB});
    let failures: ReadonlyArray<string>;
    try {
      failures = busyWindowProof(tracked, block, {
        axis: ZOOM_AXIS,
        settledWithin: zoomSettledPx(browserName),
        control,
      }).verdict.failures;
    } catch (error) {
      // A run the machine starved proves nothing, so it fails by name and
      // never counts as this proof's red.
      if (error instanceof FrameStarvationError) {
        throw error;
      }
      // A zoom that never moved has settled before the window: a red too.
      expect(error).toBeInstanceOf(BusyWindowTooLateError);
      failures = [(error as Error).message];
    }
    expect(failures.length).toBeGreaterThan(0);
  });
}

test('the zoom settles and the pinch do no Layout or Paint per frame', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'rendering traces are Chromium-only');
  const {driver, photo, state} = await openViewer(page);
  const before = await state();
  let zoom = {from: 0, to: 0};
  let pinchWindow = {from: 0, to: 0};
  // The zoom is announced in a polite live region, the page's or the
  // viewer's own, which empties 2 s later and lays out then. The pinch is
  // traced once that has happened.
  const politeRegions =
    '[data-astryx-live-region="polite"], [data-astryx-modal-live-region="polite"]';
  await page.evaluate(selector => {
    const record = window as unknown as {zoomAnnounced?: boolean};
    new MutationObserver(() => {
      const regions = document.querySelectorAll(selector);
      if (Array.from(regions).some(region => region.textContent !== '')) {
        record.zoomAnnounced = true;
      }
    }).observe(document, {childList: true, characterData: true, subtree: true});
  }, politeRegions);
  const zoomTrace = await traceRendering(page, async () => {
    await driver.play(
      doubleTap({x: 201, y: before.stage.y + before.stage.height / 2}),
      DOUBLE_TAP,
    );
    [zoom] = await waitForAnimation(photo);
    await waitForRest(photo);
  });
  await expect
    .poll(async () =>
      page.evaluate(
        selector =>
          (window as unknown as {zoomAnnounced?: boolean}).zoomAnnounced ===
            true &&
          Array.from(document.querySelectorAll(selector)).every(
            region => region.textContent === '',
          ),
        politeRegions,
      ),
    )
    .toBe(true);
  const pinchTrace = await traceRendering(page, async () => {
    const start = Date.now();
    await driver.play(
      pinch({
        center: {x: 201, y: before.stage.y + before.stage.height / 2},
        fromDistance: 100,
        toDistance: 180,
        durationMs: 400,
        restMs: 100,
      }),
    );
    pinchWindow = {from: start, to: Date.now()};
  });
  const during = countBetween(zoomTrace, zoom.from + 50, zoom.to - 50);
  expect(during.Layout ?? 0, JSON.stringify(during)).toBe(0);
  expect(during.Paint ?? 0, JSON.stringify(during)).toBe(0);
  // While the fingers move: no layout (a style write per event, composited).
  const moving = countBetween(
    pinchTrace,
    pinchWindow.from + 100,
    pinchWindow.to - 150,
  );
  expect(moving.Layout ?? 0, JSON.stringify(moving)).toBe(0);
  expect([...zoomTrace.longTasks, ...pinchTrace.longTasks]).toEqual([]);
});

test('the zoomed photo is redrawn sharp', async ({page}, testInfo) => {
  // A 5:1 panorama: the double tap fills the screen at about 8.9×. A photo
  // left at its fitted raster would smear each edge over ~9 pixels.
  const {driver, photo, state} = await openViewer(page, {
    width: 3000,
    height: 600,
  });
  const before = await state();
  await driver.play(
    doubleTap({x: 201, y: before.stage.y + before.stage.height / 2}),
    DOUBLE_TAP,
  );
  await waitForAnimation(photo);
  await waitForRest(photo);
  await frames(page, 10);
  // Rows of device pixels across the checkerboard: count the pixels caught
  // between black and white at each edge. A photo scaled up from its fitted
  // raster smears each edge over several pixels. A redraw at the new zoom
  // keeps it to one or two, from the edge's sub-pixel position and the
  // engine's filtering.
  const zoomed = await state();
  const y = Math.round(zoomed.stage.y + zoomed.stage.height * 0.3);
  // The whole viewport, decoded in a scratch page like the harness's marker
  // tracking (a clipped capture of the top layer is not the presented frame).
  const shot = await page.screenshot({scale: 'device'});
  await writeEvidence(
    'sharpness/lightbox-zoomed',
    {[`${testInfo.project.name}.png`]: shot},
    testInfo,
  );
  const dpr = await page.evaluate(() => window.devicePixelRatio);
  const scratch = await page.context().newPage();
  // One checkerboard period of rows, from a third of the way down. The row
  // that crosses the most edges lies inside a row of squares, not on the
  // boundary between two.
  const rows = await scratch.evaluate(
    async ({base64, from, count}) => {
      const blob = await (
        await fetch(`data:image/png;base64,${base64}`)
      ).blob();
      const bitmap = await createImageBitmap(blob);
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext('2d');
      if (context == null) {
        throw new Error('no 2d context');
      }
      context.drawImage(bitmap, 0, 0);
      const out: number[][] = [];
      for (let row = from; row < from + count; row++) {
        const data = context.getImageData(0, row, bitmap.width, 1).data;
        const values: number[] = [];
        for (let i = 0; i < data.length; i += 4) {
          values.push((data[i] + data[i + 1] + data[i + 2]) / 3);
        }
        out.push(values);
      }
      return out;
    },
    {
      base64: shot.toString('base64'),
      from: Math.round(y * dpr),
      count: Math.ceil(((100 * zoomed.fit.width) / 3000) * zoomed.scale * dpr),
    },
  );
  await scratch.close();
  const measureRow = (gray: number[]) => {
    let edges = 0;
    let smeared = 0;
    let run = 0;
    let side: 'dark' | 'light' | null = null;
    for (const value of gray) {
      if (value > 40 && value < 215) {
        run++;
        continue;
      }
      const next = value <= 40 ? 'dark' : 'light';
      if (side != null && next !== side) {
        edges++;
        smeared = Math.max(smeared, run);
      }
      side = next;
      run = 0;
    }
    return {edges, smeared};
  };
  const {edges, smeared} = rows
    .map(measureRow)
    .reduce((best, next) => (next.edges > best.edges ? next : best));
  await writeEvidence(
    'sharpness/lightbox-zoomed',
    {
      [`${testInfo.project.name}.json`]: JSON.stringify(
        {
          scale: zoomed.scale,
          edges,
          smeared,
          y,
        },
        null,
        1,
      ),
    },
    testInfo,
  );
  expect(zoomed.scale).toBeGreaterThan(8);
  expect(edges).toBeGreaterThanOrEqual(4);
  expect(
    smeared,
    `widest edge ${smeared} device px at zoom ${zoomed.scale}`,
  ).toBeLessThanOrEqual(2);
});

test(
  'storyboard: the return from past the minimum',
  {tag: '@storyboard'},
  async ({page}, testInfo) => {
    await installPageFreeze(page);
    const {driver, photo, state} = await openViewer(page);
    await installTimerGate(page);
    const viewport = page.viewportSize() ?? {width: 402, height: 714};
    const clip = {x: 0, y: 0, width: viewport.width, height: viewport.height};
    const s = await state();
    const centre = {x: 180, y: s.stage.y + s.stage.height / 2};
    const measure = async () => {
      const now = await state();
      return {
        scale: +now.scale.toFixed(3),
        x: +now.x.toFixed(1),
        y: +now.y.toFixed(1),
      };
    };
    // A pinch zooms in, then a squeeze past the minimum lets go. Only the
    // return is filmed: a film of each gesture's steps takes longer than the
    // test on a loaded runner.
    await driver.play(
      pinch({
        center: centre,
        fromDistance: 80,
        toDistance: 260,
        durationMs: 300,
        hz: 30,
        restMs: 100,
      }),
    );
    await waitForRest(photo);
    // Frozen in the lift's own task, the return starts held at its start, and
    // the hold takes it there however late this process reacts.
    await freezePageOn(page, 'touchend');
    await driver.play(
      pinch({
        center: centre,
        fromDistance: 300,
        toDistance: 70,
        durationMs: 300,
        hz: 30,
        restMs: 100,
      }),
    );
    const held = await holdAnimations(page, photo, {
      judges: {target: photo, property: 'scale'},
    });
    await thawPage(page);
    await freezeTimers(page);
    const {storyboard: settle} = await animationStoryboard(page, {
      name: 'lightbox-return-from-past-minimum',
      clip,
      scope: photo,
      held,
      measure,
      columns: 6,
      cellScale: 0.35,
    });
    await settle.write(testInfo);
  },
);

test(
  'storyboard: double tap to fill and back',
  {tag: '@storyboard'},
  async ({page}, testInfo) => {
    const {driver, photo, state} = await openViewer(page);
    await installTimerGate(page);
    const viewport = page.viewportSize() ?? {width: 402, height: 714};
    const clip = {x: 0, y: 0, width: viewport.width, height: viewport.height};
    const s = await state();
    const measure = async () => {
      const now = await state();
      return {scale: +now.scale.toFixed(3), x: +now.x.toFixed(1)};
    };
    // Armed before the taps, so the zoom is held as it starts.
    const hold = await armHold(page, photo, {
      judges: {target: photo, property: 'scale'},
    });
    await driver.play(
      doubleTap({x: 120, y: s.stage.y + s.stage.height / 2}),
      DOUBLE_TAP,
    );
    const held = await hold.held();
    await freezeTimers(page);
    const {storyboard: zoomIn} = await animationStoryboard(page, {
      name: 'lightbox-double-tap-zoom-in',
      clip,
      scope: photo,
      held,
      measure,
      columns: 6,
      cellScale: 0.35,
    });
    await zoomIn.write(testInfo);
  },
);
