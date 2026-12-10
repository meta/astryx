// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file NestedControlKinds.a11y.chromium.spec.ts
 * @input The Nested Control Press story's Control Kinds in a built Storybook
 *   (an Item row per nested control kind, with a count of the row's runs)
 * @output Real-engine proof that a disclosure summary, a menu checkbox, a
 *   menu radio and an editable text box are nested controls: a mouse press
 *   on one leaves the row as it was under the pointer, and a click on one
 *   does not run the row, while a click on the row's own label does
 * @position Accessibility spec; validates INTERACTIVE_SELECTORS
 *   (hooks/useClickableContainer) through Item; the jsdom half is
 *   __tests__/nestedControlKinds.test.tsx
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
// @ts-expect-error -- pngjs ships no declarations; runtime support is pinned.
import {PNG} from 'pngjs';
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

const STORY = 'core-nested-control-press--control-kinds';

/** A mouse and a fine pointer: the `:active` path. */
const DESKTOP = {
  viewport: {width: 800, height: 900},
  deviceScaleFactor: 1,
  isMobile: false,
  hasTouch: false,
} as const;

const KINDS = [
  {id: 'summary', name: 'A disclosure summary'},
  {id: 'menuitemcheckbox', name: 'A menu checkbox'},
  {id: 'menuitemradio', name: 'A menu radio'},
  {id: 'contenteditable', name: 'An editable text box'},
] as const;

type RGB = [number, number, number];
type Point = {x: number; y: number};

/** The mean colour of a 2 × 2 CSS px patch, as presented. */
async function pixel(page: Page, at: Point): Promise<RGB> {
  const png = PNG.sync.read(
    await page.screenshot({
      clip: {
        x: Math.round(at.x) - 1,
        y: Math.round(at.y) - 1,
        width: 2,
        height: 2,
      },
      animations: 'allow',
      caret: 'hide',
    }),
  );
  const sum = [0, 0, 0];
  const count = png.width * png.height;
  for (let i = 0; i < count; i++) {
    sum[0] += png.data[i * 4];
    sum[1] += png.data[i * 4 + 1];
    sum[2] += png.data[i * 4 + 2];
  }
  return sum.map(value => Math.round(value / count)) as RGB;
}

/** The pixel once two reads 50 ms apart agree (transitions finished). */
async function steadyPixel(page: Page, at: Point): Promise<RGB> {
  let last = await pixel(page, at);
  for (let tries = 0; tries < 40; tries++) {
    await page.waitForTimeout(50);
    const next = await pixel(page, at);
    if (next.every((value, channel) => value === last[channel])) {
      return next;
    }
    last = next;
  }
  return last;
}

function expectSameColour(actual: RGB, expected: RGB): void {
  for (let channel = 0; channel < 3; channel++) {
    expect(
      Math.abs(actual[channel] - expected[channel]),
      `${JSON.stringify(actual)} vs ${JSON.stringify(expected)}`,
    ).toBeLessThanOrEqual(2);
  }
}

async function open(page: Page, id: string) {
  await page.route(
    url => url.origin !== storybook.origin,
    async route => route.abort(),
  );
  await page.goto(`${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`);
  const scope = page.getByTestId(id);
  const row = scope.locator('.astryx-item').first();
  await row.waitFor();
  const box = await row.boundingBox();
  const nestedBox = await scope.getByText('Nested').first().boundingBox();
  if (box == null || nestedBox == null) {
    throw new Error(`${id} rendered no box`);
  }
  await page.mouse.move(1, 1);
  return {
    scope,
    nested: {
      x: nestedBox.x + nestedBox.width / 2,
      y: nestedBox.y + nestedBox.height / 2,
    },
    sample: {x: box.x + box.width * 0.55, y: box.y + 3},
  };
}

test.use(DESKTOP);

for (const kind of KINDS) {
  test(`${kind.name}: a mouse press on it leaves the Item row as it was under the pointer`, async ({
    page,
  }) => {
    const opened = await open(page, kind.id);
    await page.mouse.move(opened.nested.x, opened.nested.y);
    const rest = await steadyPixel(page, opened.sample);
    await page.mouse.down();
    expectSameColour(await steadyPixel(page, opened.sample), rest);
    await page.mouse.up();
  });

  test(`${kind.name}: a click on it does not run the Item row, and a click on the row's label does`, async ({
    page,
  }) => {
    const opened = await open(page, kind.id);
    const runs = page.getByTestId(`${kind.id}-runs`);
    await page.mouse.click(opened.nested.x, opened.nested.y);
    await expect(runs).toHaveText('Row ran 0');
    await opened.scope.getByText('Open row').click();
    await expect(runs).toHaveText('Row ran 1');
  });
}
