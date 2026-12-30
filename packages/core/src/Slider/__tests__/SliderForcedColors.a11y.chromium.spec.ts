// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/Slider

/**
 * @file SliderForcedColors.a11y.chromium.spec.ts
 * @input Built Slider stories in real Chromium with `forcedColors` emulated
 * @output Pixel evidence that the track, fill, marks and thumb stay visible, the fill reads apart from the track, a
 *   hovered or themed thumb does too, and a disabled slider takes the disabled system color
 * @position jsdom has no forced colors, so only a browser shows which fills the platform removes (WCAG 1.4.11)
 */

import {
  expect,
  test,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

let storybook: StaticServer;

test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});

test.afterAll(async () => {
  await storybook?.close();
});

async function mount(page: Page, story: string) {
  await page.emulateMedia({forcedColors: 'active', reducedMotion: 'reduce'});
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-slider--${story}&viewMode=story`,
  );
  const control = page.locator('.astryx-slider-control').first();
  await control.waitFor();
  return control;
}

/** The painted color at a point of the control, as `r,g,b`. */
async function pixelAt(control: Locator, x: number, y: number) {
  const box = (await control.boundingBox())!;
  const page = control.page();
  const png = await page.screenshot({
    clip: {
      x: Math.round(box.x + x),
      y: Math.round(box.y + y),
      width: 1,
      height: 1,
    },
  });
  return page.evaluate(async base64 => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const context = document.createElement('canvas').getContext('2d')!;
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, 1, 1).data.slice(0, 3).join();
  }, png.toString('base64'));
}

/** The control's painted parts, sampled where only that part paints. */
async function paint(control: Locator) {
  const {width, height} = (await control.boundingBox())!;
  const thumb = control.locator('[role="slider"]').first();
  const knob = (await thumb.boundingBox())!;
  const origin = (await control.boundingBox())!;
  const middle = height / 2;
  return {
    page: await pixelAt(control, width - 40, 1),
    fill: await pixelAt(control, (knob.x - origin.x) / 2, middle),
    railEdge: await pixelAt(control, width - 40, middle - 2),
    railInside: await pixelAt(control, width - 40, middle),
    thumb: await pixelAt(control, knob.x - origin.x + knob.width / 2, middle),
    thumbEdge: await pixelAt(control, knob.x - origin.x + knob.width / 2, 0),
  };
}

test('the track, fill and thumb show, and the fill reads apart from the track', async ({
  page,
}) => {
  const seen = await paint(await mount(page, 'default'));
  expect(seen.railEdge).not.toBe(seen.page);
  expect(seen.fill).not.toBe(seen.page);
  expect(seen.fill).not.toBe(seen.railInside);
  expect(seen.thumb).not.toBe(seen.page);
  expect(seen.thumbEdge).not.toBe(seen.page);
});

test('a hovered thumb keeps its fill', async ({page}) => {
  const control = await mount(page, 'default');
  await control.locator('[role="slider"]').hover();
  const seen = await paint(control);
  expect(seen.thumb).not.toBe(seen.page);
});

test('a theme that paints its own track and thumb keeps both edges', async ({
  page,
}) => {
  const control = await mount(page, 'default');
  await page.addStyleTag({
    content:
      '.astryx-slider-track, .astryx-slider-thumb {background: tomato !important}',
  });
  const seen = await paint(control);
  expect(seen.railEdge).not.toBe(seen.page);
  expect(seen.thumbEdge).not.toBe(seen.page);
});

test('marks show on both sides of the thumb', async ({page}) => {
  const control = await mount(page, 'with-marks');
  const origin = (await control.boundingBox())!;
  const background = await pixelAt(control, 60, 1);
  const marks = await control.getByTestId('slider-mark').all();
  expect(marks.length).toBeGreaterThan(1);
  for (const mark of marks) {
    const box = (await mark.boundingBox())!;
    expect(
      await pixelAt(control, box.x - origin.x + 0.5, box.y - origin.y + 1),
    ).not.toBe(background);
  }
});

for (const [kind, story, thumbs] of [
  ['single', 'default', 1],
  ['range', 'range', 2],
] as const) {
  test(`a disabled ${kind} slider outlines its track and thumbs in GrayText, and focus replaces the thumb's`, async ({
    page,
  }) => {
    const control = await mount(page, `${story}&args=isDisabled:!true`);
    const outline = async (part: Locator) =>
      part.evaluate(node => {
        const {outlineColor, outlineStyle, outlineWidth} =
          getComputedStyle(node);
        return `${outlineWidth} ${outlineStyle} ${outlineColor}`;
      });
    const grayText = await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style.color = 'GrayText';
      const {color} = getComputedStyle(probe);
      probe.remove();
      return color;
    });
    const edge = `1px solid ${grayText}`;
    const thumb = control.locator('[role="slider"][aria-disabled="true"]');
    await expect(thumb).toHaveCount(thumbs);
    expect(await outline(control.locator('.astryx-slider-track'))).toBe(edge);
    for (const each of await thumb.all()) {
      expect(await outline(each)).toBe(edge);
    }

    const seen = await paint(control);
    expect(seen.railEdge).not.toBe(seen.page);
    expect(seen.thumbEdge).not.toBe(seen.page);
    expect(seen.thumb).toBe(seen.page);

    await page.keyboard.press('Tab');
    await expect(thumb.first()).toBeFocused();
    const ring = await outline(thumb.first());
    expect(ring).toContain('solid');
    expect(ring).not.toContain(grayText);
    expect(parseFloat(ring)).toBeGreaterThan(1);
  });
}
