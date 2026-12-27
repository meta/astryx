// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file touchHitAreaSkippedContent.interaction.browser.spec.ts
 * @input The press check (`targetUnderFinger`) and a touch page with
 *   skipped content: an off-screen `content-visibility: auto` section and an
 *   on-screen `content-visibility: hidden` section under the band
 * @output Proves that a band tap reads no box of a control inside skipped
 *   content, and that a control there takes no tap until it renders
 * @position Browser regression for utils/touchHitArea.ts, run by
 *   test:interaction
 */

import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import type * as touchHitArea from '../touchHitArea';

declare global {
  interface Window {
    touchHitAreaProof: typeof touchHitArea;
    skippedBoxReads: {under: number; offscreen: number};
  }
}

let bundle = '';

test.beforeAll(async () => {
  const result = await build({
    entryPoints: [
      fileURLToPath(new URL('../touchHitArea.ts', import.meta.url)),
    ],
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'touchHitAreaProof',
    platform: 'browser',
    target: 'es2022',
    define: {'process.env.NODE_ENV': '"production"'},
  });
  bundle = result.outputFiles[0].text;
});

test('a band tap reads no box inside skipped content, and a revealed control takes its tap', async ({
  page,
}) => {
  await page.goto('about:blank');
  await page.setContent(`<!doctype html>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
      body { margin: 0; }
      button { display: inline-block; box-sizing: border-box; padding: 0;
        width: 24px; height: 24px; border: 0; }
      #host { position: absolute; left: 40px; top: 40px; }
      #under { position: absolute; left: 40px; top: 66px; width: 60px;
        height: 20px; content-visibility: hidden; }
      #under button { width: 60px; height: 20px; }
      #offscreen { position: absolute; top: 10000px; left: 40px;
        width: 400px; content-visibility: auto;
        contain-intrinsic-size: auto 400px; }
    </style>
    <button id="host" aria-label="Host"></button>
    <section id="under"><button aria-label="Under"></button></section>
    <section id="offscreen">${'<button aria-label="Row"></button>'.repeat(50)}</section>`);
  await page.addScriptTag({content: bundle});
  await page.waitForFunction(
    () =>
      document
        .querySelector('#offscreen button')
        ?.checkVisibility({contentVisibilityAuto: true}) === false,
  );

  await page.evaluate(() => {
    window.skippedBoxReads = {under: 0, offscreen: 0};
    for (const section of ['under', 'offscreen'] as const) {
      for (const element of document.querySelectorAll<HTMLElement>(
        `#${section} button`,
      )) {
        const read = element.getBoundingClientRect.bind(element);
        element.getBoundingClientRect = () => {
          window.skippedBoxReads[section]++;
          return read();
        };
      }
    }
  });

  // A finger 6 px below the host's box, on the hidden section's box: its
  // control is not rendered, so the host keeps the tap.
  expect(
    await page.evaluate(() =>
      window.touchHitAreaProof.targetUnderFinger(
        document.querySelector('#host') as HTMLElement,
        52,
        70,
      ),
    ),
  ).toBeNull();
  expect(await page.evaluate(() => window.skippedBoxReads)).toEqual({
    under: 0,
    offscreen: 0,
  });

  // Once the section renders, its control's visible box takes the tap.
  await page.evaluate(() => {
    (document.querySelector('#under') as HTMLElement).style.contentVisibility =
      'visible';
  });
  expect(
    await page.evaluate(
      () =>
        (
          window.touchHitAreaProof.targetUnderFinger(
            document.querySelector('#host') as HTMLElement,
            52,
            70,
          ) as HTMLElement | null
        )?.getAttribute('aria-label') ?? null,
    ),
  ).toBe('Under');
  // The off-screen section is still skipped and was never read.
  expect(await page.evaluate(() => window.skippedBoxReads.offscreen)).toBe(0);
});
