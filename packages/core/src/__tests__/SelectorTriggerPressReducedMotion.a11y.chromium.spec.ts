// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/(Selector|MultiSelector|ComplexSelector)/ ^packages/core/src/motion/reducedMotion ^apps/storybook/stories/(Selector|MultiSelector|ComplexSelector)\.stories

/**
 * @file SelectorTriggerPressReducedMotion.a11y.chromium.spec.ts
 * @input The built Selector, MultiSelector and ComplexSelector stories with a
 *   ghost or secondary trigger, in real Chromium, with a held mouse press
 * @output Under Reduce Motion a press does not scale the trigger, as with
 *   Button; with no preference the press scale stays
 * @position Real-browser check: jsdom evaluates no media queries.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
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

// `hasControl`: the trigger has no other test of a press with no motion
// preference. SelectorTriggerPress covers the Selector triggers.
const TRIGGERS = [
  {
    name: 'Selector ghost',
    story: 'core-selector--default',
    args: 'variant:ghost',
    hasControl: false,
  },
  {
    name: 'Selector secondary',
    story: 'core-selector--default',
    args: 'variant:secondary',
    hasControl: false,
  },
  {
    name: 'MultiSelector ghost',
    story: 'core-multiselector--default',
    args: 'variant:ghost',
    hasControl: true,
  },
  {
    name: 'ComplexSelector secondary',
    story: 'core-complexselector--secondary-variant',
    args: '',
    hasControl: true,
  },
] as const;

/** Holds a mouse press on the story's first trigger and reads every scale under the root. */
async function scalesWhilePressed(
  page: Page,
  story: string,
  args: string,
): Promise<number[]> {
  await page.goto(
    `${storybook.origin}/iframe.html?id=${story}&viewMode=story&args=presentation:popover${args === '' ? '' : `;${args}`}`,
    {waitUntil: 'load'},
  );
  const trigger = page.locator('#storybook-root [role="combobox"]').first();
  await trigger.waitFor();
  const box = await trigger.boundingBox();
  if (box == null) {
    throw new Error('The trigger has no box');
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  // The press scale runs a short transition, so read it once it settles.
  await page.evaluate(async () => {
    await Promise.all(
      document.getAnimations().map(async animation => animation.finished),
    );
  });
  const scales = await page.evaluate(() =>
    [...document.querySelectorAll('#storybook-root *')]
      .map(element => getComputedStyle(element).transform)
      .filter(transform => transform.startsWith('matrix('))
      .map(transform => Number(transform.slice(7).split(',')[0])),
  );
  await page.mouse.up();
  return scales;
}

for (const {name, story, args, hasControl} of TRIGGERS) {
  test(`${name}: under Reduce Motion a press does not scale the trigger`, async ({
    page,
  }) => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    const scales = await scalesWhilePressed(page, story, args);
    expect(scales.filter(scale => scale < 1)).toEqual([]);
  });

  if (!hasControl) {
    continue;
  }

  test(`${name}: with no preference a press does not scale the trigger either`, async ({
    page,
  }) => {
    await page.emulateMedia({reducedMotion: 'no-preference'});
    const scales = await scalesWhilePressed(page, story, args);
    expect(scales.filter(scale => scale < 1)).toEqual([]);
  });
}
