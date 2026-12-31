// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file touchHold.interaction.browser.spec.ts
 * @input The one-way touch hold and a page with a scroller under the held
 *   element
 * @output Proves, with real layout, that an uncancelable move ends the hold
 *   only when the browser could pan along the finger's main axis
 *   (spec:AST-094 FR20)
 * @position Browser layer of gestures/touchHold.ts; the unit layer is
 *   __tests__/touchHold.test.ts
 */

import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import type * as touchHold from '../touchHold';

declare global {
  interface Window {
    touchHoldProof: typeof touchHold;
    hold: touchHold.OneWayTouchHold;
  }
}

let bundle = '';

test.beforeAll(async () => {
  const result = await build({
    entryPoints: [fileURLToPath(new URL('../touchHold.ts', import.meta.url))],
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'touchHoldProof',
    platform: 'browser',
    target: 'es2022',
    define: {'process.env.NODE_ENV': '"production"'},
  });
  bundle = result.outputFiles[0].text;
});

/** Holds a down-way touch on #card inside #scroller, scrolled as given. */
async function setUp(page: Page, scrollTop: number, scrolls: boolean) {
  await page.goto('about:blank');
  await page.setContent(`<!doctype html>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
      body { margin: 0; }
      #scroller { block-size: 300px; overflow: ${scrolls ? 'auto' : 'hidden'}; }
      #content { block-size: 1200px; padding-block-start: 400px; }
      #card { block-size: 80px; inline-size: 200px; background: #ddd; }
    </style>
    <div id="scroller"><div id="content"><div id="card"></div></div></div>`);
  await page.addScriptTag({content: bundle});
  await page.evaluate(top => {
    const scroller = document.querySelector('#scroller') as HTMLElement;
    scroller.scrollTop = top;
    const card = document.querySelector('#card') as HTMLElement;
    window.hold = window.touchHoldProof.holdOneWayTouch(card, {
      direction: () => 'down',
      shouldReceive: () => true,
    });
  }, scrollTop);
}

/** Dispatches a one-finger touch event on #card, `dy` px below its start. */
async function touch(
  page: Page,
  type: 'touchstart' | 'touchmove',
  dy: number,
  cancelable = true,
) {
  return page.evaluate(
    ([kind, y, isCancelable]) => {
      const card = document.querySelector('#card') as HTMLElement;
      const box = card.getBoundingClientRect();
      const init = {
        identifier: 1,
        target: card,
        clientX: box.left + 20,
        clientY: box.top + 20 + y,
      };
      let event: Event;
      try {
        const point = new Touch(init);
        event = new TouchEvent(kind, {
          bubbles: true,
          cancelable: isCancelable,
          touches: [point],
          targetTouches: [point],
          changedTouches: [point],
        });
      } catch {
        // WebKit has no Touch constructor. A plain event carries the touch
        // lists that the hold reads, and layout stays real.
        event = new Event(kind, {bubbles: true, cancelable: isCancelable});
        for (const list of ['touches', 'targetTouches', 'changedTouches']) {
          Object.defineProperty(event, list, {value: [init]});
        }
      }
      card.dispatchEvent(event);
      return event.defaultPrevented;
    },
    [type, dy, cancelable] as const,
  );
}

test('an uncancelable move ends the hold where the browser could pan along the finger', async ({
  page,
}) => {
  // The scroller can scroll both ways, so a finger moving down could pan it.
  await setUp(page, 300, true);
  await touch(page, 'touchstart', 0);
  expect(await touch(page, 'touchmove', 12)).toBe(true);
  expect(await page.evaluate(() => window.hold.state)).toBe('held');
  await touch(page, 'touchmove', 24, false);
  expect(await page.evaluate(() => window.hold.state)).toBe('released');
});

test('an uncancelable move keeps the hold where nothing under the finger can pan', async ({
  page,
}) => {
  await setUp(page, 0, false);
  await touch(page, 'touchstart', 0);
  expect(await touch(page, 'touchmove', 12)).toBe(true);
  await touch(page, 'touchmove', 24, false);
  expect(await page.evaluate(() => window.hold.state)).toBe('held');
});
