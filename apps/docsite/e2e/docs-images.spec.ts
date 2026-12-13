// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file docs-images.spec.ts
 * @input The canary build's docs images fixture page, read through the CLI's
 *   docs API with `{images: true}` (scripts/lib/docs-images-fixture.mjs)
 * @output Proof that every docs image loads with its text alternative and its
 *   size, that a do/don't item's picture stays in its item's row, and that a
 *   dark file follows the site's resolved mode, the manual choice over the
 *   system's
 * @position Docsite browser tests. The CLI's tests prove the reads; this
 *   proves the page a person sees.
 */

import {expect, test, type Locator, type Page} from '@playwright/test';

const PAGE = '/docs/docs-images-fixture';

/** Every picture the fixture doc holds, by its text alternative. */
const PICTURES = [
  {
    alt: 'A light panel in light mode and a dark panel in dark mode.',
    file: 'chart@2x.png',
  },
  {alt: '', file: 'rule.png'},
  {alt: 'A green panel.', file: 'label-do.png'},
  {alt: 'A red panel.', file: 'color-dont.png'},
];

/**
 * Open the fixture page once the site has resolved its color mode. Until
 * then a picture with a dark file is a `<picture>` the browser chooses from;
 * the resolved mode replaces it with one `<img>`, so an element taken before
 * that is gone.
 */
async function open(page: Page): Promise<void> {
  await page.goto(PAGE);
  await page.locator('html[data-theme]').waitFor({state: 'attached'});
}

function article(page: Page): Locator {
  return page.locator('#astryx-app-shell-main');
}

/** The image whose src names `file`, once it has loaded. */
async function loaded(page: Page, file: string): Promise<Locator> {
  const image = article(page).locator(`img[src*="/${file}"]`).first();
  await image.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      image.evaluate(
        img =>
          (img as HTMLImageElement).complete &&
          (img as HTMLImageElement).naturalWidth,
      ),
    )
    .toBeGreaterThan(0);
  return image;
}

/** The file name the browser chose to show. */
const currentFile = (image: Locator) =>
  image.evaluate(img =>
    new URL((img as HTMLImageElement).currentSrc).pathname.split('/').pop(),
  );

test('every docs image loads with its text alternative and its size', async ({
  page,
}) => {
  await open(page);
  await expect(article(page).getByRole('heading', {level: 1})).toHaveText(
    'Docs images fixture',
  );
  // The exact count: a page that rendered no images fails here.
  await expect(article(page).locator('img')).toHaveCount(PICTURES.length);
  for (const {alt, file} of PICTURES) {
    const image = await loaded(page, file);
    await expect(image).toHaveAttribute('alt', alt);
    await expect(image).toHaveAttribute('loading', 'lazy');
    await expect(image).toHaveAttribute('decoding', 'async');
    expect(Number(await image.getAttribute('width'))).toBeGreaterThan(0);
    expect(Number(await image.getAttribute('height'))).toBeGreaterThan(0);
  }
});

test('an @2x picture shows at half its pixel size, and never wider than its column', async ({
  page,
}) => {
  await open(page);
  const chart = await loaded(page, 'chart@2x.png');
  const natural = await chart.evaluate(
    img => (img as HTMLImageElement).naturalWidth,
  );
  const box = await chart.boundingBox();
  expect(box?.width).toBe(natural / 2);
  await expect(chart).toHaveAttribute('width', String(natural / 2));

  await page.setViewportSize({width: 300, height: 800});
  await open(page);
  const narrow = await loaded(page, 'chart@2x.png');
  const narrowBox = await narrow.boundingBox();
  const column = await narrow.evaluate(
    img => img.parentElement?.getBoundingClientRect().width ?? 0,
  );
  expect(narrowBox?.width).toBeLessThanOrEqual(column);
  // The aspect ratio holds: 640×320 pixels.
  expect(
    Math.round(((narrowBox?.width ?? 0) / (narrowBox?.height ?? 1)) * 10) / 10,
  ).toBe(2);
});

test('a captioned image block is a figure with its caption', async ({page}) => {
  await open(page);
  const figure = article(page)
    .locator('figure')
    .filter({has: page.locator('img[alt^="A light panel"]')});
  await expect(figure).toHaveCount(1);
  await expect(figure.locator('figcaption')).toHaveText(
    'The caption of the chart picture.',
  );
});

test("a do or don't item's picture shows below its text, in its own row", async ({
  page,
}) => {
  await open(page);
  for (const [label, text, alt] of [
    ['Do', 'A do with its own picture.', 'A green panel.'],
    ["Don't", "A don't with its own picture.", 'A red panel.'],
  ]) {
    const row = article(page).getByRole('row').filter({hasText: text});
    await expect(row).toHaveCount(1);
    await expect(row.getByText(label, {exact: true})).toBeVisible();
    const image = row.getByRole('img', {name: alt});
    await image.scrollIntoViewIfNeeded();
    const textBox = await row.getByText(text).boundingBox();
    const imageBox = await image.boundingBox();
    expect(imageBox?.y ?? 0).toBeGreaterThanOrEqual(
      (textBox?.y ?? 0) + (textBox?.height ?? 0),
    );
  }
  // A string item has no picture in its row.
  await expect(
    article(page)
      .getByRole('row')
      .filter({hasText: 'A do with no picture.'})
      .locator('img'),
  ).toHaveCount(0);
});

test('a dark file follows the system mode until the visitor picks one', async ({
  page,
}) => {
  await page.emulateMedia({colorScheme: 'dark'});
  await open(page);
  const chart = await loaded(page, 'chart@2x');
  await expect.poll(() => currentFile(chart)).toBe('chart@2x.dark.png');
  const item = await loaded(page, 'label-do');
  await expect.poll(() => currentFile(item)).toBe('label-do.dark.png');

  // The system is dark; the visitor picks light, and light wins.
  await page.getByRole('button', {name: 'Switch to light mode'}).click();
  await expect
    .poll(async () => currentFile(await loaded(page, 'chart@2x')))
    .toBe('chart@2x.png');
  await expect
    .poll(async () => currentFile(await loaded(page, 'label-do')))
    .toBe('label-do.png');
});

test('a manual dark choice wins over a light system', async ({page}) => {
  await page.emulateMedia({colorScheme: 'light'});
  await open(page);
  await expect
    .poll(async () => currentFile(await loaded(page, 'chart@2x')))
    .toBe('chart@2x.png');
  await page.getByRole('button', {name: 'Switch to dark mode'}).click();
  await expect
    .poll(async () => currentFile(await loaded(page, 'chart@2x')))
    .toBe('chart@2x.dark.png');
});

test('an image with no dark file shows the same file in both modes', async ({
  page,
}) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({colorScheme});
    await open(page);
    expect(await currentFile(await loaded(page, 'color-dont.png'))).toBe(
      'color-dont.png',
    );
  }
});
