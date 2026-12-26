// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file touchHitAreaUnseenDisabled.interaction.browser.spec.ts
 * @input The press check (`targetUnderFinger`) and a touch page with a
 *   disabled link and a disabled button beside a small control, both styled
 *   `pointer-events: none`, as a disabled Link, Item row or Token is
 * @output Proves that a band tap on such a control's visible box does
 *   nothing, as the tap does without the band, and that empty space beside it
 *   stays the control's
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

test('a band tap on a disabled control that takes no pointer events does nothing', async ({
  page,
}) => {
  await page.goto('about:blank');
  await page.setContent(`<!doctype html>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
      body { margin: 0; }
      .row { position: absolute; left: 40px; height: 24px; width: 300px; }
      button, a { position: absolute; top: 0; box-sizing: border-box;
        height: 24px; padding: 0; border: 0; }
      .host { left: 0; width: 24px; }
      .unseen { left: 27px; width: 80px; pointer-events: none; }
      .group { position: absolute; top: 0; height: 24px; }
    </style>
    <div class="row" style="top: 40px">
      <button class="host" id="host-link" aria-label="Act"></button>
      <a class="unseen" href="#x" aria-disabled="true">Disabled link</a>
    </div>
    <div class="row" style="top: 100px">
      <button class="host" id="host-button" aria-label="Act"></button>
      <button class="unseen" disabled>Disabled row</button>
    </div>
    <div class="row" style="top: 220px">
      <div class="group" style="left: 0; width: 24px">
        <button class="host" id="host-toolbar" aria-label="Act"></button>
      </div>
      <div class="group" style="left: 27px; width: 120px; background: #eee">
        <a class="unseen" href="#x" aria-disabled="true" style="left: 0">Disabled link</a>
      </div>
    </div>
    <div class="row" style="top: 280px">
      <button class="host" id="host-contents" aria-label="Act"></button>
      <span style="display: contents">
        <a class="unseen" href="#x" aria-disabled="true">Disabled link</a>
      </span>
    </div>
    <div class="row" style="top: 340px">
      <button class="host" id="host-group" aria-label="Act"></button>
      <div role="group" aria-disabled="true" class="unseen"
        style="padding: 0 0 0 20px; box-sizing: border-box; width: 120px; height: 24px; position: absolute;">
        <a href="#x" aria-disabled="true" style="position: static">Disabled link</a>
      </div>
    </div>
    <div class="row" style="top: 400px">
      <button class="host" id="host-fieldset" aria-label="Act"></button>
      <fieldset disabled class="unseen"
        style="margin: 0; padding: 0 0 0 20px; border: 0; height: 24px; position: absolute;">
        <button style="position: static; width: 60px">Off</button>
      </fieldset>
    </div>
    <div class="row" style="top: 460px">
      <button class="host" id="host-covered" aria-label="Act"></button>
      <a class="unseen" href="#x" aria-disabled="true">Disabled link</a>
      <div style="position: absolute; left: 27px; top: 0; width: 80px; height: 24px; background: #ddd"></div>
    </div>
    <div class="row" style="top: 160px">
      <button class="host" id="host-gap" aria-label="Act"></button>
      <a class="unseen" href="#x" aria-disabled="true" style="left: 31px">Disabled link</a>
    </div>`);
  await page.addScriptTag({content: bundle});

  const under = async (id: string, x: number, y: number) =>
    page.evaluate(
      ([hostId, fingerX, fingerY]) =>
        window.touchHitAreaProof.targetUnderFinger(
          document.getElementById(hostId as string) as HTMLElement,
          fingerX as number,
          fingerY as number,
        ),
      [id, x, y],
    );

  // The browser does not list either disabled control under the finger.
  expect(
    await page.evaluate(() =>
      document.elementsFromPoint(70, 52).some(element => element.matches('a')),
    ),
  ).toBe(false);
  // 3 px inside the disabled link and the disabled button: the tap is dropped.
  expect(await under('host-link', 70, 52)).toBe(false);
  expect(await under('host-button', 70, 112)).toBe(false);
  // A Button in one toolbar group, the disabled link in the next group with
  // its own background, and a link in a wrapper with no box of its own.
  expect(await under('host-toolbar', 70, 232)).toBe(false);
  expect(await under('host-contents', 70, 292)).toBe(false);
  // The padding of a disabled group or fieldset is not a control's box, and a
  // disabled link under another box is covered: the control keeps the tap.
  expect(await under('host-group', 70, 352)).toBeNull();
  expect(await under('host-fieldset', 70, 412)).toBeNull();
  expect(await under('host-covered', 70, 472)).toBeNull();
  // 3 px of empty space before the disabled link: the control keeps the tap.
  expect(await under('host-gap', 67, 172)).toBeNull();
});
